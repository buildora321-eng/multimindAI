
import "dotenv/config"
import express from "express";
import Proxy from "express-http-proxy";
import cookieParser from "cookie-parser";
import morgan from "morgan";

import { getCurrentUser } from "./controllers/user.controller.js";
import protect from "./middleware/auth.middleware.js";
import { frontendCors } from "./middleware/frontendCors.js";
import { proxyError } from "./utils/proxyError.js";
import { upstreamOptions, AGENT_TIMEOUT_MS } from "./utils/upstream.js";
import { registerHealth, serviceUrl } from "../shared/serviceRuntime.js";
import redis from "../shared/redis/redis.js";
import { proxyWithHeader } from "./utils/proxyWithHeader.js";
import { createAuthProxy } from "./utils/authProxy.js";
import { readGatewaySecret } from "../shared/auth/middleware/gatewayAuth.js";
import { getSessionId } from "../shared/auth/session.js";
import { createKeepWarm, keepWarmTargets } from "./utils/keepWarm.js";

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
registerHealth(app, () => redis.status === "ready");

const authService = serviceUrl("AUTH_SERVICE");
const chatService = serviceUrl("CHAT_SERVICE");
const agentService = serviceUrl("AGENT_SERVICE");
const buildoraUrl = process.env.BUILDORA_URL ? serviceUrl("BUILDORA_URL") : null;

const keepWarm = createKeepWarm({
    targets: keepWarmTargets({ authService, chatService, agentService, buildoraUrl })
});
app.use(keepWarm.trackActivity);

// The frontend calls this as soon as the page opens, so every backend service
// starts waking in parallel instead of one after another as features are used.
app.get("/api/wake", (_req, res) => {
    keepWarm.wake();
    return res.set("Cache-Control", "no-store").status(202).json({ status: "waking" });
});

app.use("/api/auth", createAuthProxy({
    authService,
    authGatewaySecret,
    trustProxyHops,
    getSessionId
}));

// Generated PDF and PPT files
// Forward requests to the agent service (port 8003)
app.use(
    "/generated",
    Proxy(agentService, {
        ...upstreamOptions("generated", AGENT_TIMEOUT_MS),
        proxyErrorHandler: proxyError,
        proxyReqPathResolver: (req) => `/generated${req.url}`
    })
);

// Existing chat routes
app.use(
    "/api/chat",
    protect,
    proxyWithHeader(chatService, "chat")
);

// Existing agent routes
app.use(
    "/api/agent",
    protect,
    proxyWithHeader(agentService, "agent", { limit: "6mb" })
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
    // The gateway only starts because someone is visiting, so wake the rest now.
    keepWarm.wake();
    keepWarm.start();
});
