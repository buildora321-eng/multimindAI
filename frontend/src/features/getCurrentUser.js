import api from "../../utils/axios"
import { readWithRetry } from "./apiAvailability"

const getCurrentUser = async () => {
    try {
        const { data } = await readWithRetry(signal => api.get("/api/auth/me", { signal }))
        return data
    } catch (error) {
        if (error.response?.status === 401) return null
        throw error
    }
}

export default getCurrentUser
