import pptxgen from "pptxgenjs"

// MultimindAI deck theme: deep navy with indigo/violet accents, on a 16:9 canvas.
const C = {
    navy: "0F172A",
    navySoft: "1E293B",
    indigo: "4F46E5",
    indigoLight: "A5B4FC",
    indigoSoft: "EEF2FF",
    violet: "7C3AED",
    text: "334155",
    muted: "64748B",
    border: "E2E8F0",
    white: "FFFFFF",
    canvas: "F8FAFC"
}
const FONT = "Segoe UI"
const W = 13.333
const H = 7.5
const PAD = 0.7

const pad2 = n => String(n).padStart(2, "0")

export const generatePpt = async (data) => {
    const ppt = new pptxgen()
    ppt.layout = "LAYOUT_WIDE"
    ppt.author = "MultimindAI"
    ppt.company = "MultimindAI"
    ppt.title = data.title
    ppt.subject = data.subtitle || data.title
    ppt.theme = { headFontFace: FONT, bodyFontFace: FONT }

    const total = data.slides.length
    addCover(ppt, data)
    if (total >= 3) addAgenda(ppt, data)
    data.slides.forEach((slide, index) => {
        const ctx = { ppt, deckTitle: data.title, number: index + 1, total }
        const layout = slide.layout === "cards" && slide.points.length >= 3
            ? addCards
            : slide.layout === "highlight" && slide.highlight
                ? addHighlight
                : addBullets
        const added = layout(ctx, slide)
        if (slide.notes) added.addNotes(slide.notes)
    })
    if (data.takeaways?.length) addTakeaways(ppt, data)
    addClosing(ppt, data)
    return ppt
}

const decorations = (ppt, slide, { dark }) => {
    slide.addShape(ppt.ShapeType.ellipse, {
        x: W - 3.6, y: -2.2, w: 6, h: 6,
        fill: { color: C.indigo, transparency: dark ? 55 : 92 }, line: { type: "none" }
    })
    slide.addShape(ppt.ShapeType.ellipse, {
        x: W - 1.9, y: H - 2.1, w: 3.4, h: 3.4,
        fill: { color: C.violet, transparency: dark ? 60 : 94 }, line: { type: "none" }
    })
}

function addCover(ppt, data) {
    const slide = ppt.addSlide()
    slide.background = { color: C.navy }
    decorations(ppt, slide, { dark: true })

    slide.addShape(ppt.ShapeType.rect, { x: PAD, y: 2.05, w: 0.9, h: 0.08, fill: { color: C.indigo }, line: { type: "none" } })
    slide.addText("PRESENTATION", {
        x: PAD, y: 1.55, w: 6, h: 0.4, fontFace: FONT, fontSize: 12, bold: true, color: C.indigoLight, charSpacing: 4
    })
    slide.addText(data.title, {
        x: PAD, y: 2.35, w: 9.4, h: 1.9, fontFace: FONT, fontSize: 40, bold: true, color: C.white,
        valign: "top", fit: "shrink", lineSpacingMultiple: 0.95
    })
    if (data.subtitle) {
        slide.addText(data.subtitle, {
            x: PAD, y: 4.35, w: 8.6, h: 0.9, fontFace: FONT, fontSize: 18, color: "CBD5E1", valign: "top", fit: "shrink"
        })
    }
    const date = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    slide.addText([
        { text: "MultimindAI", options: { bold: true, color: C.white } },
        { text: `   ·   ${date}`, options: { color: "94A3B8" } }
    ], { x: PAD, y: H - 1.05, w: 8, h: 0.4, fontFace: FONT, fontSize: 12 })
}

function addAgenda(ppt, data) {
    const slide = ppt.addSlide()
    slide.background = { color: C.white }

    slide.addShape(ppt.ShapeType.rect, { x: 0, y: 0, w: 4.3, h: H, fill: { color: C.navy }, line: { type: "none" } })
    slide.addShape(ppt.ShapeType.ellipse, {
        x: -1.6, y: H - 2.9, w: 4.4, h: 4.4, fill: { color: C.indigo, transparency: 60 }, line: { type: "none" }
    })
    slide.addText("Agenda", {
        x: PAD, y: 0.9, w: 3.3, h: 0.9, fontFace: FONT, fontSize: 36, bold: true, color: C.white
    })
    slide.addText(`${data.slides.length} topics`, {
        x: PAD, y: 1.75, w: 3.3, h: 0.4, fontFace: FONT, fontSize: 14, color: C.indigoLight
    })

    const items = data.slides.map(s => s.title)
    const columns = items.length > 5 ? 2 : 1
    const perColumn = Math.ceil(items.length / columns)
    const columnWidth = columns === 2 ? 4.1 : 8
    const rowHeight = Math.min(1.0, 5.6 / perColumn)

    items.forEach((title, index) => {
        const column = Math.floor(index / perColumn)
        const row = index % perColumn
        const x = 4.9 + column * (columnWidth + 0.25)
        const y = 0.95 + row * rowHeight
        slide.addShape(ppt.ShapeType.ellipse, {
            x, y: y + 0.05, w: 0.5, h: 0.5, fill: { color: C.indigoSoft }, line: { color: C.indigo, width: 1 }
        })
        slide.addText(pad2(index + 1), {
            x, y: y + 0.05, w: 0.5, h: 0.5, align: "center", valign: "middle",
            fontFace: FONT, fontSize: 12, bold: true, color: C.indigo
        })
        slide.addText(title, {
            x: x + 0.7, y, w: columnWidth - 0.75, h: 0.6, valign: "middle",
            fontFace: FONT, fontSize: 16, color: C.navy, fit: "shrink"
        })
    })
}

