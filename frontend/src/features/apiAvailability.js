const temporaryStatuses = new Set([502, 503, 504]);
const temporaryCodes = new Set(["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT", "ERR_CANCELED"]);

export function isTemporarilyUnavailable(error) {
    return temporaryStatuses.has(error.response?.status) || temporaryCodes.has(error.code);
}

export async function readWithRetry(read) {
    const signal = AbortSignal.timeout(95_000);
    for (let attempt = 0; ; attempt++) {
        try {
            return await read(signal);
        } catch (error) {
            if (attempt >= 2 || signal.aborted || !isTemporarilyUnavailable(error)) throw error;
            await new Promise(resolve => setTimeout(resolve, 350 * (2 ** attempt)));
        }
    }
}

export const serviceUnavailableMessage = "The service may be starting or temporarily unavailable. Wait a moment and try again.";
