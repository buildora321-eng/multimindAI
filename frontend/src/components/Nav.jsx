import { Code2, Menu } from 'lucide-react'
import { useSelector } from 'react-redux'
import { LogoMark } from './Logo'
import ThemeToggle from './ThemeToggle'

function Nav({ onOpenHistory, onOpenArtifacts }) {
    const { selectedConversation } = useSelector(state => state.conversation)
    const { messages } = useSelector(state => state.message)
    const count = messages?.length ?? 0

    return (
        <header className='relative z-10 h-14 shrink-0 flex items-center gap-2 px-3 sm:px-5 border-b border-ink/[0.07] bg-canvas/80 backdrop-blur-md'>
            <button type="button" aria-label="Open conversations" onClick={onOpenHistory}
                className="shrink-0 rounded-lg p-2 text-ink-soft hover:bg-ink/5 hover:text-ink lg:hidden"><Menu size={20} /></button>

            {selectedConversation ? (
                <div className='flex min-w-0 flex-1 items-center gap-2.5'>
                    <h2 className='min-w-0 truncate text-[14px] font-semibold tracking-tight text-ink'>
                        {selectedConversation.title || "New Chat"}
                    </h2>
                    <span className='hidden sm:inline-flex shrink-0 items-center rounded-full border border-ink/[0.08] bg-ink/[0.03] px-2 py-0.5 text-[11px] font-medium text-ink-faint'>
                        {count} {count === 1 ? "message" : "messages"}
                    </span>
                </div>
            ) : (
                <div className='flex min-w-0 flex-1 items-center gap-2 lg:invisible'>
                    <LogoMark size={24} />
                    <span className='text-[14px] font-semibold tracking-tight text-ink'>New Chat</span>
                </div>
            )}

            {onOpenArtifacts && (
                <button type="button" aria-label="Open artifacts" onClick={onOpenArtifacts}
                    className="shrink-0 rounded-lg p-2 text-accent hover:bg-indigo-500/10 lg:hidden"><Code2 size={20} /></button>
            )}
            <ThemeToggle />
        </header>
    )
}

export default Nav
