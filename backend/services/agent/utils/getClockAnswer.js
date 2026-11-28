const zones = new Map([
    ["dhaka", "Asia/Dhaka"],
    ["bangladesh", "Asia/Dhaka"],
    ["dhaka bangladesh", "Asia/Dhaka"],
    ["utc", "UTC"],
    ["gmt", "UTC"]
]);

const normalizePlace = place => place.toLowerCase().replace(/[,_]+/g, " ").replace(/\s+/g, " ").trim();

for (const zone of Intl.supportedValuesOf("timeZone")) {
    const city = normalizePlace(zone.split("/").at(-1));
    if (!zones.has(city)) zones.set(city, zone);
    else if (city !== "dhaka" && zones.get(city) !== zone) zones.set(city, null);
}

const clockQuestion = /^(?:please\s+)?(?:(?:what(?:(?:'s|\u2019s| is)\s+(?:the\s+)?|\s+(?=time\s+is it\b)))|(?:tell me\s+(?:the\s+)?))?(?:(?:current\s+|local\s+|current local\s+)?(time|date)(?:\s+is it)?|what (day|date) is it)\s+(?:right now\s+|now\s+|today\s+)?in\s+([\p{L}\p{N} ,._+/'\u2019-]+?)(?:\s+right now|\s+now|\s+today)?[\s.?!]*$/iu;

export const getClockAnswer = (prompt, now = new Date()) => {
    if (typeof prompt !== "string") return null;
    const match = clockQuestion.exec(prompt.trim());
    if (!match) return null;

    const [, requested, alternate, place] = match;
    let timeZone = zones.get(normalizePlace(place));
    if (/^[a-z_]+\/[a-z0-9_+/-]+$/i.test(place)) {
        try {
            timeZone = new Intl.DateTimeFormat("en", { timeZone: place }).resolvedOptions().timeZone;
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
        }
    }

    if (!timeZone) {
        return "Which time zone should I use? Try a city such as Dhaka or an IANA time zone such as Asia/Dhaka.";
    }

    const clockOptions = (requested ?? alternate).toLowerCase() === "time"
        ? { hour: "numeric", minute: "2-digit", hour12: true, timeZoneName: "shortOffset" }
        : {};
    const local = new Intl.DateTimeFormat("en-US", {
        timeZone, weekday: "long", year: "numeric", month: "long", day: "numeric", ...clockOptions
    }).format(now);

    return `**${local}** (${timeZone})`;
};
