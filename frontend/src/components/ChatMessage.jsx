import { useState } from 'react'
import { Check, Copy, Pencil, Trash2 } from 'lucide-react'
import { useDispatch, useStore } from 'react-redux'
import api from '../../utils/axios'
import { removeMessage, updateMessage } from '../redux/messageSlice'
import MessageBubble from './MessageBubble'

const actionClass = "rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-ink/[0.06] hover:text-ink disabled:opacity-40"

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

    const copy = async () => {
        setError("")
        try {
            await navigator.clipboard.writeText(message.content)
            setCopied(true)
        } catch {
            setError("Couldn't copy this message.")
        }
    }

    const change = async event => {
        event.preventDefault()
        if (!canChange || !draft?.trim()) return
        setBusy(true)
        setError("")
        try {
            const { data } = await api.patch(path, { content: draft })
            if (store.getState().conversation.selectedConversation?._id === conversationId) {
                dispatch(updateMessage({ id: message._id, content: data.content }))
            }
            setDraft(null)
            setCopied(false)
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
            if (store.getState().conversation.selectedConversation?._id === conversationId) {
                dispatch(removeMessage(message._id))
            }
        } catch {
            setError("Couldn't delete this message.")
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="group animate-rise">
            {draft === null ? (
                <>
                    <MessageBubble role={message.role} content={message.content} images={message.images} />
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
                <form onSubmit={change} className="ml-auto max-w-[85%] space-y-2">
                    <textarea autoFocus aria-label="Edit message" value={draft} onChange={event => setDraft(event.target.value)}
                        rows={4} className="w-full rounded-2xl border border-ink/10 bg-raised p-3.5 text-[15px] text-ink outline-none shadow-sm focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15" />
                    <div className="flex justify-end gap-2">
                        <button type="button" disabled={busy} onClick={() => { setDraft(null); setError("") }}
                            className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink-soft hover:bg-ink/5">Cancel</button>
                        <button type="submit" disabled={!canChange || !draft.trim()}
                            className="brand-gradient rounded-lg px-3.5 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-40">Save</button>
                    </div>
                </form>
            )}
            {error && <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-300">{error}</p>}
        </div>
    )
}

export default ChatMessage
