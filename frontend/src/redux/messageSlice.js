import { createSlice } from "@reduxjs/toolkit";

const messageSlice = createSlice({
    name: "message",
    initialState: {
        messages: [],
        artifacts:[],
        pendingConversationId: null,
   
    },
    reducers: {
        setMessages: (state, action) => {
            state.messages= action.payload;
        },
        addMessage: (state, action) => {
            state.messages.push(action.payload)
        },
        setPendingConversation: (state, action) => {
            state.pendingConversationId = action.payload;
        },
        finishTurn: (state, action) => {
            const { temporaryId, userMessage, assistantMessage } = action.payload;
            const index = state.messages.findIndex(message => message._id === temporaryId);
            const alreadyLoaded = state.messages.some(message => message._id === userMessage._id);
            if (index !== -1) {
                if (alreadyLoaded) state.messages.splice(index, 1);
                else state.messages[index] = userMessage;
            } else if (!alreadyLoaded) {
                state.messages.push(userMessage);
            }
            if (!state.messages.some(message => message._id === assistantMessage._id)) {
                state.messages.push(assistantMessage);
            }
        },
        updateMessage: (state, action) => {
            const { id, content } = action.payload;
            const message = state.messages.find(item => item._id === id);
            if (message) message.content = content;
        },
        removeMessage: (state, action) => {
            const removed = state.messages.find(message => message._id === action.payload);
            state.messages = state.messages.filter(message => message._id !== action.payload);
            if (removed?.artifacts?.length) {
                const remaining = state.messages.flatMap(message => message.artifacts ?? []);
                state.artifacts = state.artifacts.filter(artifact =>
                    remaining.some(item => JSON.stringify(item) === JSON.stringify(artifact))
                );
            }
        },
        // Keeps messages up to and including the given one.
        truncateAfter: (state, action) => {
            const index = state.messages.findIndex(message => message._id === action.payload);
            if (index !== -1) state.messages = state.messages.slice(0, index + 1);
        },
        setArtifacts: (state, action) => {
            state.artifacts=action.payload
        },

       
    }
});

export const { setMessages, addMessage, setArtifacts, setPendingConversation, finishTurn, updateMessage, removeMessage, truncateAfter } =messageSlice.actions;

export default messageSlice.reducer;