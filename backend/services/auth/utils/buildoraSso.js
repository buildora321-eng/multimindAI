import { createHmac, randomBytes, randomUUID } from "node:crypto"

// A short-lived HS256 JWT that tells Buildora who is signed in to MultimindAI.
// Buildora verifies it with the same shared secret (MULTIMIND_SSO_SECRET there)
// and accepts each token once, so a leaked link is useless after one minute.
export const BUILDORA_SSO_ISSUER = "multimindai"
export const BUILDORA_SSO_AUDIENCE = "buildora"
export const BUILDORA_SSO_TTL_SECONDS = 60
const MIN_SECRET_LENGTH = 32

export const readBuildoraSsoSecret = (env = process.env) => {
    const secret = env.BUILDORA_SSO_SECRET?.trim()
    return secret && secret.length >= MIN_SECRET_LENGTH ? secret : null
}

const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url")

export function signBuildoraToken(user, secret, nowMs = Date.now()) {
    const issuedAt = Math.floor(nowMs / 1000)
    const header = encode({ alg: "HS256", typ: "JWT" })
    const payload = encode({
        iss: BUILDORA_SSO_ISSUER,
        aud: BUILDORA_SSO_AUDIENCE,
        ...buildoraIdentity(user),
        jti: randomUUID(),
        iat: issuedAt,
        exp: issuedAt + BUILDORA_SSO_TTL_SECONDS
    })
    const signature = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url")
    return `${header}.${payload}.${signature}`
}

// Without a shared secret, MultimindAI hands Buildora a one-time code instead:
// Buildora's server redeems it here (through the gateway) for the identity.
// Codes are random, single-use and live one minute, so they cannot be guessed
// and a leaked one is useless once Buildora has used it.
const CODE_PREFIX = "buildora-sso-"
const CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/

export const buildoraIdentity = user => ({
    sub: String(user._id),
    email: user.email,
    name: user.name || "",
    // Google sign-in (and linking Google to an account) requires a verified
    // Google email; password sign-up does not verify the email.
    email_verified: Boolean(user.authProviders?.includes("google"))
})

export async function createBuildoraCode(user, redis) {
    const code = randomBytes(32).toString("base64url")
    await redis.set(CODE_PREFIX + code, JSON.stringify(buildoraIdentity(user)), "EX", BUILDORA_SSO_TTL_SECONDS)
    return code
}

// Returns the identity once, then never again; null for unknown or used codes.
export async function redeemBuildoraCode(code, redis) {
    if (typeof code !== "string" || !CODE_PATTERN.test(code)) return null
    const raw = await redis.getdel(CODE_PREFIX + code)
    return raw ? JSON.parse(raw) : null
}
