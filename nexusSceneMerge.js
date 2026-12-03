// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Reviewed, clone-only repair of two or more existing completed causal Scenes.
// This module NEVER writes a World Info file or calls a model.

import { isCompletedSceneEntry, sceneNumberFromTitle,
    planNexusSceneRotation } from './nexusSceneRotation.js';
import { SPLIT_ARCHIVE, SPLIT_FROM } from './nexusSceneSplitArchives.js';
import { hasRecognizedNexusStloSettings } from './nexusStloSettings.js';

const mergeField = 'STMB_slothSceneMerge';
const archiveField = 'STMB_slothSceneMergedInto';
const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
const assert = (ok, reason) => { if (!ok) throw new Error(reason); };
const references = [
    'STMB_canonicalEntryUid', 'STMB_canonicalLorebook', 'STMB_canonical',
    'disabledBySummaryId', 'stmbSourceEntryUids', 'STMB_inclusionGroup',
    'stmbSummary', 'stmbArc', 'stmbSummaryTier', 'STMB_sidePromptHistory',
];
const present = value => value !== null && value !== undefined &&
    value !== false && value !== '' && (!Array.isArray(value) || value.length > 0);
const safeUid = uid => Number.isSafeInteger(uid) && uid >= 0;

export function entryRanges(entry) {
    const raw = Array.isArray(entry.STMB_sourceRanges) && entry.STMB_sourceRanges.length
        ? entry.STMB_sourceRanges : Number.isSafeInteger(entry.STMB_start) &&
            Number.isSafeInteger(entry.STMB_end) ? [[entry.STMB_start, entry.STMB_end]] : null;
    assert(Array.isArray(raw) && raw.length,
        'Scene UID ' + entry.uid + ' has no verifiable source ranges. Merge blocked.');
    if (Array.isArray(entry.STMB_sourceRanges) && entry.STMB_sourceRanges.length &&
        (entry.STMB_start !== undefined || entry.STMB_end !== undefined)) {
        assert(raw.length === 1 && entry.STMB_start === raw[0]?.[0] &&
            entry.STMB_end === raw[0]?.[1],
            'Scene UID ' + entry.uid + ' has conflicting legacy source boundaries.');
    }
    const output = raw.map(pair => {
        assert(Array.isArray(pair) && pair.length === 2 &&
            pair.every(Number.isSafeInteger) && pair[0] >= 0 && pair[1] >= pair[0],
            'Scene UID ' + entry.uid + ' has invalid source ranges.');
        return [...pair];
    }).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < output.length; i++) {
        assert(output[i][0] > output[i - 1][1],
            'Scene UID ' + entry.uid + ' contains overlapping source ranges.');
    }
    return output;
}

// New collectors separate contextual references from actual coverage. Only
// explicit, non-overlapping coverage can justify overlapping source references.
export function verifiedOwnedRanges(entry){
    const references=entryRanges(entry),owned=entry.STMB_collectedRanges;
    assert(Array.isArray(owned),'Missing explicit collected ranges.');
    const sorted=owned.map(pair=>{
        assert(Array.isArray(pair)&&pair.length===2&&pair.every(Number.isSafeInteger)&&pair[0]>=0&&pair[0]<=pair[1]&&
            references.some(([a,b])=>a<=pair[0]&&pair[1]<=b),'Invalid collected ranges.');
        return [...pair];
    }).sort((a,b)=>a[0]-b[0]);
    for(let i=1;i<sorted.length;i++)assert(sorted[i][0]>sorted[i-1][1],'Overlapping collected ranges.');
    return sorted;
}

function flattenRanges(items,allowShared=false) {
    const result = items.flat().sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const pair of result) {
        const prev = merged.at(-1);
        assert(allowShared || !prev || pair[0] > prev[1], 'Selected Scenes share source messages. Merge blocked.');
        if (prev && pair[0] <= prev[1] + 1) prev[1] = Math.max(prev[1],pair[1]);
        else merged.push([...pair]);
    }
    return merged;
}

