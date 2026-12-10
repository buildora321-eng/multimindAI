import express from "express"
import { createConversation, deleteConversation, deleteMessage, deleteMessagesAfter, editMessage, getConversations, getMessage, saveMessage, updateConversation } from "../controllers/chat.controller.js"

const router=express.Router()

router.post("/create-conversation",createConversation)
router.get("/create-conversation", (req, res, next) => {
    res.set("Cache-Control", "no-store")
    next()
}, createConversation)
router.get("/get-conversations",getConversations)
router.post("/update-conversation",updateConversation)
router.post("/save-message",saveMessage)
router.get("/get-messages/:conversationId",getMessage)
router.patch("/conversations/:conversationId/messages/:messageId", editMessage)
router.delete("/conversations/:conversationId/messages/:messageId", deleteMessage)
router.delete("/conversations/:conversationId/messages/:messageId/after", deleteMessagesAfter)
router.delete("/conversations/:conversationId", deleteConversation)
export default router;