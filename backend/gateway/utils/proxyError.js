const connectionErrors = new Set([
    "ECONNREFUSED", "ECONNRESET", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT", "ESOCKETTIMEDOUT", "ABORT_ERR"
]);

export function proxyError(error, res, next) {
    if (res.headersSent || !connectionErrors.has(error.code)) return next(error);
    console.error("Gateway upstream connection failed:", error.code);
    const timedOut = ["ABORT_ERR", "ETIMEDOUT", "ESOCKETTIMEDOUT"].includes(error.code);
    return res.status(timedOut ? 504 : 502).json({
        code: "SERVICE_UNAVAILABLE",
        message: "The upstream service is starting or temporarily unavailable. Please try again."
    });
}
