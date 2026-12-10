import { Download, ExternalLink, FileText, PanelRightOpen, Presentation } from 'lucide-react'
import { artifactFileUrl, isPptArtifact, openArtifactPreview, withDownload } from '../features/artifacts'

// A download card shown under replies that produced a PDF or slide deck.
function FileCard({ artifact }) {
    const url = artifactFileUrl(artifact)
    if (!url) return null
    const ppt = isPptArtifact(artifact)
    const Icon = ppt ? Presentation : FileText
    const kind = ppt ? "PowerPoint presentation" : "PDF document"
    const linkClass = "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"

    return (
        <div className="mt-3 flex max-w-xl flex-wrap items-center gap-3 rounded-2xl border border-ink/10 bg-raised p-3 shadow-sm">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${ppt ? "bg-gradient-to-br from-orange-500 to-rose-500" : "bg-gradient-to-br from-red-500 to-rose-600"}`}>
                <Icon size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink" title={artifact.title}>{artifact.title || "Generated file"}</p>
                <p className="truncate text-xs text-ink-faint">{kind}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
                <button type="button" onClick={() => openArtifactPreview(url)}
                    className={`${linkClass} text-ink-soft hover:bg-ink/[0.06] hover:text-ink`}>
                    <PanelRightOpen size={14} aria-hidden="true" /> Preview
                </button>
                <a href={url} target="_blank" rel="noopener noreferrer"
                    className={`${linkClass} text-ink-soft hover:bg-ink/[0.06] hover:text-ink`}>
                    <ExternalLink size={14} aria-hidden="true" /> Open
                </a>
                <a href={withDownload(url)} download
                    className={`${linkClass} brand-gradient text-white shadow-sm hover:brightness-110`}>
                    <Download size={14} aria-hidden="true" /> Download
                </a>
            </div>
        </div>
    )
}

export default FileCard
