// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Reviewed split backed by visible original-chat messages and proven order.
// The original UID, body and metadata survive in the disabled archive.

import {isCompletedSceneEntry,planNexusSceneRotation,readSlothRecallOrder,renumberWorkshopScenes,sceneNumberFromTitle,normalizeWorkshopSceneBody,workshopSceneTitle,isProtectedWorkshopScene,hasWorkshopSceneReference}
    from './nexusSceneRotation.js';
import {slothSourceRanges,normalizeSlothInsertionPosition} from './nexusCollectionPolicy.js';
import {SPLIT_ARCHIVE,SPLIT_FROM,sourceRangesForSplit,
    expandSplitRanges} from './nexusSceneSplitArchives.js';
import { verifiedOwnedRanges } from './nexusSceneMerge.js';
import { hasRecognizedNexusStloSettings } from './nexusStloSettings.js';

const assert=(ok,msg)=>{if(!ok)throw new Error(msg);};
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
function orderedSplitEntries(memory,chatIds) {
    assert(record(memory?.entries),'Memory World Info must have entries.');
    assert(hasRecognizedNexusStloSettings(memory.stlo),
        'Advanced STLO root references need separate split review.');
    assert(Array.isArray(chatIds)&&chatIds.some(id=>typeof id==='string'&&id.trim()),
        'A stable original chat identity is required.');
    const entries=Object.values(memory.entries);
    assert(entries.length>0,'Memory contains no completed Scene to split.');
    // Unrelated incomplete records do not prevent reviewing a valid target.
    // The selected Scene and all source ranges are checked separately.
    const rotation=planNexusSceneRotation(memory,{collection:true});
    const uids=new Set();
    for(const e of entries){
        assert(integer(e?.uid)&&!uids.has(e.uid),'Memory contains an invalid or duplicate UID.');
        uids.add(e.uid);

    }
    const byUid=new Map(entries.map(entry=>[entry.uid,entry]));
    const ordered=[...rotation.olderUids,...rotation.recentUids].map(uid=>byUid.get(uid));
    return {entries,ordered};
}

function inspectSplitSource(ordered,index,chatIds) {
    const source=ordered[index];
    assert(source && source.disable!==true,'Selected Scene is not active or is incomplete.');
    assert(!source[SPLIT_FROM]&&!source.STMB_slothSceneMerge,
        'Nested or previously repaired Scene histories need manual review.');
    assert(chatIds.includes(source.STMB_chatId),
        'Selected Scene belongs to another chat/AU. Split blocked.');
    const ranges=sourceRangesForSplit(source);
    return ranges;
}

export function inspectNexusSceneSplitAvailability(memory,chatIds,isVisible) {
    if(record(memory?.entries) && !Object.keys(memory.entries).length) {
        return {sources:[],reason:'empty-memory'};
    }
    const {ordered}=orderedSplitEntries(memory,chatIds);
    const sources=[];
    let unavailableMessages=false;
    for(let index=ordered.length-1;index>=0;index--){
        try{
            const ranges=inspectSplitSource(ordered,index,chatIds);
            const ids=expandSplitRanges(ranges);
            if(ids.length<2||ids.length>5000) continue;
            if(ids.every(isVisible)) {
                sources.push({uid:ordered[index].uid,title:ordered[index].comment});
            } else {
                unavailableMessages=true;
            }
        }catch{
            // Per-entry provenance problems are excluded from the choice.
            // Shared book/archive errors abort in orderedSplitEntries above.
        }
    }
    if(sources.length)return {sources};
    if(unavailableMessages)return {sources,reason:'unavailable-messages'};
    const sameChat=ordered.some(entry=>entry.disable!==true&&chatIds.includes(entry.STMB_chatId));
    return {sources,reason:sameChat?'unverified-source':'other-chat'};
}

