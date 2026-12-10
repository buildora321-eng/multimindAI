import { useEffect } from 'react'
import {
    PanelLeftClose, PanelLeftOpen, Plus, MessageSquare, User,
    LogOut, Trash2, X, SquarePen
} from "lucide-react"
import { useState } from 'react'
import { setUserdata } from '../redux/userSlice'
import { useDispatch, useSelector } from 'react-redux'
import { getConversations } from '../features/getConversations'
import { serviceUnavailableMessage } from '../features/apiAvailability'
import { removeConversation, setConversations, setSelectedConversation } from '../redux/conversationSlice'
import logOut from '../features/logOut'
import api from '../../utils/axios'
import { setArtifacts, setMessages } from '../redux/messageSlice'
import Logo, { LogoMark } from './Logo'

const iconButton = 'flex items-center justify-center w-8 h-8 rounded-lg text-ink-faint hover:text-ink hover:bg-ink/[0.06] transition-colors duration-150'

function Avatar({ userData, imageError, onError, size = "w-9 h-9" }) {
    if (userData?.avatar && !imageError) {
        return <img className={`${size} rounded-full object-cover ring-2 ring-indigo-500/25`}
            src={userData.avatar} alt="" referrerPolicy="no-referrer" onError={onError} />
    }
    const initial = userData?.name?.trim()?.[0]?.toUpperCase()
    return (
        <div className={`${size} brand-gradient rounded-full flex items-center justify-center text-sm font-semibold text-white`}>
            {initial || <User size={15} />}
        </div>
    )
}

