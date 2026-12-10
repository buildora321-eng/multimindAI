
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import sendMessage from '../features/sendMessage'
import getMessages from '../features/getMessages'
import { isTemporarilyUnavailable } from '../features/apiAvailability'
import { createConversation } from '../features/createConversation.js'
import {
    Paperclip,
    FolderOpen,
    X,
    Mic,
    Send,
    Zap,
    MessageSquare,
    Code2,
    FileText,
    Presentation,
    ImageIcon,
    Search,
    PanelsTopLeft
} from 'lucide-react'
import {
    addMessage,
    finishTurn,
    removeMessage,
    setArtifacts,
    setPendingConversation
} from '../redux/messageSlice'
import { updateConversation } from '../features/updateConversation'
import { openBuildora } from '../features/openBuildora'
import {
    setConvTitle,
    addConversation,
    setSelectedConversation
} from '../redux/conversationSlice'

const attachmentLimit = 16 * 1024
const maxAttachments = 20
const screenshotLimit = 4 * 1024 * 1024
const screenshotTypes = new Set(["image/png", "image/jpeg", "image/webp"])

const readScreenshot = file => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
})
const textExtensions = /\.(txt|md|csv|tsv|json|jsonl|xml|ya?ml|html?|css|scss|[cm]?js|jsx|tsx?|py|java|c|h|cpp|hpp|cs|go|rs|rb|php|sql|sh|ps1|toml|ini|log|svg)$/i