export function inspectNexusSceneSplit(memory,chatIds,sourceUid) {
    const {entries,ordered}=orderedSplitEntries(memory,chatIds);
    // The implicit latest-source choice must not silently switch away from
    // a protected latest Scene. Explicit valid unrelated selections are OK.
    const requested=sourceUid===undefined
        ?entries.filter(e=>!e.disable&&isCompletedSceneEntry(e)).sort((a,b)=>sceneNumberFromTitle(b.comment)-sceneNumberFromTitle(a.comment))[0]
        :entries.find(e=>e.uid===sourceUid);
    assert(!isProtectedWorkshopScene(requested),'Selected Scene has canonical, group or Outlet references.');
    const index=sourceUid===undefined ? ordered.length-1
        : ordered.findIndex(entry=>entry.uid===sourceUid);
    if(sourceUid!==undefined&&index<0)throw Error('Selected Scene is not active or is incomplete.');
    const ranges=inspectSplitSource(ordered,index,chatIds),ids=expandSplitRanges(ranges);
    const source=ordered[index];
    assert(!entries.some(e=>e.uid!==source.uid&&hasWorkshopSceneReference(e,source.uid)),
        'Selected Scene has incoming canonical or summary references.');
    if(sourceUid===undefined)assert(!entries.some(e=>!e.disable&&!isCompletedSceneEntry(e)&&
        sceneNumberFromTitle(e.comment)>sceneNumberFromTitle(source.comment)),'Latest Scene is incomplete. Select a valid Scene explicitly.');
    assert(!entries.some(e=>e.uid!==source.uid&&(e[SPLIT_FROM]?.sourceUid===source.uid||e.STMB_slothSceneMergedInto?.targetUid===source.uid)),'Selected Scene is referenced by an existing archive.');
    assert(ids.length>=2 && ids.length<=5000,'Scene needs a limited, verifiable source range.');
    if(Object.hasOwn(source,'STMB_collectedRanges'))verifiedOwnedRanges(source);
    // The source's saved position, not its neighbors' message ranges,
    // determines replacement order. Other Scenes remain unchanged.
    return {sourceUid:source.uid,sourceNumber:sceneNumberFromTitle(source.comment),
        highestSceneNumber:entries.reduce((max,entry)=>Math.max(max,sceneNumberFromTitle(entry.comment)),0),
        sourceTitle:source.comment,sourceContent:source.content,
        sourceChatId:source.STMB_chatId,sourceRanges:ranges,sourceIds:ids,
        sourceSnapshot:structuredClone(source)};
}

function sourceMap(messages) {
    assert(Array.isArray(messages)&&messages.length,'Visible original chat is required.');
    const mapped=new Map();
    for(const m of messages){
        assert(integer(m?.id)&&typeof m.mes==='string'&&m.mes.trim()&&
            !mapped.has(m.id),'Invalid, hidden, blank or duplicated source message.');
        mapped.set(m.id,m.mes);
    }
    return mapped;
}
function evidenceForSplit(item,mapped,messageIds,i) {
    assert(Array.isArray(item.evidence)&&item.evidence.length>=1&&
        item.evidence.length<=6,'Split part '+i+' needs original-chat evidence.');
    const allowed=new Set(messageIds);
    return item.evidence.map(x=>{
        assert(record(x)&&allowed.has(x.messageId)&&
            typeof x.quote==='string'&&x.quote===x.quote.trim()&&
            x.quote.length>=8&&x.quote.length<=400&&
            mapped.get(x.messageId)?.includes(x.quote),
            'Split part '+i+' cites a missing or out-of-part chat quote.');
        return {messageId:x.messageId,quote:x.quote};
    });
}

/**
 * Keep the union of source messages when replacing an existing Scene.
 * Several events may reference the same turn, as in ordinary collection.
 * Completion order (last source ID), not the first mention, sets new order.
 */
export function validateNexusSceneSplitProposal(plan,raw,messages) {
    assert(record(plan)&&integer(plan.sourceUid)&&
        Array.isArray(plan.sourceIds)&&plan.sourceIds.length>=2&&
        record(raw)&&Array.isArray(raw.parts)&&raw.parts.length>=2,'Split requires at least two distinct completed events.');
    const mapped=sourceMap(messages);
    assert(plan.sourceIds.every(id=>mapped.has(id)),
        'Some archived source messages are hidden or absent from the current chat.');
    const allowed=new Set(plan.sourceIds),remaining=new Set(plan.sourceIds);
    const parts=raw.parts.map((item,i)=>{
        assert(record(item)&&item.complete!==false&&Array.isArray(item.segments)&&item.segments.length,'Invalid split part.');
        const ids=new Set();
        for(const pair of item.segments){
            assert(Array.isArray(pair)&&pair.length===2&&pair.every(integer)&&pair[0]<=pair[1]&&pair[1]-pair[0]<plan.sourceIds.length,'Invalid split source range.');
            for(let id=pair[0];id<=pair[1];id++){
                assert(allowed.has(id),'Split range is outside the original source.');
                remaining.delete(id);ids.add(id);
            }
        }
        const orderedIds=[...ids].sort((a,b)=>a-b);
        return {...item,id:'event-'+(i+1),title:workshopSceneTitle(item.title,item.result||'Scene '+(i+1)),result:typeof item.result==='string'?item.result:'',reason:String(item.reason??''),segments:slothSourceRanges(orderedIds),messageIds:orderedIds,start:orderedIds[0],end:orderedIds.at(-1),evidence:[]};
    });
    assert(!remaining.size,'Split ranges do not cover the original source.');
    // Stable completion order, including events ending on a shared message.
    parts.sort((a,b)=>a.end-b.end);
    return {parts,sourceIds:[...plan.sourceIds],sourceUid:plan.sourceUid,
        sourceRanges:structuredClone(plan.sourceRanges)};
}

