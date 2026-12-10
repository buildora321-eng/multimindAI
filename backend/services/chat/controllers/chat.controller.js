
import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import { isObjectIdOrHexString } from "mongoose";

const ownedConversation = (req, id) => ({
    _id: id,
    userId: req.headers["x-user-id"],
    deletedAt: null
});

const conversationExists = (req, id) =>
    Boolean(req.headers["x-user-id"]) && isObjectIdOrHexString(id) &&
    Conversation.exists(ownedConversation(req, id));

const conversationNotFound = res => res.status(404).json({ message: "Conversation not found." });

export const createConversation = async (req, res) => {
    try {
        const userId = req.headers["x-user-id"];

        if (!userId) return res.sendStatus(401);

        const conversation = await Conversation.create({
            userId: userId
        });

        return res.status(200).json(conversation);

    } catch (error) {
        console.error("Create Conversation Error:", error);

        return res.status(500).json({
            message: `create conversation error ${error.message}`
        });
    }
};

export const getConversations = async (req, res) => {
    try {
        const userId = req.headers["x-user-id"];

        if (!userId) return res.sendStatus(401);

        const conversations = await Conversation.find({
            userId,
            deletedAt: null
        }).sort({
            updatedAt: -1
        });

        return res.status(200).json(conversations);

    } catch (error) {
        console.error("Get Conversations Error:", error);

        return res.status(500).json({
            message: `get conversation error ${error.message}`
        });
    }
};

export const updateConversation = async (req, res) => {
    try {
        const { id, title } = req.body;

        if (!req.headers["x-user-id"] || !isObjectIdOrHexString(id)) return conversationNotFound(res);

        const conversation = await Conversation.findOneAndUpdate(
            ownedConversation(req, id),
            { title },
            { new: true }
        );

        if (!conversation) {
            return res.status(404).json({
                message: "Conversation not found"
            });
        }

        return res.status(200).json(conversation);

    } catch (error) {
        console.error("Update Conversation Error:", error);

        return res.status(500).json({
            message: `update conversation error ${error.message}`
        });
    }
};

export const saveMessage = async (req, res) => {
    try {
        const {
            conversationId,
            role,
            content,
            images,
            artifacts
        } = req.body;

        if (!await conversationExists(req, conversationId)) return conversationNotFound(res);

        // Prepare artifacts for MongoDB.
        // Preserve Buildora source files, but remove Base64 binary data.
        const safeArtifacts = Array.isArray(artifacts)
            ? artifacts.map(artifact => {
                const safeArtifact = {
                    ...artifact,

                    // Remove top-level Base64 content.
                    content: undefined,
                    outline: typeof artifact.outline === "string" ? artifact.outline.slice(0, 20000) : undefined
                };

                if (Array.isArray(artifact.files)) {
                    safeArtifact.files = artifact.files.map(file => {
                        const safeFile = {
                            name: file.name,
                            url: file.url,
                            type: file.type
                        };

                        // Preserve Buildora HTML, CSS and JS content.
                        // Binary files should use their generated file URL.
                        const isTextFile =
                            typeof file.content === "string" &&
                            (
                                /\.(html?|css|js|jsx|tsx|json|md|txt|xml)$/i.test(file.name || "") ||
                                /^text\//i.test(file.type || "")
                            );

                        if (isTextFile) {
                            safeFile.content = file.content;
                        }

                        return safeFile;
                    });
                }

                return safeArtifact;
            })
            : [];

        const message = await Message.create({
            conversationId,
            content,
            role,
            images: Array.isArray(images) ? images : [],
            artifacts: safeArtifacts
        });

        // Update conversation timestamp
        const updated = await Conversation.updateOne(ownedConversation(req, conversationId), {
            updatedAt: new Date()
        });
        if (updated.matchedCount === 0) {
            await Message.deleteOne({ _id: message._id });
            return conversationNotFound(res);
        }

        return res.status(200).json(message);

    } catch (error) {
        console.error("Save Message Error:", error);

        return res.status(500).json({
            message: `save message error ${error.message}`
        });
    }
};

export const editMessage = async (req, res) => {
    const { conversationId, messageId } = req.params;
    const { content } = req.body ?? {};
    if (typeof content !== "string" || !content.trim() || Buffer.byteLength(content) > 90 * 1024) {
        return res.status(400).json({ message: "Enter a message of up to 90 KiB." });
    }

    if (!await conversationExists(req, conversationId) || !isObjectIdOrHexString(messageId)) {
        return res.sendStatus(404);
    }
    const message = await Message.findOneAndUpdate(
        { _id: messageId, conversationId },
        { content: content.trim() },
        { returnDocument: "after", runValidators: true }
    ).select("content");
    if (!message) return res.sendStatus(404);
    return res.json(message);
};

export const deleteMessage = async (req, res) => {
    const { conversationId, messageId } = req.params;
    if (!await conversationExists(req, conversationId) || !isObjectIdOrHexString(messageId)) {
        return res.sendStatus(404);
    }
    await Message.deleteOne({ _id: messageId, conversationId });
    return res.sendStatus(204);
};

// Removes every message after the given one, so an edited question can be
// answered again from that point.
export const deleteMessagesAfter = async (req, res) => {
    const { conversationId, messageId } = req.params;
    if (!await conversationExists(req, conversationId) || !isObjectIdOrHexString(messageId)) {
        return res.sendStatus(404);
    }
    const message = await Message.findOne({ _id: messageId, conversationId }).select("createdAt").lean();
    if (!message) return res.sendStatus(404);
    const { deletedCount } = await Message.deleteMany({
        conversationId,
        $or: [
            { createdAt: { $gt: message.createdAt } },
            { createdAt: message.createdAt, _id: { $gt: message._id } }
        ]
    });
    return res.json({ deleted: deletedCount });
};

export const deleteConversation = async (req, res) => {
    const { conversationId } = req.params;
    const userId = req.headers["x-user-id"];
    if (!userId || !isObjectIdOrHexString(conversationId)) return conversationNotFound(res);

    // Mark the conversation first so an in-flight agent response cannot revive it.
    const conversation = await Conversation.findOneAndUpdate(
        { _id: conversationId, userId },
        { $set: { deletedAt: new Date() }, $unset: { title: "" } }
    );
    if (!conversation) return conversationNotFound(res);
    await Message.deleteMany({ conversationId });
    return res.sendStatus(204);
};

export const getMessage = async (req, res) => {
    try {
        const { conversationId } = req.params;
        if (!await conversationExists(req, conversationId)) return conversationNotFound(res);

        const { beforeMessage } = req.query;
        if (req.query.history === "1") {
            if (!isObjectIdOrHexString(beforeMessage)) return res.sendStatus(400);
            const messages = await Message.find({
                conversationId,
                _id: { $ne: beforeMessage }
            }).select("role content artifacts.type artifacts.title artifacts.outline").sort({ createdAt: -1, _id: -1 }).limit(20).lean();
            return res.status(200).json(messages.reverse());
        }

        const messages = await Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 });

        return res.status(200).json(messages);

    } catch (error) {
        console.error("Get Messages Error:", error);

        return res.status(500).json({
            message: `get messages error ${error.message}`
        });
    }
};
