export const SERVICE_TIMEOUT_MS = 75_000;
export const AGENT_TIMEOUT_MS = 240_000;
const unavailableStatuses = new Set([502, 503, 504]);

export function upstreamOptions(service, timeout = SERVICE_TIMEOUT_MS) {
    return {
        proxyReqOptDecorator(options) {
            options.signal = AbortSignal.timeout(timeout);
            return options;
        },
        userResHeaderDecorator(headers, req, res, _proxyReq, upstream) {
            const status = upstream.statusCode;
            const contentType = upstream.headers["content-type"] ?? "";
            const expectsJson = service !== "generated";
            const challenge = upstream.headers["cf-mitigated"] === "challenge";
            const authAttempt = service === "auth" && req.method === "POST" &&
                /^\/(?:login|register)\/?$/i.test(req.path);
            const appRateLimit = status === 429 && authAttempt && contentType.startsWith("application/json") && !challenge;
            const startupPage = expectsJson && status >= 200 && status < 300 && contentType.startsWith("text/html");
            const unexpectedLimit = status === 429 && !appRateLimit;
            if (startupPage || unexpectedLimit || unavailableStatuses.has(status)) {
                console.warn("Gateway upstream unavailable", {
                    service, method: req.method, status, challenge,
                    upstreamRequestId: upstream.headers["rndr-id"]
                });
                if (startupPage || unexpectedLimit) {
                    res.status(503);
                    headers["cache-control"] = "no-store";
                }
            }
            return headers;
        }
    };
}
