import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { X, ExternalLink, Copy, Check, Download } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { LogoMark } from './Logo'


// Rendered into <body> so no scrolling, clipped or animated ancestor can trap
// the full-screen overlay inside the chat message.
function ImageLightbox({ src, onClose, onDownload }) {
    useEffect(() => {
        const closeOnEscape = event => { if (event.key === "Escape") onClose() }
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        window.addEventListener("keydown", closeOnEscape)
        return () => {
            document.body.style.overflow = previousOverflow
            window.removeEventListener("keydown", closeOnEscape)
        }
    }, [onClose])

    return createPortal(
        <div role="dialog" aria-modal="true" aria-label="Image preview"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm sm:p-8 animate-rise"
            onClick={onClose}>
            <button type="button" aria-label="Close image preview" autoFocus
                className="absolute right-4 top-4 rounded-full bg-white/10 p-2.5 text-white/85 transition-colors hover:bg-white/20 hover:text-white"
                onClick={onClose}>
                <X size={20} />
            </button>

            <div className="flex max-h-full flex-col items-center gap-4" onClick={(e) => e.stopPropagation()}>
                <img src={src} alt="Full-size preview"
                    className="max-h-[calc(100dvh-8rem)] max-w-[min(92vw,1400px)] rounded-2xl object-contain shadow-2xl ring-1 ring-white/10" />
                <button type="button" onClick={() => onDownload(src)}
                    className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-slate-900 shadow-lg transition hover:bg-slate-100">
                    <Download size={16} />
                    Download image
                </button>
            </div>
        </div>,
        document.body
    )
}

