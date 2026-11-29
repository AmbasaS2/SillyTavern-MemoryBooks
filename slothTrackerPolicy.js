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
    if(record&&trackerPrefixFingerprint(chat,attempted,fingerprint)!==record.fingerprint)return {blocked:true};
    // Preserve the oldest not-yet-checked source; never jump to the last 200.
    const ids=[];
    for(let i=checked+1;i<=end&&ids.length<Math.max(200,threshold);i++)if(visible(chat[i]))ids.push(i);
    if(!ids.length)return null;
    return {ids,attemptedThrough:end,checkedThrough:checked,previous:record??null,sourceProof:trackerPrefixFingerprint(chat,end,fingerprint)};
}
