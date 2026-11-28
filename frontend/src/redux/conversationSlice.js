import { createSlice } from "@reduxjs/toolkit";

const conversationSlice = createSlice({
    name: "conversation",
    initialState: {
        conversations: [],
        selectedConversation: null
    },
    reducers: {
        setConversations: (state, action) => {
            state.conversations = action.payload;
        },
        addConversation: (state, action) => {
            state.conversations.unshift(action.payload);
        },
        removeConversation: (state, action) => {
            const id = action.payload
            state.conversations = state.conversations.filter(conversation => conversation._id !== id)
            if (state.selectedConversation?._id === id) state.selectedConversation = null
        },
        setSelectedConversation: (state, action) => {
            state.selectedConversation = action.payload
        },
        setConvTitle: (state, action) => {
            const { title, conversationId } = action.payload
            state.conversations = state.conversations.map((conv) => (
                conv._id == conversationId ? (
                    { ...conv, title }
                ) : conv
            ))

            if (state.selectedConversation?._id == conversationId) {
                state.selectedConversation = { ...state.selectedConversation, title }
            }
        }
    }
});

export const { setConversations, addConversation, setSelectedConversation, setConvTitle, removeConversation } = conversationSlice.actions;

export default conversationSlice.reducer;