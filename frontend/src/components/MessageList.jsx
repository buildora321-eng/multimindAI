
import { useLayoutEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import { LoaderCircle } from 'lucide-react'
import ChatMessage from './ChatMessage'

function MessageList() {
    const { selectedConversation } = useSelector(state => state.conversation)
    const { messages, pendingConversationId } = useSelector(state => state.message)
    const conversationId = selectedConversation?._id
    const responding = Boolean(conversationId && pendingConversationId === conversationId)
    const lastMessageKey = messages.at(-1)?._id ?? messages.length
    const messageList = useRef(null)

    useLayoutEffect(() => {
        const list = messageList.current
        if (list) list.scrollTop = list.scrollHeight
    }, [lastMessageKey, responding, conversationId])

    return (
        <div ref={messageList} className='flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 space-y-5
        [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>

            {(!messages.length && !responding) || !selectedConversation ? (
                <div className="h-full flex flex-col items-center justify-center gap-4
                text-center">

                    <div className='flex flex-col gap-1.5'>
                        <h1 className='text-2xl font-semibold text-slate-200 tracking-tight'>
                            multimindAI
                        </h1>

                        <p className='text-[15px] font-semibold text-slate-400 tracking-tight'>
                            What's on your mind?
                        </p>

                        <p className='text-[13px] text-slate-600 max-w-[260px] leading-relaxed'>
                            Curious about something? Let's dive in.
                        </p>
                    </div>

                    <div className='flex flex-wrap justify-center gap-2 mt-1'>
                        {["Write a Netflix clone", "Explain Redis", "Build a dashboard"].map((s) => (
                            <button
                                key={s}
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent("multimindAI-suggestion", { detail: s }))}
                                className='text-[12px] text-slate-400 bg-white/[0.04] border border-white/[0.07] px-3 py-1.5 rounded-lg hover:bg-white/[0.08] hover:text-slate-200 transition-colors duration-150 cursor-pointer'
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

            ) : (
                <div className='space-y-5'>
                    {messages.map((msg, i) => (
                        <ChatMessage key={`${conversationId}:${msg._id || `${msg.role}-${i}`}`}
                            conversationId={conversationId} message={msg} responding={responding} />
                    ))}
                    {responding && (
                        <div role="status" className="flex items-center gap-2 px-4 py-2 text-sm text-slate-300">
                            <LoaderCircle aria-hidden="true" size={16} className="motion-safe:animate-spin text-indigo-400" />
                            Generating a response…
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

export default MessageList