export function stageNexusSceneSplit(memory,{
    sourceUid,parts,messages,createEntry,olderMode='vector',
}={}) {
    assert(typeof createEntry==='function','Scene split entry creator is missing.');
    const source=Object.values(memory?.entries||{}).find(e=>e.uid===sourceUid);
    assert(source,'Split source Scene missing.');
    const plan=inspectNexusSceneSplit(memory,[source.STMB_chatId],sourceUid);
    const verified=validateNexusSceneSplitProposal(plan,{
        parts:parts?.map(item=>({
            title:item.title,reason:item.reason,result:item.result,
            complete:true,segments:item.segments,evidence:item.evidence,
        })),
    },messages);
    assert(verified.parts.length===parts.length,
        'Split proposal changed while its draft was prepared.');
    const original=structuredClone(memory),staged=structuredClone(memory);
    const archived=Object.values(staged.entries).find(e=>e.uid===sourceUid);
    archived.disable=true;archived.constant=false;
    archived.vectorized=false;archived.selective=false;
    const snapshots=structuredClone(plan.sourceSnapshot);
    archived[SPLIT_ARCHIVE]={version:1,sourceNumber:plan.sourceNumber,completionOrder:'original',
        source:snapshots,children:[]};
    assert(Number.isSafeInteger(plan.highestSceneNumber+verified.parts.length),
        'Scene numbering is too large to allocate distinct replacement Scenes.');
    const seen=new Set(Object.values(staged.entries).map(e=>e.uid));
    const writes=[];
    for(const [index,event] of verified.parts.entries()){
        const draft=parts[Number(event.id.slice('event-'.length))-1];
        assert(draft,'Split draft source range changed.');
        const content=normalizeWorkshopSceneBody(draft.content,{result:event.result});
        const keywords=Array.isArray(draft.keywords)?draft.keywords.filter(x=>typeof x==='string'):typeof draft.keywords==='string'?[draft.keywords]:[];
        const newEntry=createEntry(staged);
        assert(record(newEntry)&&integer(newEntry.uid)&&!seen.has(newEntry.uid),
            'Split entry constructor produced duplicate or invalid UID.');
        seen.add(newEntry.uid);
        newEntry.comment=String(plan.highestSceneNumber+index+1).padStart(3,'0')+
            ' - '+event.title;
        newEntry.content=content;newEntry.stmemorybooks=true;
        newEntry.key=[...new Set(keywords.map(x=>x.trim()).filter(Boolean))].slice(0,16);
        // A replacement of a before/after Scene keeps that source's placement,
        // not the default for independently collected new Scenes.
        newEntry.disable=false;newEntry.position=normalizeSlothInsertionPosition(plan.sourceSnapshot.position);newEntry.outletName='';
        newEntry.constant=false;newEntry.vectorized=true;newEntry.selective=true;
        newEntry.STMB_chatId=plan.sourceChatId;
        newEntry.STMB_sourceRanges=structuredClone(event.segments);
        if (Object.hasOwn(plan.sourceSnapshot,'STMB_collectedRanges')) {
            const coverage=verifiedOwnedRanges(plan.sourceSnapshot);
            newEntry.STMB_collectedRanges=event.segments.flatMap(([a,b])=>coverage
                .filter(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isSafeInteger))
                .map(([c,d])=>[Math.max(a,c),Math.min(b,d)]).filter(([c,d])=>c<=d));
        }
        if(event.segments.length===1){
            newEntry.STMB_start=event.segments[0][0];
            newEntry.STMB_end=event.segments[0][1];
            delete newEntry.STMB_discontiguous;
        }else{
            delete newEntry.STMB_start;delete newEntry.STMB_end;
            newEntry.STMB_discontiguous=true;
        }
        newEntry[SPLIT_FROM]={version:1,sourceUid,
            sourceNumber:plan.sourceNumber,completionOrder:'original',partIndex:index,
            partsTotal:verified.parts.length};
        archived[SPLIT_ARCHIVE].children.push(newEntry.uid);
        writes.push({uid:newEntry.uid,title:newEntry.comment,
            segments:structuredClone(event.segments),before:'',after:newEntry.content});
    }
    const order=readSlothRecallOrder(memory);
    renumberWorkshopScenes(staged,[...order.olderUids,...order.recentUids].flatMap(uid=>uid===sourceUid?writes.map(w=>w.uid):[uid]));
    for(const write of writes)write.title=staged.entries[write.uid].comment;
    const rotated=planNexusSceneRotation(staged,{olderMode,collection:true,previousMemory:memory});
    assert(JSON.stringify(original)===JSON.stringify(memory),
        'Source Memory changed during split staging.');
    return {plan,writes,originalSnapshot:snapshots,
        proposedMemory:rotated.proposedMemory,rotation:rotated.changes,
        retiredUid:sourceUid};
}
