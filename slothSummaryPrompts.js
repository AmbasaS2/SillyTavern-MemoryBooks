// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { SLOTH_DEFAULT_SUMMARY_PROMPT } from './nexusSlothScenePrompt.js';
import { SLOTH_R07_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT } from './slothR07Prompt.js';

export const SLOTH_BUILTIN_PROMPT_ID = 'builtin';

// Built-in length targets cover the complete memory body. Copied presets retain their authored budgets.
const LENGTH_VARIANT_DEFINITIONS = [
    ['builtin-dense','Dense','Dense (target 500 words)','SlothPromptDense',500,550,
        'Retain vivid causal and emotional details, characteristic humor, short dialogue anchors, and concrete recall cues. Combine repeated reactions and remove routine movement, redundant explanations and incidental description first.',['Dense (75%)',300,330]],
    ['builtin-compact','Compact','Compact (target 300 words)','SlothPromptCompact',300,330,
        'Use dense connected prose. Fold setup and repeated exchanges into short clauses. Preserve the turning points, individual agency, actual replies, meaningful emotional changes, and the most distinctive short quotes or humor that carry the event.',['Compact (55%)',220,242]],
    ['builtin-essential','Essential','Essential (target 150 words)','SlothPromptEssential',150,165,
        'Write compact connected archival prose around the cause, consequential choices and replies, actual outcome and final state. Retain character-specific voice through a short distinctive dialogue anchor or concrete action when present. Integrate each essential commitment, boundary, knowledge difference and relationship change into concise clauses. Keep only concrete secondary details that affect continuity or recall.',['Essential (35%)',140,154]],
];

const legacyLengthGuidance=(name,target,max,priority)=>[
        'Scene length budget ('+name+'): aim for '+target+' English words or fewer in EACH completed Scene prose field; maximum '+max+' English words per Scene. Use less for simple events. Apply the tighter applicable budget if the overall response or another writing path has a smaller limit.',
        priority,
        'Keep the original writing rules for causal coverage, actor-specific voice, humor, facts, chronology, emotional intensity, knowledge, commitments, exact outcome and unresolved states. Compress phrasing and incidental or repeated details before losing a meaningful fact. Preserve the distinct incidents and their source ranges; do not merge, split, defer or omit incidents merely to fit a word budget.',
        'This word budget applies only to Scene prose, not title, Timeline, Result, keywords, Nexus updates, source ranges or JSON. Before returning the complete JSON, silently estimate each Scene word count and condense wording that exceeds its maximum. Do not return word counts or a separate draft.',
    ].join(' ');

const lengthGuidance=(name,target,priority)=>[
        'Scene length budget ('+name+'): aim for '+target+' English words or fewer across Timeline, Scene and Result COMBINED in EACH completed memory; maximum '+target+' English words per completed memory. This is a ceiling, not a quota. Use fewer words whenever sufficient. Apply the tighter applicable budget if the overall response or another writing path has a smaller limit. This combined limit takes precedence over any general length guidance.',
        priority,
        'Keep the original writing rules for causal coverage, actor-specific voice, humor, facts, chronology, emotional intensity, knowledge, commitments, exact outcome and unresolved states. Compress phrasing and incidental or repeated details before losing a meaningful fact. Preserve the distinct incidents and their source ranges; do not merge, split, defer or omit incidents merely to fit a word budget.',
        'Count the words of Timeline, Scene and Result together, including their headings. Exclude the title, keywords, Nexus updates, source ranges and JSON syntax. Keep Timeline brief and Result to one concise sentence; leave the remaining words for Scene. Before returning the complete JSON, silently estimate the combined word count for each completed memory and condense its wording until it fits the maximum. Do not return word counts or a separate draft.',
    ].join(' ');

const LENGTH_VARIANTS = LENGTH_VARIANT_DEFINITIONS.map(([id,name,displayName,nameKey,target,max,priority])=>
    Object.freeze({id,name:'🦥 '+displayName,nameKey,builtin:true,writingMode:'r07',
        text:SLOTH_R07_DISPLAY_TEXT+'\n\n'+lengthGuidance(name,target,priority)}));
const LEGACY_LENGTH_TEXTS = new Set(LENGTH_VARIANT_DEFINITIONS.flatMap(([,name, , ,target,max,priority,[oldName,oldTarget,oldMax]])=>[
    SLOTH_R07_DISPLAY_TEXT+'\n\n'+legacyLengthGuidance(name,target,max,priority),
    SLOTH_R07_DISPLAY_TEXT+'\n\n'+legacyLengthGuidance(oldName,oldTarget,oldMax,priority),
]));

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
        const variant = LENGTH_VARIANTS.some(record => record.text === writing) || LEGACY_LENGTH_TEXTS.has(writing);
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
