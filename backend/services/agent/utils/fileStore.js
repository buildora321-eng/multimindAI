import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

// Generated PDFs and slide decks are kept in MongoDB. Render's free instances
// lose their disk whenever they sleep or redeploy, which is what produced
// "Cannot GET /generated/..." for older links. Local development without a
// database still works by falling back to the generated/ folder.
const diskDirectory = fileURLToPath(new URL("../generated/", import.meta.url));
const maxStoredBytes = 15 * 1024 * 1024;
const fileNamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;

const generatedFileSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    downloadName: String,
    type: { type: String, required: true },
    size: Number,
    userId: String,
    data: { type: Buffer, required: true }
}, { timestamps: true });

const GeneratedFile = mongoose.models.GeneratedFile || mongoose.model("GeneratedFile", generatedFileSchema);

const useDatabase = () => Boolean(process.env.MONGODB_URI);

export const publicFileUrl = name => {
    const base = (process.env.PUBLIC_FILE_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
    return `${base}/generated/${encodeURIComponent(name)}`;
};

// "Benefits of Solar Energy!" -> "Benefits-of-Solar-Energy"
export const friendlyFileName = (title, extension) => {
    const base = String(title || "document")
        .normalize("NFKD")
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .slice(0, 70) || "document";
    return `${base}.${extension}`;
};

export async function saveGeneratedFile({ buffer, extension, type, title, userId }) {
    const downloadName = friendlyFileName(title, extension);
    const storeInDatabase = useDatabase() && buffer.length <= maxStoredBytes;
    // On disk there is nowhere else to keep the friendly name, so it rides in the file name.
    const name = storeInDatabase ? `${randomUUID()}.${extension}` : `${randomUUID()}--${downloadName}`;

    if (storeInDatabase) {
        await GeneratedFile.create({ name, downloadName, type, size: buffer.length, userId, data: buffer });
    } else {
        if (useDatabase()) console.warn("Generated file too large for MongoDB; saved to disk", { bytes: buffer.length });
        await fs.mkdir(diskDirectory, { recursive: true });
        await fs.writeFile(path.join(diskDirectory, name), buffer);
    }

    return { name, downloadName, type, url: publicFileUrl(name) };
}

const contentTypes = { pdf: "application/pdf", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };

export async function serveGeneratedFile(req, res) {
    const { name } = req.params;
    if (!fileNamePattern.test(name)) return res.status(404).send("File not found.");

    let file = null;
    if (useDatabase()) {
        file = await GeneratedFile.findOne({ name }).lean();
    }
    if (!file) {
        // Files made before MongoDB storage, or in local development.
        try {
            const data = await fs.readFile(path.join(diskDirectory, name));
            const extension = name.split(".").pop().toLowerCase();
            const separator = name.indexOf("--");
            file = {
                data,
                type: contentTypes[extension] || "application/octet-stream",
                downloadName: separator > 0 ? name.slice(separator + 2) : name
            };
        } catch {
            return res.status(404).send("This file is no longer available. Ask MultimindAI to generate it again.");
        }
    }

    const disposition = req.query.download ? "attachment" : "inline";
    const downloadName = file.downloadName || name;
    res.set({
        "Content-Type": file.type,
        "Content-Disposition": `${disposition}; filename="${downloadName.replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff"
    });
    return res.send(Buffer.from(file.data.buffer ?? file.data));
}
