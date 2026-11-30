// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
export function approvedSidePromptPreview(result) {
    return result?.action === 'edit' && typeof result.memoryData?.content === 'string';
}
function sourceSignature(messages, start, end) {
    if (!Array.isArray(messages) || !Number.isInteger(start) || !Number.isInteger(end) ||
        start < 0 || end < start || end >= messages.length) return null;
    return JSON.stringify(messages.slice(start, end + 1).map(message => message == null ? null : [
        message.name??null, message.mes??null, message.is_user===true, message.is_system===true, message.send_date??null,
        message.original_avatar??null, message.force_avatar??null, message.swipe_id??0,
    ]));
}
export function captureTrackerSource(key, metadata, messages, start, end) {
    return { key, metadata, start, end, signature: sourceSignature(messages, start, end) };
}
export function matchesTrackerSource(snapshot, key, metadata, messages) {
    return Boolean(snapshot?.signature != null && snapshot.key === key && snapshot.metadata === metadata &&
        snapshot.signature === sourceSignature(messages, snapshot.start, snapshot.end));
}

/** Bound requests at the oldest unchecked part of the source, never the latest tail. */
export function planOriginalTrackerRange(messages,start,end,includeHidden=false,cap=200){
    if(!Array.isArray(messages)||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>=messages.length||end<start||cap<1)return null;
    let first=-1,last=-1,count=0;
    for(let id=start;id<=end&&count<cap;id++){
        const m=messages[id];
        if(!m||(!includeHidden&&m.is_system))continue;
        if(first===-1)first=id;
        last=id;count++;
    }
    return first===-1?null:{start:first,end:last};
}
const canonical=value=>JSON.stringify(value??null,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function trackerTargetProof(entry,hash){return hash(canonical(entry));}
export function makeQueuedTrackerSource(snapshot,streamKey,priorEntry,hash){
    if(!snapshot?.signature||!streamKey)throw new Error('Invalid tracker source snapshot.');
    return {key:snapshot.key,start:snapshot.start,end:snapshot.end,
        integrity:snapshot.metadata?.integrity??null,signature:hash(snapshot.signature),
        streamKey,priorProof:trackerTargetProof(priorEntry,hash)};
}
export function matchesStoredTrackerSource(source,key,metadata,messages,hash){
    const signature=sourceSignature(messages,source?.start,source?.end);
    return Boolean(source?.signature&&source.key===key&&metadata&&
        (source.integrity===null||source.integrity===metadata.integrity)&&signature!==null&&hash(signature)===source.signature);
}
