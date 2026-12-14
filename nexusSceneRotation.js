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
    if (!entry || typeof entry !== 'object' || entry.STMB_slothRetconRemoved || entry.STMB_slothWorkshopReplaced) return false;
    const body = String(entry.content || '');
    if (!sceneNumberFromTitle(entry.comment) || !SCENE_HEADER.test(body)) return false;
    const resultMarker = RESULT_HEADER.exec(body);
    return !!resultMarker && !!body.slice(resultMarker.index + resultMarker[0].length).trim();
}

/** Normalize only a reviewed new/edited Scene's presentation. Existing
 * saved prose is not reinterpreted. Missing facts remain explicitly unknown. */
export function normalizeWorkshopSceneBody(value,{timeline='',result=''}={}){
    let body=typeof value==='string'?value.trim():'';
    if(!body)throw new Error('A readable nonempty Scene body is required.');
    if(isCompletedSceneEntry({comment:'001 - Reviewed',content:body})&&/^[ \t]*(?:\*\*Timeline\*\*|#{1,6}[ \t]+Timeline)/imu.test(body))return body;
    // Recognize common Markdown/plain heading spellings, including inline
    // labels. Preserve every supplied heading value and paragraph.
    body=body.replace(/^[ \t]*(?:\*\*(Timeline|Scene|Result)\*\*|#{1,6}[ \t]+(Timeline|Scene|Result)|\b(Timeline|Scene|Result)(?=[ \t]*:))[ \t]*:?[ \t]*(.*)$/gimu,
        (line,a,b,c,tail)=>{
            const kind=(a||b||c).toLowerCase(),label=kind[0].toUpperCase()+kind.slice(1);
            if(kind==='timeline')return '**Timeline**'+(tail.trim()?': '+tail.trim():'');
            return '**'+label+'**'+(tail.trim()?'\n'+tail.trim():'');
        });
    if(!SCENE_HEADER.test(body)){
        // If a timeline or result is already present, retain it rather than
        // discarding text based on an uncertain parse.
        body='**Scene**\n'+body;
    }
    if(!/^[ \t]*(?:\*\*Timeline\*\*|#{1,6}[ \t]+Timeline)/imu.test(body))
        body='**Timeline**: '+(typeof timeline==='string'&&timeline.trim()||'Unknown')+'\n\n'+body;
    const marker=RESULT_HEADER.exec(body);
    if(!marker)body+='\n\n**Result**\n'+(typeof result==='string'&&result.trim()||'No separate result supplied.');
    else if(!body.slice(marker.index+marker[0].length).trim())
        body+='\n'+(typeof result==='string'&&result.trim()||'No separate result supplied.');
    return body;
}

export function workshopSceneTitle(value,fallback='Scene'){
    const clean=v=>typeof v==='string'?v.trim().replace(/^\s*(?:\[\d+\]|\d+)\s*[-–—]\s*/u,'')
        .replace(/^\s*Scene\s*#?\d+\s*(?:[-–—:]\s*)?/iu,'').replace(/[\r\n]+/gu,' ').trim():'';
    return clean(value)||clean(fallback)||'Scene';
}

const workshopReferences=[
    'STMB_canonicalEntryUid','STMB_canonicalLorebook','STMB_canonical',
    'disabledBySummaryId','stmbSourceEntryUids','STMB_inclusionGroup',
    'stmbSummary','stmbArc','stmbSummaryTier','STMB_sidePromptHistory',
];
const hasWorkshopValue=value=>value!==null&&value!==undefined&&value!==false&&value!==''&&
    (!Array.isArray(value)||value.length>0);

export function isProtectedWorkshopScene(entry){
    return !!entry&&(workshopReferences.some(key=>hasWorkshopValue(entry[key]))||
        hasWorkshopValue(entry.outletName)||Number(entry.position)===7||hasWorkshopValue(entry.group));
}

// These are actual UID links used by Original Memory Books. An unrelated
// group's label, outlet, or side-prompt metadata is not a link to this Scene.
export function hasWorkshopSceneReference(entry,uid){
    const same=value=>(typeof value==='number'||typeof value==='string'&&/^\d+$/u.test(value))&&Number(value)===uid;
    return [entry?.STMB_canonicalEntryUid,entry?.disabledBySummaryId].some(value=>
        Array.isArray(value)?value.some(same):same(value))||
        (Array.isArray(entry?.stmbSourceEntryUids)&&entry.stmbSourceEntryUids.some(same));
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
// Injection flags are a presentation preference, not evidence coverage.
export const sceneRecallMode=entry=>entry.disable?'disabled':entry.constant?'constant':entry.vectorized?'vector':'keyword';
export function isSlothRecallScene(entry){
    return isCompletedSceneEntry(entry)&&!isProtectedWorkshopScene(entry)&&
        !entry.STMB_slothLegacyArchive&&!entry.STMB_slothSideNote&&!entry.STMB_sidePromptHistory&&
        !entry[MERGED_INTO]&&!entry[SPLIT_ARCHIVE];
}
const recallModes=new Set(['constant','keyword','vector','disabled']);

/** Detect explicit World Info edits at an existing operation boundary.
 * A stored applied mode distinguishes the last automatic rotation from edits.
 * Legacy entries have no such baseline: preserve deviations from their old
 * default position, rather than treating a user's current choice as a reset.
 */
function preservedRecall(old,previousRecent,olderMode){
    if(!old)return null;
    const actual=sceneRecallMode(old),applied=old.STMB_slothSceneRecallApplied,override=old.STMB_slothSceneRecallOverride;
    if(recallModes.has(applied))return actual!==applied?actual:recallModes.has(override)?override:null;
    const expected=previousRecent?'constant':olderMode;
    if(recallModes.has(override)){
        // Older releases temporarily made recent entries constant even when
        // a vector/keyword override existed.
        return actual===override||previousRecent&&actual==='constant'?override:actual;
    }
    // Incomplete legacy activation flags do not describe a manual choice.
    if(old.constant!==true&&old.vectorized!==true&&old.selective!==true&&old.disable!==true&&old.constant!==false&&old.vectorized!==false)return null;
    return actual!==expected?actual:null;
}

function recallRotationOrder(memory,{collection,includeUninjected=false,storedOnly=false}){
    const entries = Object.values(memory.entries);
    let splitOrder=new Map(),excludeArchiveHistory=false;
    if(storedOnly){
        for(const entry of entries){
            const marker=entry?.STMB_slothSceneSplitFrom;
            if(marker?.completionOrder==="original"&&Number.isSafeInteger(marker.sourceNumber)&&marker.sourceNumber>0&&Number.isSafeInteger(marker.partIndex)&&marker.partIndex>=0)splitOrder.set(entry.uid,{sequence:marker.sourceNumber,part:marker.partIndex+1});
        }
    }else if(collection){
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
        if(entry?.STMB_slothRetconRemoved||entry?.STMB_slothWorkshopReplaced)continue;
        if(collection&&(!isSlothRecallScene(entry)||!includeUninjected&&entry.disable||!Number.isSafeInteger(entry.uid)||entry.uid<0||
            excludeArchiveHistory&&(entry[MERGED_INTO]||entry[MERGE_HISTORY]||entry[SPLIT_ARCHIVE]||entry.STMB_slothSceneSplitFrom)))continue;
        const uid = requireValidUid(entry);
        const sequence = sceneNumberFromTitle(entry.comment);
        if (!isCompletedSceneEntry(entry)) {
            throw new Error(`Memory contains an incomplete or non-Scene entry (UID ${uid}).`);
        }
        const archive=Object.hasOwn(entry,MERGED_INTO)||Object.hasOwn(entry,SPLIT_ARCHIVE);
        if (originalByUid.has(uid) || !archive&&!collection&&usedNumbers.has(sequence)) {
            throw new Error(`Ambiguous Memory Scene UID or sequence (UID ${uid}, Scene ${sequence}).`);
        }
        originalByUid.set(uid, entry);
        if(!archive)usedNumbers.add(sequence);
        if (!Object.prototype.hasOwnProperty.call(entry, MERGED_INTO) &&
            !Object.prototype.hasOwnProperty.call(entry, SPLIT_ARCHIVE)) {
            numbered.push({ uid, ...(!entry.STMB_slothSceneChronologicalNumber&&splitOrder.get(uid) || { sequence, part: 0 }) });
        }
    }

    numbered.sort((a, b) => a.sequence - b.sequence || a.part - b.part || a.uid-b.uid);
    return {numbered,originalByUid};
}

/** Chronological slots, including explicit non-injection choices; no clone
 * or activation write is needed merely to display recall controls. */
export function readSlothRecallOrder(memory,keepRecent=3,{storedOnly=false}={}){
    const {numbered}=recallRotationOrder(memory,{collection:true,includeUninjected:true,storedOnly});
    return {recentUids:numbered.slice(-keepRecent).map(row=>row.uid),
        olderUids:numbered.slice(0,-keepRecent).map(row=>row.uid)};
}

export function planNexusSceneRotation(memory, { olderMode = 'vector', keepRecent = 3, collection = false, previousMemory = null, includeUninjected = false, storedOnly = false } = {}) {
    if (!memory || typeof memory !== 'object' || !memory.entries || Array.isArray(memory.entries)) {
        throw new Error('Memory must be a World Info object with entries.');
    }
    if (olderMode !== 'vector' && olderMode !== 'keyword') {
        throw new Error('Unsupported older Scene recall mode.');
    }
    if (!Number.isSafeInteger(keepRecent) || keepRecent < 1) {
        throw new Error('keepRecent must be a positive integer.');
    }

    const track=collection&&!!previousMemory;
    const {numbered,originalByUid}=recallRotationOrder(memory,{collection,includeUninjected:track||includeUninjected,storedOnly});
    // Compute the old order before newly created/replaced Scenes enter it.
    // This is pure, on-demand, and does not watch World Info or make requests.
    const previous=previousMemory?new Map(Object.values(previousMemory.entries||{}).map(entry=>[entry.uid,entry])):null;
    const previousRecent=track?new Set(recallRotationOrder(previousMemory,{collection:true,storedOnly}).numbered.slice(-keepRecent).map(row=>row.uid)):null;
    // Manual choices retain their place in the story, but do not consume
    // automatic slots. Use the same pre-edit decision here and when applying
    // the flags, including native World Info edits without an override marker.
    const manualMode = uid => track ? preservedRecall(previous.get(uid),previousRecent.has(uid),olderMode) : null;
    const recentUids = [];
    for(let i=numbered.length-1;i>=0 && recentUids.length<keepRecent;i--){
        const {uid}=numbered[i];
        if(!manualMode(uid))recentUids.push(uid);
    }
    recentUids.reverse();
    const recent = new Set(recentUids);
    const staged = structuredClone(memory);
    const changes = [],keywordless=[];
    for (const entry of Object.values(staged.entries)) {
        if (entry.STMB_slothRetconRemoved||entry.STMB_slothWorkshopReplaced) continue;
        if (Object.prototype.hasOwnProperty.call(entry, MERGED_INTO) ||
            Object.prototype.hasOwnProperty.call(entry, SPLIT_ARCHIVE)) continue; // archived original retained only for lossless recovery
        if(collection&&!originalByUid.has(entry?.uid))continue;
        const uid = requireValidUid(entry);
        const old = originalByUid.get(uid);
        const alwaysOn = recent.has(uid);
        if (alwaysOn && entry.disable === true && !collection) {
            throw new Error(`Scene ${uid} is disabled; it cannot be silently enabled.`);
        }
        if(collection&&entry.disable&&!track)continue;
        const prior=previous?.get(uid);
        const manual=manualMode(uid);
        const override=manual??entry.STMB_slothSceneRecallOverride;
        const effective=['vector','keyword'].includes(override)?override:olderMode;
        if(track&&manual){
            if(manual==='keyword'&&sceneRecallMode(entry)!==manual&&!(Array.isArray(entry.key)&&entry.key.some(value=>typeof value==='string'&&value.trim()))){
                keywordless.push(uid);continue;
            }
            entry.STMB_slothSceneRecallOverride=manual;
            entry.STMB_slothSceneRecallApplied=manual;
            // The native World Info flags are authoritative. Don't normalize
            // other flags if the user's actual mode already matches.
            if(sceneRecallMode(entry)===manual)continue;
            entry.disable=manual==='disabled';entry.constant=manual==='constant';
            entry.vectorized=manual==='vector';
            if(manual==='keyword'||manual==='vector')entry.selective=true;
            changes.push({uid,title:String(entry.comment),
                from:{constant:old.constant,vectorized:old.vectorized,selective:old.selective,disable:old.disable},
                to:{constant:entry.constant,vectorized:entry.vectorized,selective:entry.selective,disable:entry.disable}});
            continue;
        }
        if (!alwaysOn && effective === 'keyword') {
            if(collection&&!(Array.isArray(entry.key)&&entry.key.some(value=>typeof value==='string'&&value.trim()))){
                keywordless.push(uid);
                // Only retire a proven automatic constant. Preserve untracked
                // legacy entries, manual choices and unrelated activation modes.
                if(!track||prior?.STMB_slothSceneRecallApplied!=='constant'||
                    prior.STMB_slothSceneRecallOverride!=null||!prior.constant)continue;
            }else requireKeywords(entry, uid);
        }
        entry.constant = alwaysOn;
        entry.vectorized = !alwaysOn && effective === 'vector';
        if (!alwaysOn && effective === 'keyword') entry.selective = true;
        if(track)entry.STMB_slothSceneRecallApplied=sceneRecallMode(entry);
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
        olderUids: numbered.filter(x=>!recent.has(x.uid)).map(x=>x.uid),
        changes,
        ...(collection?{keywordless}:{}),
    };
}

/** Reindex only chronological Scene records; leave recovery snapshots and special entries intact. */
export function renumberWorkshopScenes(memory,uids,{storedOnly=false}={}){
    const records=Object.values(memory.entries);
    if(!storedOnly){validateMergedArchives(records);validateSplitArchives(records,sceneNumberFromTitle);}
    const byUid=new Map(records.map(entry=>[entry.uid,entry]));
    const reserved=new Set(Object.values(memory.entries).filter(e=>!isSlothRecallScene(e)&&!e[MERGED_INTO]&&!e[SPLIT_ARCHIVE]&&!e.STMB_slothRetconRemoved&&!e.STMB_slothWorkshopReplaced).map(e=>sceneNumberFromTitle(e.comment)).filter(Boolean));
    let number=0;
    for(const uid of uids){
        const entry=byUid.get(uid);
        if(!isSlothRecallScene(entry))throw Error("Invalid Scene in chronological reindex.");
        do{number++;}while(reserved.has(number));
        if(sceneNumberFromTitle(entry.comment)!==number)entry.comment=String(number).padStart(3,"0")+" - "+workshopSceneTitle(entry.comment);
        entry.displayIndex=number;
        entry.order=number;
        if(entry.STMB_slothSceneSplitFrom)entry.STMB_slothSceneChronologicalNumber=true;
    }
}
