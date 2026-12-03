// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Pure, on-demand Workshop planning. No host I/O, listeners or timers.
import {describeNexusCollectionEntry} from './nexusCollectionPolicy.js';
import {isCompletedSceneEntry,planNexusSceneRotation} from './nexusSceneRotation.js';
import {listSlothNpcRecords} from './slothNpcRecords.js';
import {MAX_UNDO_BYTES} from './slothUndoJournal.js';
import {normalizeSlothSideKeywords} from './slothSidePrompts.js';
const check=(ok,message)=>{if(!ok)throw new Error(message);};
const canonical=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const equal=(a,b)=>canonical(a)===canonical(b);
const digest=(hash,x)=>hash(canonical(x));
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
const modes=['constant','keyword','vector','disabled'];
const MAX_HISTORY=12;
export function workshopSceneBatches(catalog,{merge=false,maxChars=48000,maxRequests=36}={}){
    // Merge comparisons are confined to a stable source-chat ID. For large
    // books, compare every pair of blocks, not only adjacent blocks.
    const groups=new Map(),batches=[],skipped=[];
    for(const item of catalog){
        if(!Number.isSafeInteger(item.uid)||!String(item.content||'').trim()||merge&&!item.chatId){skipped.push(item.uid);continue;}
        const size=JSON.stringify(item).length+2;
        if(size>(merge?Math.floor(maxChars/2):maxChars)){skipped.push(item.uid);continue;}
        const key=merge?item.chatId:'all';
        if(!groups.has(key))groups.set(key,[]);
        const parts=groups.get(key),last=parts.at(-1);
        const limit=merge?Math.floor(maxChars/2):maxChars;
        if(!last||last.size+size>limit)parts.push({size,items:[item]});
        else{last.size+=size;last.items.push(item);}
    }
    for(const blocks of groups.values()){
        if(!merge){for(const b of blocks)batches.push(b.items);continue;}
        if(blocks.length===1){if(blocks[0].items.length>=2)batches.push(blocks[0].items);continue;}
        for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
            batches.push([...blocks[i].items,...blocks[j].items]);
            check(batches.length<=maxRequests,'Too many safe comparison batches. Select a smaller scope manually.');
        }
    }
    check(batches.length<=maxRequests,'Too many safe analysis batches. Select a smaller scope manually.');
    const included=new Set(batches.flatMap(batch=>batch.map(item=>item.uid)));
    return {batches,skipped:[...new Set([...skipped,...catalog.filter(item=>!included.has(item.uid)).map(item=>item.uid)])],count:included.size};
}
export function workshopRecallMode(entry){
    if(entry.disable)return 'disabled';
    if(entry.constant)return 'constant';
    if(entry.vectorized)return 'vector';
    return 'keyword';
}
export function workshopRecallRows(states,storyKey){
    const rows=[];
    for(const state of states){
        let recent=new Set(),safeMemory=true,ownedNpc=new Set();
        const all=Object.values(state.original.entries||{});
        check(new Set(all.map(e=>e.uid)).size===all.length,'Ambiguous lorebook entry UIDs.');
        if(state.role==='memory'){
            try{recent=new Set(planNexusSceneRotation(state.original).recentUids);}
            catch{safeMemory=false;}
        }
        if(state.role==='npc'){
            try{ownedNpc=new Set(listSlothNpcRecords(state.original,storyKey).map(e=>e.uid));}catch{}
        }
        for(const entry of Object.values(state.original.entries||{})){
            if(!Number.isSafeInteger(entry.uid)||entry.uid<0)continue;
            let allowed=[];
            const current=workshopRecallMode(entry);
            const protectedEntry=Number(entry.position)===7||!!entry.outletName||!!entry.group||!!entry.STMB_slothLegacyArchive||
                !!entry.STMB_slothSceneMergedInto||!!entry.STMB_slothSceneSplitArchive;
            if(!protectedEntry&&state.role==='nexus'){
                const info=describeNexusCollectionEntry(entry);
                if(!info.protected&&info.roles.length===1&&['core','continuity','lt','npc'].includes(info.roles[0]))allowed=[...modes];
            }else if(!protectedEntry&&state.role==='memory'&&safeMemory&&!entry.disable&&isCompletedSceneEntry(entry)&&!recent.has(entry.uid))allowed=['keyword','vector'];
            else if(!protectedEntry&&state.role==='npc'&&!entry.disable&&ownedNpc.has(entry.uid))allowed=['keyword','vector'];
            const needsKeywords=allowed.includes('keyword')&&!(Array.isArray(entry.key)&&entry.key.some(k=>typeof k==='string'&&k.trim()));
            rows.push({book:state.name,role:state.role,uid:entry.uid,title:String(entry.comment||'#'+entry.uid),current,allowed,needsKeywords,recent:recent.has(entry.uid)});
        }
    }
    return rows;
}
export function stageWorkshopRecallEntries(states,storyKey,picks){
    const rows=workshopRecallRows(states,storyKey),lookup=new Map(rows.map(row=>[JSON.stringify([row.book,row.uid]),row]));
    const staged=states.map(s=>({...s,staged:structuredClone(s.original)})),changes=[];
    const seen=new Set();
    for(const pick of picks){
        const key=JSON.stringify([pick.book,pick.uid]),row=lookup.get(key);
        check(row&&!seen.has(key)&&row.allowed.includes(pick.mode),'Invalid or protected memory injection change.');
        seen.add(key);
        const addKeywords=pick.mode==='keyword'&&row.needsKeywords;
        const keywords=addKeywords?normalizeSlothSideKeywords(pick.keywords):[];
        check(!addKeywords||keywords.length,'Keyword recall requires at least one explicit keyword.');
        if(row.current===pick.mode&&!addKeywords)continue;
        const state=staged.find(s=>s.name===pick.book),entry=Object.values(state.staged.entries).find(e=>e.uid===pick.uid);
        if(addKeywords)entry.key=keywords;
        entry.disable=pick.mode==='disabled';entry.constant=pick.mode==='constant';entry.vectorized=pick.mode==='vector';
        entry.selective=pick.mode==='keyword'||pick.mode==='vector';
        if(state.role==='memory')entry.STMB_slothSceneRecallOverride=pick.mode;
        else if(state.role==='nexus'){
            if(describeNexusCollectionEntry(Object.values(state.original.entries).find(e=>e.uid===pick.uid)).legacyLayout)entry.STMB_slothManagedLegacyRole=true;
            if(pick.mode==='disabled')entry.STMB_slothRecallMode='disabled';
            else delete entry.STMB_slothRecallMode;
        }
        changes.push({...row,to:pick.mode});
    }
    return {states:staged.filter(s=>!equal(s.original,s.staged)),changes};
}
export const workshopHistoryKey=storyKey=>'sloth-workshop-history:'+storyKey;
const header=book=>Object.fromEntries(Object.entries(book).filter(([k])=>k!=='entries'));
export function makeWorkshopRecord(storyKey,operation,states,hash,{id,at}){
    check(storyKey&&typeof operation==='string'&&typeof id==='string'&&Number.isFinite(at)&&states.length,'Invalid Workshop history.');
    const books=states.filter(s=>!equal(s.original,s.staged)).map(({name,original,staged})=>{
        check(name&&original?.entries&&staged?.entries,'Missing book snapshot.');
        const entries=[];
        for(const key of new Set([...Object.keys(original.entries),...Object.keys(staged.entries)])){
            if(Object.hasOwn(original.entries,key)===Object.hasOwn(staged.entries,key)&&equal(original.entries[key],staged.entries[key]))continue;
            check(/^\d+$/u.test(key)&&(!Object.hasOwn(original.entries,key)||String(original.entries[key]?.uid)===key),'Invalid Workshop entry key.');
            entries.push([key,Object.hasOwn(original.entries,key),original.entries[key]??null]);
        }
        return {name,before:digest(hash,original),after:digest(hash,staged),entries,
            ...(!equal(header(original),header(staged))?{beforeHeader:header(original)}:{})};
    });
    check(books.length&&new Set(books.map(b=>b.name)).size===books.length,'No distinct Workshop changes.');
    const record={id,at,operation,phase:'prepared',storyKey,books};
    check(bytes(record)<=MAX_UNDO_BYTES,'Workshop change is too large for safe undo.');
    return record;
}
export function readWorkshopHistory(raw,storyKey){
    const history=raw?JSON.parse(raw):{version:1,storyKey,records:[]};
    check(history?.version===1&&history.storyKey===storyKey&&Array.isArray(history.records)&&history.records.length<=MAX_HISTORY&&
        new Set(history.records.map(r=>r.id)).size===history.records.length&&bytes(history)<=MAX_UNDO_BYTES,'Invalid Workshop history.');
    for(const r of history.records)check(r.storyKey===storyKey&&typeof r.id==='string'&&typeof r.operation==='string'&&Number.isFinite(r.at)&&
        ['prepared','ready','undoing'].includes(r.phase)&&Array.isArray(r.books)&&r.books.length&&new Set(r.books.map(b=>b.name)).size===r.books.length,
        'Invalid Workshop change record.');
    return history;
}
export function appendWorkshopHistory(history,record){
    check(history.records.every(r=>r.phase==='ready'),'Finish the interrupted Workshop change first.');
    const next={...history,records:[record,...history.records]};
    while(next.records.length>MAX_HISTORY||bytes(next)>MAX_UNDO_BYTES){check(next.records.length>1,'Workshop change exceeds history capacity.');next.records.pop();}
    return next;
}
export function inspectWorkshopRecord(record,states,hash){
    let before=0,after=0;
    const inverse=[];
    try{
        for(const b of record.books){
            const state=states.find(s=>s.name===b.name);
            check(state&&/^[a-f0-9]{64}$/u.test(b.before)&&/^[a-f0-9]{64}$/u.test(b.after)&&b.before!==b.after&&Array.isArray(b.entries)&&
                new Set(b.entries.map(e=>e?.[0])).size===b.entries.length,'Unknown or invalid Workshop book.');
            const actual=digest(hash,state.original);
            if(actual===b.before){before++;continue;}
            check(actual===b.after,'Book changed since Workshop save.');
            after++;
            const restored=structuredClone(b.beforeHeader??header(state.original));
            check(!Object.hasOwn(restored,'entries'),'Invalid Workshop header.');
            restored.entries=structuredClone(state.original.entries);
            for(const row of b.entries){
                check(Array.isArray(row)&&row.length===3&&/^\d+$/u.test(row[0])&&typeof row[1]==='boolean'&&(!row[1]||String(row[2]?.uid)===row[0]),'Invalid Workshop inverse entry.');
                if(row[1])Object.defineProperty(restored.entries,row[0],{value:structuredClone(row[2]),enumerable:true,writable:true,configurable:true});
                else delete restored.entries[row[0]];
            }
            check(digest(hash,restored)===b.before,'Workshop original could not be verified.');
            inverse.push({name:state.name,original:state.original,staged:restored});
        }
        return {status:after===0?'restored':before===0?'ready':record.phase==='ready'?'blocked':'partial',states:inverse};
    }catch{return {status:'blocked',states:[]};}
}
