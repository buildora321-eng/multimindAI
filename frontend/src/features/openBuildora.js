import api from "../../utils/axios"

export const BUILDORA_URL = (import.meta.env.VITE_BUILDORA_URL || "https://buildora-mmix.onrender.com")
    .replace(/\/+$/, "")

// Opens Buildora in a new tab, already signed in as the current MultimindAI user.
// The tab has to be opened synchronously inside the click, or the browser's
// popup blocker would stop it; it is pointed at Buildora once the token arrives.
// The token travels in the URL fragment, which browsers never send to a server
// or put in a Referer header.
export async function openBuildora(isSignedIn) {
    if (!isSignedIn) {
        window.open(BUILDORA_URL, "_blank", "noopener,noreferrer")
        return
    }

    const tab = window.open("", "_blank")
    if (!tab) {
        window.location.assign(BUILDORA_URL)
        return
    }
    tab.opener = null
    try {
        tab.document.title = "Opening Buildora…"
        tab.document.body.textContent = "Signing you in to Buildora…"
    } catch {
        // Cosmetic only.
    }

    try {
        const { data } = await api.post("/api/auth/sso/buildora")
        tab.location.replace(`${BUILDORA_URL}/sso#token=${encodeURIComponent(data.token)}`)
    } catch {
        // Fall back to Buildora's own sign-in page rather than leaving a blank tab.
        tab.location.replace(BUILDORA_URL)
    }
}
