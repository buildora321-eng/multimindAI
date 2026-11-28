export class CodingProviderError extends Error {
    constructor(provider, stage, error) {
        super("Coding model request failed.");
        const status = Number(error.status ?? error.statusCode ?? error.response?.status ?? error.cause?.status);
        this.status = Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
        this.authFailure = this.status === 401 || this.status === 403 ||
            error.name === "OpenRouterAuthError" ||
            (provider === "openrouter" && /^(?:\d{3}\s+)?user not found\.?$/i.test(String(error.message).trim()));
        console.error("Coding model request failed", { provider, stage, status: this.status, authFailure: this.authFailure });
    }
}

export async function invokeCodingStage(model, provider, stage, prompt) {
    try {
        return await model.invoke(prompt);
    } catch (error) {
        throw new CodingProviderError(provider, stage, error);
    }
}

export function createCodingModel(primary, fallback) {
    let usePrimary = Boolean(primary);
    return {
        async invoke(prompt) {
            if (usePrimary) {
                try {
                    return await invokeCodingStage(primary, "openrouter", "code response", prompt);
                } catch (error) {
                    if (!error.authFailure) throw error;
                    usePrimary = false;
                }
            }
            return invokeCodingStage(fallback, "groq", "code response", prompt);
        }
    };
}
