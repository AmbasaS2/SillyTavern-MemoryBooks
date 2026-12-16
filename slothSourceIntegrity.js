// SPDX-License-Identifier: AGPL-3.0-only
// Message indices are not permanent identities. Never reuse a stale range
// after deletion, swipe or edit without explicit source reconciliation.
import {slothBookSourceEntries} from './slothWorkshopCoverage.js';
const validPair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)&&p[0]>=0&&p[1]>=p[0];
const exact=(value,ids)=>ids.has(String(value||''));
const rangeFields=['STMB_start','STMB_end','STMB_sourceRanges','STMB_collectedRanges','STMB_discontiguous'];
const numericSource=entry=>Object.fromEntries(rangeFields.filter(field=>Object.hasOwn(entry,field)).map(field=>[field,structuredClone(entry[field])]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validDeletion=d=>d&&[d.start,d.end,d.count,d.previousLength,d.currentLength].every(Number.isSafeInteger)&&
    d.start>=0&&d.count>0&&d.end===d.start+d.count-1&&d.previousLength===d.currentLength+d.count&&
    d.currentLength>0&&d.end<d.previousLength;
const MAX_REBASE_ENTRIES=256;
const validDigest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/u.test(value);
const validRebase=p=>validDeletion(p)&&typeof p.id==='string'&&p.id.length>0&&
    validDigest(p.fingerprint)&&validDigest(p.receiptDigest)&&Array.isArray(p.entries)&&p.entries.length<=MAX_REBASE_ENTRIES&&
    p.entries.every(item=>Array.isArray(item)&&item.length===2&&typeof item[0]==='string'&&validDigest(item[1]))&&
    new Set(p.entries.map(item=>item[0])).size===p.entries.length;
function prefixDigest(chat,length,hash){
    const source=chat.slice(0,length).map(message=>{
        if(typeof message?.mes!=='string')throw Error('Missing source message.');
        return [message.name,message.mes,message.is_user,message.send_date,message.swipe_id??null];
    });
    return hash(JSON.stringify(source));
}
const entryDigest=(key,entry,hash,source=numericSource(entry))=>
    hash(JSON.stringify([key,entry.uid,entry.STMB_chatId,entry.content,source]));
const receiptDigest=(receipt,hash)=>hash(JSON.stringify(receipt??null));
export function makeSlothDeletionRebase(deletion,chat,hash,id,context){
    if(deletion?.exact!==true||!validDeletion(deletion)||chat.length!==deletion.currentLength||typeof id!=='string'||!id||
        !context?.memoryBook?.entries||typeof hash!=='function')return null;
    try{
        const {start,end,count,previousLength,currentLength}=deletion;
        const ids=new Set((context.chatIds||[]).map(String).filter(Boolean));
        // Record bounded, exact-chat source baselines at the deletion event,
        // not at repair time. Newly added/edited entries must not be shifted.
        const entries=[];
        for(const [key,entry] of slothBookSourceEntries(context.memoryBook)){
            if(!exact(entry?.STMB_chatId,ids)||!sourceReferenceRanges(entry).some(([,end])=>end>=start))continue;
            if(entries.length>=MAX_REBASE_ENTRIES)return null;
            entries.push([key,entryDigest(key,entry,hash)]);
        }
        const proof={id,start,end,count,previousLength,currentLength,fingerprint:prefixDigest(chat,currentLength,hash),
            entries,receiptDigest:receiptDigest(context.markers?.slothCollection,hash)};
        return validRebase(proof)?proof:null;
    }catch{return null;}
}
export function verifiedSlothDeletionRebase(conflict,chat,hash){
    const p=conflict?.rebase;
    if(conflict?.reason!=='delete'||!validRebase(p)||p.start!==conflict.from||chat.length<p.currentLength)return null;
    try{return prefixDigest(chat,p.currentLength,hash)===p.fingerprint?p:null;}catch{return null;}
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
    for(const [,entry] of slothBookSourceEntries(memoryBook))
        if(exact(entry?.STMB_chatId,ids))ranges.push(...sourceReferenceRanges(entry));
    if(matching&&change.kind==='delete'&&Array.isArray(receipt.openRanges))ranges.push(...receipt.openRanges.filter(validPair));
    const through=matching&&Number.isSafeInteger(receipt.sourceThrough)?receipt.sourceThrough:-1;
    // A deletion shifts all later indices; an edit/swipe changes only its turn.
    const impacted=through>=from||ranges.some(([a,b])=>change.kind==='delete'?b>=from:a<=from&&from<=b);
    if(!old&&!impacted)return null;
    if(old&&!impacted&&change.kind!=='delete')return withoutRebase(old);
    return {version:1,chatKey,from:Math.min(old?.from??from,from),reason:old?.reason==='delete'?'delete':change.kind,
        books:{nexus:roles.nexus,memory:roles.memory}};
}
export function stageSlothSourceRepair(memory,chatIds,from,proof=null,hash=null){
    if(!Number.isSafeInteger(from)||from<0||!memory?.entries)throw Error('Invalid source repair.');
    const ids=new Set(chatIds.map(String).filter(Boolean)),staged=structuredClone(memory),changed=[],rebased=[],verifiedRanges=[];
    if(proof&&(!validRebase(proof)||proof.start!==from||typeof hash!=='function'))throw Error('Invalid deletion rebase proof.');
    const baseline=new Map(proof?.entries||[]);
    const addCoverage=entry=>{
        if(Array.isArray(entry.STMB_collectedRanges))for(const range of entry.STMB_collectedRanges)
            if(validPair(range))verifiedRanges.push([...range]);
    };
    for(const [key,entry] of slothBookSourceEntries(staged)){
        if(!exact(entry?.STMB_chatId,ids)||!sourceReferenceRanges(entry).some(([,end])=>end>=from))continue;
        const prior=entry.STMB_slothSourceRebase;
        // If the book was saved but the chat receipt failed, a retry must
        // never subtract the same deletion twice. A changed stamped entry
        // is not a verified retry and falls back to quarantine.
        const originalDigest=baseline.get(key);
        if(proof&&originalDigest&&prior?.id===proof.id&&same(numericSource(entry),prior.after)&&
            entryDigest(key,entry,hash,prior.before)===originalDigest){addCoverage(entry);continue;}
        const mapping=proof&&originalDigest&&prior?.id!==proof.id&&entryDigest(key,entry,hash)===originalDigest
            ?rebaseEntrySource(entry,proof):null;
        if(mapping){
            Object.assign(entry,mapping.after);
            entry.STMB_slothSourceRebase={version:1,id:proof.id,before:mapping.before,after:mapping.after};
            changed.push(key);rebased.push(key);addCoverage(entry);continue;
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
    return {staged,changed,rebased,verifiedRanges};
}
function coveredBy(pair,ranges){
    let next=pair[0];
    for(const [a,b] of ranges.filter(validPair).sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
        if(a>next)break;
        if(b>=next)next=b+1;
        if(next>pair[1])return true;
    }
    return false;
}
export function repairSlothSourceMarkers(markers,conflict,roles,review,proof=null,hash=null,verifiedRanges=[]){
    if(proof&&(!validRebase(proof)||proof.start!==conflict.from||!same(proof,conflict.rebase)||typeof hash!=='function'))
        throw Error('Invalid deletion rebase proof.');
    const next={...markers};
    const receipt=markers.slothCollection;
    // Preserve only provably unaffected receipts. A reviewed range is
    // separately fingerprinted against the current chat; sourceThrough is
    // deliberately cleared because it may represent changed Nexus facts.
    if(receipt?.chatKey===conflict.chatKey&&receipt.books?.nexus===roles.nexus&&receipt.books?.memory===roles.memory){
        const unchanged=proof&&receiptDigest(receipt,hash)===proof.receiptDigest;
        next.slothCollection={...receipt,savedRanges:(Array.isArray(receipt.savedRanges)?receipt.savedRanges:[])
            .map(pair=>{
                if(!validPair(pair))return null;
                if(pair[1]<conflict.from)return [...pair];
                // Consecutive saves coalesce in the receipt. An in-place
                // edit cannot move the untouched prefix to a new index.
                if(conflict.reason==='edit'&&pair[0]<conflict.from)return [pair[0],conflict.from-1];
                const shifted=unchanged?rebasePair(pair,proof):null;
                // A stale receipt alone is never evidence for a shifted
                // range. Require actual matching rebased Scene coverage.
                return shifted&&coveredBy(shifted,verifiedRanges)?shifted:null;
            }).filter(Boolean)};
        if(Array.isArray(receipt.openRanges)){
            const open=receipt.openRanges.filter(validPair).map(pair=>{
                if(pair[1]<conflict.from)return [...pair];
                if(unchanged)return rebasePair(pair,proof);
                return pair[0]<conflict.from?[pair[0],conflict.from-1]:null;
            }).filter(Boolean);
            if(open.length)next.slothCollection.openRanges=open;
            else delete next.slothCollection.openRanges;
        }
        delete next.slothCollection.sourceAnchor;
        delete next.slothCollection.sourceThrough;
        delete next.slothCollection.undoTransactionId;
    }
    const pair=JSON.stringify([roles.nexus,roles.memory]),coverage={...markers.slothLegacyCoverage};
    if(review?.ranges?.length)coverage[pair]=review;
    else delete coverage[pair];
    next.slothLegacyCoverage=coverage;
    delete next.slothSourceConflict;
    delete next.slothAutomatic;
    return next;
}
