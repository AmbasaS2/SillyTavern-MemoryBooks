// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Trackers own their checkpoints; they never advance Scene coverage or Hide.
import { normalizeSlothTrackerInterval } from './slothSharedSideLibrary.js';
const visible=m=>m&&!m.is_system&&typeof m.mes==='string'&&m.mes.trim();
export function trackerPrefixFingerprint(chat,through,fingerprint) {
    return through<0?'':fingerprint(chat,[[0,through]]);
}
export function makeSlothTrackerCheckpoint(chat,chatKey,through,fingerprint,checkedThrough=through) {
    if(!chatKey||!Number.isSafeInteger(through)||through<-1||through>=chat.length||
        !Number.isSafeInteger(checkedThrough)||checkedThrough<-1||checkedThrough>through)
        throw new Error('Invalid Sloth tracker checkpoint.');
    return {version:1,chatKey,attemptedThrough:through,checkedThrough,
        fingerprint:trackerPrefixFingerprint(chat,through,fingerprint)};
}
export function planSlothTracker(chat,chatKey,record,interval,fingerprint) {
    const threshold=normalizeSlothTrackerInterval(interval);
    if(!threshold||!chatKey||!Array.isArray(chat))return null;
    const end=chat.length-1;
    const attempted=record?.attemptedThrough??-1,checked=record?.checkedThrough??-1;
    if(record&&(record.version!==1||record.chatKey!==chatKey||
        !Number.isSafeInteger(attempted)||!Number.isSafeInteger(checked)||
        checked<-1||attempted<checked||attempted>end))return {blocked:true};
    if(end-attempted<threshold)return null;
    let count=0;
    for(let i=attempted+1;i<=end&&count<threshold;i++)if(visible(chat[i]))count++;
    if(count<threshold)return null;
    try{if(record&&trackerPrefixFingerprint(chat,attempted,fingerprint)!==record.fingerprint)return {blocked:true};}
    catch{return {blocked:true};}
    // Preserve the oldest not-yet-checked source; never jump to the last 200.
    const ids=[];
    for(let i=checked+1;i<=end&&ids.length<200;i++)if(visible(chat[i]))ids.push(i);
    if(!ids.length)return null;
    return {ids,attemptedThrough:end,checkedThrough:checked,previous:record??null,sourceProof:trackerPrefixFingerprint(chat,end,fingerprint)};
}

const canonical=value=>JSON.stringify(value??null,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
const digest=(value,hash)=>hash(canonical(value));
const receiptKey=(record,presetId)=>JSON.stringify([record.chatKey,presetId]);
export const SLOTH_TRACKER_RECEIPTS='stmbSlothTrackerReceipts';

export function validSlothTrackerPending(record){
    const p=record?.pendingSave;
    return p?.version===1&&typeof p.id==='string'&&!!p.id&&typeof p.book==='string'&&!!p.book&&
        typeof p.isNew==='boolean'&&typeof p.destinationKey==='string'&&typeof p.storyKey==='string'&&!!p.storyKey&&
        Number.isSafeInteger(p.reviewedThrough)&&p.reviewedThrough>record.checkedThrough&&p.reviewedThrough<=record.attemptedThrough&&
        (p.isNew?p.originalProof===null:typeof p.originalProof==='string'&&!!p.originalProof);
}
export function makeSlothTrackerPending(record,{id,name,isNew,destinationKey,storyKey,reviewedThrough,original,hash}){
    const next={...record,pendingSave:{version:1,id,book:name,isNew,destinationKey,storyKey,reviewedThrough,
        originalProof:isNew?null:digest(original,hash)}};
    if(!validSlothTrackerPending(next))throw new Error('Invalid pending tracker save.');
    return next;
}
export function finishSlothTrackerPending(record,committed){
    const {pendingSave,...next}=record;
    if(committed)next.checkedThrough=pendingSave.reviewedThrough;
    return next;
}

/** Store proof in the same lorebook transaction as the approved records. */
export function stageSlothTrackerReceipt(staged,original,record,presetId,hash){
    if(!validSlothTrackerPending(record)||!presetId||!staged?.entries||!original?.entries)
        throw new Error('Invalid tracker receipt source.');
    const p=record.pendingSave;
    if(!p.isNew&&digest(original,hash)!==p.originalProof)throw new Error('Tracker receipt baseline changed.');
    const entries={};
    for(const [uid,entry] of Object.entries(staged.entries)){
        if(digest(entry,hash)!==digest(original.entries[uid],hash))entries[uid]=digest(entry,hash);
    }
    const receipt={version:1,id:p.id,chatKey:record.chatKey,presetId,fingerprint:record.fingerprint,
        attemptedThrough:record.attemptedThrough,checkedThrough:p.reviewedThrough,entries};
    staged.extensions={...staged.extensions,[SLOTH_TRACKER_RECEIPTS]:{
        ...staged.extensions?.[SLOTH_TRACKER_RECEIPTS],[receiptKey(record,presetId)]:receipt}};
    return staged;
}

/** No AI call is needed after a verified write. A conflicting or missing
 * existing book is never treated as permission to overwrite or regenerate. */
export function reconcileSlothTrackerReceipt(book,record,presetId,hash){
    if(!validSlothTrackerPending(record))return {status:'conflict'};
    const p=record.pendingSave;
    if(!book)return p.isNew?{status:'not-saved',next:finishSlothTrackerPending(record,false)}:{status:'conflict'};
    if(!book.entries)return {status:'conflict'};
    const receipt=book.extensions?.[SLOTH_TRACKER_RECEIPTS]?.[receiptKey(record,presetId)];
    if(receipt?.id===p.id){
        if(receipt.version!==1||receipt.chatKey!==record.chatKey||receipt.presetId!==presetId||
            receipt.fingerprint!==record.fingerprint||receipt.attemptedThrough!==record.attemptedThrough||
            receipt.checkedThrough!==p.reviewedThrough||!receipt.entries||typeof receipt.entries!=='object'||Array.isArray(receipt.entries)||
            Object.entries(receipt.entries).some(([uid,proof])=>!Object.hasOwn(book.entries,uid)||digest(book.entries[uid],hash)!==proof))
            return {status:'conflict'};
        return {status:'committed',next:finishSlothTrackerPending(record,true)};
    }
    if(!p.isNew&&digest(book,hash)===p.originalProof)return {status:'not-saved',next:finishSlothTrackerPending(record,false)};
    return {status:'conflict'};
}