function MessageBubble({ role, content, images = [] }) {
    const isUser = role === "user"
    const [lightBox, setLightBox] = useState(null)

    const safeImages = Array.isArray(images) ? images : []
    const safeContent = typeof content === "string" ? content : ""

    const [copiedCode, setCopiedCode] = useState("")

    const copyCode = async (code) => {
        await navigator.clipboard.writeText(code)
        setCopiedCode(code)
        setTimeout(() => {
            setCopiedCode("")
        }, 2000)
    }

    // ADDED: Download image to the user's local computer
    const downloadImage = async (imageUrl) => {
        if (!imageUrl) return

        try {
            const response = await fetch(imageUrl)

            if (!response.ok) {
                throw new Error("Failed to download image")
            }

            const blob = await response.blob()
            const blobUrl = URL.createObjectURL(blob)

            const link = document.createElement("a")
            link.href = blobUrl
            const extension = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png"
            link.download = `buildora-image-${Date.now()}.${extension}`

            document.body.appendChild(link)
            link.click()
            link.remove()

            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
        } catch (error) {
            console.error("Image download failed:", error)

            // Fallback: open the image if cross-origin downloading is blocked
            window.open(imageUrl, "_blank", "noopener,noreferrer")
        }
    }


    return (
        <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
            {!isUser && <LogoMark size={28} className="mt-0.5" />}
            <div className={`min-w-0 [overflow-wrap:anywhere] break-words overflow-hidden text-[15px] leading-7
                ${isUser
                    ? "brand-gradient w-fit max-w-[85%] md:max-w-[75%] rounded-2xl rounded-br-md px-4 py-2.5 text-white shadow-[0_6px_18px_-8px_rgba(99,102,241,0.6)] [&_p:last-child]:mb-0"
                    : "flex-1 pt-0.5 text-ink [&>*:first-child]:mt-0"
                }`}>

                {safeImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                        {safeImages.map((img, i) => (
                            <img
                                key={i}
                                src={img}
                                alt={`${isUser ? 'Attached' : 'Generated'} image ${i + 1}`}
                                onClick={() => setLightBox(img)}
                                loading="lazy"
                                onError={(e) => e.currentTarget.remove()}
                                className="w-44 h-32 rounded-xl object-cover border border-ink/10 cursor-zoom-in shadow-sm transition hover:opacity-90"
                            />
                        ))}
                    </div>
                )}

                <Markdown
                    remarkPlugins={[[remarkGfm]]}
                    components={{
                        h1: ({ children }) => (
                            <h1 className='text-2xl font-semibold tracking-tight mt-6 mb-3'>{children}</h1>
                        ),
                        h2: ({ children }) => (
                            <h2 className='text-xl font-semibold tracking-tight mt-5 mb-2'>{children}</h2>
                        ),
                        h3: ({ children }) => (
                            <h3 className='text-base font-semibold mt-4 mb-2'>{children}</h3>
                        ),
                        p: ({ children }) => (
                            <p className='mb-3 whitespace-pre-wrap break-words'>{children}</p>
                        ),
                        ul: ({ children }) => (
                            <ul className='list-disc pl-5 space-y-1 my-3 marker:text-indigo-500'>{children}</ul>
                        ),
                        ol: ({ children }) => (
                            <ol className='list-decimal pl-5 space-y-1 my-3 marker:text-indigo-500 marker:font-medium'>{children}</ol>
                        ),
                        table: ({ children }) => (
                            <div className='overflow-x-auto my-4 rounded-xl border border-ink/10'>
                                <table className='min-w-full text-sm'>
                                    {children}
                                </table>
                            </div>
                        ),

                        th: ({ children }) => (
                            <th className='border-b border-ink/10 bg-ink/[0.04] px-3 py-2 text-left font-semibold'>
                                {children}
                            </th>
                        ),
                        td: ({ children }) => (
                            <td className='border-t border-ink/[0.06] px-3 py-2'>
                                {children}
                            </td>
                        ),
                        a: ({ href, children }) => (
                            <a href={href}
                                target="_blank"
                                rel="noreferrer"
                                className={`${isUser ? "text-white" : "text-accent"} font-medium underline decoration-current/30 underline-offset-2 hover:decoration-current inline-flex items-center gap-1`}
                            >
                                {children}
                                <ExternalLink size={13} />
                            </a>
                        ),
                        code: ({ className, children }) => {
                            const value = String(children)
                                .trim()

                            if (!className) {
                                return (
                                    <code className={`px-1.5 py-0.5 rounded-md font-mono text-[0.85em] ${isUser ? "bg-white/20 text-white" : "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"}`}>
                                        {value}
                                    </code>
                                )
                            }

                            const language = className?.replace("language-", "")

                            return (
                                <div className='my-4 overflow-hidden rounded-xl border border-ink/10 bg-[#0d1117] shadow-sm'>
                                    <div className='flex items-center justify-between bg-[#161b22] border-b border-white/[0.08] px-4 py-2'>
                                        <span className='flex items-center gap-2 font-mono text-[11px] lowercase tracking-wide text-slate-400'>
                                            <span aria-hidden="true" className="flex gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" /></span>
                                            {language}
                                        </span>
                                        <button type="button" className='flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-white/10 hover:text-white' onClick={() => copyCode(value)}>
                                            {
                                                copiedCode == value ?
                                                    <>
                                                        <Check size={14} />
                                                        Copied
                                                    </> :
                                                    <><Copy size={14} /> Copy</>
                                            }
                                        </button>
                                    </div>

                                    <SyntaxHighlighter
                                        language={language}
                                        style={oneDark}
                                        wrapLongLines
                                        showLineNumbers
                                        customStyle={{
                                            margin: 0,
                                            padding: "16px",
                                            background: "#0d1117",
                                            fontSize: "13px",
                                            fontFamily: "var(--font-mono)",
                                        }}
                                    >
                                        {value}
                                    </SyntaxHighlighter>

                                </div>
                            )
                        },

                        // UPDATED: Keep the image and add a download button
                        img: ({ src, alt }) => {
                            if (!src?.trim()) return null

                            return (
                                <div className="my-3">
                                    <img
                                        src={src}
                                        alt={alt || "Generated image"}
                                        onClick={() => setLightBox(src)}
                                        loading="lazy"
                                        onError={(e) => e.currentTarget.remove()}
                                        className="w-44 h-32 rounded-xl object-cover border border-ink/10 cursor-zoom-in shadow-sm transition hover:opacity-90"
                                    />

                                    {/* ADDED: Download button below the image */}
                                    <button
                                        type="button"
                                        onClick={() => downloadImage(src)}
                                        className="mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-accent hover:bg-indigo-500/10"
                                    >
                                        <Download size={15} />
                                        Download Image
                                    </button>
                                </div>
                            )
                        }
                    }}
                >
                    {safeContent}
                </Markdown>
            </div>

            {lightBox && (
                <ImageLightbox src={lightBox} onClose={() => setLightBox(null)} onDownload={downloadImage} />
            )}
        </div>
    )
}

export default MessageBubble
