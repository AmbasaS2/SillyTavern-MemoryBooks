// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { SLOTH_DEFAULT_SUMMARY_PROMPT } from './nexusSlothScenePrompt.js';
import { SLOTH_R07_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT } from './slothR07Prompt.js';

export const SLOTH_BUILTIN_PROMPT_ID = 'builtin';

// Display target word counts; retain legacy names inside the writing guidance
// so existing copied presets remain compatible. Only Scene prose has a length target.
const LENGTH_VARIANTS = [
    ['builtin-dense','Dense (75%)','Dense (target 300 words)','SlothPromptDense',300,330,
        'Retain vivid causal and emotional details, characteristic humor, short dialogue anchors, and concrete recall cues. Combine repeated reactions and remove routine movement, redundant explanations and incidental description first.'],
    ['builtin-compact','Compact (55%)','Compact (target 220 words)','SlothPromptCompact',220,242,
        'Use dense connected prose. Fold setup and repeated exchanges into short clauses. Preserve the turning points, individual agency, actual replies, meaningful emotional changes, and the most distinctive short quotes or humor that carry the event.'],
    ['builtin-essential','Essential (35%)','Essential (target 140 words)','SlothPromptEssential',140,154,
        'Write compact connected archival prose around the cause, consequential choices and replies, actual outcome and final state. Retain character-specific voice through a short distinctive dialogue anchor or concrete action when present. Integrate each essential commitment, boundary, knowledge difference and relationship change into concise clauses. Keep only concrete secondary details that affect continuity or recall.'],
].map(([id,name,displayName,nameKey,target,max,priority])=>{
    const guidance=[
        'Scene length budget ('+name+'): aim for '+target+' English words or fewer in EACH completed Scene prose field; maximum '+max+' English words per Scene. Use less for simple events. Apply the tighter applicable budget if the overall response or another writing path has a smaller limit.',
        priority,
        'Keep the original writing rules for causal coverage, actor-specific voice, humor, facts, chronology, emotional intensity, knowledge, commitments, exact outcome and unresolved states. Compress phrasing and incidental or repeated details before losing a meaningful fact. Preserve the distinct incidents and their source ranges; do not merge, split, defer or omit incidents merely to fit a word budget.',
        'This word budget applies only to Scene prose, not title, Timeline, Result, keywords, Nexus updates, source ranges or JSON. Before returning the complete JSON, silently estimate each Scene word count and condense wording that exceeds its maximum. Do not return word counts or a separate draft.',
    ].join(' ');
    return Object.freeze({id,name:'🦥 '+displayName,nameKey,builtin:true,writingMode:'r07',
        text:SLOTH_R07_DISPLAY_TEXT+'\n\n'+guidance});
});

export const SLOTH_BUILTIN_SUMMARY_PRESETS = Object.freeze([
    Object.freeze({id:SLOTH_BUILTIN_PROMPT_ID,name:'🦥 Default (no length limit)',nameKey:'SlothPromptDefault',
        text:SLOTH_R07_DISPLAY_TEXT,builtin:true,writingMode:'r07'}),
    ...LENGTH_VARIANTS,
]);
export function isSlothBuiltinSummaryPresetId(id) {
    return SLOTH_BUILTIN_SUMMARY_PRESETS.some(record=>record.id===id);
}

export function isR07SummaryPreset(preset) {
    if (isSlothBuiltinSummaryPresetId(preset?.id) || preset?.writingMode === 'r07') return true;
    const text = typeof preset?.text === 'string' ? preset.text.trim() : '';
    return [SLOTH_R07_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT]
        .some(original => text === original || text.startsWith(original + '\n\n'));
}

export function getSlothSummaryPresets(settings) {
    const presets = settings?.moduleSettings?.slothSummaryPresets;
    return Array.isArray(presets) ? presets.filter(preset => preset &&
        typeof preset.id === 'string' && !isSlothBuiltinSummaryPresetId(preset.id) &&
        typeof preset.name === 'string' && preset.name.trim() &&
        typeof preset.text === 'string' && preset.text.trim())
        .map(preset => isR07SummaryPreset(preset) ? {...preset, writingMode:'r07'} : preset) : [];
}

export function getActiveSlothSummaryPreset(settings) {
    const params = settings?.moduleSettings;
    const selected = LENGTH_VARIANTS.find(preset => preset.id === params?.slothSummaryPresetId) ||
        getSlothSummaryPresets(settings).find(preset => preset.id === params?.slothSummaryPresetId);
    // The source layout and collection contract belong to the preset's origin,
    // not to a fragile exact-text comparison after every edit.
    if (selected) {
        if (!isR07SummaryPreset(selected)) return selected;
        const writing = selected.text.trim();
        const original = writing === SLOTH_R07_DISPLAY_TEXT || writing === SLOTH_R07_LEGACY_DISPLAY_TEXT;
        const variant = LENGTH_VARIANTS.find(record => record.text === writing);
        // Exact copies of a built-in length preset must generate the same
        // guidance in both the R07 and single-Scene/repair writing paths.
        const fallback = variant ? SLOTH_DEFAULT_SUMMARY_PROMPT + writing.slice(SLOTH_R07_DISPLAY_TEXT.length) : selected.text;
        return {...selected, text:original ? SLOTH_DEFAULT_SUMMARY_PROMPT : fallback,
            usesR07Writing:true, r07WritingText:writing === SLOTH_R07_DISPLAY_TEXT ? null : writing};
    }
    const oldText = typeof params?.slothCollectionPrompt === 'string' ? params.slothCollectionPrompt.trim() : '';
    if (oldText) return {id:'previous', text:SLOTH_DEFAULT_SUMMARY_PROMPT + '\n\n' + oldText};
    return {id:SLOTH_BUILTIN_PROMPT_ID,text:SLOTH_DEFAULT_SUMMARY_PROMPT};
}
