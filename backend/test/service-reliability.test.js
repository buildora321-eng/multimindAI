import assert from "node:assert/strict";
import { once } from "node:events";
import { createRequire } from "node:module";
import { test } from "node:test";
import { upstreamOptions } from "../gateway/utils/upstream.js";
import { proxyError } from "../gateway/utils/proxyError.js";
import { registerHealth, requireReady, serviceUrl } from "../shared/serviceRuntime.js";

const require = createRequire(new URL("../gateway/package.json", import.meta.url));
const express = require("express");
const proxy = require("express-http-proxy");

async function listen(t, app) {
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => { server.closeAllConnections(); server.close(); });
    return `http://127.0.0.1:${server.address().port}`;
}

test("readiness gates service routes while liveness stays available", async t => {
    let ready = false;
    const app = express();
    registerHealth(app, () => ready);
    app.get("/work", requireReady(() => ready), (_req, res) => res.sendStatus(200));
    const url = await listen(t, app);
    assert.equal((await fetch(url + "/health")).status, 200);
    assert.equal((await fetch(url + "/ready")).status, 503);
    const work = await fetch(url + "/work");
    assert.equal(work.status, 503);
    assert.equal(work.headers.get("retry-after"), "5");
    ready = true;
    assert.equal((await fetch(url + "/ready")).status, 200);
    assert.equal((await fetch(url + "/work")).status, 200);
});

test("proxy caps a hung response and distinguishes app throttling from upstream pages", async t => {
    let writes = 0;
    const upstream = express();
    upstream.post("/hang", () => { writes++; });
    upstream.post("/login", (_req, res) => res.set("Retry-After", "7").status(429).json({ retryAfter: 7 }));
    upstream.get("/wake", (_req, res) => res.type("html").send("<h1>Starting</h1>"));
    upstream.get("/limited", (_req, res) => res.set("cf-mitigated", "challenge").status(429).send("Challenge"));
    const target = await listen(t, upstream);
    const gateway = express();
    gateway.use(proxy(target, { ...upstreamOptions("auth", 1000), proxyErrorHandler: proxyError }));
    const url = await listen(t, gateway);

    const limited = await fetch(url + "/login", { method: "POST" });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("retry-after"), "7");
    assert.equal((await fetch(url + "/wake")).status, 503);
    assert.equal((await fetch(url + "/limited")).status, 503);
    const hung = await fetch(url + "/hang", { method: "POST", signal: AbortSignal.timeout(4000) });
    assert.equal(hung.status, 504);
    assert.equal((await hung.json()).code, "SERVICE_UNAVAILABLE");
    assert.equal(writes, 1);
});

test("service origins support internal and public hosts and reject credential-bearing URLs", () => {
    const name = "MULTIMIND_TEST_SERVICE";
    try {
        process.env[name] = "http://chat-service:8002/";
        assert.equal(serviceUrl(name), "http://chat-service:8002");
        process.env[name] = "https://chat.example.test/";
        assert.equal(serviceUrl(name), "https://chat.example.test");
        process.env[name] = "https://username:password@chat.example.test/";
        assert.throws(() => serviceUrl(name), /must be an HTTP/);
    } finally {
        delete process.env[name];
    }
});

test("Agent-to-Chat retries history reads but sends each message write only once", async t => {
    const { readChatMessages, saveChatMessage } = await import("../services/agent/utils/chatService.js");
    let reads = 0;
    let writes = 0;
    const app = express();
    app.get("/get-messages/:id", (_req, res) => {
        reads++;
        if (reads === 1) return res.type("html").send("<h1>Starting</h1>");
        if (reads === 2) return res.sendStatus(503);
        return res.json([{ role: "user", content: "fixture" }]);
    });
    app.post("/save-message", (_req, res) => {
        writes++;
        if (writes === 2) return res.redirect(307, "/save-message");
        return res.sendStatus(503);
    });
    const url = await listen(t, app);
    const previous = process.env.CHAT_SERVICE;
    process.env.CHAT_SERVICE = url;
    try {
        const { data } = await readChatMessages("fixture", {});
        assert.equal(data.length, 1);
        assert.equal(reads, 3);
        await assert.rejects(saveChatMessage({ content: "fixture" }, {}), error => error.response?.status === 503);
        assert.equal(writes, 1);
        await assert.rejects(saveChatMessage({ content: "fixture" }, {}), error => error.response?.status === 307);
        assert.equal(writes, 2);
    } finally {
        if (previous === undefined) delete process.env.CHAT_SERVICE;
        else process.env.CHAT_SERVICE = previous;
    }
});

test("frontend read retries are bounded and skip 401 and genuine 429", async () => {
    const { readWithRetry } = await import("../../frontend/src/features/apiAvailability.js");
    let calls = 0;
    const response = await readWithRetry(async signal => {
        assert.equal(signal.aborted, false);
        if (++calls < 3) throw { response: { status: 502 } };
        return "fixture";
    });
    assert.equal(response, "fixture");
    assert.equal(calls, 3);
    for (const status of [401, 429]) {
        let attempts = 0;
        const error = { response: { status } };
        await assert.rejects(readWithRetry(async () => { attempts++; throw error; }), value => value === error);
        assert.equal(attempts, 1);
    }
});
