// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
export function approvedSidePromptPreview(result) {
    return result?.action === 'edit' && typeof result.memoryData?.content === 'string';
}
function sourceSignature(messages, start, end) {
    if (!Array.isArray(messages) || !Number.isInteger(start) || !Number.isInteger(end) ||
        start < 0 || end < start || end >= messages.length) return null;
    return JSON.stringify(messages.slice(start, end + 1).map(message => message == null ? null : [
        message.name, message.mes, message.is_user, message.is_system, message.send_date,
        message.original_avatar, message.force_avatar, message.swipe_id,
    ]));
}
export function captureTrackerSource(key, metadata, messages, start, end) {
    return { key, metadata, start, end, signature: sourceSignature(messages, start, end) };
}
export function matchesTrackerSource(snapshot, key, metadata, messages) {
    return Boolean(snapshot?.signature != null && snapshot.key === key && snapshot.metadata === metadata &&
        snapshot.signature === sourceSignature(messages, snapshot.start, snapshot.end));
}
