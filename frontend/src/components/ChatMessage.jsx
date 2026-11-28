import { useState } from 'react'
import { Check, Copy, Pencil, Trash2 } from 'lucide-react'
import { useDispatch, useStore } from 'react-redux'
import api from '../../utils/axios'
import { removeMessage, updateMessage } from '../redux/messageSlice'
import MessageBubble from './MessageBubble'

const actionClass = "rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-40"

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
        <div>
            {draft === null ? (
                <>
                    <MessageBubble role={message.role} content={message.content} images={message.images} />
                    <div className={`flex gap-1 ${isUser ? "justify-end" : ""}`}>
                        {message.content && (
                            <button type="button" className={actionClass} onClick={copy}
                                aria-label={copied ? "Message copied" : "Copy message"} title={copied ? "Copied" : "Copy message"}>
                                {copied ? <Check size={15} /> : <Copy size={15} />}
                            </button>
                        )}
                        {message._id && !message.pending && (
                            <>
                                <button type="button" className={actionClass} disabled={!canChange}
                                    aria-label="Edit message" title="Edit message"
                                    onClick={() => { setError(""); setDraft(message.content ?? "") }}>
                                    <Pencil size={15} />
                                </button>
                                <button type="button" className={actionClass} disabled={!canChange}
                                    aria-label="Delete message" title="Delete message" onClick={remove}>
                                    <Trash2 size={15} />
                                </button>
                            </>
                        )}
                    </div>
                </>
            ) : (
                <form onSubmit={change} className="space-y-2">
                    <textarea autoFocus aria-label="Edit message" value={draft} onChange={event => setDraft(event.target.value)}
                        rows={4} className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-base text-slate-100" />
                    <div className="flex justify-end gap-2">
                        <button type="button" disabled={busy} onClick={() => { setDraft(null); setError("") }}
                            className="rounded-lg px-3 py-2 text-sm text-slate-300">Cancel</button>
                        <button type="submit" disabled={!canChange || !draft.trim()}
                            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-40">Save</button>
                    </div>
                </form>
            )}
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        </div>
    )
}

export default ChatMessage
