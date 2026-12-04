// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
//
// Nexus / Memory mode: the pure, pre-save Scene activation planner.
// It does not read chats, write World Info, trigger AI, or hide messages.
import {SPLIT_ARCHIVE, validateSplitArchives} from './nexusSceneSplitArchives.js';

const NUMBERED_SCENE = /^\s*(?:\[(\d+)\]|(\d+))\s*[-–—]/;
const NAMED_SCENE = /^\s*Scene\s*#?(\d+)(?:\b|\s*[-–—:])/i;
const SCENE_HEADER = /^\s*(?:\*\*Scene\*\*|#{1,6}\s+Scene)\s*$/im;
const RESULT_HEADER = /^\s*(?:\*\*Result\*\*|#{1,6}\s+Result)\s*$/im;

export function isNexusMemoryBookName(name) {
    return /^Memory(?:$|[\s_-])/i.test(String(name || '').trim());
}

export function sceneNumberFromTitle(title) {
    const text = String(title || '');
    const match = text.match(NUMBERED_SCENE) || text.match(NAMED_SCENE);
    const number = match ? Number(match[1] || match[2]) : NaN;
    return Number.isSafeInteger(number) && number > 0 ? number : null;
}

export function isCompletedSceneEntry(entry) {
    if (!entry || typeof entry !== 'object') return false;
    const body = String(entry.content || '');
    if (!sceneNumberFromTitle(entry.comment) || !SCENE_HEADER.test(body)) return false;
    const resultMarker = RESULT_HEADER.exec(body);
    return !!resultMarker && !!body.slice(resultMarker.index + resultMarker[0].length).trim();
}

function requireValidUid(entry) {
    const uid = Number(entry?.uid);
    if (!Number.isSafeInteger(uid) || uid < 0) {
        throw new Error('Memory has a Scene without a valid non-negative UID.');
    }
    return uid;
}

const MERGED_INTO = 'STMB_slothSceneMergedInto';
const MERGE_HISTORY = 'STMB_slothSceneMerge';

function validateMergedArchives(entries) {
    for (const entry of entries) {
        const hasArchive = Object.prototype.hasOwnProperty.call(entry, MERGED_INTO);
        const hasHistory = Object.prototype.hasOwnProperty.call(entry, MERGE_HISTORY);
        if (!hasArchive && !hasHistory) continue;
        if (hasArchive) {
            const archive = entry[MERGED_INTO];
            const target = entries.find(item => item?.uid === archive?.targetUid);
            const history = target?.[MERGE_HISTORY];
            const previous = Array.isArray(history?.sources)
                ? history.sources.find(item => item?.uid === entry.uid) : null;
            if (archive?.version !== 1 || !target || !previous ||
                history.version !== 1 || history.sources.length < 2 || history.sources.length>16 ||
                entry.disable !== true || entry.constant !== false ||
                entry.vectorized !== false || entry.selective !== false ||
                entry.comment !== previous.comment || entry.content !== previous.content) {
                throw new Error('Broken merged Scene archive (UID ' + entry.uid + ').');
            }
            for (const [field, oldValue] of Object.entries(previous)) {
                if (['disable', 'constant', 'vectorized', 'selective'].includes(field)) continue;
                if (JSON.stringify(entry[field]) !== JSON.stringify(oldValue)) {
                    throw new Error('Merged Scene archive metadata mismatch: ' + field);
                }
            }
        } else {
            const history = entry[MERGE_HISTORY];
            if (history?.version !== 1 || !Array.isArray(history.sources) ||
                history.sources.length < 2 || history.sources.length>16 ||
                new Set(history.sources.map(item=>item?.uid)).size!==history.sources.length ||
                !history.sources.some(item=>item?.uid===entry.uid) ||
                history.sources.some(item=>!Number.isSafeInteger(item?.uid)||
                    (item.uid!==entry.uid&&!entries.some(other=>other.uid===item.uid&&other[MERGED_INTO]?.targetUid===entry.uid))) ||
                entries.filter(other=>other?.[MERGED_INTO]?.targetUid===entry.uid).length!==history.sources.length-1) {
                throw new Error('Merged Scene history has missing source/archived UID ' + entry.uid + '.');
            }
        }
    }
}

function requireKeywords(entry, uid) {
    if (!Array.isArray(entry.key) || !entry.key.some(value => String(value || '').trim())) {
        throw new Error(`Scene ${uid} has no keywords. Keyword recall would make this past Scene unreachable.`);
    }
}

/**
 * Plan the smallest World Info edit for a dedicated Memory book.
 *
 * Scene labels ordinarily record collector completion order. Reviewed split
 * children can inherit the original Scene position via a verified archive.
 * Ambiguous/un-numbered entries fail closed until the user fixes their titles.
 *
 * Important: this is a pure staging operation. A caller must review/save
 * the proposed book using the current World Info revision, not stale data.
 */
export function planNexusSceneRotation(memory, { olderMode = 'vector', keepRecent = 3, collection = false } = {}) {
    if (!memory || typeof memory !== 'object' || !memory.entries || Array.isArray(memory.entries)) {
        throw new Error('Memory must be a World Info object with entries.');
    }
    if (olderMode !== 'vector' && olderMode !== 'keyword') {
        throw new Error('Unsupported older Scene recall mode.');
    }
    if (!Number.isSafeInteger(keepRecent) || keepRecent < 1) {
        throw new Error('keepRecent must be a positive integer.');
    }

    const entries = Object.values(memory.entries);
    let splitOrder=new Map(),excludeArchiveHistory=false;
    if(collection){
        // Rotation only changes activation flags. A damaged historical
        // merge/split is not a reason to discard an unrelated new memory.
        try{validateMergedArchives(entries);splitOrder=validateSplitArchives(entries,sceneNumberFromTitle);}
        catch{excludeArchiveHistory=true;}
    }else{
        validateMergedArchives(entries);
        splitOrder=validateSplitArchives(entries,sceneNumberFromTitle);
    }
    const numbered = [];
    const originalByUid = new Map();
    const usedNumbers = new Set();
    for (const entry of entries) {
        if(collection&&(!isCompletedSceneEntry(entry)||entry.disable||!Number.isSafeInteger(entry.uid)||entry.uid<0||
            excludeArchiveHistory&&(entry[MERGED_INTO]||entry[MERGE_HISTORY]||entry[SPLIT_ARCHIVE]||entry.STMB_slothSceneSplitFrom)))continue;
        const uid = requireValidUid(entry);
        const sequence = sceneNumberFromTitle(entry.comment);
        if (!isCompletedSceneEntry(entry)) {
            throw new Error(`Memory contains an incomplete or non-Scene entry (UID ${uid}).`);
        }
        if (originalByUid.has(uid) || !collection&&usedNumbers.has(sequence)) {
            throw new Error(`Ambiguous Memory Scene UID or sequence (UID ${uid}, Scene ${sequence}).`);
        }
        originalByUid.set(uid, entry);
        usedNumbers.add(sequence);
        if (!Object.prototype.hasOwnProperty.call(entry, MERGED_INTO) &&
            !Object.prototype.hasOwnProperty.call(entry, SPLIT_ARCHIVE)) {
            numbered.push({ uid, ...(splitOrder.get(uid) ?? { sequence, part: 0 }) });
        }
    }

    numbered.sort((a, b) => a.sequence - b.sequence || a.part - b.part || a.uid-b.uid);
    const recentUids = numbered.slice(-keepRecent).map(x => x.uid);
    const recent = new Set(recentUids);
    const staged = structuredClone(memory);
    const changes = [],keywordless=[];
    for (const entry of Object.values(staged.entries)) {
        if (Object.prototype.hasOwnProperty.call(entry, MERGED_INTO) ||
            Object.prototype.hasOwnProperty.call(entry, SPLIT_ARCHIVE)) continue; // archived original retained only for lossless recovery
        if(collection&&!originalByUid.has(entry?.uid))continue;
        const uid = requireValidUid(entry);
        const old = originalByUid.get(uid);
        const alwaysOn = recent.has(uid);
        if (alwaysOn && entry.disable === true) {
            throw new Error(`Scene ${uid} is disabled; it cannot be silently enabled.`);
        }
        const override=entry.STMB_slothSceneRecallOverride;
        const effective=['vector','keyword'].includes(override)?override:olderMode;
        if (!alwaysOn && effective === 'keyword') {
            if(collection&&!(Array.isArray(entry.key)&&entry.key.some(value=>typeof value==='string'&&value.trim()))){
                // Do not make an already available Scene unreachable, and do
                // not invent keys or silently change the user's recall mode.
                keywordless.push(uid);continue;
            }
            requireKeywords(entry, uid);
        }
        entry.constant = alwaysOn;
        entry.vectorized = !alwaysOn && effective === 'vector';
        if (!alwaysOn && effective === 'keyword') entry.selective = true;
        if (entry.constant !== old.constant || entry.vectorized !== old.vectorized ||
            entry.selective !== old.selective) {
            changes.push({
                uid,
                title: String(entry.comment),
                from: { constant: old.constant, vectorized: old.vectorized, selective: old.selective },
                to: { constant: entry.constant, vectorized: entry.vectorized, selective: entry.selective },
            });
        }
    }
    return {
        proposedMemory: staged,
        recentUids,
        olderUids: numbered.slice(0, -keepRecent).map(x => x.uid),
        changes,
        ...(collection?{keywordless}:{}),
    };
}
