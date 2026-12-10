// Helpers for generated PDF and slide-deck artifacts.

export const isPdfArtifact = artifact =>
    artifact?.type === "pdf" ||
    artifact?.files?.some(file => file.type === "application/pdf" || file.name?.toLowerCase().endsWith(".pdf"))

export const isPptArtifact = artifact =>
    artifact?.type?.includes("presentation") || artifact?.name?.toLowerCase().endsWith(".pptx")

export const artifactFileUrl = artifact =>
    isPptArtifact(artifact)
        ? artifact.url
        : artifact?.files?.find(file => file.type === "application/pdf" || file.name?.toLowerCase().endsWith(".pdf"))?.url

export const withDownload = url => `${url}${url.includes("?") ? "&" : "?"}download=1`

export const openArtifactPreview = url =>
    window.dispatchEvent(new CustomEvent("multimindAI-open-artifact", { detail: { url } }))
