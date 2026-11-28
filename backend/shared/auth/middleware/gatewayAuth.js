import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export const gatewaySecretHeader = "x-auth-gateway-secret";

export function readGatewaySecret() {
    const secret = process.env.AUTH_GATEWAY_SECRET;
    if (!secret || secret.length < 32 || !/^[a-zA-Z0-9_-]+$/.test(secret)) {
        throw new Error("AUTH_GATEWAY_SECRET must be a shared, URL-safe secret of at least 32 characters.");
    }
    return secret;
}

export function normalizeClientIp(value) {
    if (typeof value !== "string" || !isIP(value) || value.includes("%")) return null;
    if (isIP(value) === 4) return value;

    const ipv6 = new URL(`http://[${value}]/`).hostname.slice(1, -1);
    const mapped = /^::ffff:([0-9a-f]+):([0-9a-f]+)$/.exec(ipv6);
    if (!mapped) return ipv6;
    const high = Number.parseInt(mapped[1], 16);
    const low = Number.parseInt(mapped[2], 16);
    return [high >> 8, high & 255, low >> 8, low & 255].join(".");
}

export function requireAuthGateway(secret) {
    const expected = Buffer.from(secret);
    return (req, res, next) => {
        const supplied = Buffer.from(req.get(gatewaySecretHeader) || "");
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
            return res.status(403).json({ message: "Authentication requests must use the API gateway." });
        }
        const ip = normalizeClientIp(req.get("x-client-ip"));
        if (!ip) return res.status(503).json({ message: "Authentication is temporarily unavailable." });
        req.authClientIp = ip;
        next();
    };
}
