import proxy from "express-http-proxy"
import { proxyError } from "./proxyError.js"
import { upstreamOptions, AGENT_TIMEOUT_MS } from "./upstream.js"

export const proxyWithHeader = (serviceUrl, service, options) => {
    const upstream = upstreamOptions(service, service === "agent" ? AGENT_TIMEOUT_MS : undefined)
    return proxy(serviceUrl, {
        ...upstream,
        proxyErrorHandler: proxyError,
        ...options,
        proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
            if (srcReq.user) {

                proxyReqOpts.headers["x-user-id"] = srcReq.user.userId
            }
            return upstream.proxyReqOptDecorator(proxyReqOpts)
        }
    })
}