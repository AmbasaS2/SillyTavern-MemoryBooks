// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Read-only, explicit-use onboarding and optional budget recommendation contract.
export function shouldShowSlothTutorial(settings, ref, mode) {
    return settings?.slothTutorialPending === true && mode === "sloth" &&
        ref?.type === "character" && Boolean(ref.avatarUrl && ref.fileName);
}
export function slothBudgetRoleSnapshot({ ref, mode, chatKey, disabled, resolveRole }) {
    if (disabled || mode !== "sloth" || ref?.type !== "character" || !ref.avatarUrl || !ref.fileName || !chatKey) return null;
    const ready = role => {
        const result = resolveRole(role);
        return result?.state === "ready" && typeof result.name === "string" && result.name.trim() ? result.name : null;
    };
    const nexus = ready("nexus"), memory = ready("memory");
    if (nexus && nexus === memory) return null;
    return { chatKey, avatar: ref.avatarUrl, nexus, memory };
}