function SideBar({ mobileOpen, onClose }) {
    const [collapsed, setCollapsed] = useState(false)
    const dispatch = useDispatch()
    const [imageError, setImageError] = useState(false)
    const { conversations, selectedConversation } = useSelector(state => state.conversation)
    const { userData } = useSelector(state => state.user)
    const pendingConversationId = useSelector(state => state.message.pendingConversationId)
    const [deletingId, setDeletingId] = useState(null)
    const [deleteError, setDeleteError] = useState("")
    const [historyError, setHistoryError] = useState("")

    const deleteChat = async conversation => {
        if (deletingId || conversation._id === pendingConversationId ||
            !window.confirm(`Delete “${conversation.title || "New Chat"}” and all its messages?`)) return
        setDeletingId(conversation._id)
        setDeleteError("")
        try {
            await api.delete(`/api/chat/conversations/${conversation._id}`)
            dispatch(removeConversation(conversation._id))
        } catch {
            setDeleteError("Couldn't delete the conversation. Try again.")
        } finally {
            setDeletingId(null)
        }
    }
    useEffect(() => {
        let active = true
        getConversations().then(data => {
            if (active) dispatch(setConversations(data))
        }).catch(() => {
            if (active) setHistoryError(serviceUnavailableMessage)
        })
        return () => { active = false }
    }, [userData?._id, dispatch])


    const selectConversation = conversation => {
        dispatch(setSelectedConversation(conversation))
        onClose()
    }

    const signOut = async () => {
        const loggedOut = await logOut();
        if (loggedOut) {
            dispatch(setUserdata(null))
            dispatch(setConversations([]))
            dispatch(setSelectedConversation(null))
            dispatch(setMessages([]))
            dispatch(setArtifacts([]))
        }
    }

    if (collapsed && !mobileOpen) {
        return (
            <nav aria-label="Chat history" className='hidden lg:flex flex-col items-center w-[60px] h-full bg-surface border-r border-ink/[0.07] py-3 gap-1.5 shrink-0'>
                <LogoMark size={30} className="mb-2" />
                <button type="button" className={iconButton} aria-label="Expand sidebar" title="Expand sidebar"
                    onClick={() => setCollapsed(false)}>
                    <PanelLeftOpen size={17} />
                </button>
                <button type="button" className={iconButton} aria-label="New chat" title="New chat"
                    onClick={() => selectConversation(null)}>
                    <SquarePen size={16} />
                </button>

                <div className='flex-1 w-full overflow-y-auto px-2.5 pt-3 no-scrollbar flex flex-col items-center gap-1'>
                    {conversations.map((conv) => {
                        const isActive = selectedConversation?._id == conv?._id
                        return (
                            <button type="button" key={conv._id} title={conv.title || "New Chat"}
                                aria-label={conv.title || "New Chat"} aria-current={isActive ? "page" : undefined}
                                onClick={() => selectConversation(conv)}
                                className={`flex items-center justify-center w-9 h-9 rounded-lg transition-colors ${isActive ? "bg-indigo-500/12 text-accent" : "text-ink-faint hover:bg-ink/[0.05] hover:text-ink"}`}>
                                <MessageSquare size={15} />
                            </button>
                        )
                    })}
                </div>

                <Avatar userData={userData} imageError={imageError} onError={() => setImageError(true)} />
            </nav>
        )
    }


    return (
        <nav aria-label="Chat history" className='w-full lg:w-[272px] h-full shrink-0 bg-surface border-r border-ink/[0.07]'>
            <div className='flex flex-col h-full'>
                <div className='flex items-center gap-1 px-3 h-14 shrink-0'>
                    <button type="button" aria-label="Close conversations" onClick={onClose}
                        className={`${iconButton} lg:hidden`}><X size={18} /></button>
                    <div className='flex-1 min-w-0 pl-1'><Logo size={28} showBadge /></div>
                    <button type="button" className={`${iconButton} hidden lg:flex`} aria-label="Collapse sidebar" title="Collapse sidebar"
                        onClick={() => setCollapsed(true)}>
                        <PanelLeftClose size={17} />
                    </button>
                </div>

                <div className='px-3 pt-2 pb-2'>
                    <button type="button" onClick={() => selectConversation(null)}
                        className='brand-gradient group w-full flex items-center justify-center gap-2 text-sm font-semibold text-white rounded-xl py-2.5 shadow-[0_6px_16px_-6px_rgba(99,102,241,0.65)] hover:brightness-110 transition'>
                        <Plus size={16} className="transition-transform duration-200 group-hover:rotate-90" />
                        New chat
                    </button>
                </div>

                <div className='px-4 pt-4 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint'>
                    {conversations.length === 0 ? "No conversations yet" : "Recent"}
                </div>

                {(deleteError || historyError) && <p role="alert" className="mx-3 mb-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">{deleteError || historyError}</p>}
                <div className='flex-1 overflow-y-auto px-2 pb-2 thin-scrollbar'>
                    {conversations.map((conv) => {
                        const isActive = selectedConversation?._id == conv?._id
                        return (
                            <div key={conv._id}
                                className={`group relative flex items-center mb-px rounded-lg transition-colors duration-150 ${isActive ? "bg-indigo-500/10" : "hover:bg-ink/[0.04]"}`}>
                                {isActive && <span aria-hidden="true" className="brand-gradient absolute left-0 top-2 bottom-2 w-[3px] rounded-full" />}
                                <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 pl-3 pr-1 py-2 text-left"
                                    aria-current={isActive ? "page" : undefined}
                                    disabled={deletingId === conv._id} onClick={() => selectConversation(conv)}>
                                    <MessageSquare size={14} className={`shrink-0 ${isActive ? "text-accent" : "text-ink-faint"}`} />
                                    <span className={`text-[13px] truncate ${isActive ? "font-medium text-ink" : "text-ink-soft group-hover:text-ink"}`}>
                                        {conv?.title || "New Chat"}
                                    </span>
                                </button>
                                <button type="button" aria-label={`Delete ${conv.title || "New Chat"}`} title="Delete chat"
                                    disabled={Boolean(deletingId) || pendingConversationId === conv._id}
                                    onClick={() => deleteChat(conv)}
                                    className="mr-1 shrink-0 rounded-md p-1.5 text-ink-faint opacity-100 transition hover:bg-red-500/10 hover:text-red-500 focus-visible:opacity-100 disabled:opacity-30 lg:opacity-0 lg:group-hover:opacity-100">
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        )
                    })}
                </div>

                <div className='border-t border-ink/[0.07] p-3'>
                    <div className='flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-ink/[0.04] transition-colors'>
                        <Avatar userData={userData} imageError={imageError} onError={() => setImageError(true)} />
                        <div className='flex-1 min-w-0'>
                            <p className='text-[13px] font-semibold text-ink truncate'>{userData?.name || "User"}</p>
                            <p className='text-[11.5px] text-ink-faint truncate'>{userData?.email || "Free plan"}</p>
                        </div>
                        <button type="button" className={`${iconButton} hover:text-red-500 hover:bg-red-500/10`}
                            aria-label="Sign out" title="Sign out" onClick={signOut}>
                            <LogOut size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </nav>
    )
}

export default SideBar
