import { getModel } from "../config/llmModels.js";
import { generatePdf } from "../utils/generatePdf.js";
import { saveGeneratedFile } from "../utils/fileStore.js";
import { asText, conversationContext, parseModelJson } from "../utils/conversationContext.js";
import { chatUnavailable } from "../utils/chatService.js";

const normalize = data => {
    const sections = (Array.isArray(data?.sections) ? data.sections : [])
        .map(section => ({
            heading: asText(section?.heading),
            body: asText(section?.body),
            points: (Array.isArray(section?.points) ? section.points : []).map(asText).filter(Boolean).slice(0, 8)
        }))
        .filter(section => section.heading && (section.body || section.points.length));
    const title = asText(data?.title);
    if (!title || !sections.length) throw new Error("The model returned an empty document.");
    return {
        title,
        subtitle: asText(data?.subtitle),
        summary: asText(data?.summary),
        sections,
        conclusion: asText(data?.conclusion)
    };
};

export const documentOutline = data => [
    `Title: ${data.title}`,
    data.subtitle && `Subtitle: ${data.subtitle}`,
    data.summary && `Summary: ${data.summary}`,
    ...data.sections.map((section, index) => [
        `${index + 1}. ${section.heading}`,
        section.body && `   ${section.body}`,
        ...section.points.map(point => `   - ${point}`)
    ].filter(Boolean).join("\n")),
    data.conclusion && `Conclusion: ${data.conclusion}`
].filter(Boolean).join("\n");

export const pdfAgent = async (state) => {
    try {
        const [llm, context] = await Promise.all([getModel("pdf"), conversationContext(state)]);

        const prompt = `You are an expert report writer. Write a professional, well-researched document.

Return ONLY valid JSON (no markdown, no code fences, no commentary) in this shape:
{
  "title": "Clear document title",
  "subtitle": "One-line description",
  "summary": "2-3 sentence executive summary",
  "sections": [
    { "heading": "Section heading", "body": "1-2 sentence introduction to the section", "points": ["Specific, informative point", "..."] }
  ],
  "conclusion": "2-3 sentence conclusion"
}

Rules:
- 5 to 7 sections, each with 3 to 5 points.
- Points are complete, specific statements (facts, figures, examples), at most 30 words each.
- Write in the same language as the request.
- If the request refers to earlier content in the conversation (for example "the previous presentation", "that PDF", "the above"), base the document on that content, keeping its facts and structure, and expand it.

${context ? `Conversation so far:\n"""\n${context}\n"""\n` : ""}
Request:
${state.prompt}`;

        const data = normalize(parseModelJson(await llm.invoke(prompt)));
        const buffer = await generatePdf(data);
        const file = await saveGeneratedFile({
            buffer, extension: "pdf", type: "application/pdf", title: data.title, userId: state.userId
        });

        const sectionList = data.sections.map((section, index) => `${index + 1}. ${section.heading}`).join("\n");
        return {
            ...state,
            aiResponse: `Your PDF **${data.title}** is ready.\n\n${data.summary || ""}\n\n**What's inside**\n\n${sectionList}`.replace(/\n{3,}/g, "\n\n"),
            artifacts: [{
                title: data.title,
                type: "pdf",
                outline: documentOutline(data),
                files: [{ name: file.downloadName, url: file.url, type: "application/pdf" }]
            }]
        };
    } catch (error) {
        if (chatUnavailable(error)) throw error;
        console.error("PDF Agent Error:", error.message);
        return {
            ...state,
            aiResponse: "Sorry, I couldn't generate the PDF this time. Please try again.",
            artifacts: []
        };
    }
};
