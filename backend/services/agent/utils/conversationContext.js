import { getMessages } from "./getMessages.js";
import { chatUnavailable } from "./chatService.js";

// The chat history keeps only short replies such as "Your PDF is ready", so a
// generated document's outline is attached here. That lets later requests like
// "make a presentation from the previous PDF" use what the PDF actually said.
export const withDocumentOutlines = message => {
    const documents = (message.artifacts ?? []).filter(artifact => artifact?.outline);
    if (!documents.length) return message.content ?? "";
    const attached = documents.map(artifact => {
        const kind = artifact.type === "pdf" ? "PDF" : "Presentation";
        return `[${kind} attached: "${artifact.title}"]\n${artifact.outline}`;
    });
    return [message.content ?? "", ...attached].join("\n\n");
};

// The recent conversation as plain text, newest last, capped at maxChars.
export async function conversationContext(state, maxChars = 14000) {
    let history;
    try {
        history = await getMessages(state.conversationId, state.userId, state.userMessageId);
    } catch (error) {
        if (chatUnavailable(error)) throw error;
        console.warn("Could not load conversation history for document generation", error.message);
        return "";
    }

    const turns = [];
    let length = 0;
    for (const message of [...history].reverse()) {
        const turn = `${message.role === "user" ? "User" : "Assistant"}: ${withDocumentOutlines(message)}`;
        if (length + turn.length > maxChars) {
            if (!turns.length) turns.push(turn.slice(-maxChars));
            break;
        }
        turns.push(turn);
        length += turn.length;
    }
    return turns.reverse().join("\n\n");
}

// Model replies sometimes wrap JSON in code fences or add a sentence around it.
export function parseModelJson(response) {
    const raw = typeof response?.content === "string"
        ? response.content
        : Array.isArray(response?.content)
            ? response.content.map(item => item.text || "").join("")
            : String(response ?? "");
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("The model did not return JSON.");
    return JSON.parse(raw.slice(start, end + 1));
}

export const asText = value => typeof value === "string"
    ? value.trim()
    : value && typeof value === "object"
        ? String(value.text ?? value.point ?? value.title ?? "").trim()
        : "";
