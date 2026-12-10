import { useSyncExternalStore } from "react"

// The theme is "light", "dark" or "system" (follow the operating system).
// index.html applies it before the first paint; this keeps it in sync after.
const storageKey = "mm-theme"
const listeners = new Set()
const systemDark = window.matchMedia("(prefers-color-scheme: dark)")

const readPreference = () => {
    try {
        const saved = localStorage.getItem(storageKey)
        return saved === "light" || saved === "dark" ? saved : "system"
    } catch {
        return "system"
    }
}

let preference = readPreference()

const isDark = () => preference === "dark" || (preference === "system" && systemDark.matches)

const apply = () => {
    const root = document.documentElement
    root.classList.add("theme-switching")
    root.classList.toggle("dark", isDark())
    window.setTimeout(() => root.classList.remove("theme-switching"), 250)
    listeners.forEach(listener => listener())
}

systemDark.addEventListener("change", () => {
    if (preference === "system") apply()
})

export function setTheme(next) {
    preference = next
    try {
        if (next === "system") localStorage.removeItem(storageKey)
        else localStorage.setItem(storageKey, next)
    } catch {
        // Private browsing: the choice lasts for this visit only.
    }
    apply()
}

const subscribe = listener => {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

/** Returns "light" or "dark": what is on screen right now. */
export function useResolvedTheme() {
    return useSyncExternalStore(subscribe, () => (isDark() ? "dark" : "light"))
}

export function toggleTheme() {
    setTheme(isDark() ? "light" : "dark")
}