// Shared frame for content slides: number tag, title, accent and footer.
function contentFrame({ ppt, deckTitle, number, total }, title) {
    const slide = ppt.addSlide()
    slide.background = { color: C.white }
    slide.addShape(ppt.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.09, fill: { color: C.indigo }, line: { type: "none" } })

    slide.addText(pad2(number), {
        x: PAD, y: 0.45, w: 1.2, h: 0.4, fontFace: FONT, fontSize: 14, bold: true, color: C.indigo, charSpacing: 2
    })
    slide.addText(title, {
        x: PAD, y: 0.8, w: W - PAD * 2, h: 0.85, fontFace: FONT, fontSize: 30, bold: true, color: C.navy,
        valign: "top", fit: "shrink"
    })
    slide.addShape(ppt.ShapeType.rect, { x: PAD, y: 1.72, w: 0.7, h: 0.06, fill: { color: C.indigo }, line: { type: "none" } })

    slide.addShape(ppt.ShapeType.line, { x: PAD, y: H - 0.6, w: W - PAD * 2, h: 0, line: { color: C.border, width: 0.75 } })
    slide.addText(deckTitle, {
        x: PAD, y: H - 0.52, w: 8, h: 0.3, fontFace: FONT, fontSize: 10, color: C.muted, fit: "shrink"
    })
    slide.addText(`${number} / ${total}`, {
        x: W - PAD - 2, y: H - 0.52, w: 2, h: 0.3, align: "right", fontFace: FONT, fontSize: 10, color: C.muted
    })
    return slide
}

function addBullets(ctx, data) {
    const slide = contentFrame(ctx, data.title)
    const points = data.points.slice(0, 6)
    const top = 2.2
    const rowHeight = Math.min(0.95, 4.4 / Math.max(points.length, 1))

    points.forEach((point, index) => {
        const y = top + index * rowHeight
        slide.addShape(ctx.ppt.ShapeType.rect, {
            x: PAD, y: y + 0.12, w: 0.14, h: 0.14, fill: { color: index % 2 ? C.violet : C.indigo }, line: { type: "none" }
        })
        slide.addText(point, {
            x: PAD + 0.4, y, w: W - PAD * 2 - 0.4, h: rowHeight - 0.08, valign: "top",
            fontFace: FONT, fontSize: 20, color: C.text, fit: "shrink", paraSpaceAfter: 4
        })
    })
    return slide
}

const splitPoint = point => {
    const match = /^(.{2,60}?)[:–—-]\s+(.+)$/.exec(point)
    return match ? { heading: match[1].trim(), detail: match[2].trim() } : { heading: "", detail: point }
}

function addCards(ctx, data) {
    const slide = contentFrame(ctx, data.title)
    const points = data.points.slice(0, 4)
    const columns = points.length === 3 ? 3 : 2
    const gap = 0.3
    const cardWidth = (W - PAD * 2 - gap * (columns - 1)) / columns
    const rows = Math.ceil(points.length / columns)
    const cardHeight = rows === 1 ? 3.0 : 2.05

    points.forEach((point, index) => {
        const x = PAD + (index % columns) * (cardWidth + gap)
        const y = 2.15 + Math.floor(index / columns) * (cardHeight + 0.25)
        const { heading, detail } = splitPoint(point)

        slide.addShape(ctx.ppt.ShapeType.roundRect, {
            x, y, w: cardWidth, h: cardHeight, rectRadius: 0.12,
            fill: { color: C.canvas }, line: { color: C.border, width: 1 }
        })
        slide.addShape(ctx.ppt.ShapeType.rect, {
            x: x + 0.3, y: y + 0.32, w: 0.5, h: 0.5, fill: { color: index % 2 ? C.violet : C.indigo }, line: { type: "none" }
        })
        slide.addText(pad2(index + 1), {
            x: x + 0.3, y: y + 0.32, w: 0.5, h: 0.5, align: "center", valign: "middle",
            fontFace: FONT, fontSize: 12, bold: true, color: C.white
        })
        const textTop = y + 0.95
        const textHeight = cardHeight - 1.15
        slide.addText(heading ? [
            { text: heading, options: { bold: true, color: C.navy, fontSize: 20, breakLine: true, paraSpaceAfter: 6 } },
            { text: detail, options: { color: C.text, fontSize: 16 } }
        ] : detail, {
            x: x + 0.3, y: textTop, w: cardWidth - 0.6, h: textHeight, valign: "top",
            fontFace: FONT, fontSize: 17, color: C.text, fit: "shrink", paraSpaceAfter: 4
        })
    })
    return slide
}

