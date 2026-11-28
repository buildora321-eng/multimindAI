import api from "../../utils/axios"

export async function createConversation() {
    const { data } = await api.post("/api/chat/create-conversation")
    return data
}
