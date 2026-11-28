import axios from "axios"

export const getMessages = async (conversationId, userId, userMessageId) => {
    const { data } = await axios.get(`${process.env.CHAT_SERVICE}/get-messages/${conversationId}`, {
        headers: { "x-user-id": userId },
        params: { history: "1", beforeMessage: userMessageId }
    })
    return data
}