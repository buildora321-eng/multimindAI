import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { ACTIVITY_WINDOW_MS, createKeepWarm, keepWarmTargets } from "../gateway/utils/keepWarm.js";
import { readBuildoraSsoSecret, signBuildoraToken } from "../services/auth/utils/buildoraSso.js";

const quietLog = { warn() {} };

test("keep-warm pings every service once per round and reports each state", async () => {
    const calls = [];
    const fetchImpl = async url => {
        calls.push(url);
        if (url.includes("chat")) return { ok: false };
        if (url.includes("agent")) throw new Error("asleep");
        return { ok: true };
    };
    const keepWarm = createKeepWarm({
        targets: keepWarmTargets({
            authService: "https://auth.example",
            chatService: "https://chat.example",
            agentService: "https://agent.example",
            buildoraUrl: "https://buildora.example"
        }),
        fetchImpl,
        log: quietLog
    });

    const [first, second] = await Promise.all([keepWarm.wake(), keepWarm.wake()]);
    assert.equal(first, second, "concurrent wakes share one round");
    assert.deepEqual(first, { auth: "ready", chat: "starting", agent: "unreachable", buildora: "ready" });
    assert.deepEqual(calls.sort(), [
        "https://agent.example/ready",
        "https://auth.example/ready",
        "https://buildora.example/healthz",
        "https://chat.example/ready"
    ]);
});

test("keep-warm stops pinging once nobody has used the app recently", async () => {
    let clock = 0;
    let pings = 0;
    const keepWarm = createKeepWarm({
        targets: { auth: "https://auth.example/ready" },
        fetchImpl: async () => { pings++; return { ok: true }; },
        now: () => clock,
        log: quietLog
    });
    const next = () => {};

    await keepWarm.tick();
    assert.equal(pings, 1, "active right after start");

    clock += ACTIVITY_WINDOW_MS + 1;
    assert.equal(keepWarm.tick(), null, "idle: let services sleep");

    keepWarm.trackActivity({ path: "/ready" }, null, next);
    assert.equal(keepWarm.tick(), null, "health probes are not visitors");

    keepWarm.trackActivity({ path: "/api/chat" }, null, next);
    await keepWarm.tick();
    assert.equal(pings, 2, "a real request keeps services warm again");
});

test("Buildora token is a valid one-minute HS256 JWT for the signed-in user", () => {
    const secret = "s".repeat(40);
    const user = { _id: "abc123", email: "person@example.com", name: "Person", authProviders: ["local", "google"] };
    const token = signBuildoraToken(user, secret, 1_000_000);
    const [header, payload, signature] = token.split(".");

    assert.equal(signature, createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url"));
    assert.deepEqual(JSON.parse(Buffer.from(header, "base64url")), { alg: "HS256", typ: "JWT" });
    const claims = JSON.parse(Buffer.from(payload, "base64url"));
    assert.equal(claims.iss, "multimindai");
    assert.equal(claims.aud, "buildora");
    assert.equal(claims.sub, "abc123");
    assert.equal(claims.email, "person@example.com");
    assert.equal(claims.email_verified, true);
    assert.equal(claims.exp - claims.iat, 60);
    assert.notEqual(JSON.parse(Buffer.from(signBuildoraToken(user, secret).split(".")[1], "base64url")).jti, claims.jti);

    const local = JSON.parse(Buffer.from(signBuildoraToken({ ...user, authProviders: ["local"] }, secret).split(".")[1], "base64url"));
    assert.equal(local.email_verified, false, "password sign-up never verified the email");
});

test("Buildora SSO stays off until a long enough secret is configured", () => {
    assert.equal(readBuildoraSsoSecret({}), null);
    assert.equal(readBuildoraSsoSecret({ BUILDORA_SSO_SECRET: "short" }), null);
    assert.equal(readBuildoraSsoSecret({ BUILDORA_SSO_SECRET: ` ${"x".repeat(32)} ` }), "x".repeat(32));
});
