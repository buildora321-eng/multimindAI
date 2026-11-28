import { Code2, Menu, MessageSquare } from 'lucide-react'
import { useSelector } from 'react-redux'

function Nav({ onOpenHistory, onOpenArtifacts }) {
    const { selectedConversation } = useSelector(state => state.conversation)
    const { messages } = useSelector(state => state.message)

    return (
        <div className={`h-14 shrink-0 flex items-center gap-2.5 px-3 sm:px-5 border-b border-white/[0.06] bg-[#0d0f14] ${selectedConversation ? "" : "lg:hidden"}`}>
            <button type="button" aria-label="Open conversations" onClick={onOpenHistory}
                className="shrink-0 rounded-lg p-2 text-slate-300 lg:hidden"><Menu size={20} /></button>
            <div className='flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-indigo-500/10 border border-indigo-500/20'>
                <MessageSquare size={13} className='text-indigo-400' />
            </div>
            <div className='min-w-0 flex-1 truncate text-[14px] font-semibold text-slate-100 tracking-tight'>
                {selectedConversation?.title || "New Chat"}
            </div>
            {selectedConversation && <div className='hidden sm:block shrink-0 text-[10px] font-medium text-slate-600 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-full'>
                {messages?.length} Messages
            </div>}
            {onOpenArtifacts && (
                <button type="button" aria-label="Open artifacts" onClick={onOpenArtifacts}
                    className="shrink-0 rounded-lg p-2 text-indigo-300 lg:hidden"><Code2 size={20} /></button>
            )}
        </div>
    )
}

export default Nav