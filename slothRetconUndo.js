// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// One inverse record for the latest revision of the linked story. The
// existing user-file store owns persistence; this module only stages data.
import {makeSlothRetconBackup,stageSlothRetconRestore} from './slothWorkshopRetcon.js';
import {MAX_UNDO_BYTES,bookInverse,invert} from './slothUndoJournal.js';
const require=(ok,message)=>{if(!ok)throw Error(message);};
const canonical=value=>JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)
    ?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
const digest=(hash,value)=>hash(canonical(value));
const scope=states=>states.map(({role,name})=>({role,name})).sort((a,b)=>a.role.localeCompare(b.role));
const isDigest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/u.test(value);
export const slothRetconUndoKey=storyKey=>'sloth-retcon-undo:'+storyKey;
export function makeSlothRetconUndo(states,changes,storyKey,hash){
    require(typeof storyKey==='string'&&storyKey&&Array.isArray(changes)&&changes.length&&
        new Set(changes.map(s=>s.name)).size===changes.length&&changes.every(s=>states.some(x=>x.name===s.name&&x.role===s.role)),
        'Invalid memory revision history.');
    const history={version:1,storyKey,scope:scope(states),books:changes.map(book=>({...bookInverse(book,hash),role:book.role}))};
    require(new TextEncoder().encode(JSON.stringify(history)).length<=MAX_UNDO_BYTES,'Memory revision history exceeds the storage limit.');
    return history;
}
// The original book hashes protect newer edits. A partially restored or
// interrupted apply is safe to resume only from exact before/after states.
export function stageSlothRetconUndo(history,states,storyKey,ref,hash){
    require(history?.version===1&&history.storyKey===storyKey&&canonical(history.scope)===canonical(scope(states))&&
        Array.isArray(history.books)&&history.books.length>0&&new Set(history.books.map(b=>b?.name)).size===history.books.length,
        'Invalid or foreign memory revision history.');
    const reconstructed=[];
    for(const record of history.books){
        const state=states.find(s=>s.name===record?.name&&s.role===record.role);
        require(state&&isDigest(record.before)&&isDigest(record.after)&&record.before!==record.after&&Array.isArray(record.entries)&&record.entries.length>0&&
            new Set(record.entries.map(e=>e?.[0])).size===record.entries.length&&
            record.entries.every(e=>Array.isArray(e)&&e.length===3&&/^\d+$/u.test(e[0])&&e[1]===true&&e[2]&&String(e[2].uid)===e[0]),
            'Invalid revision inverse record.');
        const actual=digest(hash,state.original);
        if(actual===record.before)continue;
        require(actual===record.after,'A memory book changed after revision.');
        const original=invert(state.original,record,hash);
        reconstructed.push({role:state.role,name:state.name,original,staged:state.original});
    }
    if(!reconstructed.length)return [];
    // Reuse the existing exact revision/restore contract, including
    // ownership, protected entries, canon facts, headings and metadata.
    return stageSlothRetconRestore(makeSlothRetconBackup(reconstructed,storyKey),states,storyKey,ref);
}
