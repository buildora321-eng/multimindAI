import assert from "node:assert/strict";
import { test } from "node:test";
import { CodingProviderError, createCodingModel, invokeCodingStage } from "../services/agent/utils/codingProvider.js";

test("healthy OpenRouter remains the primary coding provider", async () => {
    const model = createCodingModel({ invoke: async prompt => ({ content: prompt }) }, {
        invoke: () => assert.fail("unexpected fallback")
    });
    assert.deepEqual(await model.invoke("code"), { content: "code" });
});

for (const error of [Object.assign(new Error("Invalid credential"), { status: 401 }), new Error("User not found.")]) {
    test(`coding falls back for ${error.status ?? "provider user-not-found"} and keeps that provider on retry`, async () => {
        let primaryCalls = 0;
        const model = createCodingModel({ invoke: async () => { primaryCalls++; throw error; } }, {
            invoke: async prompt => ({ content: prompt })
        });
        assert.deepEqual(await model.invoke("first"), { content: "first" });
        assert.deepEqual(await model.invoke("retry"), { content: "retry" });
        assert.equal(primaryCalls, 1);
    });
}

test("missing OpenRouter configuration uses Groq and unrelated provider errors stay scoped", async () => {
    const model = createCodingModel(null, { invoke: async () => ({ content: "groq" }) });
    assert.equal((await model.invoke("code")).content, "groq");

    const primaryFailure = createCodingModel({
        invoke: async () => { throw Object.assign(new Error("provider quota"), { status: 429 }); }
    }, { invoke: () => assert.fail("unexpected fallback") });
    await assert.rejects(primaryFailure.invoke("code"), error => error instanceof CodingProviderError && error.status === 429);

    await assert.rejects(invokeCodingStage({ invoke: () => { throw new Error("sensitive details"); } },
        "groq", "intent classification", "code"), error =>
        error instanceof CodingProviderError && !error.message.includes("sensitive details"));
});
