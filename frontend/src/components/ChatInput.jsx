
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
    ArrowUp,
    ArrowUpRight,
    LoaderCircle,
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

    // Suggestion cards on the empty chat screen fill the composer.
    useEffect(() => {
        const applySuggestion = event => {
            const detail = typeof event.detail === "string" ? { text: event.detail } : event.detail
            if (!detail?.text) return
            setValue(detail.text)
            if (detail.agent) setSelectedAgent(detail.agent)
            requestAnimationFrame(() => {
                const box = textarea.current
                box?.focus()
                box?.setSelectionRange(detail.text.length, detail.text.length)
            })
        }
        window.addEventListener("multimindAI-suggestion", applySuggestion)
        return () => window.removeEventListener("multimindAI-suggestion", applySuggestion)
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
        // An edited message is being answered again; wait for that reply first.
        if (store.getState().message.pendingConversationId) return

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
        { id: "chat", icon: MessageSquare, label: "chat", name: "Chat" },
        { id: "coding", icon: Code2, label: "Coding" },
        { id: "pdf", icon: FileText, label: "PDF" },
        { id: "ppt", icon: Presentation, label: "PPT" },
        { id: "vision", icon: ImageIcon, label: "vision", name: "Vision" },
        { id: "search", icon: Search, label: "Search" }
    ]

    const canSend = (value.trim() || attachments.length > 0) && !isSending && !isListening && !isReading
    const toolButton = "flex h-9 w-9 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-ink/[0.06] hover:text-ink disabled:opacity-40"

    return (
        <div className='w-full shrink-0 px-2 sm:px-4 md:px-6 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-5'>
            <div className='mx-auto max-w-3xl'>
                <div className='mb-2.5 flex gap-1.5 overflow-x-auto no-scrollbar md:flex-wrap md:justify-center'>
                    {agents.map((agent) => {
                        const isActive = selectedAgent === agent.label
                        const Icon = agent.icon

                        return (
                            <button
                                type="button"
                                aria-pressed={isActive}
                                key={agent.id}
                                onClick={() => setSelectedAgent(agent.label)}
                                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150
                                    ${isActive
                                        ? "brand-gradient border-transparent text-white shadow-[0_4px_14px_-4px_rgba(99,102,241,0.6)]"
                                        : "border-ink/[0.08] bg-raised/70 text-ink-soft backdrop-blur hover:border-indigo-500/30 hover:text-ink"}`}
                            >
                                <Icon size={13} aria-hidden="true" className={isActive ? "text-white" : "text-ink-faint"} />
                                {agent.name || agent.label}
                            </button>
                        )
                    })}

                    <button
                        type="button"
                        onClick={() => openBuildora(isSignedIn)}
                        aria-label="Buildora (opens in a new tab)"
                        title="Open Buildora, the AI website builder"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/[0.07] px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-indigo-500/15"
                    >
                        <PanelsTopLeft size={13} aria-hidden="true" />
                        Buildora
                        <ArrowUpRight size={12} aria-hidden="true" className="opacity-70" />
                    </button>
                </div>

                <div className='rounded-[22px] border border-ink/10 bg-raised shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(15,23,42,0.18)] transition focus-within:border-indigo-500/50 focus-within:ring-4 focus-within:ring-indigo-500/10 dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)]'>
                    {attachments.length > 0 && (
                        <ul aria-label="Attachments" className="flex gap-2 overflow-x-auto no-scrollbar px-3 pt-3">
                            {attachments.map(file => (
                                <li key={file.path} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-ink/[0.08] bg-ink/[0.03] py-1 pl-2.5 pr-1 text-xs text-ink-soft">
                                    <Paperclip size={12} aria-hidden="true" className="text-ink-faint" />
                                    <span className="max-w-40 truncate" title={file.path}>{file.path}</span>
                                    <button type="button" aria-label={`Remove ${file.path}`} disabled={isReading || isSending}
                                        onClick={() => setAttachments(current => current.filter(item => item.path !== file.path))}
                                        className="rounded p-1 text-ink-faint hover:bg-ink/5 hover:text-ink"><X size={13} /></button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="space-y-1 px-4 empty:hidden [&:not(:empty)]:pt-3">
                        {sendError && <p role="alert" className="text-xs text-red-600 dark:text-red-300">{sendError}</p>}
                        {isReading && <p role="status" className="text-xs text-ink-soft">Reading attachments…</p>}
                        {attachmentNotice && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">{attachmentNotice}</p>}
                        {voiceError && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">{voiceError}</p>}
                        {isListening && <p role="status" className="flex items-center gap-2 text-xs text-accent"><span className="h-2 w-2 rounded-full bg-red-500 motion-safe:animate-pulse" />Listening… Tap the microphone to stop.</p>}
                    </div>
                    <textarea
                        ref={textarea}
                        aria-label="Chat message"
                        placeholder={selectedAgent === "Auto" ? "Ask anything…" : `Message the ${(agents.find(agent => agent.label === selectedAgent)?.name || selectedAgent)} agent…`}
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
                        className="block w-full max-h-52 resize-none bg-transparent px-4 pt-3.5 pb-1 text-base sm:text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink-faint no-scrollbar [field-sizing:content] min-h-[3.25rem]"
                        rows={2}
                    />

                    <div className='flex items-center justify-between px-2.5 pb-2.5'>
                        <div className='flex items-center gap-0.5'>
                            <input ref={fileInput} type="file" multiple hidden onChange={addAttachments} />
                            <input ref={folderInput} type="file" multiple webkitdirectory="" hidden onChange={addAttachments} />
                            <button
                                type="button"
                                aria-label="Attach files"
                                title="Attach files"
                                onClick={() => fileInput.current?.click()}
                                disabled={isReading || isSending}
                                className={toolButton}
                            >
                                <Paperclip size={17} />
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
                                className={toolButton}>
                                <FolderOpen size={17} />
                            </button>
                            <button type="button" aria-label={isListening ? "Stop dictation" : "Start dictation"}
                                title={isListening ? "Stop dictation" : "Start dictation"}
                                aria-pressed={isListening}
                                onClick={toggleDictation} disabled={isSending}
                                className={isListening ? "flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/10 text-red-500" : toolButton}>
                                <Mic size={17} />
                            </button>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="hidden text-[11px] text-ink-faint sm:block">
                                <kbd className="font-sans font-medium">Enter</kbd> to send · <kbd className="font-sans font-medium">Shift + Enter</kbd> for a new line
                            </span>
                            <button
                                type="button"
                                aria-label="Send message"
                                disabled={!canSend}
                                onClick={handleSendMessage}
                                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 ${canSend
                                    ? "brand-gradient text-white shadow-[0_4px_14px_-4px_rgba(99,102,241,0.7)] hover:brightness-110 active:scale-95"
                                    : "cursor-not-allowed bg-ink/[0.06] text-ink-faint"}`}
                            >
                                {isSending ? <LoaderCircle size={16} className="motion-safe:animate-spin" /> : <ArrowUp size={17} strokeWidth={2.4} />}
                            </button>
                        </div>
                    </div>
                </div>
                <p className="mt-2 text-center text-[11px] text-ink-faint">MultimindAI can make mistakes. Check important information.</p>
            </div>
        </div>
    )
}

export default ChatInput
