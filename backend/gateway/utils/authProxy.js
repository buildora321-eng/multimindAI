import express from "express";
import proxy from "express-http-proxy";
import { gatewaySecretHeader, normalizeClientIp } from "../../shared/auth/middleware/gatewayAuth.js";
import { proxyError } from "./proxyError.js";

export function createAuthProxy({ authService, authGatewaySecret, trustProxyHops, getSessionId }) {
    const router = express.Router();

    // Without a cookie, the auth service would also return 401 without consulting Redis.
    router.get("/me", (req, res, next) => {
        if (!getSessionId(req)) return res.status(401).json({ message: "Authentication required." });
        return next();
    });

    router.use((req, res, next) => {
        const clientIp = normalizeClientIp(req.ip);
        if (!clientIp || (trustProxyHops === "1" && !req.ips.length)) {
            return res.status(503).json({ message: "Authentication is temporarily unavailable." });
        }
        req.authClientIp = clientIp;
        return next();
    }, proxy(authService, {
        proxyErrorHandler: proxyError,
        proxyReqOptDecorator: (options, req) => {
            options.headers["x-client-ip"] = req.authClientIp;
            options.headers[gatewaySecretHeader] = authGatewaySecret;
            return options;
        },
        userResHeaderDecorator: (headers, req, res, proxyReq, upstream) => {
            if (upstream.statusCode === 429 &&
                (req.path === "/me" || !upstream.headers["content-type"]?.startsWith("application/json"))) {
                console.warn("Unexpected upstream authentication rate limit", {
                    sessionCheck: req.path === "/me",
                    challenge: upstream.headers["cf-mitigated"] === "challenge",
                    upstreamRequestId: upstream.headers["rndr-id"]
                });
            }
            return headers;
        }
    }));
    return router;
}
