import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import Redis from "ioredis";
import { gatewaySecretHeader, normalizeClientIp, requireAuthGateway } from "../shared/auth/middleware/gatewayAuth.js";
import { manualAuthRateLimit } from "../shared/auth/middleware/rateLimit.js";

const require = createRequire(new URL("../gateway/package.json", import.meta.url));
const express = require("express");

function response() {
    return Object.assign(new EventEmitter(), {
        statusCode: 200,
        headers: {},
        set(name, value) { this.headers[name] = value; },
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; }
    });
}

test("one trusted hop resolves the Render-appended address and ignores an earlier supplied value", () => {
    const app = express();
    const request = Object.assign(Object.create(app.request), {
        socket: { remoteAddress: "10.0.0.1" },
        headers: { "x-forwarded-for": "198.51.100.99, 203.0.113.25", "x-client-ip": "198.51.100.88" }
    });
    assert.equal(request.ip, "10.0.0.1");
    app.set("trust proxy", 1);
    assert.equal(request.ip, "203.0.113.25");
    assert.deepEqual(request.ips, ["203.0.113.25"]);
    assert.equal(normalizeClientIp("::ffff:203.0.113.25"), "203.0.113.25");
    assert.equal(normalizeClientIp("2001:0db8:0000::1"), "2001:db8::1");
});

test("auth rejects direct or forged gateway requests before using a client IP", () => {
    const secret = randomUUID();
    const guard = requireAuthGateway(secret);
    const headers = { "x-client-ip": "203.0.113.25" };
    const req = { get: name => headers[name] };
    let proceeded = 0;
    const next = () => proceeded++;
    assert.equal(guard(req, response(), next).statusCode, 403);
    headers[gatewaySecretHeader] = randomUUID();
    assert.equal(guard(req, response(), next).statusCode, 403);
    headers[gatewaySecretHeader] = secret;
    headers["x-client-ip"] = "203.0.113.25, 198.51.100.2";
    assert.equal(guard(req, response(), next).statusCode, 503);
    headers["x-client-ip"] = "203.0.113.25";
    guard(req, response(), next);
    assert.equal(proceeded, 1);
    assert.equal(req.authClientIp, "203.0.113.25");
});

function mockRedis(results) {
    const calls = [];
    return { calls, async eval(...args) {
        calls.push(args);
        return results.shift();
    } };
}

const request = { authClientIp: "203.0.113.25", body: { email: "a@example.test" } };

test("blocked attempts return the remaining wait in the header and body", async () => {
    const redis = mockRedis([[1201]]);
    const res = response();
    await manualAuthRateLimit("login", redis)(request, res, () => assert.fail("blocked"));
    assert.equal(res.statusCode, 429);
    assert.equal(res.headers["Retry-After"], "2");
    assert.equal(res.body.retryAfter, 2);
});

test("login successes refund both slots and registration successes retain the signup IP count", async () => {
    for (const operation of ["login", "register"]) {
        const redis = mockRedis([[0, "ip-window", "email-window"], 1]);
        const res = response();
        await manualAuthRateLimit(operation, redis)(request, res, () => res.emit("finish"));
        const [, count, ...args] = redis.calls[1];
        assert.match(redis.calls[0][2], new RegExp(`\\{${operation}\\}`));
        assert.equal(count, operation === "login" ? 2 : 1);
        assert.equal(args.at(-1), "email-window");
    }
});

test("failed passwords retain their reservations and Firebase bypass is scoped to login", async () => {
    const redis = mockRedis([[0, "ip-window", "email-window"], [0, "ip-window", "email-window"]]);
    const res = response().status(401);
    await manualAuthRateLimit("login", redis)(request, res, () => res.emit("finish"));
    assert.equal(redis.calls.length, 1);
    const firebase = { ...request, body: { ...request.body, token: "firebase-token" } };
    await manualAuthRateLimit("login", redis)(firebase, response(), () => {});
    assert.equal(redis.calls.length, 1);
    await manualAuthRateLimit("register", redis)(firebase, response(), () => {});
    assert.equal(redis.calls.length, 2);
});

test("Redis scripts reserve concurrently and keep login and registration separate", {
    skip: !process.env.RATE_LIMIT_TEST_REDIS_URL
}, async () => {
    const redis = new Redis(process.env.RATE_LIMIT_TEST_REDIS_URL, { keyPrefix: `auth-test:${randomUUID()}:` });
    const attempt = async (operation, status = 401) => {
        const res = response().status(status);
        await manualAuthRateLimit(operation, redis)(request, res, () => res.emit("finish"));
        return res;
    };
    try {
        const logins = await Promise.all(Array.from({ length: 12 }, () => attempt("login")));
        assert.equal(logins.filter(res => res.statusCode === 429).length, 2);
        assert(logins.every(res => res.statusCode === 401 || res.body.retryAfter <= 900));
        assert.equal((await attempt("register", 201)).statusCode, 201);
        assert.equal((await attempt("login")).statusCode, 429);
    } finally {
        await redis.quit();
    }
});
