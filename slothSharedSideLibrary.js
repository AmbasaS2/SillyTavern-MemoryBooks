// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// One live template source, independent mode-specific bindings and triggers.
let shared = [];
export const isSlothOwnedTemplateId = id => typeof id === 'string' && /^sloth-[a-f0-9-]+$/u.test(id);
export function projectSlothSharedTemplates(templates) {
    return Object.values(templates || {}).flatMap(tpl => {
        if (!tpl || typeof tpl.key !== 'string' || !tpl.key || tpl.specialKind ||
            typeof tpl.name !== 'string' || !tpl.name.trim() ||
            typeof tpl.prompt !== 'string' || !tpl.prompt.trim()) return [];
        const owned = isSlothOwnedTemplateId(tpl.key) && tpl.settings?.slothSharedPresetId === tpl.key;
        // A foreign template keeps its Original settings, trigger and macro
        // semantics. Sloth uses only the writing text, never those destinations.
        // Foreign definitions are read-only here; edit them in the shared manager.
        return [{id:owned ? tpl.key : 'original:'+encodeURIComponent(tpl.key), name:tpl.name,
            text:tpl.prompt,responseFormat:typeof tpl.responseFormat==='string'?tpl.responseFormat:'',
            sharedKey:tpl.key, sharedOwned:owned, builtin:!owned}];
    });
}
export function publishSlothSharedTemplates(templates) { shared = projectSlothSharedTemplates(templates); }
export function getSlothSharedTemplates() { return shared.map(record=>({...record})); }
export function mergeSlothSideTemplates(local, live = getSlothSharedTemplates()) {
    const ids=new Set(live.map(p=>p.id));
    return [...local.filter(p=>!ids.has(p.id)),...live];
}
export function normalizeSlothTrackerInterval(value) {
    const n=Number(value);
    return Number.isSafeInteger(n)&&n>=1&&n<=10000?n:0;
}
export function getSlothTrackerInterval(settings,id,ref) {
    return normalizeSlothTrackerInterval(settings?.moduleSettings?.slothTrackerIntervals?.[JSON.stringify([ref?.avatarUrl,id])]);
}
