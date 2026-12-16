// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Latest-operation inverse journal. Never treats an unverified write as undoable.
import {slothBookSourceEntries} from './slothWorkshopCoverage.js';
import { sourceReferenceRanges } from './slothSourceIntegrity.js';

export const MAX_UNDO_BYTES=2*1024*1024;
export function getInheritedSlothUndoOrigin(pending,ref){
    if(pending?.version!==1||typeof pending.id!=='string'||!pending.id||ref?.type!=='character'||
        !ref.avatarUrl||!ref.fileName||typeof pending.chatKey!=='string')return null;
    const prefix='character:'+ref.avatarUrl+':';
    if(!pending.chatKey.startsWith(prefix))return null;
    const fileName=pending.chatKey.slice(prefix.length);
    return fileName&&fileName!==ref.fileName&&!/[\\/]/u.test(fileName)?{...ref,fileName}:null;
}
export const hasLocalSlothUndoPending=(markers,ref)=>!!markers?.slothUndoPending&&
    !getInheritedSlothUndoOrigin(markers.slothUndoPending,ref);
const own=(o,k)=>Object.hasOwn(o,k);
const canonical=value=>JSON.stringify(value,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const digest=(hash,value)=>hash(canonical(value??null));
const same=(a,b)=>canonical(a??null)===canonical(b??null);
const isBook=b=>b&&typeof b==='object'&&b.entries&&typeof b.entries==='object'&&!Array.isArray(b.entries);
const header=b=>Object.fromEntries(Object.entries(b).filter(([key])=>key!=='entries'));
const messageDigest=(hash,m)=>digest(hash,[m?.name,m?.mes,m?.is_user,m?.is_system??false,m?.send_date,m?.swipe_id??null]);
const rangeEnd=(ranges)=>Array.isArray(ranges)?Math.max(-1,...ranges.filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)).map(p=>p[1])):-1;
const receiptBefore=r=>{if(!r)return null;const copy=structuredClone(r);delete copy.undoTransactionId;return copy;};

