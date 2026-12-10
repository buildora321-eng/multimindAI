import { useLayoutEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import { Code2, FileText, Globe, Lightbulb } from 'lucide-react'
import ChatMessage from './ChatMessage'
import { LogoMark } from './Logo'

// Each card fills the composer and picks the agent best suited to it.
const suggestions = [
    { icon: Code2, title: "Build a landing page", text: "for a coffee shop, with a live preview", agent: "Coding" },
    { icon: Lightbulb, title: "Explain Redis", text: "like I'm new to backend development", agent: "chat" },
    { icon: Globe, title: "What's new in AI", text: "search the web for this week's news", agent: "Search" },
    { icon: FileText, title: "Write a PDF report", text: "on remote work productivity trends", agent: "PDF" }
]

const greeting = () => {
    const hour = new Date().getHours()
    return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"
}

function MessageList() {
    const { selectedConversation } = useSelector(state => state.conversation)
    const { messages, pendingConversationId } = useSelector(state => state.message)
    const firstName = useSelector(state => state.user.userData?.name?.trim().split(/\s+/)[0])
    const conversationId = selectedConversation?._id
    const responding = Boolean(conversationId && pendingConversationId === conversationId)
    const lastMessageKey = messages.at(-1)?._id ?? messages.length
    const messageList = useRef(null)

    useLayoutEffect(() => {
        const list = messageList.current
        if (list) list.scrollTop = list.scrollHeight
    }, [lastMessageKey, responding, conversationId])

    const empty = (!messages.length && !responding) || !selectedConversation

    return (
        <div ref={messageList} className='flex-1 min-h-0 overflow-y-auto px-3 py-6 sm:px-6 thin-scrollbar'>
            {empty ? (
                <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-8 py-6 text-center animate-rise">
                    <div className='flex flex-col items-center gap-4'>
                        <LogoMark size={52} className="rounded-2xl" />
                        <div>
                            <p className='text-sm font-medium text-ink-soft'>
                                {greeting()}{firstName ? `, ${firstName}` : ""}
                            </p>
                            <h1 className='mt-1 text-3xl sm:text-4xl font-semibold tracking-tight text-ink'>
                                How can I <span className="brand-text">help you</span> today?
                            </h1>
                        </div>
                    </div>

                    <div className='grid w-full gap-3 sm:grid-cols-2'>
                        {suggestions.map(({ icon: Icon, title, text, agent }) => (
                            <button
                                key={title}
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent("multimindAI-suggestion", {
                                    detail: { text: `${title} ${text}`, agent }
                                }))}
                                className='group flex items-start gap-3 rounded-2xl border border-ink/[0.08] bg-raised/70 p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur transition duration-200 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-[0_10px_30px_-12px_rgba(99,102,241,0.35)]'
                            >
                                <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-accent transition-colors group-hover:bg-indigo-500 group-hover:text-white'>
                                    <Icon size={17} aria-hidden="true" />
                                </span>
                                <span className='min-w-0'>
                                    <span className='block text-sm font-medium text-ink'>{title}</span>
                                    <span className='block text-[13px] text-ink-faint'>{text}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <div className='mx-auto max-w-3xl space-y-6'>
                    {messages.map((msg, i) => (
                        <ChatMessage key={`${conversationId}:${msg._id || `${msg.role}-${i}`}`}
                            conversationId={conversationId} message={msg} responding={responding} />
                    ))}
                    {responding && (
                        <div role="status" className="flex items-center gap-3 animate-rise">
                            <LogoMark size={28} />
                            <span className="flex items-center gap-1 rounded-2xl border border-ink/[0.08] bg-raised px-4 py-3 shadow-sm">
                                <span className="sr-only">Generating a response…</span>
                                {[0, 150, 300].map(delay => (
                                    <span key={delay} aria-hidden="true" style={{ animationDelay: `${delay}ms` }}
                                        className="typing-dot h-1.5 w-1.5 rounded-full bg-indigo-500" />
                                ))}
                            </span>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

export default MessageList
