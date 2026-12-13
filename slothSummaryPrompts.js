// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { SLOTH_DEFAULT_SUMMARY_PROMPT } from './nexusSlothScenePrompt.js';
import { SLOTH_R07_DISPLAY_TEXT, SLOTH_R07_PREVIOUS_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT } from './slothR07Prompt.js';

export const SLOTH_BUILTIN_PROMPT_ID = 'builtin';

// Built-in length targets cover the complete memory body. Copied presets retain their authored budgets.
const LENGTH_VARIANT_DEFINITIONS = [
    ['builtin-dense','Dense','Dense (target 520 words)','SlothPromptDense',520,572,
        'Retain vivid causal and emotional details, characteristic humor, short dialogue anchors, and concrete recall cues. Combine repeated reactions and remove routine movement, redundant explanations and incidental description first.',['Dense (75%)',300,330]],
    ['builtin-compact','Compact','Compact (target 320 words)','SlothPromptCompact',320,352,
        'Use dense connected prose. Fold setup and repeated exchanges into short clauses. Preserve the turning points, individual agency, actual replies, meaningful emotional changes, and the most distinctive short quotes or humor that carry the event.',['Compact (55%)',220,242]],
    ['builtin-essential','Essential','Essential (target 170 words)','SlothPromptEssential',170,187,
        'Write compact connected archival prose around the cause, consequential choices and replies, actual outcome and final state. Retain character-specific voice through a short distinctive dialogue anchor or concrete action when present. Integrate each essential commitment, boundary, knowledge difference and relationship change into concise clauses. Keep only concrete secondary details that affect continuity or recall.',['Essential (35%)',140,154]],
];

const legacyLengthGuidance=(name,target,max,priority)=>[
        'Scene length budget ('+name+'): aim for '+target+' English words or fewer in EACH completed Scene prose field; maximum '+max+' English words per Scene. Use less for simple events. Apply the tighter applicable budget if the overall response or another writing path has a smaller limit.',
        priority,
        'Keep the original writing rules for causal coverage, actor-specific voice, humor, facts, chronology, emotional intensity, knowledge, commitments, exact outcome and unresolved states. Compress phrasing and incidental or repeated details before losing a meaningful fact. Preserve the distinct incidents and their source ranges; do not merge, split, defer or omit incidents merely to fit a word budget.',
        'This word budget applies only to Scene prose, not title, Timeline, Result, keywords, Nexus updates, source ranges or JSON. Before returning the complete JSON, silently estimate each Scene word count and condense wording that exceeds its maximum. Do not return word counts or a separate draft.',
    ].join(' ');

const combinedLegacyLengthGuidance=(name,target,priority)=>[
        'Scene length budget ('+name+'): aim for '+target+' English words or fewer across Timeline, Scene and Result COMBINED in EACH completed memory; maximum '+target+' English words per completed memory. This is a ceiling, not a quota. Use fewer words whenever sufficient. Apply the tighter applicable budget if the overall response or another writing path has a smaller limit. This combined limit takes precedence over any general length guidance.',
        priority,
        'Keep the original writing rules for causal coverage, actor-specific voice, humor, facts, chronology, emotional intensity, knowledge, commitments, exact outcome and unresolved states. Compress phrasing and incidental or repeated details before losing a meaningful fact. Preserve the distinct incidents and their source ranges; do not merge, split, defer or omit incidents merely to fit a word budget.',
        'Count the words of Timeline, Scene and Result together, including their headings. Exclude the title, keywords, Nexus updates, source ranges and JSON syntax. Keep Timeline brief and Result to one concise sentence; leave the remaining words for Scene. Before returning the complete JSON, silently estimate the combined word count for each completed memory and condense its wording until it fits the maximum. Do not return word counts or a separate draft.',
    ].join(' ');

