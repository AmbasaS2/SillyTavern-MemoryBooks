// SPDX-License-Identifier: AGPL-3.0-only
// Message indices are not permanent identities. Never reuse a stale range
// after deletion, swipe or edit without explicit source reconciliation.
const validPair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)&&p[0]>=0&&p[1]>=p[0];
const exact=(value,ids)=>ids.has(String(value||''));
export function sourceReferenceRanges(entry){
    const ranges=[];
    for(const field of ['STMB_sourceRanges','STMB_collectedRanges']){
        if(Array.isArray(entry?.[field]))for(const pair of entry[field])if(validPair(pair))ranges.push(pair);
    }
    const pair=[entry?.STMB_start,entry?.STMB_end];
    if(validPair(pair))ranges.push(pair);
    return ranges;
}
export function getSlothSourceConflict(markers,chatKey){
    const value=markers?.slothSourceConflict;
    return value?.version===1&&value.chatKey===chatKey&&Number.isSafeInteger(value.from)&&value.from>=0?value:null;
}
export function inspectSlothSourceMutation({markers,chatKey,roles,memoryBook,chatIds,change}){
    if(!chatKey||!roles?.nexus||!roles?.memory||roles.nexus===roles.memory||
        !Number.isSafeInteger(change?.start)||change.start<0)return null;
    const old=getSlothSourceConflict(markers,chatKey),from=change.start;
    if(old&&(old.books?.nexus!==roles.nexus||old.books?.memory!==roles.memory))return old;
    const receipt=markers?.slothCollection;
    const matching=receipt?.chatKey===chatKey&&receipt.books?.nexus===roles.nexus&&receipt.books?.memory===roles.memory;
    const reviewed=markers?.slothLegacyCoverage?.[JSON.stringify([roles.nexus,roles.memory])];
    const ranges=[...(matching&&Array.isArray(receipt.savedRanges)?receipt.savedRanges:[]),
        ...(reviewed?.chatKey===chatKey&&Array.isArray(reviewed.ranges)?reviewed.ranges:[])].filter(validPair);
    const ids=new Set((chatIds||[]).map(String).filter(Boolean));
    for(const entry of Object.values(memoryBook?.entries||{}))
        if(exact(entry?.STMB_chatId,ids))ranges.push(...sourceReferenceRanges(entry));
    const through=matching&&Number.isSafeInteger(receipt.sourceThrough)?receipt.sourceThrough:-1;
    // A deletion shifts all later indices; an edit/swipe changes only its turn.
    const impacted=through>=from||ranges.some(([a,b])=>change.kind==='delete'?b>=from:a<=from&&from<=b);
    if(!old&&!impacted)return null;
    if(old&&!impacted&&change.kind!=='delete')return old;
    return {version:1,chatKey,from:Math.min(old?.from??from,from),reason:old?.reason==='delete'?'delete':change.kind,
        books:{nexus:roles.nexus,memory:roles.memory}};
}
export function stageSlothSourceRepair(memory,chatIds,from){
    if(!Number.isSafeInteger(from)||from<0||!memory?.entries)throw Error('Invalid source repair.');
    const ids=new Set(chatIds.map(String).filter(Boolean)),staged=structuredClone(memory),changed=[];
    for(const [key,entry] of Object.entries(staged.entries)){
        if(!exact(entry?.STMB_chatId,ids)||!sourceReferenceRanges(entry).some(([,end])=>end>=from))continue;
        // Keep the original numeric provenance for manual recovery. These are
        // no longer current indices; do not let the collector or split/merge
        // use them as proof. Preserve all text, UID, recall and other fields.
        if(!entry.STMB_slothInvalidSource)entry.STMB_slothInvalidSource=Object.fromEntries(
            ['STMB_start','STMB_end','STMB_sourceRanges','STMB_collectedRanges','STMB_discontiguous']
                .filter(field=>Object.hasOwn(entry,field)).map(field=>[field,structuredClone(entry[field])]));
        for(const field of ['STMB_start','STMB_end','STMB_sourceRanges','STMB_discontiguous'])delete entry[field];
        entry.STMB_collectedRanges=[];
        changed.push(key);
    }
    return {staged,changed};
}
export function repairSlothSourceMarkers(markers,conflict,roles,review){
    const next={...markers};
    const receipt=markers.slothCollection;
    // Keep only ranges entirely before the invalid boundary. The reviewed
    // range is separately fingerprinted against the current chat.
    if(receipt?.chatKey===conflict.chatKey&&receipt.books?.nexus===roles.nexus&&receipt.books?.memory===roles.memory){
        next.slothCollection={...receipt,savedRanges:(receipt.savedRanges||[]).filter(pair=>validPair(pair)&&pair[1]<conflict.from)};
        delete next.slothCollection.sourceThrough;
    }
    const pair=JSON.stringify([roles.nexus,roles.memory]),coverage={...markers.slothLegacyCoverage};
    if(review?.ranges?.length)coverage[pair]=review;
    else delete coverage[pair];
    next.slothLegacyCoverage=coverage;
    delete next.slothSourceConflict;
    delete next.slothAutomatic;
    return next;
}
