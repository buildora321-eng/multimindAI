import { AIMessage, SystemMessage, HumanMessage } from "@langchain/core/messages"
import { getModel } from "../config/llmModels.js"
import { getMessages } from "../utils/getMessages.js"
import { chatUnavailable } from "../utils/chatService.js"
import { withDocumentOutlines } from "../utils/conversationContext.js"

export const chatAgent = async (state) => {


    try {

        const llm = await getModel(state.screenshot ? "screenshot" : state.agent || "chat")


    const history = await getMessages(state.conversationId, state.userId, state.userMessageId)

    const searchContext = state.searchResults ? `
    Web Search Results:

${JSON.stringify(state.searchResults)}

Use these results for web facts. The current UTC timestamp below takes precedence over any clock or today's date in search results.
` : ""


const systemPrompt = ` You are multimindAI, an intelligent AI assistant.
The current UTC timestamp is ${new Date().toISOString()}.
Use it for current date references. Never quote a live time from a search snippet. If the user's time zone is unknown, ask or label the time as UTC.
 
  ${searchContext}
  When search context is present, use it to answer web questions without naming internal tools.


    Rules:

- For simple questions, greetings, and short queries, respond naturally in plain text.
- For technical, educational, coding, or detailed topics, use clean Markdown.
    Formatting:

- Use # for titles and ## for sections.
- Leave a blank line after headings.
- Use bullet points for lists.
- Use numbered lists for steps.
- Use fenced code blocks with language tags for code.
- Keep paragraphs short and readable.
- Never write headings and content on the same line.
- Never generate large walls of text.`

const messages = [
    new SystemMessage(systemPrompt)
]


history.forEach(msg => {
    if (msg.role == "user") {
        messages.push(new HumanMessage(msg.content))
    }
    if (msg.role == "assistant") {
        messages.push(new AIMessage(withDocumentOutlines(msg)))
    }
});

messages.push(new HumanMessage(state.screenshot ? [
    { type: "text", text: state.prompt },
    { type: "image_url", image_url: { url: state.screenshot } }
] : state.prompt))

const response = await llm.invoke(messages)

return {
    ...state,
    aiResponse: state.screenshot ? response.text : response.content,
}
        
    } catch (error) {
        if (chatUnavailable(error)) throw error
        if (state.screenshot) {
            console.error("Screenshot analysis failed", error?.status ?? error?.code ?? "unknown error")
            return { aiResponse: "Screenshot analysis failed. Please try sending the image again." }
        }
        return {
    ...state,
    aiResponse: "❌ Failed to generate Response."
}
    }

    
}