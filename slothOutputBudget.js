// SPDX-License-Identifier: AGPL-3.0-only
// Sloth owns its output budget. Original mode and normal RP retain theirs.
export const DEFAULT_SLOTH_MAX_RESPONSE_TOKENS = 20000;
export function normalizeSlothMaxResponseTokens(value) {
    const n=typeof value==='number'||typeof value==='string'?Number(value):NaN;
    return Number.isSafeInteger(n)&&n>0?n:DEFAULT_SLOTH_MAX_RESPONSE_TOKENS;
}
export function getSlothMaxResponseTokens(settings) {
    return normalizeSlothMaxResponseTokens(settings?.moduleSettings?.slothMaxResponseTokens);
}
// Only suspect truncation on an already unusable response. A valid response
// at the requested limit is not a new rejection condition.
export function slothOutputLimitSuspected(full, requested) {
    const usage=full?.usage??full?.stmb_streaming?.last_chunk?.usage??full?.stmb_streaming?.last_event?.usage;
    const used=usage?.completion_tokens??usage?.output_tokens;
    return Number.isSafeInteger(used)&&Number.isSafeInteger(requested)&&requested>0&&used>=requested;
}
