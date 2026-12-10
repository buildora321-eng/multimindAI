import PDFDocument from "pdfkit";

const C = {
    navy: "#0F172A",
    indigo: "#4F46E5",
    violet: "#7C3AED",
    indigoSoft: "#EEF2FF",
    text: "#334155",
    muted: "#64748B",
    border: "#E2E8F0"
};

const MARGIN = 56;
const FOOTER_SPACE = 40;

// Builds the PDF in memory and resolves with its bytes.
export const generatePdf = (data) => new Promise((resolve, reject) => {
    const doc = new PDFDocument({
        size: "A4",
        margins: { top: MARGIN, bottom: MARGIN + FOOTER_SPACE, left: MARGIN, right: MARGIN },
        bufferPages: true,
        info: { Title: data.title, Author: "MultimindAI", Creator: "MultimindAI" }
    });

    const chunks = [];
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const width = doc.page.width - MARGIN * 2;
    const bottomLimit = () => doc.page.height - doc.page.margins.bottom;
    const ensureSpace = needed => { if (doc.y + needed > bottomLimit()) doc.addPage(); };

    // Cover band, tall enough for a long title and subtitle
    const textWidth = width - 60;
    const titleHeight = doc.font("Helvetica-Bold").fontSize(26).heightOfString(data.title, { width: textWidth, lineGap: 2 });
    const subtitleHeight = data.subtitle
        ? doc.font("Helvetica").fontSize(12).heightOfString(data.subtitle, { width: textWidth }) + 6
        : 0;
    const bandHeight = Math.max(210, 90 + titleHeight + subtitleHeight + 58);

    doc.rect(0, 0, doc.page.width, bandHeight).fill(C.navy);
    doc.save();
    doc.rect(0, 0, doc.page.width, bandHeight).clip();
    doc.circle(doc.page.width - 40, 30, 130).fillOpacity(0.35).fill(C.indigo);
    doc.circle(doc.page.width - 150, bandHeight + 10, 80).fillOpacity(0.25).fill(C.violet);
    doc.restore();
    doc.fillOpacity(1);
    doc.rect(MARGIN, 58, 36, 4).fill(C.indigo);

    doc.font("Helvetica-Bold").fontSize(9).fillColor("#A5B4FC")
        .text("REPORT", MARGIN, 72, { characterSpacing: 2 });
    doc.font("Helvetica-Bold").fontSize(26).fillColor("#FFFFFF")
        .text(data.title, MARGIN, 90, { width: textWidth, lineGap: 2 });
    if (data.subtitle) {
        doc.font("Helvetica").fontSize(12).fillColor("#CBD5E1")
            .text(data.subtitle, MARGIN, doc.y + 6, { width: textWidth });
    }
    const date = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    doc.font("Helvetica").fontSize(9).fillColor("#94A3B8").text(date, MARGIN, doc.y + 12);

    doc.y = bandHeight + 32;

    // Summary
    if (data.summary) {
        doc.font("Helvetica").fontSize(11);
        const summaryHeight = doc.heightOfString(data.summary, { width: width - 36, lineGap: 3 }) + 48;
        ensureSpace(summaryHeight);
        const top = doc.y;
        doc.roundedRect(MARGIN, top, width, summaryHeight, 8).fill(C.indigoSoft);
        doc.rect(MARGIN, top, 4, summaryHeight).fill(C.indigo);
        doc.font("Helvetica-Bold").fontSize(9).fillColor(C.indigo)
            .text("SUMMARY", MARGIN + 18, top + 14, { characterSpacing: 1.5 });
        doc.font("Helvetica").fontSize(11).fillColor(C.navy)
            .text(data.summary, MARGIN + 18, top + 30, { width: width - 36, lineGap: 3 });
        doc.y = top + summaryHeight + 26;
    }

    // Sections
    (data.sections ?? []).forEach((section, index) => {
        ensureSpace(110);
        const top = doc.y;
        doc.circle(MARGIN + 13, top + 11, 13).fill(C.indigo);
        doc.font("Helvetica-Bold").fontSize(11).fillColor("#FFFFFF")
            .text(String(index + 1), MARGIN, top + 5.5, { width: 26, align: "center" });
        doc.font("Helvetica-Bold").fontSize(16).fillColor(C.navy)
            .text(section.heading, MARGIN + 38, top + 2, { width: width - 38 });
        doc.moveDown(0.5);

        if (section.body) {
            doc.font("Helvetica").fontSize(11).fillColor(C.text)
                .text(section.body, MARGIN + 38, doc.y, { width: width - 38, lineGap: 3 });
            doc.moveDown(0.6);
        }

        for (const point of section.points ?? []) {
            doc.font("Helvetica").fontSize(11);
            const height = doc.heightOfString(point, { width: width - 56, lineGap: 3 });
            ensureSpace(height + 8);
            const y = doc.y;
            doc.circle(MARGIN + 44, y + 6, 2.6).fill(C.indigo);
            doc.fillColor(C.text).text(point, MARGIN + 56, y, { width: width - 56, lineGap: 3 });
            doc.moveDown(0.35);
        }

        doc.moveDown(0.9);
        if (index < data.sections.length - 1 && doc.y < bottomLimit() - 20) {
            doc.moveTo(MARGIN, doc.y).lineTo(MARGIN + width, doc.y).lineWidth(0.6).strokeColor(C.border).stroke();
            doc.moveDown(1.1);
        }
    });

    // Conclusion
    if (data.conclusion) {
        doc.font("Helvetica").fontSize(11);
        const height = doc.heightOfString(data.conclusion, { width: width - 36, lineGap: 3 }) + 48;
        ensureSpace(height);
        const top = doc.y;
        doc.roundedRect(MARGIN, top, width, height, 8).fill(C.navy);
        doc.font("Helvetica-Bold").fontSize(9).fillColor("#A5B4FC")
            .text("CONCLUSION", MARGIN + 18, top + 14, { characterSpacing: 1.5 });
        doc.font("Helvetica").fontSize(11).fillColor("#E2E8F0")
            .text(data.conclusion, MARGIN + 18, top + 30, { width: width - 36, lineGap: 3 });
    }

    // Footer on every page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        const bottomMargin = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        const y = doc.page.height - MARGIN + 6;
        doc.moveTo(MARGIN, y - 10).lineTo(doc.page.width - MARGIN, y - 10).lineWidth(0.5).strokeColor(C.border).stroke();
        doc.font("Helvetica").fontSize(8.5).fillColor(C.muted)
            .text(`MultimindAI  ·  ${data.title}`, MARGIN, y, { width: width - 80, lineBreak: false, ellipsis: true });
        doc.text(`Page ${i + 1} of ${range.count}`, MARGIN, y, { width, align: "right", lineBreak: false });
        doc.page.margins.bottom = bottomMargin;
    }

    doc.end();
});