export function bookInverse(state,hash){
    const {name,original,staged}=state;
    if(typeof name!=='string'||!name||!isBook(original)||!isBook(staged)||!same(header(original),header(staged)))throw Error('Unsupported undo book change.');
    const entries=[];
    for(const key of new Set([...Object.keys(original.entries),...Object.keys(staged.entries)])){
        if(own(original.entries,key)===own(staged.entries,key)&&same(original.entries[key],staged.entries[key]))continue;
        entries.push([key,own(original.entries,key),own(original.entries,key)?structuredClone(original.entries[key]):null]);
    }
    return {name,before:digest(hash,original),after:digest(hash,staged),entries};
}
export function invert(book,record,hash){
    if(!isBook(book)||digest(hash,book)!==record.after)throw undoError('BOOK','A lorebook changed after collection: '+record.name);
    const staged=structuredClone(book);
    for(const [key,exists,entry] of record.entries){
        if(exists)Object.defineProperty(staged.entries,key,{value:structuredClone(entry),enumerable:true,writable:true,configurable:true});
        else delete staged.entries[key];
    }
    if(digest(hash,staged)!==record.before)throw undoError('HISTORY','Undo baseline could not be verified: '+record.name);
    return staged;
}
function bounded(journal){
    if(new TextEncoder().encode(JSON.stringify(journal)).length>MAX_UNDO_BYTES)throw Error('Collection undo history exceeds the storage limit.');
    return journal;
}
export function createSlothUndoJournal({id,chatKey,roles,states,chat,sourceIds,markers,chatIds,hideRanges=[]},hash){
    if(!id||!chatKey||!roles?.nexus||!roles?.memory||roles.nexus===roles.memory||
        !Array.isArray(states)||states.length!==2||new Set(states.map(s=>s.name)).size!==2||
        ![roles.nexus,roles.memory].every(n=>states.some(s=>s.name===n))||
        !Array.isArray(sourceIds)||!sourceIds.length||sourceIds.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>=chat.length||(i>0&&n<=sourceIds[i-1])||chat[n]?.is_system||typeof chat[n]?.mes!=='string'))
        throw Error('Invalid collection undo origin.');
    const receipt=markers?.slothCollection??null;
    const hiddenIds=sourceIds.filter(id=>hideRanges.some(([start,end])=>id>=start&&id<=end));
    if(hiddenIds.length!==hideRanges.reduce((count,[start,end])=>count+end-start+1,0))
        throw Error('Invalid undo Hide range.');
    if(receipt&&(receipt.chatKey!==chatKey||!same(receipt.books,roles)))throw Error('Previous receipt belongs to another story.');
    const ids=new Set(chatIds.filter(Boolean).map(String));
    const oldMemory=states.find(s=>s.name===roles.memory).original;
    let priorThrough=Math.max(rangeEnd(receipt?.savedRanges),Number.isSafeInteger(receipt?.sourceThrough)?receipt.sourceThrough:-1);
    for(const [,entry] of slothBookSourceEntries(oldMemory)){
        if(ids.has(String(entry?.STMB_chatId||'')))priorThrough=Math.max(priorThrough,rangeEnd(sourceReferenceRanges(entry)));
    }
    const review=markers?.slothLegacyCoverage?.[JSON.stringify([roles.nexus,roles.memory])];
    if(review?.chatKey===chatKey)priorThrough=Math.max(priorThrough,rangeEnd(review.ranges));
    return bounded({version:1,id,chatKey,roles:structuredClone(roles),phase:'prepared',beforeReceipt:receiptBefore(receipt),
        source:sourceIds.map(id=>[id,messageDigest(hash,chat[id])]),hiddenIds,priorThrough,
        legacyGuard:digest(hash,markers?.slothLegacyCoverage),boundaryGuard:digest(hash,markers?.slothManualBoundary),
        books:states.map(s=>bookInverse(s,hash))});
}
export function appendSlothUndoBook(journal,state,hash){
    if(journal.phase!=='prepared')throw Error('Undo history is not being prepared.');
    const index=journal.books.findIndex(b=>b.name===state.name),books=[...journal.books];
    if(index<0)books.push(bookInverse(state,hash));
    else{
        const first=books[index];
        const original=invert(state.original,first,hash);
        books[index]=bookInverse({name:state.name,original,staged:state.staged},hash);
    }
    return bounded({...journal,books});
}
export function readySlothUndoJournal(journal,receipt,hash){
    if(journal.phase!=='prepared'||receipt?.undoTransactionId!==journal.id||
        receipt.chatKey!==journal.chatKey||!same(receipt.books,journal.roles))throw Error('Collection receipt could not be bound to undo history.');
    return bounded({...journal,phase:'ready',afterReceipt:structuredClone(receipt)});
}
const undoError=(reason,message)=>Object.assign(new Error(message),{code:'STMB_SLOTH_UNDO_'+reason});
export function validateSlothUndoOrigin(journal,{chatKey,roles,markers,chat,deletion=null,editMode=null},hash){
    if(journal?.version!==1||!['ready','undoing'].includes(journal.phase)||journal.chatKey!==chatKey||
        !same(journal.roles,roles)||!same(journal.afterReceipt,markers?.slothCollection)||
        digest(hash,markers?.slothLegacyCoverage)!==journal.legacyGuard||
        !Array.isArray(journal.books)||journal.books.length<2||new Set(journal.books.map(b=>b.name)).size!==journal.books.length||
        ![roles.nexus,roles.memory].every(n=>journal.books.some(b=>b.name===n))||
        !Array.isArray(journal.source)||!journal.source.length)throw undoError('HISTORY','No matching verified collection history.');
    if(digest(hash,markers?.slothManualBoundary)!==journal.boundaryGuard)
        throw undoError('BOUNDARY','Collection start changed after collection.');
    const pending=markers?.slothUndoPending;
    if(pending&&(journal.phase!=='undoing'||pending.version!==1||pending.chatKey!==chatKey||pending.id!==journal.id))throw Error('A different undo is pending.');
    const conflict=markers?.slothSourceConflict;
    // Only a manual undo may discard the latest transaction after a reported
    // in-place change. No shifted indices, older coverage or unrelated turns.
    const edited=conflict?.reason==='edit' && (editMode==='undo'||editMode==='verify');
    if(edited){
        if(deletion||conflict.version!==1||conflict.chatKey!==chatKey||!same(conflict.books,roles)||
            !Number.isSafeInteger(conflict.from)||conflict.from<0||!Number.isSafeInteger(journal.priorThrough)||
            journal.priorThrough < -1||journal.priorThrough>=conflict.from||!journal.id||journal.afterReceipt?.undoTransactionId!==journal.id||
            !journal.source.some(([id,proof])=>id===conflict.from&&typeof proof==='string'&&/^[a-f0-9]{64}$/i.test(proof)))
            throw undoError('SOURCE','Edit is not isolated to this collection.');
    }else if(conflict){
        if(!deletion||conflict.chatKey!==chatKey||conflict.reason!=='delete'||!same(conflict.books,roles)||
            deletion.start!==conflict.from||deletion.end!==deletion.previousLength-1||deletion.currentLength!==deletion.start||
            chat.length<deletion.currentLength||journal.priorThrough>=deletion.start||
            (markers?.slothManualBoundary?.anchor??-1)>=deletion.start||
            deletion.receiptDigest!==hash(JSON.stringify(markers.slothCollection??null))||
            !journal.source.some(([id])=>id>=deletion.start&&id<=deletion.end))throw undoError('SOURCE','The deleted source cannot be rolled back safely.');
    }else if(deletion)throw Error('Deletion proof does not match current source state.');
    const hiddenIds=new Set(journal.hiddenIds??[]);
    const sourceIds=new Set(journal.source.map(([id])=>id));
    if(hiddenIds.size!==(journal.hiddenIds?.length??0)||
        [...hiddenIds].some(id=>!sourceIds.has(id)))throw Error('Invalid undo Hide range.');
    for(const [id,proof] of journal.source){
        if(deletion&&id>=deletion.start&&id<=deletion.end)continue;
        const message=chat[id],hiddenByCollection=hiddenIds.has(id);
        if(!message||typeof message.mes!=='string'||(!hiddenByCollection&&message.is_system)||
            (hiddenByCollection&&journal.phase==='ready'&&message.is_system!==true))
            throw undoError('VISIBILITY','Collection source changed or its visibility was modified.');
        const actual=messageDigest(hash,hiddenByCollection?{...message,is_system:false}:message);
        if(actual!==proof&&!(edited&&editMode==='undo'&&id===conflict.from))
            throw undoError('SOURCE','Collection source changed or its visibility was modified.');
    }
    return true;
}
export function stageSlothUndoBooks(journal,freshBooks,hash){
    return journal.books.map(record=>{
        const original=freshBooks.get(record.name);
        if(!isBook(original))throw undoError('BOOK','Undo lorebook is missing: '+record.name);
        const actual=digest(hash,original);
        if(journal.phase==='undoing'&&actual===record.before)return {name:record.name,original,staged:structuredClone(original)};
        return {name:record.name,original,staged:invert(original,record,hash)};
    });
}
export function restoreSlothUndoMarkers(markers,journal){
    if(!same(markers?.slothCollection,journal.afterReceipt))throw Error('Collection receipt changed during undo.');
    const next={...markers};
    if(journal.id&&Array.isArray(next.slothNexusHolds)){
        next.slothNexusHolds=next.slothNexusHolds.filter(item=>item.undoId!==journal.id);
        if(!next.slothNexusHolds.length)delete next.slothNexusHolds;
    }
    if(journal.beforeReceipt)next.slothCollection=structuredClone(journal.beforeReceipt);
    else delete next.slothCollection;
    delete next.slothAutomatic;delete next.slothSourceConflict;delete next.slothUndoPending;
    return next;
}