// Distinct writing instructions, not an extra limit appended to detailed R07 prose.
const BOUNDED_STYLES = Object.freeze({
    Dense: 'Write a rich but economical archival account, retaining causal turns, emotional texture, meaningful actions, distinctive humor and short memorable dialogue, and relevant practical detail. Preserve significant choices, terms, relationships, quantities and consequences. Combine repetitive beats and omit interchangeable scenery. Aim for 300–400 Scene words for complex events; use far fewer for simpler events. Do not pad.',
    Compact: 'COMPACT FORMAT: a condensed incident record, not a scene replay. Use 2-3 tight paragraphs, each with 2-4 compact factual sentences; combine cause, decisions, responses and outcomes instead of describing every action in turn. Aim for 170-215 Scene words; Result is one short outcome sentence. Preserve major causal turns, meaningful feelings and relationship changes, material promises/conditions/refusals/permissions and their owners, distinct knowledge states and important exact quantities. Include a short dialogue excerpt only if it expresses a decisive meaning. Omit routine preparations, travel, ordinary tools, incidental offers, small talk, gestures and repeated reactions. Use direct names and verbs, numbers as digits where natural, and no second retelling in Result. In a rich event, compress each sequence of minor actions into a single statement of what was accomplished. Never pad a simpler event to the maximum.',
    Essential: 'ESSENTIAL FORMAT: a terse continuity card. In Scene, group material facts into 5-7 compact lines or semicolon-separated fact groups, about 12-18 words per group. Write each group as direct, readable factual clauses, not a narrative or chronological replay of every turn. The groups jointly record the cause, decisive action/response, material commitments and conditions, exact consequential quantities, private versus shared knowledge, and remaining duties or unresolved states. Include more than one fact in a clause when possible. Aim for 100-120 Scene words, and put the final outcome in Result (5-12 words). Omit tools, routes, setup, gestures, decorative emotions, ordinary methods and dialogue unless they change the meaning or future continuity. Preserve material conditions by their actual terms and owners, not merely that an agreement exists. Use digits and names. A fictional unrelated example of the density: Niko accused Inez of losing a register. Inez admitted lending the cabinet key for 5 minutes, denied theft. Niko promised confidentiality; Inez permitted disclosure of the loan only. Clerk admitted moving the register. Niko apologized, refunded 4 coins, corrected the ledger; Inez accepted the apology but still distrusted the clerk. Niko agreed to log future loans. Register secured pending inspection. Result: Accusation withdrawn; refund complete. Do not borrow example facts. If an incident has many material facts, shorten the wording rather than dropping them.',
});
const isBoundedWriting=text=>/^Memory body budget \((Dense|Compact|Essential)\):/u.test(text);
const dedicatedWriting=(name,target)=>[
    'Memory body budget ('+name+'): maximum '+target+' English words per completed memory (Timeline + Scene + Result, including headings). Exclude title, keywords, Nexus, source ranges and JSON. This is a ceiling, not a quota. Plan the date and brief Result first; fit Scene into the remaining budget. Use fewer words when sufficient.',
    'Read the whole eligible source in chronological order. Keep independent incidents with their own cause, exchange and outcome as separate records. Brief actions that continue the same driving question belong together; shared boundary messages are allowed when they establish different incidents. A completed incident remains complete even when its consequence involves a future promise, restriction, ongoing relationship, follow-up or unanswered new question. Distinguish the finished action from its still-open consequences; only defer an incident whose own driving question has no established outcome. Do not merge, split, defer or omit incidents to fit a word budget. Preserve real source IDs.',
    'Fidelity: preserve source-grounded actors, agency, significant exact amounts, material promises/conditions/refusals/permissions, knowledge boundaries, relevant changes, actual responses and pending states. Distinguish offer from acceptance, acceptance from forgiveness, and report from observed fact. Do not invent a date, motive, response or outcome. Keep Timeline supported or Unknown; Result is the defining consequence, not a second recap.',
    'Tell the story from the first eligible section by recording the consequential changes only. The following writing style applies to events[].scene and events[].result, not to edits. Do not apply the detailed Nexus instructions to Scene length.',
    BOUNDED_STYLES[name],
    'FINAL OUTPUT CHECK: For every completed event, Timeline + Scene + Result plus their headings total at most '+target+' words. Leave space for the headings and date, keep Result brief, and rewrite an overlong Scene into shorter fact groups before returning it. This is an upper limit; never pad. Preserve material commitments, actual outcomes, distinct completed incidents and genuine open incidents. Return only the required JSON.' ,
].join('\n\n');

