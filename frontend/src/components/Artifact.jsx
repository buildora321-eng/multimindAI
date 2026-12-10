
import {
    Check,
    Code2,
    Copy,
    Eye,
    Download,
    Presentation,
    FileText,
    PanelRightClose,
    PanelRightOpen,
    Maximize2,
    Minimize2,
    ExternalLink,
    GripVertical,
    X
} from 'lucide-react'

import { useState, useEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import { motion } from "motion/react"
import Editor from '@monaco-editor/react'
import { useResolvedTheme } from '../features/theme'

// The panel can be dragged wider or narrower like a sliding door. Its width is
// remembered, and the chat area always keeps at least CHAT_MIN_WIDTH pixels.
const WIDTH_KEY = "mm-artifact-width"
const DEFAULT_WIDTH = 460
const MIN_WIDTH = 320
const CHAT_MIN_WIDTH = 420
const COLLAPSED_WIDTH = 48

const savedWidth = () => {
    const value = Number(localStorage.getItem(WIDTH_KEY))
    return Number.isFinite(value) && value >= MIN_WIDTH ? value : DEFAULT_WIDTH
}
const maxWidth = () => Math.max(MIN_WIDTH, window.innerWidth - CHAT_MIN_WIDTH)
const clampWidth = value => Math.round(Math.min(maxWidth(), Math.max(MIN_WIDTH, value)))

// Office's free web viewer can show a .pptx from a public HTTPS link.
const officePreviewUrl = url => {
    try {
        const parsed = new URL(url)
        if (parsed.protocol !== "https:" || ["localhost", "127.0.0.1"].includes(parsed.hostname)) return null
        return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
    } catch {
        return null
    }
}

function Artifact({ mobileOpen, onClose }) {
    const [width, setWidth] = useState(savedWidth)
    const [dragging, setDragging] = useState(false)
    const [, setViewport] = useState(() => window.innerWidth)
    const panel = useRef(null)
    const [desktopCollapsed, setCollapsed] = useState(false)
    const collapsed = desktopCollapsed && !mobileOpen
    const [tab, setTab] = useState("code")
    const [activeFile, setActiveFile] = useState(0)
    const [activeArtifact, setActiveArtifact] = useState(0)
    const [copied, setCopied] = useState(false)
    const editorTheme = useResolvedTheme() === "dark" ? "vs-dark" : "light"

    const artifacts = useSelector(
        state => state.message?.artifacts ?? []
    )

    // Show the newest artifact whenever one is added.
    useEffect(() => {
        setActiveArtifact(Math.max(0, artifacts.length - 1))
        setActiveFile(0)
    }, [artifacts.length])

    // "Preview" on a file card in the chat opens that file here.
    useEffect(() => {
        const openArtifact = event => {
            const url = event.detail?.url
            const index = artifacts.findIndex(artifact =>
                artifact.url === url || artifact.files?.some(file => file.url === url))
            if (index === -1) return
            setActiveArtifact(index)
            setActiveFile(0)
            setTab("code")
            setCollapsed(false)
        }
        window.addEventListener("multimindAI-open-artifact", openArtifact)
        return () => window.removeEventListener("multimindAI-open-artifact", openArtifact)
    }, [artifacts])

    useEffect(() => {
        const onResize = () => setViewport(window.innerWidth)
        window.addEventListener("resize", onResize)
        return () => window.removeEventListener("resize", onResize)
    }, [])

    useEffect(() => {
        if (!dragging) return
        const right = () => panel.current?.getBoundingClientRect().right ?? window.innerWidth
        const move = event => setWidth(clampWidth(right() - event.clientX))
        const stop = () => setDragging(false)
        document.body.style.userSelect = "none"
        window.addEventListener("pointermove", move)
        window.addEventListener("pointerup", stop)
        window.addEventListener("pointercancel", stop)
        return () => {
            document.body.style.userSelect = ""
            window.removeEventListener("pointermove", move)
            window.removeEventListener("pointerup", stop)
            window.removeEventListener("pointercancel", stop)
        }
    }, [dragging])

    useEffect(() => {
        if (!dragging) localStorage.setItem(WIDTH_KEY, String(width))
    }, [width, dragging])

    if (!Array.isArray(artifacts) || artifacts.length === 0) {
        return null
    }

    const currentArtifact = artifacts[activeArtifact]

    if (!currentArtifact) return null

    const isPptx =
        currentArtifact?.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
        currentArtifact?.name?.toLowerCase().endsWith(".pptx")

    const isPdf =
        currentArtifact?.type === "pdf" ||
        currentArtifact?.files?.some(
            file =>
                file.type === "application/pdf" ||
                file.name?.toLowerCase().endsWith(".pdf")
        )

    const files = currentArtifact?.files || []

    const file = files[activeFile] ?? files[0]

    const pdfFile = files.find(
        f =>
            f.type === "application/pdf" ||
            f.name?.toLowerCase().endsWith(".pdf")
    )

    const htmlFile = files.find(
        f => f.name === "index.html"
    )

    const cssFile = files.find(
        f => f.name === "style.css"
    )

    const jsFile = files.find(
        f => f.name === "script.js"
    )

    const canPreview = Boolean(htmlFile)

    const previewDoc = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
${cssFile?.content || ""}
</style>
</head>
<body>
${htmlFile?.content || ""}
<script>
${jsFile?.content || ""}
</script>
</body>
</html>`

    // Download PDF or PPT using its saved URL
    const handleDownload = (url, filename) => {
        if (!url) {
            console.error("Artifact download URL not found")
            return
        }

        const link = document.createElement("a")

        link.href = url
        link.download = filename || "generated-file"
        link.target = "_blank"
        link.rel = "noopener noreferrer"

        document.body.appendChild(link)
        link.click()
        link.remove()
    }

    const handleDownloadPptx = () => {
        handleDownload(
            currentArtifact.url,
            currentArtifact.name || "presentation.pptx"
        )
    }

    const handleCopy = async () => {
        if (isPdf || isPptx || !file?.content) return

        try {
            await navigator.clipboard.writeText(file.content)

            setCopied(true)

            setTimeout(() => {
                setCopied(false)
            }, 2000)

        } catch (error) {
            console.error("Copy failed:", error)
        }
    }

    const detectLanguage = (fileName = "") => {
        const name = fileName.toLowerCase()

        if (name.endsWith(".html")) return "html"
        if (name.endsWith(".css")) return "css"
        if (name.endsWith(".js")) return "javascript"
        if (name.endsWith(".jsx")) return "javascript"
        if (name.endsWith(".ts")) return "typescript"
        if (name.endsWith(".tsx")) return "typescript"
        if (name.endsWith(".json")) return "json"
        if (name.endsWith(".java")) return "java"
        if (name.endsWith(".cpp")) return "cpp"
        if (name.endsWith(".c")) return "c"

        return "plaintext"
    }

    const panelWidth = collapsed ? COLLAPSED_WIDTH : clampWidth(width)
    const maximized = !collapsed && panelWidth >= maxWidth() - 4
    const resizeBy = delta => setWidth(current => clampWidth(clampWidth(current) + delta))
    const pptPreview = isPptx ? officePreviewUrl(currentArtifact.url) : null

    return (
        <div
            ref={panel}
            style={{ width: panelWidth }}
            className={`relative flex max-lg:w-full! h-full border-l border-ink/[0.07] bg-surface flex-col shrink-0 ${dragging ? "" : "transition-[width] duration-200 ease-out"}`}
        >
            {!collapsed && (
                <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize artifact panel"
                    aria-valuemin={MIN_WIDTH}
                    aria-valuemax={maxWidth()}
                    aria-valuenow={panelWidth}
                    tabIndex={0}
                    title="Drag to resize · Double-click to reset"
                    onPointerDown={event => { event.preventDefault(); setDragging(true) }}
                    onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
                    onKeyDown={event => {
                        if (event.key === "ArrowLeft") { event.preventDefault(); resizeBy(40) }
                        if (event.key === "ArrowRight") { event.preventDefault(); resizeBy(-40) }
                    }}
                    className='group absolute inset-y-0 -left-1.5 z-20 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none lg:flex'
                >
                    <span className={`h-full w-0.5 rounded-full transition-colors ${dragging ? "bg-indigo-500" : "bg-transparent group-hover:bg-indigo-500/60 group-focus-visible:bg-indigo-500"}`} />
                    <span className={`absolute top-1/2 flex h-9 w-4 -translate-y-1/2 items-center justify-center rounded-md border border-ink/10 bg-raised text-ink-faint shadow-sm transition-opacity ${dragging ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
                        <GripVertical size={12} />
                    </span>
                </div>
            )}
            {/* While dragging, keep previews (iframes) from swallowing the pointer. */}
            {dragging && <div className='fixed inset-0 z-50 cursor-col-resize' />}

            {!collapsed ? (
                <div className='flex flex-col h-full bg-surface overflow-hidden'>

                    {/* Header */}
                    <div className='min-h-14 px-3 border-b border-ink/[0.07] flex items-center gap-2 shrink-0'>

                        <button
                            className='flex items-center justify-center w-7 h-7 rounded-lg text-ink-faint hover:text-ink hover:bg-ink/[0.06] transition-colors bg-transparent border-none cursor-pointer shrink-0'
                            aria-label={mobileOpen ? 'Close artifacts' : 'Collapse artifacts'}
                            onClick={() => mobileOpen ? onClose() : setCollapsed(true)}
                        >
                            {mobileOpen ? <X size={16} /> : <PanelRightClose size={16} />}
                        </button>
                        <button
                            className='hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-ink-faint hover:text-ink hover:bg-ink/[0.06] transition-colors shrink-0'
                            aria-label={maximized ? 'Restore panel size' : 'Expand panel'}
                            title={maximized ? 'Restore size' : 'Expand'}
                            onClick={() => setWidth(maximized ? DEFAULT_WIDTH : maxWidth())}
                        >
                            {maximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                        </button>

                        <div className='flex items-center gap-2 flex-1 min-w-0'>

                            <div className='brand-gradient flex items-center justify-center w-7 h-7 rounded-lg shrink-0 text-white shadow-sm'>
                                {isPptx ? (
                                    <Presentation
                                        size={13}
                                    />
                                ) : isPdf ? (
                                    <FileText
                                        size={13}
                                    />
                                ) : (
                                    <Code2
                                        size={13}
                                    />
                                )}
                            </div>

                            <div className='text-[13px] font-semibold text-ink truncate'>
                                {currentArtifact.title || "Untitled Artifact"}
                            </div>

                        </div>

                        {isPptx && (
                            <button
                                onClick={handleDownloadPptx}
                                disabled={!currentArtifact.url}
                                className='flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-accent hover:bg-indigo-500/10 rounded-lg transition-colors bg-transparent border-none cursor-pointer shrink-0 disabled:opacity-40'
                            >
                                <Download size={14} />
                                Download
                            </button>
                        )}

                        {isPdf && pdfFile?.url && (
                            <button
                                onClick={() => handleDownload(
                                    pdfFile.url,
                                    pdfFile.name
                                )}
                                className='flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-accent hover:bg-indigo-500/10 rounded-lg transition-colors bg-transparent border-none cursor-pointer shrink-0'
                            >
                                <Download size={14} />
                                Download
                            </button>
                        )}

                        {!isPdf && !isPptx && (
                            <button
                                onClick={handleCopy}
                                className='flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-ink-faint hover:text-ink hover:bg-ink/[0.06] rounded-lg transition-colors bg-transparent border-none cursor-pointer'
                            >
                                {copied ? (
                                    <Check size={15} className="text-emerald-500" />
                                ) : (
                                    <Copy size={15} />
                                )}
                            </button>
                        )}

                        {!isPdf && !isPptx && canPreview && (
                            <div className='flex items-center gap-0.5 bg-ink/[0.05] p-0.5 rounded-lg'>

                                <button
                                    onClick={() => setTab("code")}
                                    className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors
                                    ${tab === "code" ? "bg-raised text-ink shadow-sm" : "text-ink-faint hover:text-ink"}`}
                                >
                                    <Code2 size={11} />
                                    Code
                                </button>

                                <button
                                    onClick={() => setTab("preview")}
                                    className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors
                                    ${tab === "preview" ? "bg-raised text-ink shadow-sm" : "text-ink-faint hover:text-ink"}`}
                                >
                                    <Eye size={11} />
                                    Preview
                                </button>

                            </div>
                        )}

                    </div>

                    {/* Artifact selector */}
                    {artifacts.length > 1 && (
                        <div className='flex gap-1.5 px-3 py-2 border-b border-ink/[0.07] overflow-x-auto shrink-0 no-scrollbar'>

                            {artifacts.map((artifact, index) => {
                                const selected = activeArtifact === index

                                const ppt =
                                    artifact.type?.includes("presentation") ||
                                    artifact.name?.toLowerCase().endsWith(".pptx")

                                const pdf =
                                    artifact.type === "pdf" ||
                                    artifact.files?.some(f =>
                                        f.type === "application/pdf" ||
                                        f.name?.toLowerCase().endsWith(".pdf")
                                    )

                                return (
                                    <button
                                        key={artifact.url || artifact.files?.[0]?.url || artifact.name || `${artifact.title}-${index}`}
                                        onClick={() => {
                                            setActiveArtifact(index)
                                            setActiveFile(0)
                                            setTab("code")
                                            setCopied(false)
                                        }}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                                            selected
                                                ? "bg-indigo-500/10 border-indigo-500/30 text-accent font-medium"
                                                : "bg-transparent border-ink/[0.08] text-ink-soft hover:text-ink hover:border-ink/15"
                                        }`}
                                    >
                                        {ppt ? (
                                            <Presentation size={12} />
                                        ) : pdf ? (
                                            <FileText size={12} />
                                        ) : (
                                            <Code2 size={12} />
                                        )}

                                        {artifact.title || `Artifact ${index + 1}`}
                                    </button>
                                )
                            })}

                        </div>
                    )}

                    {/* PPTX Preview */}
                    {isPptx && pptPreview ? (
                        <div className='flex-1 min-h-0 flex flex-col bg-white'>
                            <iframe
                                title={currentArtifact.title || "Presentation preview"}
                                src={pptPreview}
                                className='w-full flex-1 border-none'
                            />
                            <a href={currentArtifact.url} target='_blank' rel='noopener noreferrer'
                                className='flex items-center justify-center gap-1.5 border-t border-ink/[0.07] bg-surface py-2 text-xs font-medium text-ink-soft hover:text-ink'>
                                <ExternalLink size={13} /> Open in a new tab
                            </a>
                        </div>
                    ) : isPptx ? (
                        <div className='flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center text-ink'>

                            <span className='brand-gradient mb-2 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-[0_10px_30px_-10px_rgba(99,102,241,0.7)]'>
                                <Presentation size={28} />
                            </span>

                            <p className='text-sm font-medium'>
                                {currentArtifact.name}
                            </p>

                            <p className='text-xs text-ink-faint'>
                                Your PowerPoint presentation is ready. A live preview appears here once the app is served over HTTPS.
                            </p>

                            <button
                                onClick={handleDownloadPptx}
                                disabled={!currentArtifact.url}
                                className='brand-gradient mt-2 flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer border-none shadow-[0_8px_20px_-8px_rgba(99,102,241,0.7)] transition hover:brightness-110 disabled:opacity-40'
                            >
                                <Download size={16} />
                                Download Presentation
                            </button>

                        </div>
                    ) : isPdf ? (

                        /* PDF Preview */
                        pdfFile?.url ? (
                            <div className='flex-1 min-h-0 overflow-hidden bg-white'>
                                <iframe
                                    title={pdfFile.name || "Generated PDF"}
                                    src={pdfFile.url}
                                    className='w-full h-full border-none'
                                />
                            </div>
                        ) : (
                            <div className='flex-1 flex items-center justify-center text-sm text-red-500'>
                                PDF URL not found.
                            </div>
                        )

                    ) : (

                        /* Code / Website Preview */
                        <>
                            {tab === "code" && (
                                <div className='flex h-auto border-b border-ink/[0.07] overflow-x-auto no-scrollbar shrink-0'>

                                    {files.map((f, index) => (
                                        <button
                                            key={f.name || index}
                                            onClick={() => setActiveFile(index)}
                                            className={`px-4 py-2.5 font-mono text-[11.5px] whitespace-nowrap transition-colors relative cursor-pointer bg-transparent
                                            ${activeFile === index ? "text-ink" : "text-ink-faint hover:text-ink-soft"}`}
                                        >
                                            {f.name}

                                            {activeFile === index && (
                                                <div className='brand-gradient absolute bottom-0 left-2 right-2 h-[2px] rounded-t-full' />
                                            )}
                                        </button>
                                    ))}

                                </div>
                            )}

                            <div className='flex-1 overflow-hidden'>

                                {tab === "preview" && canPreview ? (
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ duration: 0.5 }}
                                        className='w-full h-full'
                                    >
                                        <iframe
                                            title='preview'
                                            srcDoc={previewDoc}
                                            sandbox='allow-scripts'
                                            className='w-full h-full bg-white'
                                        />
                                    </motion.div>
                                ) : (
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ duration: 0.5 }}
                                        className='w-full h-full'
                                    >
                                        <Editor
                                            theme={editorTheme}
                                            language={detectLanguage(file?.name)}
                                            value={file?.content || ""}
                                            options={{
                                                readOnly: true,
                                                minimap: { enabled: false },
                                                fontSize: 13,
                                                wordWrap: "on",
                                                automaticLayout: true,
                                                scrollBeyondLastLine: false,
                                                padding: { top: 16 },
                                                lineNumbers: "on",
                                                renderLineHighlight: "none"
                                            }}
                                        />
                                    </motion.div>
                                )}

                            </div>
                        </>
                    )}

                </div>
            ) : (

                /* Collapsed sidebar */
                <div className='flex max-lg:w-full! h-full bg-surface flex-col items-center py-4 gap-3 shrink-0'>

                    <button
                        className='flex items-center justify-center w-7 h-7 rounded-lg text-ink-faint hover:text-ink hover:bg-ink/[0.06] transition-colors bg-transparent border-none cursor-pointer shrink-0'
                        onClick={() => setCollapsed(false)}
                    >
                        <PanelRightOpen size={16} />
                    </button>

                    <div className='flex items-center gap-2 flex-1 min-w-0'>
                        <div
                            className='text-[10px] font-semibold text-ink-faint tracking-widest uppercase whitespace-nowrap'
                            style={{
                                writingMode: "vertical-lr",
                                transform: "rotate(180deg)"
                            }}
                        >
                            {currentArtifact.title}
                        </div>
                    </div>

                </div>
            )}

        </div>
    )
}

export default Artifact