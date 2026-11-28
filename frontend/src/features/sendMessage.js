import api from '../../utils/axios'

export default async function sendMessage(payload) {
    const { data } = await api.post("/api/agent/chat", payload, { timeout: 250_000 })
    return data
}
