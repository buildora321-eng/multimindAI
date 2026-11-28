
import "dotenv/config"
import express from "express";
import Proxy from "express-http-proxy";
import cookieParser from "cookie-parser";
import morgan from "morgan";

import { getCurrentUser } from "./controllers/user.controller.js";
import protect from "./middleware/auth.middleware.js";
import { frontendCors } from "./middleware/frontendCors.js";
import { proxyError } from "./utils/proxyError.js";
import { proxyWithHeader } from "./utils/proxyWithHeader.js";
import { gatewaySecretHeader, normalizeClientIp, readGatewaySecret } from "../shared/auth/middleware/gatewayAuth.js";

const port = process.env.PORT;
const app = express();
const authGatewaySecret = readGatewaySecret();
const trustProxyHops = process.env.TRUST_PROXY_HOPS ?? (process.env.RENDER === "true" ? "1" : "0");
if (trustProxyHops !== "0" && trustProxyHops !== "1") {
    throw new Error("TRUST_PROXY_HOPS must be 0 for direct connections or 1 for Render ingress.");
}
app.set("trust proxy", Number(trustProxyHops));

app.use(frontendCors(process.env.FRONTEND_URL));

app.use(morgan("dev"));
app.use(cookieParser());

// Existing authentication routes
app.use("/api/auth", (req, res, next) => {
    const clientIp = normalizeClientIp(req.ip);
    if (!clientIp || (trustProxyHops === "1" && !req.ips.length)) {
        return res.status(503).json({ message: "Authentication is temporarily unavailable." });
    }
    req.authClientIp = clientIp;
    next();
}, Proxy(process.env.AUTH_SERVICE, {
    proxyErrorHandler: proxyError,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
        proxyReqOpts.headers["x-client-ip"] = srcReq.authClientIp;
        proxyReqOpts.headers[gatewaySecretHeader] = authGatewaySecret;
        return proxyReqOpts;
    }
}));

// Generated PDF and PPT files
// Forward requests to the agent service (port 8003)
app.use(
    "/generated",
    Proxy(process.env.AGENT_SERVICE, {
        proxyErrorHandler: proxyError,
        proxyReqPathResolver: (req) => `/generated${req.url}`
    })
);

// Existing chat routes
app.use(
    "/api/chat",
    protect,
    proxyWithHeader(process.env.CHAT_SERVICE)
);

// Existing agent routes
app.use(
    "/api/agent",
    protect,
    proxyWithHeader(process.env.AGENT_SERVICE, { limit: "6mb" })
);

// Current user route
app.get("/api/me", protect, getCurrentUser);

app.get("/", (req, res) => {
    res.json({
        message: "hey buddy im gateway"
    });
});

app.listen(port, () => {
    console.log(`gateway started at ${port}`);
});
