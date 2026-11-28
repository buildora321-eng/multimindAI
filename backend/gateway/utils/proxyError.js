const connectionErrors = new Set([
    "ECONNREFUSED", "ECONNRESET", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT", "ESOCKETTIMEDOUT"
]);

export function proxyError(error, res, next) {
    if (res.headersSent || !connectionErrors.has(error.code)) return next(error);
    console.error("Gateway upstream connection failed:", error.code);
    return res.status(502).json({ message: "The upstream service is temporarily unavailable. Please try again." });
}
