import proxy from "express-http-proxy"
import { proxyError } from "./proxyError.js"

export const proxyWithHeader = (serviceUrl, options) => {
    return proxy(serviceUrl, {
        proxyErrorHandler: proxyError,
        ...options,
        proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
            if (srcReq.user) {

                proxyReqOpts.headers["x-user-id"] = srcReq.user.userId
            }
            return proxyReqOpts
        }
    })
}