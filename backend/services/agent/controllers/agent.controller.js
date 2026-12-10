
import { chatUnavailable, deleteChatMessagesAfter, editChatMessage, saveChatMessage } from "../utils/chatService.js";
import { graph } from "../graph/graph.js";
import { getClockAnswer } from "../utils/getClockAnswer.js";

const maxScreenshotBytes = 4 * 1024 * 1024;
const screenshotPattern = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

const isScreenshot = value => {
    if (typeof value !== "string" || value.length > Math.ceil(maxScreenshotBytes / 3) * 4 + 32) return false;
    const match = screenshotPattern.exec(value);
    if (!match) return false;
    const [, format, encoded] = match;
    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length > maxScreenshotBytes || bytes.toString("base64") !== encoded) return false;

    if (format === "png") return bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    if (format === "jpeg") return bytes.subarray(0, 3).toString("hex") === "ffd8ff";
    return bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP";
};

export const agent = async (req, res) => {
    try {
        const { prompt, conversationId, agent, screenshot, editMessageId } = req.body;
        if (screenshot !== undefined && !isScreenshot(screenshot)) {
            return res.status(400).json({ message: "Attach a PNG, JPEG, or WebP image up to 4 MiB." });
        }

        const userId = req.headers["x-user-id"];
        if (!userId) return res.sendStatus(401);
        const chatOptions = { headers: { "x-user-id": userId } };

        let userMessage;
        if (editMessageId !== undefined) {
            // Editing an earlier question: update it, drop everything after it,
            // and answer it again with only the conversation before it as history.
            if (typeof editMessageId !== "string" || !/^[a-f0-9]{24}$/i.test(editMessageId) ||
                typeof prompt !== "string" || !prompt.trim()) {
                return res.status(400).json({ message: "Enter the edited message." });
            }
            await editChatMessage(conversationId, editMessageId, prompt, chatOptions);
            await deleteChatMessagesAfter(conversationId, editMessageId, chatOptions);
            userMessage = { _id: editMessageId };
        } else {
            // Save user message
            ({ data: userMessage } = await saveChatMessage({
                conversationId,
                role: "user",
                content: prompt,
                ...(screenshot ? { images: [screenshot] } : {})
            }, chatOptions));
        }

        const clockAnswer = !screenshot && (!agent || ["auto", "chat", "search"].includes(agent))
            ? getClockAnswer(prompt)
            : null;
        const result = clockAnswer ? { aiResponse: clockAnswer } : await graph.invoke({
            prompt,
            conversationId,
            agent,
            screenshot,
            userId,
            userMessageId: userMessage._id
        });

        const response = result.aiResponse || "";

        const images = Array.isArray(result.images)
            ? result.images
            : [];

        // Preserve artifact metadata and Buildora source files
        const artifacts = Array.isArray(result.artifacts)
            ? result.artifacts.map(artifact => ({
                ...artifact,

                // Avoid sending top-level Base64 content
                content: undefined,

                files: Array.isArray(artifact.files)
                    ? artifact.files.map(file => {
                        const safeFile = {
                            name: file.name,
                            url: file.url,
                            type: file.type
                        };

                        // Preserve HTML, CSS, JS and other text source files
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
                    })
                    : []
            }))
            : [];

        // Save assistant message, images and artifacts
        const { data: assistantMessage } = await saveChatMessage({
            conversationId,
            role: "assistant",
            content: response,
            images,
            artifacts
        }, chatOptions);

        // Return response and artifacts to frontend
        return res.status(200).json({
            answer: response,
            userMessageId: userMessage._id,
            assistantMessageId: assistantMessage._id,
            images,
            artifacts
        });

    } catch (error) {
        if (chatUnavailable(error)) {
            console.warn("Agent chat upstream unavailable", { status: error.response?.status, code: error.code });
            return res.set("Retry-After", "5").status(503).json({
                code: "SERVICE_UNAVAILABLE",
                message: "The chat service is starting or temporarily unavailable."
            });
        }
        if (error.response?.status === 404) {
            return res.status(404).json({ message: "Conversation not found." });
        }
        console.error("Agent controller error:", error.message);

        return res.status(500).json({
            message: "Agent error",
            error: error.message,
            details: error.response?.data || null
        });
    }
};
