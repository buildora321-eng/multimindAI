import api from "../../utils/axios"
import { readWithRetry } from "./apiAvailability"

async function getMessages(id) {
    const { data } = await readWithRetry(signal => api.get(`/api/chat/get-messages/${id}`, { signal }))
    return data
}

export default getMessages
