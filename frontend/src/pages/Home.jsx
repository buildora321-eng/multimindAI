import { signInWithPopup } from 'firebase/auth'
import { auth, googleProvider } from '../../utils/firebase'
import api from '../../utils/axios'
import { authErrorMessage } from '../features/authError'
import { FcGoogle } from "react-icons/fc";
import { Code2, Eye, EyeOff, FileText, Globe, ImageIcon, Loader2, Presentation } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import SideBar from '../components/SideBar';
import ChatArea from '../components/ChatArea';
import Artifact from '../components/Artifact';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { setUserdata } from "../redux/userSlice";

const features = [
    { icon: Code2, title: "Write and preview code", text: "Get working code with a live preview." },
    { icon: Globe, title: "Search the web", text: "Answers with up-to-date sources." },
    { icon: FileText, title: "Create PDFs", text: "Turn a prompt into a document." },
    { icon: Presentation, title: "Build slide decks", text: "Download a ready-made PPTX." },
    { icon: ImageIcon, title: "Understand images", text: "Ask about screenshots and photos." }
]

function Home({ sessionError }) {
    const {userData}=useSelector(state=>state.user)
   const dispatch = useDispatch()
    const [mobilePanel, setMobilePanel] = useState(null)
    const artifacts = useSelector(state => state.message.artifacts)
    const visiblePanel = mobilePanel === "artifacts" && artifacts.length === 0 ? null : mobilePanel

    useEffect(() => {
        if (!mobilePanel) return
        const closeOnEscape = event => {
            if (event.key === "Escape") setMobilePanel(null)
        }
        const desktop = window.matchMedia("(min-width: 64rem)")
        const closeOnDesktop = event => {
            if (event.matches) setMobilePanel(null)
        }
        window.addEventListener("keydown", closeOnEscape)
        desktop.addEventListener("change", closeOnDesktop)
        return () => {
            window.removeEventListener("keydown", closeOnEscape)
            desktop.removeEventListener("change", closeOnDesktop)
        }
    }, [mobilePanel])

    // On small screens, "Preview" on a file card slides the artifact panel in.
    useEffect(() => {
        const openPanel = () => {
            if (!window.matchMedia("(min-width: 64rem)").matches) setMobilePanel("artifacts")
        }
        window.addEventListener("multimindAI-open-artifact", openPanel)
        return () => window.removeEventListener("multimindAI-open-artifact", openPanel)
    }, [])

    const [authMode, setAuthMode] = useState("login")
    const [authForm, setAuthForm] = useState({ name: "", email: "", password: "", confirmPassword: "" })
    const [showPassword, setShowPassword] = useState(false)
    const authInFlight = useRef(false)
    const [authLoading, setAuthLoading] = useState(false)
    const [authError, setAuthError] = useState("")
    const [authSuccess, setAuthSuccess] = useState("")
    const handleLogin = async (token) => {
        try {
            const { data } = await api.post("/api/auth/login", { token })
            dispatch(setUserdata(data))
            setAuthError("")
        } catch (error) {
            setAuthError(authErrorMessage(error, "Google sign-in failed. Please try again."))
        }
    }

    const googleLogin = async () => {
        if (authInFlight.current) return
        authInFlight.current = true
        setAuthLoading(true)
        setAuthError("")
        try {
            const data = await signInWithPopup(auth, googleProvider)
            const token = await data.user.getIdToken()
            await handleLogin(token)
        } catch (error) {
            setAuthError(authErrorMessage(error, "Google sign-in failed. Please try again."))
        } finally {
            authInFlight.current = false
            setAuthLoading(false)
        }
    }

    const handleManualAuth = async (event) => {
        event.preventDefault()
        if (authInFlight.current) return
        authInFlight.current = true
        setAuthError("")
        setAuthSuccess("")
        setAuthLoading(true)
        try {
            if (authMode === "register") {
                const { data } = await api.post("/api/auth/register", authForm)
                setAuthMode("login")
                setAuthForm(current => ({ ...current, password: "", confirmPassword: "" }))
                setAuthSuccess(data.message || "Account created. You can now sign in.")
            } else {
                const { data } = await api.post("/api/auth/login", {
                    email: authForm.email,
                    password: authForm.password
                })
                dispatch(setUserdata(data))
            }
        } catch (error) {
            setAuthError(authErrorMessage(error, "Unable to authenticate. Please try again."))
        } finally {
            authInFlight.current = false
            setAuthLoading(false)
        }
    }

    if (!userData) {
        const isRegister = authMode === "register"
        const inputClass = "w-full rounded-xl border border-ink/10 bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-faint hover:border-ink/20 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15"
        const labelClass = "flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft"
        return (
            <main className="min-h-dvh grid grid-cols-[minmax(0,1fr)] bg-canvas text-ink lg:grid-cols-[1.05fr_1fr]">
                {/* Brand panel */}
                <section aria-label="About MultimindAI" className="relative hidden overflow-hidden bg-[#0b0d12] p-12 text-white lg:flex lg:flex-col">
                    <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(40rem_30rem_at_20%_0%,rgba(99,102,241,0.35),transparent_70%),radial-gradient(30rem_25rem_at_100%_100%,rgba(139,92,246,0.3),transparent_70%)]" />
                    <div aria-hidden="true" className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,0.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.6)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
                    <div className="relative dark"><Logo size={32} /></div>

                    <div className="relative my-auto max-w-md">
                        <h2 className="text-4xl font-semibold leading-[1.15] tracking-tight">
                            One workspace.<br />
                            <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-indigo-200 bg-clip-text text-transparent">Every kind of AI help.</span>
                        </h2>
                        <p className="mt-4 text-[15px] leading-relaxed text-slate-400">
                            Chat, code, search, documents and slides, with a specialist agent for each job.
                        </p>
                        <ul className="mt-10 space-y-3">
                            {features.map(({ icon: Icon, title, text }) => (
                                <li key={title} className="flex items-center gap-3.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 backdrop-blur-sm">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                                        <Icon size={17} aria-hidden="true" />
                                    </span>
                                    <span>
                                        <span className="block text-sm font-medium text-slate-100">{title}</span>
                                        <span className="block text-[13px] text-slate-400">{text}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} MultimindAI</p>
                </section>

                {/* Form */}
                <section className="ambient relative flex items-center justify-center px-5 py-10 sm:px-8">
                    <div className="absolute right-4 top-4 flex items-center gap-2">
                        <ThemeToggle />
                    </div>
                    <div className="w-full max-w-[400px] animate-rise">
                        <div className="mb-8 lg:hidden"><Logo size={32} /></div>
                        <h1 className="text-2xl font-semibold tracking-tight text-ink">
                            {isRegister ? "Create your account" : "Welcome back"}
                        </h1>
                        <p className="mt-1.5 text-sm text-ink-soft">
                            {isRegister ? "Start using MultimindAI for free." : "Sign in to continue to your workspace."}
                        </p>

                        <button type="button" disabled={authLoading} onClick={googleLogin}
                            className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl border border-ink/10 bg-raised py-2.5 text-sm font-medium text-ink shadow-sm transition hover:border-ink/20 hover:bg-ink/[0.03] disabled:opacity-50">
                            <FcGoogle size={18} /> Continue with Google
                        </button>

                        <div className="my-6 flex items-center gap-3 text-xs text-ink-faint">
                            <span className="h-px flex-1 bg-ink/10" />or continue with email<span className="h-px flex-1 bg-ink/10" />
                        </div>

                        <form className="flex flex-col gap-4" onSubmit={handleManualAuth}>
                            {isRegister && (
                                <label className={labelClass}>
                                    Full name
                                    <input className={inputClass} autoComplete="name" value={authForm.name} onChange={event => setAuthForm({ ...authForm, name: event.target.value })} placeholder="Your name" required maxLength={100} />
                                </label>
                            )}
                            <label className={labelClass}>
                                Email
                                <input className={inputClass} type="email" autoComplete="email" value={authForm.email} onChange={event => setAuthForm({ ...authForm, email: event.target.value })} placeholder="you@example.com" required maxLength={254} />
                            </label>
                            <label className={labelClass}>
                                Password
                                <span className="relative">
                                    <input className={`${inputClass} pr-11`} type={showPassword ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} value={authForm.password} onChange={event => setAuthForm({ ...authForm, password: event.target.value })} placeholder={isRegister ? "At least 8 characters" : "Your password"} required minLength={isRegister ? 8 : undefined} />
                                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                                        aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}
                                        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-faint hover:bg-ink/5 hover:text-ink">
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </span>
                            </label>
                            {isRegister && (
                                <label className={labelClass}>
                                    Confirm password
                                    <input className={inputClass} type={showPassword ? "text" : "password"} autoComplete="new-password" value={authForm.confirmPassword} onChange={event => setAuthForm({ ...authForm, confirmPassword: event.target.value })} placeholder="Re-enter your password" required />
                                </label>
                            )}

                            {(authError || (sessionError && !authLoading && !authSuccess)) && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-300">{authError || sessionError}</p>}
                            {authSuccess && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">{authSuccess}</p>}

                            <button disabled={authLoading} type="submit"
                                className="brand-gradient mt-1 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(99,102,241,0.7)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
                                {authLoading && <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />}
                                {authLoading ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
                            </button>
                        </form>

                        <p className="mt-6 text-center text-sm text-ink-soft">
                            {isRegister ? "Already have an account? " : "New to MultimindAI? "}
                            <button type="button" className="font-semibold text-accent hover:underline" onClick={() => { setAuthMode(isRegister ? "login" : "register"); setAuthError(""); setAuthSuccess(""); }}>
                                {isRegister ? "Sign in" : "Create an account"}
                            </button>
                        </p>
                    </div>
                </section>
            </main>
        )
    }

    return (
        <div className='h-dvh min-w-0 flex bg-canvas text-ink overflow-hidden'>
            {visiblePanel && (
                <button type="button" aria-label="Close panel"
                    className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
                    onClick={() => setMobilePanel(null)} />
            )}
            <aside aria-label="Conversations" className={visiblePanel === "history"
                ? "fixed inset-y-0 left-0 z-40 w-[min(85vw,280px)] shadow-2xl lg:static lg:z-auto lg:w-auto lg:shadow-none"
                : "hidden lg:block"}>
                <SideBar mobileOpen={visiblePanel === "history"} onClose={() => setMobilePanel(null)} />
            </aside>
            <ChatArea onOpenHistory={() => setMobilePanel("history")}
                onOpenArtifacts={artifacts.length ? () => setMobilePanel("artifacts") : undefined} />
            <aside aria-label="Artifacts" className={visiblePanel === "artifacts"
                ? "fixed inset-0 z-40 lg:static lg:z-auto"
                : "hidden lg:block"}>
                <Artifact mobileOpen={visiblePanel === "artifacts"} onClose={() => setMobilePanel(null)} />
            </aside>
        </div>
    )
}

export default Home
