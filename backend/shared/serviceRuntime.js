export function serviceUrl(name) {
    const raw = process.env[name];
    let url;
    try { url = new URL(raw); } catch { throw new Error(`${name} must be an HTTP(S) service origin.`); }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) {
        throw new Error(`${name} must be an HTTP(S) service origin.`);
    }
    return url.origin;
}

export function requireReady(isReady) {
    return (_req, res, next) => {
        if (isReady()) return next();
        return res.set("Retry-After", "5").status(503).json({
            code: "SERVICE_UNAVAILABLE",
            message: "The service is starting or temporarily unavailable."
        });
    };
}

export function registerHealth(app, isReady = () => true) {
    app.get("/health", (_req, res) => res.set("Cache-Control", "no-store").json({ status: "alive" }));
    app.get("/ready", (_req, res) => {
        const ready = isReady();
        return res.set("Cache-Control", "no-store").status(ready ? 200 : 503)
            .json({ status: ready ? "ready" : "starting" });
    });
}

export async function connectMongo(mongoose) {
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000 });
            console.log("MongoDB connected");
            return;
        } catch (error) {
            console.error("MongoDB startup connection failed", { attempt, name: error.name });
            if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 1000));
        }
    }
    process.exit(1);
}
