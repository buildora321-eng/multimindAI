import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import { test } from "node:test";
import { frontendCors } from "../gateway/middleware/frontendCors.js";
import { proxyError } from "../gateway/utils/proxyError.js";
import { createAuthProxy } from "../gateway/utils/authProxy.js";

const require = createRequire(new URL("../gateway/package.json", import.meta.url));
const express = require("express");
const proxy = require("express-http-proxy");
const production = "https://multimindai-frontend.onrender.com";
const local = "http://localhost:5173";

async function start(app) {
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    return { server, url: `http://127.0.0.1:${server.address().port}` };
}

test("local and Render origins receive credentialed CORS on preflight, cookies and error responses", async t => {
    let calls = 0;
    const upstream = express();
    upstream.all("/{*path}", (req, res) => {
        calls++;
        const status = Number(req.path.slice(1));
        if (status === 429) res.set("Retry-After", "17");
        if (status === 200) res.cookie("session", "fixture", { httpOnly: true });
        res.status(status).json({ message: "fixture" });
    });

    const target = await start(upstream);
    t.after(() => target.server.close());
    const offline = await start(express());
    await new Promise(resolve => offline.server.close(resolve));

    const app = express();
    app.use(frontendCors(`${production}/, ${local}`));
    app.use("/api/auth", proxy(target.url, { proxyErrorHandler: proxyError }));
    app.use("/unreachable", proxy(offline.url, { proxyErrorHandler: proxyError }));
    const gateway = await start(app);
    t.after(() => gateway.server.close());

    for (const origin of [local, production]) {
        const preflight = await fetch(gateway.url + "/api/auth/200", {
            method: "OPTIONS",
            headers: { Origin: origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" }
        });
        assert.equal(preflight.status, 204);
        assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
        assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");
        assert.match(preflight.headers.get("access-control-allow-headers"), /content-type/i);

        for (const status of [200, 401, 429, 500, 502]) {
            const path = status === 502 ? "/unreachable" : `/api/auth/${status}`;
            const res = await fetch(gateway.url + path, { headers: { Origin: origin } });
            assert.equal(res.status, status);
            assert.equal(res.headers.get("access-control-allow-origin"), origin);
            assert.equal(res.headers.get("access-control-allow-credentials"), "true");
            assert.match(res.headers.get("vary"), /Origin/i);
            if (status === 429) {
                assert.equal(res.headers.get("retry-after"), "17");
                assert.match(res.headers.get("access-control-expose-headers"), /Retry-After/i);
            }
            if (status === 200) assert.match(res.headers.get("set-cookie"), /session=fixture/);
            if (status === 502) assert.match((await res.json()).message, /temporarily unavailable/);
        }
    }

    const denied = await fetch(gateway.url + "/api/auth/200", {
        method: "OPTIONS",
        headers: { Origin: "https://untrusted.example", "Access-Control-Request-Method": "POST" }
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
    assert.equal(calls, 8);
    assert.throws(() => frontendCors("*"));
    assert.throws(() => frontendCors("https://example.test/path"));
});

test("gateway handles anonymous session checks locally and preserves upstream validation for cookies", async t => {
    const requests = [];
    const upstream = express();
    upstream.get("/me", (req, res) => {
        requests.push(req.headers);
        if (req.headers.cookie === "session=throttled") {
            return res.set("Retry-After", "14").status(429).send("Too Many Requests");
        }
        if (req.headers.cookie === "session=expired") {
            return res.status(401).json({ message: "Your session has expired. Please sign in again." });
        }
        return res.json({ _id: "fixture-user", name: "Fixture" });
    });
    const target = await start(upstream);
    t.after(() => target.server.close());

    const app = express();
    app.set("trust proxy", 1);
    app.use(frontendCors(production));
    app.use("/api/auth", createAuthProxy({
        authService: target.url,
        authGatewaySecret: "fixture-gateway-secret",
        trustProxyHops: "1",
        getSessionId: req => /^session=([^;]+)/.exec(req.headers.cookie || "")?.[1]
    }));
    const gateway = await start(app);
    t.after(() => gateway.server.close());
    const url = gateway.url + "/api/auth/me";

    const anonymous = await fetch(url, { headers: { Origin: production } });
    assert.equal(anonymous.status, 401);
    assert.deepEqual(await anonymous.json(), { message: "Authentication required." });
    assert.equal(anonymous.headers.get("access-control-allow-origin"), production);
    assert.equal(requests.length, 0);

    const preflight = await fetch(gateway.url + "/api/auth/login", {
        method: "OPTIONS",
        headers: { Origin: production, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" }
    });
    assert.equal(preflight.status, 204);
    assert.equal(requests.length, 0);

    const headers = {
        Origin: production,
        "X-Forwarded-For": "198.51.100.23, 203.0.113.25",
        "X-Client-IP": "198.51.100.50",
        "X-Auth-Gateway-Secret": "caller-supplied"
    };
    const missingIngress = await fetch(url, { headers: { Origin: production, Cookie: "session=fixture" } });
    assert.equal(missingIngress.status, 503);
    assert.equal(requests.length, 0);

    const valid = await fetch(url, { headers: { ...headers, Cookie: "session=fixture" } });
    assert.equal(valid.status, 200);
    assert.equal((await valid.json())._id, "fixture-user");
    assert.equal(requests[0]["x-client-ip"], "203.0.113.25");
    assert.equal(requests[0]["x-auth-gateway-secret"], "fixture-gateway-secret");

    const expired = await fetch(url, { headers: { ...headers, Cookie: "session=expired" } });
    assert.equal(expired.status, 401);
    assert.match((await expired.json()).message, /expired/);

    const limited = await fetch(url, { headers: { ...headers, Cookie: "session=throttled" } });
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("retry-after"), "14");
    assert.equal(limited.headers.get("access-control-allow-origin"), production);
    assert.equal(requests.length, 3);
});
