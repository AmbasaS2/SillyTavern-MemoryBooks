// SPDX-License-Identifier: AGPL-3.0-only
// Opt-in deadline for the provider request only, not preflight, review or storage.
export const MAX_SLOTH_AI_TIMEOUT_SECONDS = 3600;
export function normalizeSlothAiTimeout(value) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(MAX_SLOTH_AI_TIMEOUT_SECONDS, Math.max(0, Math.floor(n))) : 0;
}

export async function withAiRequestTimeout({seconds, signal, timeoutError}, request) {
    seconds = normalizeSlothAiTimeout(seconds);
    if (!seconds) return request(signal);
    signal?.throwIfAborted();
    const controller = new AbortController();
    let timer, onAbort;
    const stop = new Promise((_, reject) => {
        onAbort = () => {
            const reason = signal.reason ?? new DOMException("Cancelled", "AbortError");
            controller.abort(reason);
            reject(reason);
        };
        signal?.addEventListener("abort", onAbort, {once:true});
        timer = setTimeout(() => {
            const error = timeoutError(seconds);
            controller.abort(error);
            reject(error);
        }, seconds * 1000);
    });
    try {
        const result = await Promise.race([stop, request(controller.signal)]);
        controller.signal.throwIfAborted();
        return result;
    } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
    }
}
