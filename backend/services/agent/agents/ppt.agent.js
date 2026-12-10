import { getModel } from "../config/llmModels.js";
import { generatePpt } from "../utils/generatePpt.js";
import { saveGeneratedFile } from "../utils/fileStore.js";
import { asText, conversationContext, parseModelJson } from "../utils/conversationContext.js";
import { chatUnavailable } from "../utils/chatService.js";

const PPTX_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const layouts = new Set(["bullets", "cards", "highlight"]);

const normalize = data => {
    const slides = (Array.isArray(data?.slides) ? data.slides : [])
        .map(slide => ({
            title: asText(slide?.title),
            layout: layouts.has(slide?.layout) ? slide.layout : "bullets",
            highlight: asText(slide?.highlight),
            points: (Array.isArray(slide?.points) ? slide.points : []).map(asText).filter(Boolean).slice(0, 6),
            notes: asText(slide?.notes)
        }))
        .filter(slide => slide.title && (slide.points.length || slide.highlight))
        .slice(0, 10);
    const title = asText(data?.title);
    if (!title || !slides.length) throw new Error("The model returned an empty presentation.");
    return {
        title,
        subtitle: asText(data?.subtitle),
        slides,
        takeaways: (Array.isArray(data?.takeaways) ? data.takeaways : []).map(asText).filter(Boolean).slice(0, 4)
    };
};

const deckOutline = data => [
    `Title: ${data.title}`,
    data.subtitle && `Subtitle: ${data.subtitle}`,
    ...data.slides.map((slide, index) => [
        `Slide ${index + 1}: ${slide.title}`,
        slide.highlight && `   Key message: ${slide.highlight}`,
        ...slide.points.map(point => `   - ${point}`)
    ].filter(Boolean).join("\n")),
    data.takeaways.length && `Key takeaways:\n${data.takeaways.map(item => `   - ${item}`).join("\n")}`
].filter(Boolean).join("\n");

export const pptAgent = async (state) => {
    try {
        const [llm, context] = await Promise.all([getModel("ppt"), conversationContext(state)]);

        const prompt = `You are a senior presentation designer and subject-matter expert. Plan a polished, professional slide deck.

Return ONLY valid JSON (no markdown, no code fences, no commentary) in this shape:
{
  "title": "Deck title (max 8 words)",
  "subtitle": "One-line subtitle",
  "slides": [
    {
      "title": "Slide title (max 7 words)",
      "layout": "bullets" | "cards" | "highlight",
      "highlight": "For the highlight layout only: one striking key message or statistic (max 20 words)",
      "points": ["..."],
      "notes": "2-3 sentences of speaker notes"
    }
  ],
  "takeaways": ["3 or 4 key takeaways, max 18 words each"]
}

Rules:
- 6 to 8 content slides that tell a clear story: context, main ideas, evidence or examples, and what to do next.
- Mix layouts: use "cards" for 3-4 parallel ideas, each point written as "Short heading: one-sentence detail"; use "highlight" once or twice for a key message, with 2-4 supporting points; use "bullets" (3-5 points) otherwise.
- Points are specific and informative (facts, figures, examples), max 22 words each. No filler.
- Write in the same language as the request.
- If the request refers to earlier content in the conversation (for example "according to the previous PDF", "that document", "the above"), build the deck from that content: keep its facts, sections and conclusions, and do not invent a different topic.

${context ? `Conversation so far:\n"""\n${context}\n"""\n` : ""}
Request:
${state.prompt}`;

        const data = normalize(parseModelJson(await llm.invoke(prompt)));
        const ppt = await generatePpt(data);
        const buffer = await ppt.write({ outputType: "nodebuffer" });
        const file = await saveGeneratedFile({
            buffer, extension: "pptx", type: PPTX_TYPE, title: data.title, userId: state.userId
        });

        const slideList = data.slides.map((slide, index) => `${index + 1}. ${slide.title}`).join("\n");
        return {
            ...state,
            aiResponse: `Your presentation **${data.title}** is ready: ${data.slides.length + 2 + (data.slides.length >= 3 ? 1 : 0) + (data.takeaways.length ? 1 : 0)} slides with speaker notes.\n\n**Slides**\n\n${slideList}`,
            artifacts: [{
                title: data.title,
                name: file.downloadName,
                type: PPTX_TYPE,
                url: file.url,
                outline: deckOutline(data)
            }]
        };
    } catch (error) {
        if (chatUnavailable(error)) throw error;
        console.error("PPT Agent Error:", error.message);
        return {
            ...state,
            aiResponse: "Sorry, I couldn't generate the presentation this time. Please try again.",
            artifacts: []
        };
    }
};
