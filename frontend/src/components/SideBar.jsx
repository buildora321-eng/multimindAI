import { useEffect } from 'react'
import {
    PenSquare, PanelLeft as PanelLeftIcon, Plus, MessageSquare, Coins, User,
    LogOut, PanelRight, Trash2, X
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

    if (collapsed && !mobileOpen) {
        return (
            <div className='hidden lg:flex flex-col items-center w-[56px] h-full bg-[#0d0f14] border-r border-white/[0.06] py-4 gap-1 shrink-0'>
                <button className='flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-200 hover:bg-white/[0.05] transition-colors duration-150 bg-transparent border-none cursor-pointer mb-1'
                    onClick={() => setCollapsed(false)}
                >
                    <PanelRight />
                </button>
                <button
                    className='flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-200 hover:bg-white/[0.05] transition-colors duration-150 bg-transparent border-none cursor-pointer'
                    onClick={() => selectConversation(null)}
                >
                    <Plus size={17} />
                </button>

                <div className='flex-1 overflow-y-auto px-2.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pt-5'>
                    {conversations.map((conv) => {
                        const isActive = selectedConversation?._id == conv?._id
                        return (
                            <div
                                key={conv._id}
                                onClick={() => selectConversation(conv)}
                                className={`flex items-center gap-2.5 cursor-pointer mb-0.5 px-3 py-2.5 rounded-[10px] border transition-colors duration-150 ${isActive ? "bg-indigo-500/10 border-indigo-500/[0.18]" : "bg-transparent border-transparent"}`}>

                                <div className={`flex items-center justify-center shrink-0 w-[20px] h-[20px]
rounded-lg transition-colors duration-150
${isActive ? "bg-indigo-500/15 text-indigo-400" : "bg-white/[0.05] text-slate-500"}`}>
                                    <MessageSquare size={13} />
                                </div>


                            </div>
                        )
                    })}
                </div>

                <div className='relative shrink-0'>
                    {
                        (userData?.avatar && !imageError)
                            ?
                            <img
                                className='w-9 h-9 rounded-[10px] object-cover border-2 border-indigo-500/25'
                                src={userData?.avatar}
                                alt={"image"}
                                onError={() => setImageError(true)} />
                            :
                            <div className='w-9 h-9 rounded-[10px] bg-white/[0.06] flex items-center justify-center'>
                                <User size={15} className="text-slate-400" />
                            </div>
                    }
                </div>
            </div>
        )
    }


    return (

        <div className='w-full lg:w-[270px] h-full shrink-0 bg-[#0d0f14] border-r border-white/[0.06]'>
            <div className='flex flex-col h-full'>
                <div className='flex items-center gap-2.5 px-4 py-4 border-b border-white/[0.06]'>
                    <div className='hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/[0.05] transition-colors duration-150 bg-transparent border-none cursor-pointer'
                        onClick={() => setCollapsed(true)}
                    >
                        <PanelLeftIcon />
                    </div>
                    <button type="button" aria-label="Close conversations" onClick={onClose}
                        className="rounded-lg p-2 text-slate-300 lg:hidden"><X size={18} /></button>
                    <span className='text-[16px] font-semibold text-slate-100 tracking-tight flex-1'>
                        multimindAI
                    </span>
                    <span className='text-[10px] font-medium text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full tracking-wide'>free</span>
                    <button className='flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/[0.05] transition-colors duration-150 bg-transparent border-none cursor-pointer'
                       onClick={() => selectConversation(null)}>
                        <PenSquare size={14} />
                    </button>
                </div>
                <div className='px-4 pt-4 pb-1'>
                    <button className='w-full flex items-center justify-center gap-2 text-sm font-medium text-white bg-linear-to-br from-indigo-500 to-violet-700 rounded-xl py-[10px] border-none cursor-pointer hover:opacity-90 transition-opacity duration-150' onClick={() => selectConversation(null)}>
                        <Plus size={15} />
                        New Chat
                    </button>
                </div>
                {conversations.length == 0
                    ?
                    <div className='px-5 pt-4 pb-1.5 text-[10.5px] font-semibold uppercase tracking-widest text-slate-600'>
                        No Recent Conversations
                    </div>
                    :
                    (
                        <div className='px-5 pt-4 pb-1.5 text-[10.5px] font-semibold uppercase tracking-widest text-slate-600'>
                            Recents
                        </div>
                    )}

                {(deleteError || historyError) && <p role="alert" className="px-4 text-xs text-red-300">{deleteError || historyError}</p>}
                <div className='flex-1 overflow-y-auto px-2.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
                    {conversations.map((conv) => {
                        const isActive = selectedConversation?._id == conv?._id
                        return (
                            <div
                                key={conv._id}
                                className={`flex items-center gap-1 mb-0.5 px-1 rounded-[10px] border transition-colors duration-150 ${isActive ? "bg-indigo-500/10 border-indigo-500/[0.18]" : "bg-transparent border-transparent"}`}>
                                <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-2.5 text-left"
                                    disabled={deletingId === conv._id} onClick={() => selectConversation(conv)}>
                                <div className={`flex items-center justify-center shrink-0 w-[28px] h-[28px]
rounded-lg transition-colors duration-150
${isActive ? "bg-indigo-500/15 text-indigo-400" : "bg-white/[0.05] text-slate-500"}`}>
                                    <MessageSquare size={13} />
                                </div>
                                <span className={`text-[13px] font-medium truncate ${isActive ?
                                    "text-slate-100" : "text-slate-300"}`}>
                                    {conv?.title || "New Chat"}
                                </span>
                                </button>
                                <button type="button" aria-label={`Delete ${conv.title || "New Chat"}`} title="Delete chat"
                                    disabled={Boolean(deletingId) || pendingConversationId === conv._id}
                                    onClick={() => deleteChat(conv)}
                                    className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-40">
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        )
                    })}
                </div>

                <div className='mx-2.5 h-px bg-white/[0.06]' />
                <div className='px-3.5 py-3.5'>
                    {userData ? (
                        <div className='flex items-center gap-2.5 cursor-pointer rounded-xl px-3 py-2.5
hover:bg-white/[0.05] transition-colors duration-150'>

                            <div className='relative shrink-0'>
                                {
                                    (userData?.avatar && !imageError)
                                        ?
                                        <img
                                            className='w-9 h-9 rounded-[10px] object-cover border-2 border-indigo-500/25'
                                            src={userData?.avatar}
                                            alt={"image"}
                                            onError={() => setImageError(true)} />
                                        :
                                        <div className='w-9 h-9 rounded-[10px] bg-white/[0.06] flex items-center justify-center'>
                                            <User size={15} className="text-slate-400" />
                                        </div>
                                }
                            </div>

                            <div className='flex-1 min-w-0'>
                                <p className='text-[13.5px] font-semibold text-slate-100 truncate'>{userData?.name || "user"}</p>
                                <p className='text-[11px] text-slate-600 mt-px'>{"Free Plan"}</p>
                            </div>
                            <div className='flex gap-1'>
                                <button className='flex items-center justify-center w-7 h-7 rounded-[7px] border-none bg-transparent text-yellow-600 cursor-pointer hover:bg-white/[0.08] hover:text-slate-400 transition-all duration-150'>
                                    <Coins size={16} />
                                </button>
                                <button className='flex items-center justify-center w-7 h-7 rounded-[7px] border-none bg-transparent text-slate-600 cursor-pointer hover:bg-white/[0.08] hover:text-slate-400 transition-all duration-150'
                                    onClick={async () => {
                                        const loggedOut = await logOut();
                                        if (loggedOut) {
                                            dispatch(setUserdata(null))
                                            dispatch(setConversations([]))
                                            dispatch(setSelectedConversation(null))
                                            dispatch(setMessages([]))
                                            dispatch(setArtifacts([]))
                                        }
                                    }}
                                >
                                    <LogOut size={16} />
                                </button>
                            </div>
                        </div>)
                        :
                        <button className='w-full flex items-center justify-center gap-2 text-sm font-medium text-slate-200 bg-white/[0.05] border border-white/[0.08] rounded-xl py-[11px] cursor-pointer hover:bg-white/[0.08] transition-colors duration-150'>
                            Login
                        </button>}
                </div>
            </div>
        </div>

    )
}

export default SideBar
