import { readChatMessages } from "./chatService.js";

export const getMessages = async (conversationId, userId, userMessageId) => {
    const { data } = await readChatMessages(conversationId, {
        headers: { "x-user-id": userId },
        params: { history: "1", beforeMessage: userMessageId }
    });
    return data;
};
