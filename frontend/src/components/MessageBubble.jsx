import React, { useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { X, FileX2, ExternalLink, Copy, Check, Download } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'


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
        <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
            <div className={`w-fit min-w-0 max-w-full md:max-w-[82%] lg:max-w-[72%] [overflow-wrap:anywhere]
                px-4 py-2.5 rounded-2xl
                break-words overflow-hidden
                leading-relaxed
                ${isUser
                    ? "bg-gradient-to-br from-indigo-500 to-violet-700 text-white rounded-tr-sm"
                    : "text-slate-200 rounded-tl-sm"
                }`}>

                {safeImages.length > 0 && (
                    <div className="flex flex-wrap gap-3 mt-4">
                        {safeImages.map((img, i) => (
                            <img
                                key={i}
                                src={img}
                                alt={`${isUser ? 'Attached' : 'Generated'} image ${i + 1}`}
                                onClick={() => setLightBox(img)}
                                loading="lazy"
                                onError={(e) => e.currentTarget.remove()}
                                className="w-40 h-28 rounded-xl object-cover border border-white/10 cursor-zoom-in hover:opacity-90 transition"
                            />
                        ))}
                    </div>
                )}

                <Markdown
                    remarkPlugins={[[remarkGfm]]}
                    components={{
                        h1: ({ children }) => (
                            <h1 className='text-2xl font-bold mt-5 mb-3'>{children}</h1>
                        ),
                        h2: ({ children }) => (
                            <h2 className='text-xl font-semibold mt-4 mb-2'>{children}</h2>
                        ),
                        h3: ({ children }) => (
                            <h3 className='text-lg font-semibold mt-3 mb-2'>{children}</h3>
                        ),
                        p: ({ children }) => (
                            <p className='mb-3 whitespace-pre-wrap break-words'>{children}</p>
                        ),
                        ul: ({ children }) => (
                            <ul className='list-disc pl-5 space-y-1 my-2'>{children}</ul>
                        ),
                        ol: ({ children }) => (
                            <ol className='list-decimal pl-5 space-y-1 my-2'>{children}</ol>
                        ),
                        table: ({ children }) => (
                            <div className='overflow-x-auto my-4'>
                                <table className='min-w-full border border-white/10'>
                                    {children}
                                </table>
                            </div>
                        ),

                        th: ({ children }) => (
                            <th className='border border-white/10 bg-white/5 px-3 py-2 text-left'>
                                {children}
                            </th>
                        ),
                        td: ({ children }) => (
                            <td className='border border-white/10 px-3 py-2'>
                                {children}
                            </td>
                        ),
                        a: ({ href, children }) => (
                            <a href={href}
                                target="_blank"
                                rel="noreferrer"
                                className="text-indigo-400 underline inline-flex items-center gap-1"
                            >
                                {children}
                                <ExternalLink size={14} />
                            </a>
                        ),
                        code: ({ className, children }) => {
                            const value = String(children)
                                .trim()

                            if (!className) {
                                return (
                                    <code className='px-1.5 py-0.5 rounded bg-white/10 text-indigo-300'>
                                        {value}
                                    </code>
                                )
                            }

                            const language = className?.replace("language-", "")

                            return (
                                <div className='my-4 overflow-hidden rounded-xl border border-white/10 bg-[#111318]'>
                                    <div className='flex items-center justify-between bg-[#1b1d24] border-b border-white/10 px-4 py-2'>
                                        <span className='uppercase text-xs text-slate-400'>
                                            {language}
                                        </span>
                                        <button className='flex items-center gap-1 text-xs' onClick={() => copyCode(value)}>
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
                                        className="w-40 h-28 rounded-xl object-cover border border-white/10 cursor-zoom-in hover:opacity-90 transition"
                                    />

                                    {/* ADDED: Download button below the image */}
                                    <button
                                        type="button"
                                        onClick={() => downloadImage(src)}
                                        className="mt-2 flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300 underline"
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

            {
                lightBox && (
                    <div
                        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
                        onClick={() => setLightBox(null)}
                    >
                        <button
                            type="button"
                            aria-label="Close image preview"
                            className="absolute top-5 right-5 text-white/80 hover:text-white bg-white/10 rounded-full p-2"
                            onClick={() => setLightBox(null)}
                        >
                            <X />
                        </button>

                        <div className="flex flex-col items-center gap-3">
                            <img
                                src={lightBox}
                                alt="Full-size preview"
                                className="max-w-[90vw] max-h-[85vh] rounded-2xl border border-white/10 shadow-2xl object-contain"
                                onClick={(e) => e.stopPropagation()}
                            />

                            {/* ADDED: Download button in the full-size preview */}
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    downloadImage(lightBox)
                                }}
                                className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-white hover:bg-white/20"
                            >
                                <Download size={16} />
                                Download Image
                            </button>
                        </div>
                    </div>
                )
            }
        </div>
    )
}

export default MessageBubble