const LENGTH_VARIANTS = LENGTH_VARIANT_DEFINITIONS.map(([id,name,displayName,nameKey,target,max,priority])=>
    Object.freeze({id,name:'🦥 '+displayName,nameKey,builtin:true,writingMode:'r07',
        text:dedicatedWriting(name,target)}));
const PREVIOUS_LENGTH_BUDGETS = {Dense:[500,550],Compact:[300,330],Essential:[150,165]};
const LEGACY_LENGTH_TEXTS = new Set(LENGTH_VARIANT_DEFINITIONS.flatMap(([,name, , ,target,max,priority,[oldName,oldTarget,oldMax]])=>[
    SLOTH_R07_DISPLAY_TEXT+'\n\n'+legacyLengthGuidance(name,target,max,priority),
    SLOTH_R07_DISPLAY_TEXT+'\n\n'+combinedLegacyLengthGuidance(name,target,priority),
    SLOTH_R07_DISPLAY_TEXT+'\n\n'+legacyLengthGuidance(name,...PREVIOUS_LENGTH_BUDGETS[name],priority),
    SLOTH_R07_DISPLAY_TEXT+'\n\n'+combinedLegacyLengthGuidance(name,PREVIOUS_LENGTH_BUDGETS[name][0],priority),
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

const R07_ORIGINALS = [SLOTH_R07_DISPLAY_TEXT, SLOTH_R07_PREVIOUS_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT];

export function isR07SummaryPreset(preset) {
    if (isSlothBuiltinSummaryPresetId(preset?.id) || preset?.writingMode === 'r07') return true;
    const text = typeof preset?.text === 'string' ? preset.text.trim() : '';
    return isBoundedWriting(text) || R07_ORIGINALS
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
        const original = R07_ORIGINALS.includes(writing);
        const boundedWriting=isBoundedWriting(writing);
        // Match the old built-in prefix for lookup only. Never rewrite the authored prompt.
        const previous = writing.startsWith(SLOTH_R07_PREVIOUS_DISPLAY_TEXT + '\n\n');
        const suffix = previous ? writing.slice(SLOTH_R07_PREVIOUS_DISPLAY_TEXT.length) : null;
        const variant = LEGACY_LENGTH_TEXTS.has(previous ? SLOTH_R07_DISPLAY_TEXT + suffix : writing);
        // Exact copies of a built-in length preset must generate the same
        // guidance in both the R07 and single-Scene/repair writing paths.
        const fallback = variant ? SLOTH_DEFAULT_SUMMARY_PROMPT + (suffix ?? writing.slice(SLOTH_R07_DISPLAY_TEXT.length)) : selected.text;
        return {...selected, text:original ? SLOTH_DEFAULT_SUMMARY_PROMPT : fallback,
            usesR07Writing:true, ...(boundedWriting?{boundedWriting:true}:{}), r07WritingText:writing === SLOTH_R07_DISPLAY_TEXT ? null : writing};
    }
    const oldText = typeof params?.slothCollectionPrompt === 'string' ? params.slothCollectionPrompt.trim() : '';
    if (oldText) return {id:'previous', text:SLOTH_DEFAULT_SUMMARY_PROMPT + '\n\n' + oldText};
    return {id:SLOTH_BUILTIN_PROMPT_ID,text:SLOTH_DEFAULT_SUMMARY_PROMPT};
}