function validateBook(memory) {
    assert(record(memory?.entries), 'Memory World Info entries are missing.');
    assert(hasRecognizedNexusStloSettings(memory.stlo),
        'Memory has STLO root metadata; UID/ordering references need manual review.');
    const uidSet = new Set(), numberSet = new Set();
    for (const entry of Object.values(memory.entries)) {
        const uid = entry?.uid, number = sceneNumberFromTitle(entry?.comment);
        assert(safeUid(uid) && !uidSet.has(uid), 'Memory has missing or duplicate UIDs.');
        assert(number !== null && !numberSet.has(number) && isCompletedSceneEntry(entry),
            'Memory has an unnumbered, duplicate or incomplete Scene.');
        assert(!references.some(field => present(entry[field])) &&
            !present(entry.outletName) && Number(entry.position) !== 7 &&
            !present(entry.group),
            'Memory contains a Scene with unresolved canonical, STLO, group or Outlet references.');
        uidSet.add(uid);
        numberSet.add(number);
    }
    planNexusSceneRotation(memory);
    return [...Object.values(memory.entries)];
}

/** Read-only preflight. No AI decision is made about whether the plots match. */
export function inspectNexusSceneMerge(memory, sourceUids) {
    assert(Array.isArray(sourceUids) && sourceUids.length >= 2 && sourceUids.length <= 16 &&
        sourceUids.every(safeUid) && new Set(sourceUids).size===sourceUids.length,
        'Select two to sixteen different Scene UIDs.');
    const entries = validateBook(memory);
    const byUid = new Map(entries.map(entry => [entry.uid, entry]));
    const chosen = sourceUids.map(uid => {
        const entry = byUid.get(uid);
        assert(entry, 'Selected Scene UID ' + uid + ' does not exist.');
        assert(!entry[archiveField] && !entry[mergeField] && !entry[SPLIT_ARCHIVE] && !entry[SPLIT_FROM],
            'Nested or previously repaired Scenes need separate review.');
        assert(entry.disable !== true, 'Disabled Scene cannot be merged silently.');
        assert(typeof entry.STMB_chatId === 'string' && !!entry.STMB_chatId.trim(),
            'Scene UID ' + uid + ' has no stable source chat identity.');
        return entry;
    }).sort((a, b) => sceneNumberFromTitle(a.comment) -
        sceneNumberFromTitle(b.comment));
    assert(chosen.every(entry=>entry.STMB_chatId===chosen[0].STMB_chatId),
        'Scenes belong to different chat/AU sources.');
    const allRanges = chosen.map(entry => entryRanges(entry));
    const modern=chosen.every(entry=>Object.hasOwn(entry,'STMB_collectedRanges'));
    const ownedRanges=chosen.map(entry=>Object.hasOwn(entry,'STMB_collectedRanges')?verifiedOwnedRanges(entry):entryRanges(entry));
    flattenRanges(ownedRanges,false);
    const ranges = flattenRanges(allRanges,modern);
    for (const entry of entries) {
        if (sourceUids.includes(entry.uid) || entry.STMB_chatId !== chosen[0].STMB_chatId || entry[archiveField] || entry[SPLIT_ARCHIVE]) continue;
        const otherRanges = entryRanges(entry);
        const shared=modern&&Object.hasOwn(entry,'STMB_collectedRanges');
        const left=shared?verifiedOwnedRanges(entry):otherRanges;
        const right=shared?flattenRanges(ownedRanges,false):ranges;
        for (const [a, b] of left) for (const [c, d] of right) {
            assert(b < c || d < a,
                'Other Scene UID ' + entry.uid + ' shares source messages with merged Scenes.');
        }
    }
    const survivor = chosen.at(-1), retired = chosen[0];
    return {
        sourceUids: chosen.map(entry => entry.uid),
        survivorUid: survivor.uid,
        retiredUid: retired.uid,
        retiredUids:chosen.slice(0,-1).map(entry=>entry.uid),
        chatId: survivor.STMB_chatId,
        sourceRanges: ranges,
        sourceEntries: chosen.map(entry => structuredClone(entry)),
        independentUids: entries.filter(entry => !sourceUids.includes(entry.uid))
            .map(entry => entry.uid),
    };
}

/**
 * Stage one survivor + disabled, fully preserved source archives.
 * A caller MUST separately obtain AI causal review, explicit approval,
 * durable inverse, current-server conflict check and verified save.
 */