function addHighlight(ctx, data) {
    const slide = contentFrame(ctx, data.title)
    const panelWidth = 5.4
    slide.addShape(ctx.ppt.ShapeType.roundRect, {
        x: PAD, y: 2.15, w: panelWidth, h: 4.4, rectRadius: 0.15, fill: { color: C.navy }, line: { type: "none" }
    })
    slide.addText("“", {
        x: PAD + 0.35, y: 2.25, w: 1, h: 1, fontFace: "Georgia", fontSize: 60, color: C.indigoLight
    })
    slide.addText(data.highlight, {
        x: PAD + 0.45, y: 3.05, w: panelWidth - 0.9, h: 3.1, valign: "top",
        fontFace: FONT, fontSize: 22, bold: true, color: C.white, fit: "shrink"
    })

    const listX = PAD + panelWidth + 0.5
    const listWidth = W - listX - PAD
    const points = data.points.slice(0, 4)
    const rowHeight = Math.min(1.1, 4.4 / Math.max(points.length, 1))
    points.forEach((point, index) => {
        const y = 2.15 + index * rowHeight
        slide.addShape(ctx.ppt.ShapeType.ellipse, {
            x: listX, y: y + 0.06, w: 0.36, h: 0.36, fill: { color: C.indigoSoft }, line: { type: "none" }
        })
        slide.addText("✓", {
            x: listX, y: y + 0.06, w: 0.36, h: 0.36, align: "center", valign: "middle", fontSize: 12, bold: true, color: C.indigo
        })
        slide.addText(point, {
            x: listX + 0.55, y, w: listWidth - 0.55, h: rowHeight - 0.1, valign: "top",
            fontFace: FONT, fontSize: 18, color: C.text, fit: "shrink"
        })
    })
    return slide
}

function addTakeaways(ppt, data) {
    const slide = ppt.addSlide()
    slide.background = { color: C.navy }
    decorations(ppt, slide, { dark: true })
    slide.addText("Key takeaways", {
        x: PAD, y: 0.7, w: 9, h: 0.9, fontFace: FONT, fontSize: 34, bold: true, color: C.white
    })
    slide.addShape(ppt.ShapeType.rect, { x: PAD, y: 1.6, w: 0.7, h: 0.06, fill: { color: C.indigo }, line: { type: "none" } })

    const items = data.takeaways.slice(0, 4)
    const gap = 0.3
    const cardWidth = (W - PAD * 2 - gap * (items.length - 1)) / items.length
    items.forEach((text, index) => {
        const x = PAD + index * (cardWidth + gap)
        slide.addShape(ppt.ShapeType.roundRect, {
            x, y: 2.3, w: cardWidth, h: 3.9, rectRadius: 0.12,
            fill: { color: C.navySoft }, line: { color: "334155", width: 1 }
        })
        slide.addText(pad2(index + 1), {
            x: x + 0.35, y: 2.55, w: 1.5, h: 0.7, fontFace: FONT, fontSize: 30, bold: true, color: C.indigoLight
        })
        slide.addText(text, {
            x: x + 0.35, y: 3.35, w: cardWidth - 0.7, h: 2.6, valign: "top",
            fontFace: FONT, fontSize: 16, color: "E2E8F0", fit: "shrink"
        })
    })
}

function addClosing(ppt, data) {
    const slide = ppt.addSlide()
    slide.background = { color: C.indigo }
    slide.addShape(ppt.ShapeType.ellipse, {
        x: -2, y: -2.5, w: 6.5, h: 6.5, fill: { color: C.violet, transparency: 40 }, line: { type: "none" }
    })
    slide.addShape(ppt.ShapeType.ellipse, {
        x: W - 3.5, y: H - 3.2, w: 5.5, h: 5.5, fill: { color: C.navy, transparency: 70 }, line: { type: "none" }
    })
    slide.addText("Thank you", {
        x: 0, y: 2.6, w: W, h: 1.2, align: "center", fontFace: FONT, fontSize: 54, bold: true, color: C.white
    })
    slide.addText("Questions & discussion", {
        x: 0, y: 3.75, w: W, h: 0.6, align: "center", fontFace: FONT, fontSize: 20, color: "E0E7FF"
    })
    slide.addText(data.title, {
        x: 1, y: H - 0.95, w: W - 2, h: 0.4, align: "center", fontFace: FONT, fontSize: 12, color: "C7D2FE", fit: "shrink"
    })
}
