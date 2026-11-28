import { isTemporarilyUnavailable, serviceUnavailableMessage } from "./apiAvailability"

export function authErrorMessage(error, fallback) {
    if (error.code === "auth/unauthorized-domain") {
        return "Google sign-in is unavailable on this domain. Use email and password or contact support.";
    }

    const response = error.response;
    if (response?.status === 429) {
        const seconds = Number(response.data?.retryAfter ?? response.headers?.["retry-after"]);
        if (Number.isFinite(seconds) && seconds > 0) {
            const wait = Math.ceil(seconds);
            return `Too many requests. Try again in ${wait} ${wait === 1 ? "second" : "seconds"}.`;
        }
        return "The authentication service is temporarily limiting requests. Wait a moment before trying again.";
    }

    if (isTemporarilyUnavailable(error)) return serviceUnavailableMessage

    const details = response?.data;
    const validation = details?.errors && Object.values(details.errors)[0];
    return validation || details?.message || fallback;
}
