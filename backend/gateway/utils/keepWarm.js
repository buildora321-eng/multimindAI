// Render's free plan puts a service to sleep after 15 minutes without inbound
// traffic, and each sleeping service only wakes when something calls it. The
// gateway is the one service visitors reach, so it wakes the others for them:
// once when it starts, whenever the frontend asks (GET /api/wake), and every
// few minutes for as long as people are using the app. When nobody has used
// the app for a while the pings stop, so the services can sleep again and the
// free monthly instance hours are not spent on an idle site.

export const WAKE_TIMEOUT_MS = 90_000;
export const KEEP_WARM_INTERVAL_MS = 10 * 60_000;
export const ACTIVITY_WINDOW_MS = 14 * 60_000;

const probePaths = new Set(["/health", "/ready"]);

export function createKeepWarm({
    targets,
    fetchImpl = fetch,
    now = Date.now,
    timeoutMs = WAKE_TIMEOUT_MS,
    log = console
}) {
    let lastActivity = now();
    let inFlight = null;

    const ping = async ([name, url]) => {
        try {
            const response = await fetchImpl(url, {
                headers: { "cache-control": "no-store" },
                signal: AbortSignal.timeout(timeoutMs)
            });
            return [name, response.ok ? "ready" : "starting"];
        } catch {
            return [name, "unreachable"];
        }
    };

    // Concurrent callers share one round of pings, so a burst of visitors (or
    // repeated calls to the public wake route) cannot multiply outbound traffic.
    const wake = () => {
        inFlight ??= Promise.all(Object.entries(targets).map(ping))
            .then(results => {
                const status = Object.fromEntries(results);
                const asleep = results.filter(([, state]) => state !== "ready").map(([name]) => name);
                if (asleep.length) log.warn("Keep-warm: services not ready yet", status);
                return status;
            })
            .finally(() => { inFlight = null; });
        return inFlight;
    };

    const isActive = () => now() - lastActivity < ACTIVITY_WINDOW_MS;

    return {
        wake,
        isActive,
        // Render's own health checks must not count as a visitor, or the
        // services would never be allowed to sleep.
        trackActivity(req, _res, next) {
            if (!probePaths.has(req.path)) lastActivity = now();
            next();
        },
        tick() {
            return isActive() ? wake() : null;
        },
        start(intervalMs = KEEP_WARM_INTERVAL_MS) {
            const timer = setInterval(() => { this.tick(); }, intervalMs);
            timer.unref?.();
            return timer;
        }
    };
}

export function keepWarmTargets({ authService, chatService, agentService, buildoraUrl }) {
    const targets = {
        auth: new URL("/ready", authService).href,
        chat: new URL("/ready", chatService).href,
        agent: new URL("/ready", agentService).href
    };
    if (buildoraUrl) targets.buildora = new URL("/healthz", buildoraUrl).href;
    return targets;
}