function ChatInput() {
    const [value, setValue] = useState('')
    const [selectedAgent, setSelectedAgent] = useState("Auto")
    const [isSending, setIsSending] = useState(false)
    const sending = useRef(false)
    const [sendError, setSendError] = useState("")

    const [attachments, setAttachments] = useState([])
    const [isReading, setIsReading] = useState(false)
    const [attachmentNotice, setAttachmentNotice] = useState("")
    const [isListening, setIsListening] = useState(false)
    const [voiceError, setVoiceError] = useState("")
    const textarea = useRef(null)
    const fileInput = useRef(null)
    const folderInput = useRef(null)
    const recognition = useRef(null)

    useEffect(() => () => {
        const speech = recognition.current
        recognition.current = null
        speech?.abort()
    }, [])

    const addAttachments = async event => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ""
        if (files.length === 0) return

        setIsReading(true)
        setAttachmentNotice("")
        const next = [...attachments]
        let remaining = attachmentLimit - next.reduce((sum, file) => sum + (file.image ? 0 : file.size), 0)
        let skipped = 0
        try {
            for (const file of files) {
                const path = file.webkitRelativePath || file.name
                if (next.some(item => item.path === path)) continue
                if (screenshotTypes.has(file.type)) {
                    if (file.size === 0 || file.size > screenshotLimit || next.some(item => item.image)) {
                        skipped++
                        continue
                    }
                    try {
                        next.push({ path, image: await readScreenshot(file) })
                    } catch {
                        skipped++
                    }
                    continue
                }
                if (next.filter(item => !item.image).length >= maxAttachments || file.size > remaining ||
                    !(file.type.startsWith("text/") || textExtensions.test(file.name))) {
                    skipped++
                    continue
                }
                try {
                    const content = await file.text()
                    if (content.includes("\u0000") || content.includes("\uFFFD")) {
                        skipped++
                        continue
                    }
                    next.push({ path, content, size: file.size })
                    remaining -= file.size
                } catch {
                    skipped++
                }
            }
            setAttachments(next)
            if (skipped) setAttachmentNotice(`${skipped} skipped. Choose one PNG, JPEG, or WebP image up to 4 MiB and up to 20 text files totaling 16 KiB.`)
        } finally {
            setIsReading(false)
        }
    }

    const toggleDictation = () => {
        if (recognition.current) {
            recognition.current.stop()
            return
        }
        setVoiceError("")
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
        if (!SpeechRecognition) {
            setVoiceError("Voice dictation is unavailable in this browser.")
            return
        }

        const speech = new SpeechRecognition()
        speech.lang = navigator.language
        speech.continuous = true
        speech.onresult = event => {
            if (recognition.current !== speech) return
            const phrases = []
            for (let index = event.resultIndex; index < event.results.length; index++) {
                if (event.results[index].isFinal) phrases.push(event.results[index][0].transcript.trim())
            }
            if (phrases.length) setValue(current => [current.trimEnd(), ...phrases].filter(Boolean).join(" "))
        }
        speech.onerror = event => {
            if (recognition.current !== speech) return
            const errors = {
                "not-allowed": "Allow microphone access to use voice dictation.",
                "audio-capture": "No microphone is available.",
                "no-speech": "No speech detected. Try again."
            }
            setVoiceError(errors[event.error] || "Voice dictation ended. Try again.")
        }
        speech.onend = () => {
            if (recognition.current !== speech) return
            recognition.current = null
            setIsListening(false)
            textarea.current?.focus({ preventScroll: true })
        }
        try {
            recognition.current = speech
            speech.start()
            setIsListening(true)
        } catch {
            recognition.current = null
            setVoiceError("Voice dictation could not start. Check microphone access and try again.")
        }
    }

    const { selectedConversation } = useSelector(
        state => state.conversation
    )
    const isSignedIn = useSelector(state => Boolean(state.user.userData))

    const store = useStore()
    const dispatch = useDispatch()

    // Combine artifacts without adding duplicates
    const mergeArtifacts = (...groups) => {
        const uniqueArtifacts = new Map()

        groups.flat().forEach((artifact, index) => {
            if (!artifact) return

            const fileUrl =
                artifact.url ||
                artifact.files?.[0]?.url ||
                ''

            const fileName =
                artifact.name ||
                artifact.files?.[0]?.name ||
                ''

            const key = fileUrl
                ? `url:${fileUrl}`
                : fileName
                    ? `file:${fileName}`
                    : `artifact:${artifact.type || ''}:${artifact.title || ''}:${index}`

            uniqueArtifacts.set(key, artifact)
        })

        return Array.from(uniqueArtifacts.values())
    }

    const handleSendMessage = async () => {
        const draft = value.trim()
        if ((!draft && attachments.length === 0) || sending.current || isReading || isListening) return

        const screenshot = attachments.find(file => file.image)?.image
        const textFiles = attachments.filter(file => !file.image)
        const question = draft || (screenshot ? "Describe the attached screenshot." : "Review the attached files.")
        const prompt = textFiles.length
            ? `${question}\n\nAttached files (reference material):\n${JSON.stringify(textFiles.map(({ path, content }) => ({ path, content })), null, 2)}`
            : question

        sending.current = true
        setSendError("")
        textarea.current?.focus({ preventScroll: true })
        setIsSending(true)
        setValue("")

        const temporaryId = "pending-user-message"
        let conversation = selectedConversation
        const isCurrentConversation = () =>
            store.getState().conversation.selectedConversation?._id === conversation?._id

        try {
            // Create a conversation if none is selected
            if (!conversation) {
                const conv = await createConversation()

                if (!conv?._id) {
                    throw new Error("Conversation was not confirmed")
                }

                const canSelectNewConversation = isCurrentConversation()
                conversation = conv
                dispatch(addConversation(conv))
                if (canSelectNewConversation) {
                    dispatch(setSelectedConversation(conv))
                }
            }

            dispatch(setPendingConversation(conversation._id))

            // Update the title for a new conversation
            if (conversation.title === "New Chat") {
                await updateConversation({
                    id: conversation._id,
                    title: draft || attachments[0].path
                })

                dispatch(setConvTitle({
                    conversationId: conversation._id,
                    title: draft || attachments[0].path
                }))
            }

            const payload = {
                prompt,
                conversationId: conversation._id,
                agent: selectedAgent.toLowerCase(),
                ...(screenshot ? { screenshot } : {})
            }

            const userMessage = {
                _id: temporaryId,
                pending: true,
                role: "user",
                content: prompt,
                images: screenshot ? [screenshot] : []
            }

            if (isCurrentConversation()) dispatch(addMessage(userMessage))

            // Do NOT clear artifacts here.
            // Existing artifacts remain available while the agent works.
            setAttachments([])
            setAttachmentNotice("")

            const data = await sendMessage(payload)
            if (!isCurrentConversation()) return

            if (!data?.assistantMessageId) throw new Error("The agent did not confirm the reply")

            const generatedArtifacts = Array.isArray(data.artifacts) ? data.artifacts : []
            dispatch(finishTurn({
                temporaryId,
                userMessage: { ...userMessage, _id: data.userMessageId, pending: false },
                assistantMessage: {
                    _id: data.assistantMessageId,
                    role: "assistant",
                    content: data.answer || data.message || "",
                    images: data.images || [],
                    artifacts: generatedArtifacts
                }
            }))
            dispatch(setArtifacts(mergeArtifacts(store.getState().message.artifacts, generatedArtifacts)))

        } catch (error) {
            const unavailable = isTemporarilyUnavailable(error)
            if (!conversation?._id) {
                setValue(current => current || draft)
                setSendError(unavailable
                    ? "The chat service is starting or unavailable. Refresh your conversation list before trying again."
                    : "Couldn\u2019t confirm the new conversation. Refresh your conversation list and try again.")
            }

            if (conversation?._id && isCurrentConversation()) {
                const savedMessages = await getMessages(conversation._id).catch(() => [])
                if (isCurrentConversation()) {
                    dispatch(removeMessage(temporaryId))
                    const displayed = new Set(store.getState().message.messages.map(message => message._id))
                    for (const message of savedMessages) {
                        if (!displayed.has(message._id)) dispatch(addMessage(message))
                    }
                    dispatch(addMessage({
                        role: "assistant",
                        content: unavailable
                            ? "The service is starting or unavailable. Check the conversation before resending, since your message may already have been saved."
                            : "Sorry, something went wrong. Please try again."
                    }))
                }
            }
        } finally {
            dispatch(setPendingConversation(null))
            sending.current = false
            setIsSending(false)
        }
    }

    const agents = [
        { id: "auto", icon: Zap, label: "Auto" },
        { id: "chat", icon: MessageSquare, label: "chat" },
        { id: "coding", icon: Code2, label: "Coding" },
        { id: "pdf", icon: FileText, label: "PDF" },
        { id: "ppt", icon: Presentation, label: "PPT" },
        { id: "vision", icon: ImageIcon, label: "vision" },
        { id: "search", icon: Search, label: "Search" }
    ]

    return (
        <div className='w-full shrink-0 px-2 sm:px-3 md:px-5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:py-4 border-t border-white/[0.06] bg-[#0d0f14]'>
            <div className='flex flex-col gap-2 bg-white/[0.03] border border-white/[0.07] rounded-2xl px-4 pt-3.5 pb-3'>

                <div className='flex gap-2 overflow-x-auto pb-1 md:flex-wrap'>
                    {agents.map((agent) => {
                        const isActive = selectedAgent === agent.label
                        const Icon = agent.icon

                        return (
                            <button
                                type="button"
                                aria-pressed={isActive}
                                key={agent.id}
                                onClick={() => setSelectedAgent(agent.label)}
                                className={`
                                    flex-shrink-0
                                    cursor-pointer
                                    inline-flex
                                    items-center
                                    gap-1.5
                                    px-3
                                    py-2
                                    rounded-full
                                    text-xs
                                    font-medium
                                    border
                                    transition-all
                                    ${isActive
                                        ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-[0_1px_8px_rgba(99,102,241,.35)]"
                                        : "bg-white/[0.03] text-slate-400 border-white/[0.06] hover:bg-white/[0.07]"}
                                `}
                            >
                                <Icon
                                    size={14}
                                    className={
                                        isActive
                                            ? "text-white"
                                            : "text-slate-500"
                                    }
                                />
                                {agent.label}
                            </button>
                        )
                    })}

                    <button
                        type="button"
                        onClick={() => openBuildora(isSignedIn)}
                        aria-label="Buildora (opens in a new tab)"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-400 transition-all hover:bg-white/[0.07]"
                    >
                        <PanelsTopLeft size={14} className="text-slate-500" aria-hidden="true" />
                        Buildora
                    </button>
                </div>

                {attachments.length > 0 && (
                    <ul aria-label="Attachments" className="flex gap-2 overflow-x-auto py-1">
                        {attachments.map(file => (
                            <li key={file.path} className="flex shrink-0 items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs">
                                <span className="max-w-40 truncate" title={file.path}>{file.path}</span>
                                <button type="button" aria-label={`Remove ${file.path}`} disabled={isReading || isSending}
                                    onClick={() => setAttachments(current => current.filter(item => item.path !== file.path))}
                                    className="rounded p-1 text-slate-300"><X size={13} /></button>
                            </li>
                        ))}
                    </ul>
                )}
                {sendError && <p role="alert" className="text-xs text-red-300">{sendError}</p>}
                {isReading && <p role="status" className="text-xs text-slate-300">Reading attachments…</p>}
                {attachmentNotice && <p role="status" className="text-xs text-amber-300">{attachmentNotice}</p>}
                {voiceError && <p role="status" className="text-xs text-amber-300">{voiceError}</p>}
                {isListening && <p role="status" className="text-xs text-indigo-300">Listening… Tap the microphone to stop.</p>}
                <textarea
                    ref={textarea}
                    aria-label="Chat message"
                    placeholder="Ask Anything..."
                    onChange={(e) => setValue(e.target.value)}
                    value={value}
                    onKeyDown={(e) => {
                        if (
                            e.key === 'Enter' &&
                            !e.shiftKey &&
                            !e.nativeEvent.isComposing &&
                            !isSending
                        ) {
                            e.preventDefault()
                            handleSendMessage()
                        }
                    }}
                    className="w-full bg-transparent outline-none resize-none text-base sm:text-sm text-slate-200 placeholder:text-slate-600 leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    rows={2}
                />

                <div className='flex items-center justify-between'>
                    <div className='flex items-center gap-1'>
                        <input ref={fileInput} type="file" multiple hidden onChange={addAttachments} />
                        <input ref={folderInput} type="file" multiple webkitdirectory="" hidden onChange={addAttachments} />
                        <button
                            type="button"
                            aria-label="Attach files"
                            title="Attach files"
                            onClick={() => fileInput.current?.click()}
                            disabled={isReading || isSending}
                            className='flex items-center justify-center w-10 h-10 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] border border-transparent hover:border-white/[0.06] transition-all duration-150 bg-transparent cursor-pointer'
                        >
                            <Paperclip size={16} />
                        </button>

                        <button type="button" aria-label="Attach folder" title="Attach folder"
                            onClick={() => {
                                if (!("webkitdirectory" in folderInput.current)) {
                                    setAttachmentNotice("Folder selection is unavailable in this browser. Attach files individually.")
                                    return
                                }
                                folderInput.current.click()
                            }}
                            disabled={isReading || isSending}
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 disabled:opacity-40">
                            <FolderOpen size={17} />
                        </button>
                        <button type="button" aria-label={isListening ? "Stop dictation" : "Start dictation"}
                            title={isListening ? "Stop dictation" : "Start dictation"}
                            aria-pressed={isListening}
                            onClick={toggleDictation} disabled={isSending}
                            className={`flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/5 ${isListening ? "bg-indigo-500/20 text-indigo-300" : "text-slate-400"}`}>
                            <Mic size={17} />
                        </button>
                    </div>

                    <button
                        type="button"
                        aria-label="Send message"
                        disabled={(!value.trim() && !attachments.length) || isSending || isListening || isReading}
                        onClick={handleSendMessage}
                        className={`flex items-center justify-center w-10 h-10 rounded-lg border-none cursor-pointer transition-all duration-150 ${
                                (value.trim() || attachments.length > 0) && !isSending && !isListening && !isReading
                                ? "bg-linear-to-br from-indigo-500 to-violet-700 hover:opacity-90 text-white"
                                : "bg-white/[0.05] text-slate-600 cursor-not-allowed"
                        }`}
                    >
                        <Send size={15} />
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ChatInput
