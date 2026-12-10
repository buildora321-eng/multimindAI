import { Sparkles } from 'lucide-react'

export function LogoMark({ size = 32, className = "" }) {
    return (
        <span aria-hidden="true" style={{ width: size, height: size }}
            className={`brand-gradient inline-flex shrink-0 items-center justify-center rounded-[30%] text-white
                shadow-[0_4px_14px_-4px_rgba(99,102,241,0.6),inset_0_1px_0_rgba(255,255,255,0.25)] ${className}`}>
            <Sparkles size={Math.round(size * 0.5)} strokeWidth={2.2} />
        </span>
    )
}

function Logo({ size = 28, showBadge = false }) {
    return (
        <span className="flex min-w-0 items-center gap-2.5">
            <LogoMark size={size} />
            <span className="truncate text-[15px] font-semibold tracking-tight text-ink">
                Multimind<span className="brand-text">AI</span>
            </span>
            {showBadge && (
                <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wider text-accent">
                    Free
                </span>
            )}
        </span>
    )
}

export default Logo
