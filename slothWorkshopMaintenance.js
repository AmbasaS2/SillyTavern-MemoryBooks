// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Pure, on-demand Workshop planning. No host I/O, listeners or timers.
import {describeNexusCollectionEntry} from './nexusCollectionPolicy.js';
import {isCompletedSceneEntry,planNexusSceneRotation,isProtectedWorkshopScene,isSlothRecallScene,readSlothRecallOrder,sceneNumberFromTitle} from './nexusSceneRotation.js';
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
export const WORKSHOP_DISCOVERY_CHARS=48000;
export const WORKSHOP_DISCOVERY_REQUESTS=3;
const MIN_DISCOVERY_EXCERPT=640;
const OMITTED='\n[…]\n';

// Read-only, verbatim excerpts. Do not summarize with another model or change the book.
// Keep both ends and a middle sample; preserve Timeline/Result when the standard
// headings are available. Explicit gaps prevent distant text from looking contiguous.
function sampleDiscoveryText(text,limit){
    if(text.length<=limit)return text;
    const safeSlice=(a,b)=>text.slice(a,b).replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g,'');
    if(limit<=OMITTED.length*2+6)return safeSlice(0,limit);
    const available=limit-OMITTED.length*2;
    const left=Math.ceil(available*.4),middle=Math.floor(available*.3),right=available-left-middle;
    const center=Math.floor((text.length-middle)/2);
    return safeSlice(0,left)+OMITTED+safeSlice(center,center+middle)+OMITTED+safeSlice(text.length-right,text.length);
}
export function workshopDiscoveryRow(row,limit){
    check(Number.isSafeInteger(limit)&&limit>=MIN_DISCOVERY_EXCERPT&&limit<=WORKSHOP_DISCOVERY_CHARS,'Invalid Scene excerpt limit.');
    const text=String(row.content??'');
    if(text.length<=limit)return row;
    const scene=/^[ \t]*(?:\*\*Scene\*\*|#{1,6}[ \t]+Scene)[ \t]*$/im.exec(text);
    const result=/^[ \t]*(?:\*\*Result\*\*|#{1,6}[ \t]+Result)[ \t]*$/im.exec(text);
    let content;
    if(scene&&result&&scene.index<result.index){
        const before=text.slice(0,scene.index).trim();
        const after=text.slice(result.index).trim();
        const body=text.slice(scene.index+scene[0].length,result.index).trim();
        const head=sampleDiscoveryText(before,Math.floor(limit*.18));
        const tail=sampleDiscoveryText(after,Math.floor(limit*.24));
        const heading=scene[0].trim();
        const middle=sampleDiscoveryText(body,limit-head.length-tail.length-heading.length-5);
        content=head+'\n\n'+heading+'\n'+middle+'\n\n'+tail;
        if(content.length>limit)content=sampleDiscoveryText(text,limit);
    }else content=sampleDiscoveryText(text,limit);
    return {...row,content,excerpt:true,excerptLimit:limit};
}

// Pack serialized rows once each. Return null instead of silently omitting an
// oversized row or crossing the call ceiling.
function packDiscoveryRows(rows,maxChars,maxBatches){
    const batches=[];
    let batch=[],size=2;
    for(const row of rows){
        const length=JSON.stringify(row).length;
        if(length+2>maxChars)return null;
        if(batch.length&&size+1+length>maxChars){
            batches.push(batch);batch=[];size=2;
            if(batches.length>=maxBatches)return null;
        }
        size+=length+(batch.length?1:0);batch.push(row);
    }
    if(batch.length)batches.push(batch);
    return batches;
}
function fitDiscoveryExcerpts(rows,maxChars,maxBatches){
    // Find the largest uniform body allowance that actually fits the JSON
    // budget. All rows retain their identifiers, title, origin and ranges.
    const fit=limit=>packDiscoveryRows(rows.map(row=>workshopDiscoveryRow(row,limit)),maxChars,maxBatches);
    let best=fit(MIN_DISCOVERY_EXCERPT);
    if(!best)return null;
    let low=MIN_DISCOVERY_EXCERPT+1,high=Math.min(maxChars,rows.reduce((n,row)=>Math.max(n,row.content.length),0));
    while(low<=high){
        const mid=Math.floor((low+high)/2),candidate=fit(mid);
        if(candidate){best=candidate;low=mid+1;}
        else high=mid-1;
    }
    return best;
}
export function workshopSceneBatches(catalog,{merge=false,storedOnly=false,maxChars=WORKSHOP_DISCOVERY_CHARS,maxRequests=WORKSHOP_DISCOVERY_REQUESTS}={}){
    maxChars=Math.min(WORKSHOP_DISCOVERY_CHARS,maxChars);
    maxRequests=Math.min(WORKSHOP_DISCOVERY_REQUESTS,maxRequests);
    check(Number.isSafeInteger(maxChars)&&maxChars>2&&Number.isSafeInteger(maxRequests)&&maxRequests>0,'Invalid discovery budget.');
    const groups=new Map(),skipped=[],batches=[];
    for(const item of catalog){
        if(!Number.isSafeInteger(item.uid)||item.uid<0||typeof item.content!=='string'||!item.content.trim()||
            merge&&!storedOnly&&(typeof item.chatId!=='string'||!item.chatId.trim())){skipped.push(item.uid);continue;}
        const key=merge&&!storedOnly?item.chatId:'all';
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(item);
    }
    for(const rows of groups.values()){
        if(merge&&rows.length<2){skipped.push(...rows.map(row=>row.uid));continue;}
        const remaining=maxRequests-batches.length;
        check(remaining>0,'Too many discovery groups. Select a smaller scope manually.');
        // A merge must see the entire same-origin inventory together, including
        // nonadjacent Scenes. Never divide it into disconnected pairwise scans.
        // Splits are independent; keep full text when it fits in 1–2 requests.
        let next=packDiscoveryRows(rows,maxChars,merge?1:Math.min(2,remaining));
        if(!next)next=fitDiscoveryExcerpts(rows,maxChars,1);
        if(!next&&!merge)next=packDiscoveryRows(rows,maxChars,remaining)||fitDiscoveryExcerpts(rows,maxChars,remaining);
        check(next,'Scene discovery exceeds the safe scope. Select a smaller scope manually.');
        batches.push(...next);
    }
    const included=new Set(batches.flatMap(batch=>batch.map(item=>item.uid)));
    const excerpted=batches.reduce((n,batch)=>n+batch.filter(row=>row.excerpt===true).length,0);
    return {batches,skipped:[...new Set([...skipped,...catalog.filter(item=>!included.has(item.uid)).map(item=>item.uid)])],count:included.size,excerpted};
}
export function workshopRecallMode(entry){
    if(entry.disable)return 'disabled';
    if(entry.constant)return 'constant';
    if(entry.vectorized)return 'vector';
    return 'keyword';
}
// A manual choice can move an automatic constant outside the last three
// chronological positions. Keep it out of both the older-role preview and edit.
const automaticConstant = entry => entry.STMB_slothSceneRecallApplied==='constant' &&
    entry.STMB_slothSceneRecallOverride==null && !entry.disable && entry.constant===true;
export function workshopRecallRows(states,storyKey){
    const rows=[];
    for(const state of states){
        let recent=new Set(),older=new Set(),ownedNpc=new Set();
        const all=Object.values(state.original.entries||{});
        check(new Set(all.map(e=>e.uid)).size===all.length,'Ambiguous lorebook entry UIDs.');
        if(state.role==='memory'){
            try{const order=readSlothRecallOrder(state.original);recent=new Set(order.recentUids);older=new Set(order.olderUids);}
            catch{}
        }
        if(state.role==='npc'){
            try{ownedNpc=new Set(listSlothNpcRecords(state.original,storyKey).map(e=>e.uid));}catch{}
        }
        for(const entry of (state.role==='memory'?[...all].sort((a,b)=>(sceneNumberFromTitle(a.comment)??Infinity)-(sceneNumberFromTitle(b.comment)??Infinity)||a.uid-b.uid):all)){
            if(!Number.isSafeInteger(entry.uid)||entry.uid<0)continue;
            // The archived originals are not injectable or individually editable.
            if(entry.STMB_slothLegacyArchive||entry.STMB_slothSceneMergedInto||entry.STMB_slothSceneSplitArchive||entry.STMB_slothWorkshopReplaced||entry.STMB_slothRetconRemoved)continue;
            let allowed=[],bulkKinds=[];
            const current=workshopRecallMode(entry);
            const protectedEntry=Number(entry.position)===7||!!entry.outletName||!!entry.group||!!entry.STMB_slothLegacyArchive||
                !!entry.STMB_slothSceneMergedInto||!!entry.STMB_slothSceneSplitArchive||!!entry.STMB_slothWorkshopReplaced;
            if(!protectedEntry&&state.role==='nexus'){
                const info=describeNexusCollectionEntry(entry,{ignoreManagedInjection:true});
                if(!info.protected&&info.roles.length&&info.roles.every(role=>['core','continuity','lt','npc'].includes(role))){
                    bulkKinds=info.roles;
                    if(info.roles.length===1)allowed=[...modes];
                }
            }else if(!protectedEntry&&state.role==='memory'&&isSlothRecallScene(entry)){
                allowed=[...modes];if(older.has(entry.uid)&&!automaticConstant(entry))bulkKinds=['older'];
            }else if(!protectedEntry&&state.role==='npc'&&ownedNpc.has(entry.uid)){
                allowed=[...modes];bulkKinds=['npcBook'];
            }
            const needsKeywords=allowed.includes('keyword')&&!(Array.isArray(entry.key)&&entry.key.some(k=>typeof k==='string'&&k.trim()));
            rows.push({book:state.name,role:state.role,uid:entry.uid,title:String(entry.comment||'#'+entry.uid),current,allowed,bulkKinds,needsKeywords,recent:recent.has(entry.uid)||(older.has(entry.uid)&&automaticConstant(entry))});
        }
    }
    return rows;
}
/** Summarize actual stored activation flags, not the draft/default setting.
 * Use the already loaded recall catalog; one pass and a bounded set per role. */
export function workshopBulkRecallModes(rows){
    const kinds=['core','continuity','lt','npc','older','npcBook'];
    const byKind=new Map(kinds.map(kind=>[kind,new Set()]));
    for(const row of rows)for(const kind of row.bulkKinds??[])byKind.get(kind)?.add(row.current);
    return Object.fromEntries(kinds.map(kind=>[kind,modes.filter(mode=>byKind.get(kind).has(mode))]));
}
export function stageWorkshopBulkSceneRecall(memory,mode){
    check(['vector','keyword'].includes(mode),'Invalid older Scene recall mode.');
    const staged=structuredClone(memory);
    const plan=readSlothRecallOrder(memory);
    const older=new Set(plan.olderUids),skipped=[];
    // A bulk change applies to the existing older Scenes, not future defaults.
    // Persist the actual choice, including when the flag already matches.
    for(const entry of Object.values(staged.entries)){
        if(!older.has(entry.uid)||!isSlothRecallScene(entry)||automaticConstant(entry))continue;
        if(mode==='keyword'&&!(Array.isArray(entry.key)&&entry.key.some(key=>typeof key==='string'&&key.trim()))){skipped.push(entry.uid);continue;}
        entry.disable=false;entry.constant=false;entry.vectorized=mode==='vector';entry.selective=true;
        entry.STMB_slothSceneRecallOverride=mode;entry.STMB_slothSceneRecallApplied=mode;
    }
    return {staged,skipped};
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
        const state=staged.find(s=>s.name===pick.book),entry=Object.values(state.staged.entries).find(e=>e.uid===pick.uid);
        if(row.current===pick.mode&&!addKeywords){
            // An explicit multi-selection can pin the current automatic mode.
            // Keep every native activation flag intact in this case.
            if(state.role==='memory'){
                entry.STMB_slothSceneRecallOverride=pick.mode;entry.STMB_slothSceneRecallApplied=pick.mode;
            }
            continue;
        }
        if(addKeywords)entry.key=keywords;
        entry.disable=pick.mode==='disabled';entry.constant=pick.mode==='constant';entry.vectorized=pick.mode==='vector';
        entry.selective=pick.mode==='keyword'||pick.mode==='vector';
        if(state.role==='memory'){entry.STMB_slothSceneRecallOverride=pick.mode;entry.STMB_slothSceneRecallApplied=pick.mode;}
        else if(state.role==='nexus'){
            if(describeNexusCollectionEntry(Object.values(state.original.entries).find(e=>e.uid===pick.uid),{ignoreManagedInjection:true}).legacyLayout)entry.STMB_slothManagedLegacyRole=true;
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
