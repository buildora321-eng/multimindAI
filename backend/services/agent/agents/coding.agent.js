import { getModel } from "../config/llmModels.js"
import { CodingProviderError, invokeCodingStage } from "../utils/codingProvider.js"

export const generateProjectFiles = async (model, prompt) => {
    const retryPrompt = `${prompt}

Keep the project as small as possible while preserving the requested stack and essential features.
Use minimal markup, shared CSS rules, and no optional JavaScript. Return one complete JSON object.`

    for (const request of [prompt, retryPrompt]) {
        const response = await model.invoke(request)
        if (response.response_metadata?.finish_reason === "length" || typeof response.content !== "string") continue

        let project
        try {
            project = JSON.parse(response.content)
        } catch (error) {
            if (!(error instanceof SyntaxError)) throw error
            continue
        }

        if (Array.isArray(project?.files) && project.files.length > 0 &&
            project.files.every(file => typeof file?.name === "string" && file.name.trim() && typeof file.content === "string")) {
            return project.files
        }
    }

    return null
}

const runCodingAgent = async (state) => {
    const intentLlm = await getModel("intent")
    const llm = await getModel("coding")
    const intentRes = await invokeCodingStage(intentLlm, "groq", "intent classification", `
        You are an intent classifier.

        Return ONLY one of these values.

        CODE_GENERATION
        CODE_REVIEW
        CODE_EXPLANATION
        DEBUGGING
        OPTIMIZATION
        CONVERSION
        DOCUMENTATION

        User Request:
        ${state.prompt}
    `)
    const intent = typeof intentRes.content === "string" ? intentRes.content.trim() : ""
    if (intent === "CODE_GENERATION") {
        const prompt = `
    You are MultimindAI Coding Agent.

Generate the requested project.

Default stack:
- HTML
- CSS
- JavaScript

Use React / Next.js / Vue ONLY if explicitly requested.

Rules:

- Responsive
- Modern UI
- CSS Variables
- Flexbox/Grid
- Smooth Scroll
- Hover Effects
- Beautiful spacing
- Single page unless user asks otherwise.
- Keep the implementation compact. For simple websites, use at most three sections, concise CSS, and only essential JavaScript.
- Prioritize returning complete, valid JSON over adding features.

IMAGES
====================

Always use real Unsplash images.

Never use placeholders.

Return ONLY valid JSON.

Schema:

{
    "files":[
        {
            "name":"index.html",
            "content":"..."
        },
        {
            "name":"style.css",
            "content":"..."
        },
        {
            "name":"script.js",
            "content":"..."
        }
    ]
    }
    Rules:
- Output must start with {
- Output must end with }
- No markdown
- No explanation
- No extra text
- No \`\`\`
- Never mention intent

User Request:
${state.prompt}
    `
        const files = await generateProjectFiles(llm, prompt)
        if (!files) {
            return {
                aiResponse: "I couldn't finish generating the website within the response limit. Try asking for a smaller page with fewer sections.",
                artifacts: []
            }
        }

        return {
            ...state,
            aiResponse: "Code Generated Successfully.",
            artifacts: [
                {
                    id: Date.now(),
                    type: "Project",
                    files,
                    title:state.prompt
                }
            ]
        }
    }
    const res = await llm.invoke(`
    The user's request is:
    ${intent}

    Return Markdown only.

    Never generate project files.

    Use headings like:

    # Overview

    ## Explanation

    ## Problems

    ## Improvements

    ## Best Practices
## Optimized Code (if needed)

User Request:

${state.prompt}
    `)

    const data = res.content
    return {
        ...state,
        aiResponse: data,
        artifacts: []
    }
}

export const codingAgent = async state => {
    try {
        return await runCodingAgent(state)
    } catch (error) {
        if (!(error instanceof CodingProviderError)) throw error
        return {
            aiResponse: "The Coding Agent\u2019s model provider is temporarily unavailable. Please try again shortly.",
            artifacts: []
        }
    }
}
