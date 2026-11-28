import api from "../../utils/axios"
import { readWithRetry } from "./apiAvailability"

export async function getConversations() {
    const { data } = await readWithRetry(signal => api.get("/api/chat/get-conversations", { signal }))
    return data
}
