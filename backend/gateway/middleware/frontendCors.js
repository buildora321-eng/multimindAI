import cors from "cors";

export function frontendCors(config = "http://localhost:5173") {
    const origins = new Set(config.split(",").map(value => {
        const url = new URL(value.trim());
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
            url.pathname !== "/" || url.search || url.hash) {
            throw new Error("FRONTEND_URL must contain comma-separated HTTP(S) origins.");
        }
        return url.origin;
    }));

    const middleware = cors({
        origin: (origin, done) => done(null, origins.has(origin)),
        credentials: true,
        exposedHeaders: ["Retry-After"]
    });

    return (req, res, next) => {
        res.vary("Origin");
        if (req.method === "OPTIONS" && req.get("Access-Control-Request-Method") && !origins.has(req.get("Origin"))) {
            return res.sendStatus(403);
        }
        return middleware(req, res, next);
    };
}
