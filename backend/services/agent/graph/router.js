import { getModel } from "../config/llmModels.js"
export const router = async (state) => {
    if (state.screenshot) return { agent: "chat" }

    if (state.agent && state.agent !== "auto") {

        return {
            ...state,
            agent: state.agent
        }

    }




    const llm = await getModel("router")
    const prompt = `You are an agent router.

Available agents:
- chat
- search
- coding
- pdf
- ppt
- vision

Rules:

chat:
General conversation,
explanations,
learning,
questions.

search:
Current events,
latest information,
news,
recent developments,
internet lookup.

coding:
Generate code,
debug code,
build projects,
architecture,
API design.

pdf:
Create a PDF, report or document file,
including one based on earlier content
(e.g. "turn the previous slides into a PDF").

ppt:
Create a presentation, slides, slide deck or PPT/PPTX file,
including one based on earlier content
(e.g. "make a ppt according to the previous pdf").
The file type the user asks to CREATE decides between pdf and ppt.

vision:
 Generate image,
 create image

Return ONLY one word:

chat
search
coding
pdf
ppt
vision

User Query:
${state.prompt}
`;

    const response = await llm.invoke(prompt);


    // Accept answers like "ppt." or "Agent: pdf"; anything unrecognised goes to chat.
    const answer = String(response.content ?? "").toLowerCase()
    const agent = ["coding", "search", "vision", "pdf", "ppt", "chat"].find(name => new RegExp(`\\b${name}\\b`).test(answer)) || "chat"
    return {
        ...state,
        agent
    };
};
