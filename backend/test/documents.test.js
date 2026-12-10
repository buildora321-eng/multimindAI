import assert from "node:assert/strict";
import { once } from "node:events";
import { createRequire } from "node:module";
import { test } from "node:test";
import { rm } from "node:fs/promises";
import { parseModelJson, withDocumentOutlines, asText } from "../services/agent/utils/conversationContext.js";
import { friendlyFileName, saveGeneratedFile, serveGeneratedFile } from "../services/agent/utils/fileStore.js";
import { generatePdf } from "../services/agent/utils/generatePdf.js";
import { generatePpt } from "../services/agent/utils/generatePpt.js";

const require = createRequire(new URL("../services/agent/package.json", import.meta.url));
const express = require("express");

test("model JSON is found even when wrapped in fences or prose", () => {
    assert.deepEqual(parseModelJson({ content: "Sure!\n```json\n{\"title\":\"A\"}\n```" }), { title: "A" });
    assert.deepEqual(parseModelJson({ content: [{ text: "{\"a\":" }, { text: "1}" }] }), { a: 1 });
    assert.throws(() => parseModelJson({ content: "no json here" }));
    assert.equal(asText({ text: " point " }), "point");
});

test("history includes the outline of generated documents", () => {
    const text = withDocumentOutlines({
        role: "assistant",
        content: "Your PDF **Solar** is ready.",
        artifacts: [{ type: "pdf", title: "Solar", outline: "1. Benefits\n   - Cheap" }, { type: "code", title: "x" }]
    });
    assert.match(text, /PDF attached: "Solar"/);
    assert.match(text, /- Cheap/);
    assert.equal(withDocumentOutlines({ content: "plain" }), "plain");
});

test("generated files are saved and served inline or as a download", async t => {
    const previous = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    t.after(() => { if (previous !== undefined) process.env.MONGODB_URI = previous; });

    assert.equal(friendlyFileName("Solar: a Guide!", "pdf"), "Solar-a-Guide.pdf");
    const saved = await saveGeneratedFile({
        buffer: Buffer.from("%PDF-1.4 test"), extension: "pdf", type: "application/pdf", title: "Solar Guide", userId: "u1"
    });
    assert.match(saved.url, /\/generated\/[0-9a-f-]+--Solar-Guide\.pdf$/);
    t.after(() => rm(new URL(`../services/agent/generated/${saved.name}`, import.meta.url), { force: true }));

    const app = express();
    app.get("/generated/:name", (req, res, next) => serveGeneratedFile(req, res).catch(next));
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    const base = `http://127.0.0.1:${server.address().port}/generated/`;

    const inline = await fetch(base + saved.name);
    assert.equal(inline.status, 200);
    assert.equal(inline.headers.get("content-type"), "application/pdf");
    assert.match(inline.headers.get("content-disposition"), /^inline/);
    assert.equal(await inline.text(), "%PDF-1.4 test");

    const download = await fetch(base + saved.name + "?download=1");
    assert.match(download.headers.get("content-disposition"), /^attachment; filename="Solar-Guide.pdf"/);

    assert.equal((await fetch(base + "missing.pdf")).status, 404);
    assert.equal((await fetch(base + "..%2Fpackage.json")).status, 404);
});

test("PDF and slide deck generators produce valid files", async () => {
    const pdf = await generatePdf({
        title: "Solar", subtitle: "Sub", summary: "Summary.",
        sections: [{ heading: "One", body: "Body.", points: ["A", "B"] }], conclusion: "Done."
    });
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");

    const deck = await generatePpt({
        title: "Solar", subtitle: "Sub",
        slides: [
            { title: "Bullets", layout: "bullets", points: ["a", "b"] },
            { title: "Cards", layout: "cards", points: ["One: x", "Two: y", "Three: z"] },
            { title: "Highlight", layout: "highlight", highlight: "Big idea", points: ["p"], notes: "Say this." }
        ],
        takeaways: ["t1", "t2"]
    });
    const buffer = await deck.write({ outputType: "nodebuffer" });
    assert.equal(buffer.subarray(0, 2).toString(), "PK");
});
