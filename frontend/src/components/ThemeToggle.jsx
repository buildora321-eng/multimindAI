import { Moon, Sun } from 'lucide-react'
import { toggleTheme, useResolvedTheme } from '../features/theme'

function ThemeToggle({ className = "" }) {
    const dark = useResolvedTheme() === "dark"
    const label = dark ? "Switch to light mode" : "Switch to dark mode"

    return (
        <button type="button" onClick={toggleTheme} aria-label={label} title={label}
            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-soft
                transition-colors hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo-500 ${className}`}>
            <Sun size={16} aria-hidden="true"
                className={`absolute transition-all duration-300 ${dark ? "scale-0 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"}`} />
            <Moon size={16} aria-hidden="true"
                className={`absolute transition-all duration-300 ${dark ? "scale-100 rotate-0 opacity-100" : "scale-0 rotate-90 opacity-0"}`} />
        </button>
    )
}

export default ThemeToggle
