import { createHash, randomUUID } from "node:crypto";
import { normalizeEmail } from "../validators/auth.validator.js";

const WINDOW_MS = 15 * 60 * 1000;
const IP_LIMIT = 50;
const EMAIL_LIMIT = 10;

// Reserve both slots before running the controller so concurrent attempts cannot bypass the limit.
const reserve = `
local retry = 0
for i, key in ipairs(KEYS) do
    local ttl = redis.call("PTTL", key)
    if ttl >= 0 and tonumber(redis.call("HGET", key, "count") or "0") >= tonumber(ARGV[i]) then
        retry = math.max(retry, ttl, 1)
    end
end
if retry > 0 then return {retry} end

local result = {0}
for i, key in ipairs(KEYS) do
    local window = redis.call("HGET", key, "window")
    if not window or redis.call("PTTL", key) < 0 then
        window = ARGV[4]
        redis.call("HSET", key, "window", window, "count", 0)
        redis.call("PEXPIRE", key, ARGV[3])
    end
    redis.call("HINCRBY", key, "count", 1)
    result[i + 1] = window
end
return result
`;

const refund = `
for i, key in ipairs(KEYS) do
    if redis.call("HGET", key, "window") == ARGV[i] then
        local count = redis.call("HINCRBY", key, "count", -1)
        if count == 0 then redis.call("DEL", key) end
    end
end
return 1
`;

const digest = value => createHash("sha256").update(value).digest("hex");

export const manualAuthRateLimit = (operation, redis) => async (req, res, next) => {
    if (operation === "login" && typeof req.body?.token === "string" && req.body.token) return next();

    try {
        const email = normalizeEmail(req.body?.email);
        // Hash tag keeps both counters in the same slot for Redis Cluster.
        const prefix = `auth-limit:v2:{${operation}}`;
        const keys = [`${prefix}:ip:${digest(req.authClientIp)}`];
        if (email && email.length <= 254) keys.push(`${prefix}:email:${digest(email)}`);

        const [retryMs, ...windows] = await redis.eval(
            reserve, keys.length, ...keys, IP_LIMIT, EMAIL_LIMIT, WINDOW_MS, randomUUID()
        );
        if (retryMs > 0) {
            const retryAfter = Math.ceil(retryMs / 1000);
            res.set("Retry-After", String(retryAfter));
            const action = operation === "login" ? "sign-in" : "registration";
            return res.status(429).json({ message: `Too many ${action} attempts.`, retryAfter });
        }

        res.once("finish", () => {
            const status = res.statusCode;
            const succeeded = status >= 200 && status < 300;
            if (!succeeded && status < 500) return;
            // Successful registrations still count against the IP signup cap.
            const first = succeeded && operation === "register" ? 1 : 0;
            const released = keys.slice(first);
            if (released.length) {
                redis.eval(refund, released.length, ...released, ...windows.slice(first)).catch(error => {
                    console.error("Authentication rate limit refund failed:", error.message);
                });
            }
        });
    } catch (error) {
        console.error("Authentication rate limiter error:", error.message);
        return res.status(503).json({ message: "Authentication is temporarily unavailable." });
    }
    return next();
};
