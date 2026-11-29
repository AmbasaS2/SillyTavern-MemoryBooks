// SPDX-License-Identifier: AGPL-3.0-only
// Message indices are not permanent identities. Never reuse a stale range
// after deletion, swipe or edit without explicit source reconciliation.
const validPair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)&&p[0]>=0&&p[1]>=p[0];
const exact=(value,ids)=>ids.has(String(value||''));
const rangeFields=['STMB_start','STMB_end','STMB_sourceRanges','STMB_collectedRanges','STMB_discontiguous'];
const numericSource=entry=>Object.fromEntries(rangeFields.filter(field=>Object.hasOwn(entry,field)).map(field=>[field,structuredClone(entry[field])]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validDeletion=d=>d&&[d.start,d.end,d.count,d.previousLength,d.currentLength].every(Number.isSafeInteger)&&
    d.start>=0&&d.count>0&&d.end===d.start+d.count-1&&d.previousLength===d.currentLength+d.count&&
    d.currentLength>0&&d.end<d.previousLength;
const validRebase=p=>validDeletion(p)&&typeof p.id==='string'&&p.id.length>0&&
    typeof p.fingerprint==='string'&&p.fingerprint.length>0;
export function makeSlothDeletionRebase(deletion,chat,fingerprint,id){
    if(deletion?.exact!==true||!validDeletion(deletion)||chat.length!==deletion.currentLength||typeof id!=='string'||!id)return null;
    try{
        const {start,end,count,previousLength,currentLength}=deletion;
        const proof={id,start,end,count,previousLength,currentLength,fingerprint:fingerprint(chat,[[0,currentLength-1]])};
        return validRebase(proof)?proof:null;
    }catch{return null;}
}
export function verifiedSlothDeletionRebase(conflict,chat,fingerprint){
    const p=conflict?.rebase;
    if(conflict?.reason!=='delete'||!validRebase(p)||p.start!==conflict.from||chat.length<p.currentLength)return null;
    try{return fingerprint(chat,[[0,p.currentLength-1]])===p.fingerprint?p:null;}catch{return null;}
}
const withoutRebase=conflict=>{
    if(!conflict?.rebase)return conflict;
    const {rebase,...rest}=conflict;return rest;
};
function rebasePair(pair,proof){
    if(!validPair(pair)||pair[1]>=proof.previousLength)return null;
    if(pair[1]<proof.start)return [...pair];
    if(pair[0]<=proof.end)return null;
    return pair.map(id=>id-proof.count);
}
// Never promote unverified legacy bounds or an intersecting range into proof.
// All numeric references of an entry must map, otherwise keep the old archive
// behavior. An empty collected-range list stays empty.
function rebaseEntrySource(entry,proof){
    const before=numericSource(entry),after=structuredClone(before);
    if(!['STMB_sourceRanges','STMB_collectedRanges'].some(field=>Array.isArray(before[field])&&before[field].length))return null;
    for(const field of ['STMB_sourceRanges','STMB_collectedRanges']){
        if(!Object.hasOwn(before,field))continue;
        if(!Array.isArray(before[field]))return null;
        const shifted=before[field].map(pair=>rebasePair(pair,proof));
        if(shifted.some(pair=>!pair))return null;
        after[field]=shifted;
    }
    if(Object.hasOwn(before,'STMB_start')||Object.hasOwn(before,'STMB_end')){
        const shifted=rebasePair([before.STMB_start,before.STMB_end],proof);
        if(!shifted)return null;
        [after.STMB_start,after.STMB_end]=shifted;
    }
    return {before,after};
}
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
    if(old&&(old.books?.nexus!==roles.nexus||old.books?.memory!==roles.memory))return withoutRebase(old);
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
    if(old&&!impacted&&change.kind!=='delete')return withoutRebase(old);
    return {version:1,chatKey,from:Math.min(old?.from??from,from),reason:old?.reason==='delete'?'delete':change.kind,
        books:{nexus:roles.nexus,memory:roles.memory}};
}
export function stageSlothSourceRepair(memory,chatIds,from,proof=null){
    if(!Number.isSafeInteger(from)||from<0||!memory?.entries)throw Error('Invalid source repair.');
    const ids=new Set(chatIds.map(String).filter(Boolean)),staged=structuredClone(memory),changed=[],rebased=[];
    if(proof&&(!validRebase(proof)||proof.start!==from))throw Error('Invalid deletion rebase proof.');
    for(const [key,entry] of Object.entries(staged.entries)){
        if(!exact(entry?.STMB_chatId,ids)||!sourceReferenceRanges(entry).some(([,end])=>end>=from))continue;
        const prior=entry.STMB_slothSourceRebase;
        // If the book was saved but the chat receipt failed, a retry must
        // never subtract the same deletion twice. A changed stamped entry
        // is not a verified retry and falls back to quarantine.
        if(proof&&prior?.id===proof.id&&same(numericSource(entry),prior.after))continue;
        const mapping=proof&&prior?.id!==proof.id?rebaseEntrySource(entry,proof):null;
        if(mapping){
            Object.assign(entry,mapping.after);
            entry.STMB_slothSourceRebase={version:1,id:proof.id,before:mapping.before,after:mapping.after};
            changed.push(key);rebased.push(key);continue;
        }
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
    return {staged,changed,rebased};
}
export function repairSlothSourceMarkers(markers,conflict,roles,review,proof=null){
    if(proof&&(!validRebase(proof)||proof.start!==conflict.from||!same(proof,conflict.rebase)))throw Error('Invalid deletion rebase proof.');
    const next={...markers};
    const receipt=markers.slothCollection;
    // Preserve only provably unaffected receipts. A reviewed range is
    // separately fingerprinted against the current chat; sourceThrough is
    // deliberately cleared because it may represent changed Nexus facts.
    if(receipt?.chatKey===conflict.chatKey&&receipt.books?.nexus===roles.nexus&&receipt.books?.memory===roles.memory){
        next.slothCollection={...receipt,savedRanges:(Array.isArray(receipt.savedRanges)?receipt.savedRanges:[])
            .map(pair=>proof?rebasePair(pair,proof):validPair(pair)&&pair[1]<conflict.from?[...pair]:null).filter(Boolean)};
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
