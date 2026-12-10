import axios from "axios";
import { serviceUrl } from "../../../shared/serviceRuntime.js";

const timeout = 75_000;
const retryableStatuses = new Set([502, 503, 504]);
const retryableCodes = new Set(["EAI_AGAIN", "ENOTFOUND", "UPSTREAM_UNAVAILABLE", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ECONNABORTED", "ERR_CANCELED"]);
const baseUrl = () => serviceUrl("CHAT_SERVICE");
const options = (signal = AbortSignal.timeout(timeout)) => ({ timeout, signal });
const unavailable = () => Object.assign(new Error("Chat upstream unavailable"), { code: "UPSTREAM_UNAVAILABLE" });

export async function saveChatMessage(message, config) {
    // Message writes are never replayed.
    const result = await axios.post(`${baseUrl()}/save-message`, message, { ...config, ...options(), maxRedirects: 0 });
    if (!result.data?._id) throw unavailable();
    return result;
}

export async function editChatMessage(conversationId, messageId, content, config) {
    return axios.patch(`${baseUrl()}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
        { content }, { ...config, ...options(), maxRedirects: 0 });
}

export async function deleteChatMessagesAfter(conversationId, messageId, config) {
    return axios.delete(`${baseUrl()}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/after`,
        { ...config, ...options(), maxRedirects: 0 });
}

export async function readChatMessages(conversationId, config) {
    const signal = AbortSignal.timeout(90_000);
    for (let attempt = 0; ; attempt++) {
        try {
            const result = await axios.get(`${baseUrl()}/get-messages/${encodeURIComponent(conversationId)}`, { ...config, ...options(signal) });
            if (!Array.isArray(result.data)) throw unavailable();
            return result;
        } catch (error) {
            const transient = retryableStatuses.has(error.response?.status) || retryableCodes.has(error.code);
            if (!transient || attempt >= 2 || signal.aborted) throw error;
            await new Promise(resolve => setTimeout(resolve, 250 * (2 ** attempt)));
        }
    }
}

export function chatUnavailable(error) {
    return retryableStatuses.has(error.response?.status) || error.response?.status === 429 ||
        error.response?.headers?.["content-type"]?.startsWith("text/html") ||
        retryableCodes.has(error.code);
}
