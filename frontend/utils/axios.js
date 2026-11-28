import axios from "axios";

const api=axios.create({
    baseURL:import.meta.env.VITE_SERVER_URL,
    withCredentials:true,
    timeout: 85_000
})

api.interceptors.response.use(response => {
    if (response.headers["content-type"]?.startsWith("text/html")) {
        throw new axios.AxiosError("Unexpected HTML from the API", "ERR_BAD_RESPONSE",
            response.config, response.request, { ...response, status: 503 })
    }
    return response
})

export default api