
import { useEffect, useState } from 'react'
import MessageList from './MessageList'
import Nav from './Nav.jsx'
import ChatInput from './ChatInput'
import { useDispatch, useSelector, useStore } from 'react-redux'
import getMessages from '../features/getMessages'
import { serviceUnavailableMessage } from '../features/apiAvailability'
import { setArtifacts, setMessages } from '../redux/messageSlice'

function ChatArea({ onOpenHistory, onOpenArtifacts }) {
    const { selectedConversation } = useSelector(
        state => state.conversation
    )

    const [historyFailure, setHistoryFailure] = useState(null)
    const dispatch = useDispatch()
    const store = useStore()

    useEffect(() => {
        let active = true

        const getMesg = async () => {
            // Clear previous conversation data
            dispatch(setMessages([]))
            dispatch(setArtifacts([]))

            if (!selectedConversation?._id) {
                return
            }

            try {
                const data = await getMessages(selectedConversation._id)

                // Ignore responses from a previously selected conversation
                if (!active) return

                const messages = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.messages)
                        ? data.messages
                        : []

                const localMessages = store.getState().message.messages
                const loadedIds = new Set(messages.map(message => message._id))
                const currentMessages = [...messages, ...localMessages.filter(message => !loadedIds.has(message._id))]
                setHistoryFailure(null)
                dispatch(setMessages(currentMessages))

                // Restore all artifacts from the conversation.
                const allArtifacts = currentMessages
                    .filter(message =>
                        message.role === "assistant" &&
                        Array.isArray(message.artifacts)
                    )
                    .flatMap(message => message.artifacts)

                dispatch(setArtifacts(allArtifacts))

            } catch {
                if (active) setHistoryFailure(selectedConversation._id)
            }
        }

        getMesg()

        return () => {
            active = false
        }
    }, [selectedConversation?._id, dispatch, store])

    return (
        <div className='flex-1 flex flex-col min-w-0 min-h-0'>
            <Nav onOpenHistory={onOpenHistory} onOpenArtifacts={onOpenArtifacts} />
            {historyFailure && historyFailure === selectedConversation?._id && (
                <p role="alert" className="px-4 py-2 text-sm text-amber-300">{serviceUnavailableMessage}</p>
            )}
            <MessageList />
            <ChatInput />
        </div>
    )
}

export default ChatArea
