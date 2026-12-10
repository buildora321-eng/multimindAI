import { useState } from 'react'
import { Check, Copy, CornerDownLeft, Pencil, Trash2 } from 'lucide-react'
import { useDispatch, useStore } from 'react-redux'
import api from '../../utils/axios'
import sendMessage from '../features/sendMessage'
import getMessages from '../features/getMessages'
import {
    addMessage, removeMessage, setArtifacts, setMessages, setPendingConversation, truncateAfter, updateMessage
} from '../redux/messageSlice'
import MessageBubble from './MessageBubble'
import FileCard from './FileCard'
import { isPdfArtifact, isPptArtifact } from '../features/artifacts'

const actionClass = "rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-ink/[0.06] hover:text-ink disabled:opacity-40"
const screenshotPattern = /^data:image\/(png|jpeg|webp);base64,/

const artifactsOf = messages => messages
    .filter(message => message.role === "assistant" && Array.isArray(message.artifacts))
    .flatMap(message => message.artifacts)

function ChatMessage({ conversationId, message, responding }) {
    const dispatch = useDispatch()
    const store = useStore()
    const [draft, setDraft] = useState(null)
    const [busy, setBusy] = useState(false)
    const [copied, setCopied] = useState(false)
    const [error, setError] = useState("")
    const path = `/api/chat/conversations/${conversationId}/messages/${message._id}`
    const canChange = Boolean(message._id && !message.pending && !responding && !busy)
    const isUser = message.role === "user"
    const isCurrent = () => store.getState().conversation.selectedConversation?._id === conversationId
    const files = isUser ? [] : (message.artifacts ?? []).filter(artifact => isPdfArtifact(artifact) || isPptArtifact(artifact))

    const copy = async () => {
        setError("")
        try {
            await navigator.clipboard.writeText(message.content)
            setCopied(true)
        } catch {
            setError("Couldn't copy this message.")
        }
    }

    // An edited question is answered again: later messages are replaced by a new reply.
    const resend = async content => {
        const screenshot = message.images?.find(image => screenshotPattern.test(image))
        dispatch(updateMessage({ id: message._id, content }))
        dispatch(truncateAfter(message._id))
        dispatch(setArtifacts(artifactsOf(store.getState().message.messages)))
        dispatch(setPendingConversation(conversationId))
        setDraft(null)
        try {
            const data = await sendMessage({
                prompt: content,
                conversationId,
                agent: "auto",
                editMessageId: message._id,
                ...(screenshot ? { screenshot } : {})
            })
            if (!isCurrent()) return
            dispatch(addMessage({
                _id: data.assistantMessageId,
                role: "assistant",
                content: data.answer || "",
                images: data.images || [],
                artifacts: Array.isArray(data.artifacts) ? data.artifacts : []
            }))
            dispatch(setArtifacts(artifactsOf(store.getState().message.messages)))
        } catch (error) {
            setError(error.response?.data?.message || "Couldn't get a new answer. Showing the saved conversation.")
            const saved = await getMessages(conversationId).catch(() => null)
            if (saved && isCurrent()) {
                const messages = Array.isArray(saved) ? saved : saved.messages ?? []
                dispatch(setMessages(messages))
                dispatch(setArtifacts(artifactsOf(messages)))
            }
        } finally {
            dispatch(setPendingConversation(null))
        }
    }

    const save = async () => {
        const content = draft?.trim()
        if (!canChange || !content) return
        if (store.getState().message.pendingConversationId) {
            setError("Wait for the current reply to finish, then try again.")
            return
        }
        setBusy(true)
        setError("")
        setCopied(false)
        try {
            if (isUser) {
                await resend(content)
                return
            }
            const { data } = await api.patch(path, { content })
            if (isCurrent()) dispatch(updateMessage({ id: message._id, content: data.content }))
            setDraft(null)
        } catch (error) {
            setError(error.response?.data?.message || "Couldn't save this message.")
        } finally {
            setBusy(false)
        }
    }

    const remove = async () => {
        if (!canChange || !window.confirm("Delete this message?")) return
        setBusy(true)
        setError("")
        try {
            await api.delete(path)
            if (isCurrent()) dispatch(removeMessage(message._id))
        } catch {
            setError("Couldn't delete this message.")
        } finally {
            setBusy(false)
        }
    }

    const cancel = () => { setDraft(null); setError("") }

    return (
        <div className="group animate-rise">
            {draft === null ? (
                <>
                    <MessageBubble role={message.role} content={message.content} images={message.images} />
                    {files.length > 0 && (
                        <div className="pl-10">
                            {files.map((artifact, index) => <FileCard key={artifact.url || artifact.files?.[0]?.url || index} artifact={artifact} />)}
                        </div>
                    )}
                    <div className={`mt-1 flex gap-0.5 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 ${isUser ? "justify-end" : "pl-10"}`}>
                        {message.content && (
                            <button type="button" className={actionClass} onClick={copy}
                                aria-label={copied ? "Message copied" : "Copy message"} title={copied ? "Copied" : "Copy message"}>
                                {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                            </button>
                        )}
                        {message._id && !message.pending && (
                            <>
                                <button type="button" className={actionClass} disabled={!canChange}
                                    aria-label="Edit message" title="Edit message"
                                    onClick={() => { setError(""); setDraft(message.content ?? "") }}>
                                    <Pencil size={14} />
                                </button>
                                <button type="button" className={actionClass} disabled={!canChange}
                                    aria-label="Delete message" title="Delete message" onClick={remove}>
                                    <Trash2 size={14} />
                                </button>
                            </>
                        )}
                    </div>
                </>
            ) : (
                <form onSubmit={event => { event.preventDefault(); save() }}
                    className={`space-y-2 ${isUser ? "ml-auto max-w-[85%]" : "pl-10"}`}>
                    <textarea autoFocus aria-label="Edit message" value={draft} onChange={event => setDraft(event.target.value)}
                        onFocus={event => event.target.setSelectionRange(event.target.value.length, event.target.value.length)}
                        onKeyDown={event => {
                            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                                event.preventDefault()
                                save()
                            } else if (event.key === "Escape") {
                                event.preventDefault()
                                cancel()
                            }
                        }}
                        rows={Math.min(10, Math.max(3, draft.split("\n").length + 1))}
                        className="w-full resize-y rounded-2xl border border-ink/10 bg-raised p-3.5 text-[15px] text-ink outline-none shadow-sm focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15" />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <span className="mr-auto text-[11px] text-ink-faint">
                            Enter to {isUser ? "save and get a new answer" : "save"} · Shift + Enter for a new line · Esc to cancel
                        </span>
                        <button type="button" disabled={busy} onClick={cancel}
                            className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink-soft hover:bg-ink/5">Cancel</button>
                        <button type="submit" disabled={!canChange || !draft.trim()}
                            className="brand-gradient inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-40">
                            {isUser ? "Save & resend" : "Save"} <CornerDownLeft size={14} aria-hidden="true" />
                        </button>
                    </div>
                </form>
            )}
            {error && <p role="alert" className={`mt-1 text-sm text-red-600 dark:text-red-300 ${isUser ? "text-right" : "pl-10"}`}>{error}</p>}
        </div>
    )
}

export default ChatMessage
