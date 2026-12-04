// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Read-only AI proposal boundary: model output is NEVER authority to merge.

import { inspectNexusSceneMerge, entryRanges, verifiedOwnedRanges } from './nexusSceneMerge.js';
import { isCompletedSceneEntry, planNexusSceneRotation,
    sceneNumberFromTitle } from './nexusSceneRotation.js';
import { SPLIT_ARCHIVE, SPLIT_FROM } from './nexusSceneSplitArchives.js';

const assert = (value, message) => { if (!value) throw new Error(message); };

export function buildNexusSceneMergeCatalog(memory, chatIds, {selectedUids=null,maxChars=60000}={}) {
    assert(Array.isArray(chatIds) && chatIds.some(id => typeof id === 'string' && id.trim()),
        'A stable source chat identity is required.');
    // Fail on invalid/incomplete history before exposing anything to an AI.
    planNexusSceneRotation(memory,{collection:true});
    const allowed = new Set(chatIds.filter(Boolean).map(String));
    const entries = Object.values(memory.entries).filter(entry =>
        allowed.has(String(entry.STMB_chatId || '')) &&
        !entry.disable && !entry.STMB_slothSceneMergedInto && !entry.STMB_slothSceneMerge &&
        !entry[SPLIT_ARCHIVE] && !entry[SPLIT_FROM] &&
        isCompletedSceneEntry(entry) && (()=>{try{entryRanges(entry);if(Object.hasOwn(entry,'STMB_collectedRanges'))verifiedOwnedRanges(entry);return true;}catch{return false;}})());
    const catalog = entries.map(entry => ({
        uid: entry.uid,
        title: entry.comment,
        number: sceneNumberFromTitle(entry.comment),
        content: entry.content,
        chatId: entry.STMB_chatId,
        ranges: Array.isArray(entry.STMB_sourceRanges) ? entry.STMB_sourceRanges :
            Number.isSafeInteger(entry.STMB_start) && Number.isSafeInteger(entry.STMB_end)
                ? [[entry.STMB_start, entry.STMB_end]] : [],
    })).sort((a, b) => a.number - b.number);
    const selected=selectedUids===null?catalog:catalog.filter(entry=>selectedUids.includes(entry.uid));
    if(selectedUids!==null)assert(selected.length===selectedUids.length,'Scene merge selection contains an unknown or duplicate UID.');
    if (JSON.stringify(selected).length > maxChars) {
        throw new Error('Existing Scene texts are too large for a safe single AI merge scan. Nothing changed.');
    }
    return selected;
}

export function validateNexusSceneMergeCandidates(memory, catalog, response) {
    assert(response && !Array.isArray(response) && Array.isArray(response.candidates),
        'Scene merge AI must return a candidates array.');
    assert(response.candidates.length <= 24,
        'Scene merge AI proposed too many groups for review.');
    const allowed = new Map(catalog.map(entry => [entry.uid, entry]));
    const seen = new Set();
    const out=[];
    for(let candidate of response.candidates){
        if(Array.isArray(candidate?.uids))candidate={...candidate,uids:candidate.uids.map(uid=>
            typeof uid==='string'&&/^\d+$/u.test(uid)?Number(uid):uid)};
        assert(candidate && Array.isArray(candidate.uids) && candidate.uids.length >= 2 && candidate.uids.length <= 16 &&
            candidate.uids.every(Number.isSafeInteger) && new Set(candidate.uids).size===candidate.uids.length &&
            candidate.uids.every(uid => allowed.has(uid)),
        'Scene merge proposal contains an unknown or invalid group.');
        const plan = inspectNexusSceneMerge(memory, candidate.uids);
        assert(plan.sourceUids.every(uid=>allowed.get(uid).chatId===plan.chatId),
        'Scene merge proposal crosses a source chat or AU.');
        const pair = plan.sourceUids.join(':');
        if(seen.has(pair))continue;
        seen.add(pair);
        out.push({
            sourceUids: plan.sourceUids,
            titles: plan.sourceUids.map(uid => allowed.get(uid).title),
            reason: String(candidate.reason??'').trim(),
            evidence: Array.isArray(candidate.evidence)?candidate.evidence.filter(line=>typeof line==='string').map(line=>line.trim()):[],
            plan,
        });
    }
    return out;
}
