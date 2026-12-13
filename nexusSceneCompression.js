// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { normalizeWorkshopSceneBody } from './nexusSceneRotation.js';

export const SLOTH_COMPRESSION_AMOUNTS = [75, 55, 35];
export const SLOTH_COMPRESSION_FOCUS = Object.freeze({
    voice: 'Preserve at least one genuinely distinctive short quote verbatim when present, such as a joke or character-specific humor, besides the final exchange. Keep its speaker attached and cut ordinary dialogue and setup before cutting the selected voice cue.',
    relationships: 'Prioritize relationship changes, meaningful gestures, emotional turning points, and attempts at repair.',
    recall: 'Prioritize places, objects, sensory cues, and distinctive actions that may be needed to recall this event.',
});

const COMPRESSION_PRIORITIES = {
    75: [
        'Retain most meaningful details, emotional nuance, distinctive dialogue and character voice. Cut repetition and incidental description.',
        'Retain telling gestures, reactions and voice while cutting incidental setup.',
    ],
    55: [
        'Keep the main developments, relationship changes, decisions, commitments and distinctive moments. Summarize secondary exchanges and actions.',
        'Build the record around decisions and their effects. Compress secondary moments into brief clauses.',
    ],
    35: [
        'Keep the essence, decisive changes, lasting consequences and facts essential for future continuity. Omit secondary details instead of squeezing everything in.',
        'Lead with the decisive change and its cause. Use the remaining space for essential terms, unresolved choices and consequences. Omit incidental actions and scene setting.',
    ],
};

export function getCompressibleScene(entry) {
    if (!entry?.content || entry.disable || entry.STMB_slothSceneSplitArchive || entry.STMB_slothSceneMergedInto) return null;
    if (Number(entry.position) === 7 || String(entry.outletName ?? '').trim()) return null;
    const parts = entry.content.match(/^([\s\S]*?^(?:\*\*Scene\*\*|#{1,6}[ \t]+Scene)[ \t]*\r?\n(?:[ \t]*\r?\n)*)([\s\S]+?)(\r?\n(?:[ \t]*\r?\n)*(?:\*\*Result\*\*|#{1,6}[ \t]+Result)[ \t]*\r?\n[\s\S]+)$/im);
    if (!parts || !/^(?:\*\*Timeline\*\*|#{1,6}[ \t]+Timeline)/im.test(parts[1]) || parts[2].trim().length < 160) return null;
    return { before:parts[1], scene:parts[2].trim(), after:parts[3] };
}

export function getSlothCompressionInstructions(scene, amount, focus, details='') {
    if (!SLOTH_COMPRESSION_AMOUNTS.includes(amount) || focus.some(key => !Object.hasOwn(SLOTH_COMPRESSION_FOCUS, key))) {
        throw new Error('Invalid Sloth compression choices.');
    }
    const target = Math.floor(scene.length * amount / 100);
    const spoken = [...scene.matchAll(/“([^”\r\n]+)”|"([^"\r\n]+)"|「([^」\r\n]+)」|『([^』\r\n]+)』/gu)]
        .map(match=>(match[1]||match[2]||match[3]||match[4]).trim());
    const voiceCues = focus.includes('voice') ? [...new Set(spoken.slice(0,-1))]
        .filter(cue=>cue.length>=12 && cue.length<=Math.min(72,Math.floor(target*0.25)) && /[\p{L}\p{N}]/u.test(cue) && cue!==spoken.at(-1)) : [];
    const words = Math.floor(scene.trim().split(/\s+/u).length * amount / 100);
    const priority = String(details).trim().slice(0,500);
    const length = `Length target: ${target} characters. Your revised scene must be under ${Math.floor(target * 1.15)} characters` +
        (words >= 35 ? ` (about ${words} words for this source)` : '') + '.';
    const instructions = [
        'Rewrite the saved Scene in its language as a shorter record of what mattered to the characters and future roleplay. Select by importance, not sentence by sentence.',
        'Return exactly one JSON object with string field "scene" for the revised body. Do not emit headings, title, Timeline, Result or keywords.',
        'Prioritize user selections. ' + (amount === 75
            ? 'Preserve facts, agency, speakers, exact terms and knowledge boundaries.'
            : 'Preserve agency, speakers, exact terms, private knowledge and unresolved states. Never infer a cause from the sequence of events.') +
        ' State conditions explicitly with their consequences. Keep uncertainty: an offer is not a decision, a promise is not fulfillment, silence is not agreement or refusal.',
        ...focus.map(key => SLOTH_COMPRESSION_FOCUS[key]),
        ...(priority ? ['User-selected details to retain when present in this Scene: '+JSON.stringify(priority)] : []),
        ...(voiceCues.length ? ['Keep at least one of these short, verbatim non-final cues in the compressed Scene: '+JSON.stringify(voiceCues)] : []),
        'Combine related facts in chronological past-tense prose. Keep meaningful paragraph breaks between distinct stages; do not force extra paragraphs.',
        length,
        ...COMPRESSION_PRIORITIES[amount],
    ].join('\n');
    return { target, instructions, voiceCues };
}

export function stageSlothSceneCompression(entry, response, target, voiceCues=[]) {
    const original = getCompressibleScene(entry);
    const supplied=response?.scene??response?.content??response?.body;
    const body = typeof supplied === 'string' ? supplied.trim() : '';
    if (!original || !body) throw Object.assign(new Error('A readable nonempty Scene body is required.'), {code:'STMB_SLOTH_COMPRESSION_FORMAT'});
    return {
        ...entry,
        content: original.before + body + original.after,
        STMB_slothCompression: {
            version:1,
            originalContent:entry.STMB_slothCompression?.originalContent ?? entry.content,
        },
    };
}

/** Manual review may edit the complete draft. AI compression still changes
 * only Scene; keep the original compression snapshot and entry metadata. */
export function stageSlothCompressionReview(draft,content) {
    if(typeof content!=='string'||!content.trim())throw new Error('A readable nonempty Scene body is required.');
    // Textarea normalizes CRLF. Viewing/approving alone is not an edit.
    if(content===draft.content||content===draft.content.replace(/\r\n?/gu,'\n'))return draft;
    const normalized=normalizeWorkshopSceneBody(content);
    return {...draft,content:normalized===content.trim()?content:normalized};
}