export function stageNexusSceneMerge(memory, {
    sourceUids, title, content, keywords = [], sameCausalIncident = false,
    olderMode = 'vector',
} = {}) {
    assert(sameCausalIncident === true,
        'A reviewed causal reason is required before staging a Scene merge.');
    assert(typeof title === 'string' && title.trim() && title.length <= 180 &&
        !sceneNumberFromTitle(title), 'Merged Scene title must be an unnumbered event name.');
    assert(typeof content === 'string' && isCompletedSceneEntry({
        comment: '001 - Reviewed', content,
    }) && /(?:\*\*Timeline\*\*|#{1,6}\s+Timeline)/i.test(content),
    'Merged Scene requires Timeline / Scene / completed Result.');
    assert(Array.isArray(keywords) && keywords.every(x => typeof x === 'string'),
        'Merge keywords must be a string list.');
    const plan = inspectNexusSceneMerge(memory, sourceUids);
    const staged = structuredClone(memory);
    const surviving = Object.values(staged.entries).find(entry =>
        entry.uid === plan.survivorUid);
    const archives = Object.values(staged.entries).filter(entry=>plan.retiredUids.includes(entry.uid));
    const sequence = sceneNumberFromTitle(surviving.comment);
    // Retain the exact input records on the resulting Scene (including
    // original UID, title, all custom fields, source segments and old bodies).
    surviving[mergeField] = {
        version: 1, sources: plan.sourceEntries.map(entry => structuredClone(entry)),
    };
    surviving.comment = String(sequence).padStart(3, '0') + ' - ' + title.trim();
    surviving.content = content;
    if(plan.sourceEntries.some(entry=>entry.STMB_slothRetcon?.version===1))surviving.STMB_slothRetcon={version:1};
    surviving.key = [...new Set([...plan.sourceEntries.flatMap(entry =>
        Array.isArray(entry.key) ? entry.key : []), ...keywords]
        .map(x => String(x || '').trim()).filter(Boolean))].slice(0, 64);
    surviving.STMB_sourceRanges = structuredClone(plan.sourceRanges);
    if (plan.sourceEntries.some(entry=>Object.hasOwn(entry,'STMB_collectedRanges'))) {
        const ranges=plan.sourceEntries.flatMap(entry=>Object.hasOwn(entry,'STMB_collectedRanges')
            ? (Array.isArray(entry.STMB_collectedRanges)?entry.STMB_collectedRanges:[]) : entryRanges(entry));
        const union=[];
        for (const pair of ranges.filter(pair=>Array.isArray(pair)&&pair.length===2&&
            pair.every(Number.isSafeInteger)&&pair[0]<=pair[1]).sort((a,b)=>a[0]-b[0])) {
            const last=union.at(-1);
            if (last&&pair[0]<=last[1]+1) last[1]=Math.max(last[1],pair[1]);
            else union.push([...pair]);
        }
        surviving.STMB_collectedRanges=union;
    }
    if (plan.sourceRanges.length !== 1) {
        delete surviving.STMB_start;
        delete surviving.STMB_end;
        surviving.STMB_discontiguous = true;
    } else {
        surviving.STMB_start = plan.sourceRanges[0][0];
        surviving.STMB_end = plan.sourceRanges[0][1];
        delete surviving.STMB_discontiguous;
    }
    for(const archived of archives){
        archived.disable=true;archived.constant=false;archived.vectorized=false;archived.selective=false;
        archived[archiveField]={version:1,targetUid:surviving.uid};
    }
    const rotated = planNexusSceneRotation(staged, { olderMode });
    return {
        proposedMemory: rotated.proposedMemory, plan,
        rotation: rotated.changes, originalSnapshots: structuredClone(plan.sourceEntries),
        changes: [
            { action: 'merge', uid: surviving.uid, fromUids: plan.sourceUids,
                before: plan.sourceEntries.at(-1).content, after: surviving.content },
            ...archives.map(archived=>({ action:'archive',uid:archived.uid,targetUid:surviving.uid,
                before:archived.content,after:archived.content })),
        ],
    };
}
