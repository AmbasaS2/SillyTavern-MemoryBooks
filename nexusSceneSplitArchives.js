// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Verify full-history archives of explicitly reviewed Scene splits.
// Pure validation. This module intentionally imports no collection/runtime code.
export const SPLIT_ARCHIVE='STMB_slothSceneSplitArchive';
export const SPLIT_FROM='STMB_slothSceneSplitFrom';
const has=(e,k)=>Object.prototype.hasOwnProperty.call(e,k);
const assert=(ok,why)=>{if(!ok)throw new Error(why);};
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const canonical=v=>JSON.stringify(v,(_key,x)=>record(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);

export function unionSceneRanges(ranges){
    const sorted=ranges.map(pair=>{
        assert(Array.isArray(pair)&&pair.length===2&&pair.every(integer)&&pair[0]<=pair[1],'Invalid Scene source range.');
        return [...pair];
    }).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const union=[];
    for(const pair of sorted){
        const last=union.at(-1);
        if(last&&pair[0]<=last[1]+1)last[1]=Math.max(last[1],pair[1]);
        else union.push(pair);
    }
    return union;
}

export function sourceRangesForSplit(entry) {
    const modern=entry?.STMB_sourceRanges;
    const legacy=integer(entry?.STMB_start)&&integer(entry?.STMB_end)
        ?[[entry.STMB_start,entry.STMB_end]]:null;
    const raw=Array.isArray(modern)&&modern.length?modern:legacy;
    assert(Array.isArray(raw)&&raw.length,
        'Scene UID '+entry?.uid+' is missing verifiable original chat ranges.');
    if(Array.isArray(modern)&&modern.length &&
        (entry.STMB_start!==undefined || entry.STMB_end!==undefined)){
        assert(modern.length===1&&legacy&&
            modern[0]?.[0]===legacy[0][0]&&modern[0]?.[1]===legacy[0][1],
            'Scene UID '+entry.uid+' has conflicting legacy source bounds.');
    }
    return unionSceneRanges(raw);
}

export function expandSplitRanges(ranges) {
    const result=[];
    for(const [a,b] of unionSceneRanges(ranges)){
        assert(b-a<5000,'Scene source span is too large for safe explicit validation.');
        for(let n=a;n<=b;n++)result.push(n);
        assert(result.length<=5000,'Scene has too many messages for one safe split.');
    }
    return result;
}

/** Called by rotation BEFORE it considers any active/archived Scene flags. */
export function validateSplitArchives(entries,sceneNumberFromTitle) {
    const byUid=new Map(entries.map(entry=>[entry?.uid,entry]));
    const completionOrder=new Map();
    for(const entry of entries){
        const archived=has(entry,SPLIT_ARCHIVE),child=has(entry,SPLIT_FROM);
        if(!archived&&!child)continue;
        assert(!(archived&&child),'Nested Scene splits are unsupported.');
        if(archived){
            const m=entry[SPLIT_ARCHIVE],original=m?.source;
            assert(m?.version===1&&record(original)&&original.uid===entry.uid&&
                m.sourceNumber===sceneNumberFromTitle(original.comment)&&
                (m.completionOrder===undefined||m.completionOrder==='original')&&
                Array.isArray(m.children)&&m.children.length>=2 &&
                new Set(m.children).size===m.children.length&&
                entry.disable===true&&entry.constant===false&&
                entry.vectorized===false&&entry.selective===false,
                'Broken Scene split archive UID '+entry.uid+'.');
            const copy=structuredClone(entry);
            delete copy[SPLIT_ARCHIVE];
            for(const key of ['disable','constant','vectorized','selective']){
                if(has(original,key))copy[key]=structuredClone(original[key]);
                else delete copy[key];
            }
            assert(canonical(copy)===canonical(original),
                'Scene split archive original body or metadata was altered UID '+entry.uid+'.');
            const sourceIds=expandSplitRanges(sourceRangesForSplit(original));
            const union=[];
            let lastEnd=-1;
            for(const [index,uid] of m.children.entries()){
                const part=byUid.get(uid),marker=part?.[SPLIT_FROM];
                assert(record(marker)&&marker.version===1 &&
                    marker.sourceUid===entry.uid && marker.partIndex===index &&
                    marker.partsTotal===m.children.length &&
                    marker.sourceNumber===m.sourceNumber &&
                    marker.completionOrder===m.completionOrder &&
                    part.STMB_chatId===original.STMB_chatId &&
                    (part.disable!==true||part.STMB_slothRetconRemoved===true||part.STMB_slothWorkshopReplaced===true) && typeof part.content==='string' &&
                    part.content.trim(),
                    'Scene split child or provenance is missing/corrupt UID '+uid+'.');
                const ids=expandSplitRanges(sourceRangesForSplit(part));
                if(m.completionOrder==='original'){
                    assert(ids.at(-1)>=lastEnd&&(part.STMB_slothSceneChronologicalNumber===true?sceneNumberFromTitle(part.comment)>0:sceneNumberFromTitle(part.comment)>m.sourceNumber),
                        'Invalid Scene split completion order UID '+uid+'.');
                    completionOrder.set(uid,{sequence:m.sourceNumber,part:index+1});
                }
                lastEnd=ids.at(-1);
                union.push(...ids);
            }
            const unique=[...new Set(union)].sort((a,b)=>a-b);
            assert(JSON.stringify(unique)===JSON.stringify(sourceIds),
                'Scene split children omit or add original source messages (UID '+entry.uid+').');
        }else{
            const m=entry[SPLIT_FROM],archive=byUid.get(m?.sourceUid);
            assert(m?.version===1&&archive?.[SPLIT_ARCHIVE]?.children?.includes(entry.uid),
                'Orphaned Scene split child UID '+entry.uid+'.');
        }
    }
    return completionOrder;
}
