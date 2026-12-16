// SPDX-License-Identifier: AGPL-3.0-only
// Workshop edits depend on saved lore, never on the existence or identity of source chats.
import {retainWorkshopSource} from './slothWorkshopCoverage.js';
import {normalizeSlothInsertionPosition} from './nexusCollectionPolicy.js';
import {isProtectedWorkshopScene,isSlothRecallScene,hasWorkshopSceneReference,sceneNumberFromTitle,readSlothRecallOrder,renumberWorkshopScenes,planNexusSceneRotation,normalizeWorkshopSceneBody,workshopSceneTitle} from './nexusSceneRotation.js';
import {hasRecognizedNexusStloSettings} from './nexusStloSettings.js';
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const safeUid=n=>Number.isSafeInteger(n)&&n>=0;
export function storedSceneCatalog(memory){
    assert(memory?.entries&&hasRecognizedNexusStloSettings(memory.stlo),'Invalid Memory book or protected ordering references.');
    const entries=Object.values(memory.entries);
    const seen=new Set();
    for(const e of entries){assert(safeUid(e?.uid)&&!seen.has(e.uid),'Invalid or duplicate Memory UID.');seen.add(e.uid);}
    const order=readSlothRecallOrder(memory,3,{storedOnly:true}),byUid=new Map(entries.map(e=>[e.uid,e]));
    return [...order.olderUids,...order.recentUids].map(uid=>byUid.get(uid))
        .filter(e=>isSlothRecallScene(e)&&!e.disable&&!e.decorators?.length&&!entries.some(other=>other.uid!==e.uid&&hasWorkshopSceneReference(other,e.uid)))
        .map(e=>({uid:e.uid,title:e.comment,number:sceneNumberFromTitle(e.comment),content:e.content}));
}
export function inspectStoredSceneSelection(memory,uids,{split=false}={}){
    assert(Array.isArray(uids)&&uids.every(safeUid)&&new Set(uids).size===uids.length&&(split?uids.length===1:uids.length>=2&&uids.length<=16),'Invalid Scene selection.');
    const catalog=storedSceneCatalog(memory);
    const selected=catalog.filter(e=>uids.includes(e.uid));
    assert(selected.length===uids.length,'Selected Scene is missing, disabled or protected.');
    const sourceEntries=selected.map(e=>structuredClone(Object.values(memory.entries).find(x=>x.uid===e.uid)));
    return {sourceUids:selected.map(e=>e.uid),sourceUid:selected[0].uid,sourceTitle:selected[0].title,sourceContent:selected[0].content,sourceEntries};
}
export function validateStoredMergeCandidates(memory,catalog,raw,onSkipped){
    assert(Array.isArray(raw?.candidates),'Invalid Scene candidates.');
    const allowed=new Set(catalog.map(e=>e.uid)),out=[],seen=new Set();
    let rejected=0,firstError;
    for(const candidate of raw.candidates){
        const uids=Array.isArray(candidate?.uids)?candidate.uids.map(x=>typeof x==='string'&&/^\d+$/.test(x)?Number(x):x):[];
        const invalid=uids.length<2||uids.length>16||new Set(uids).size!==uids.length;
        const unknown=uids.some(uid=>!allowed.has(uid));
        // Never infer membership from prose or substitute a visible Scene number.
        const evidence=Array.isArray(candidate?.evidence)?candidate.evidence.filter(x=>typeof x==='string'):[];
        const conflict=evidence.some(line=>{
            const citation=line.match(/^\s*\[?uid\s*[:#=]?\s*(\d+)\b/i);
            return citation&&!uids.includes(Number(citation[1]));
        });
        if(invalid||unknown||conflict){
            firstError??=conflict?Object.assign(new Error('Evidence cites a different Scene.'),{code:'STMB_SLOTH_WORKSHOP_EVIDENCE'})
                :Error(unknown?'Unknown Scene UID.':'Invalid Scene candidates.');
            rejected++;continue;
        }
        const plan=inspectStoredSceneSelection(memory,uids),key=plan.sourceUids.join(':');
        if(seen.has(key))continue;seen.add(key);
        const displayTitle=typeof candidate.displayTitle==='string'?candidate.displayTitle.trim():'';
        out.push({displayTitle,sourceUids:plan.sourceUids,titles:plan.sourceEntries.map(e=>e.comment),reason:String(candidate.reason??''),evidence,plan});
    }
    if(rejected){
        if(onSkipped)onSkipped(rejected);
        else if(!out.length)throw firstError;
    }
    return out;
}
export function validateStoredSplitDraft(plan,raw){
    assert(Array.isArray(raw?.parts),'Invalid split response.');
    if(!raw.parts.length)return null;
    assert(raw.parts.length>=2&&raw.parts.length<=16,'Split requires two to sixteen completed Scenes.');
    return raw.parts.map((part,i)=>{
        assert(typeof part?.title==='string'&&part.title.trim()&&typeof part.content==='string'&&part.content.trim()&&part.complete!==false,'Incomplete split draft.');
        assert(typeof part.evidence==='string'&&part.evidence.trim().length>=8&&plan.sourceContent.includes(part.evidence.trim()),'Split evidence must quote the saved Scene.');
        return {title:workshopSceneTitle(part.title,'Scene '+(i+1)),content:normalizeWorkshopSceneBody(part.content),keywords:Array.isArray(part.keywords)?part.keywords.filter(x=>typeof x==='string'):[],evidence:part.evidence,reason:String(part.reason??'')};
    });
}
// Only known replaced Workshop entries may be removed, never a user's manually
// disabled entry or a legacy split/merge provenance dependency.
export function listStoredWorkshopArchives(memory){
    const entries=Object.values(memory?.entries||{});
    return entries.filter(e=>e?.STMB_slothWorkshopReplaced===true&&e.disable===true&&safeUid(e.uid)&&
        memory.entries[e.uid]===e&&!isProtectedWorkshopScene(e)&&!e.STMB_slothSceneMergedInto&&
        !e.STMB_slothSceneMerge&&!e.STMB_slothSceneSplitArchive&&!e.STMB_slothSceneSplitFrom&&
        !e.STMB_slothLegacyArchive&&!e.STMB_slothRetconRemoved&&!e.STMB_slothSideNote&&
        !entries.some(other=>other.uid!==e.uid&&(hasWorkshopSceneReference(other,e.uid)||
            other.STMB_slothSceneMergedInto?.targetUid===e.uid||other.STMB_slothSceneSplitFrom?.sourceUid===e.uid||
            other.STMB_slothSceneSplitArchive?.children?.includes(e.uid))))
        .sort((a,b)=>(sceneNumberFromTitle(a.comment)??Infinity)-(sceneNumberFromTitle(b.comment)??Infinity)||a.uid-b.uid);
}
export function stageStoredWorkshopArchiveCleanup(memory,uids){
    assert(Array.isArray(uids)&&uids.length&&new Set(uids).size===uids.length,'Invalid archive selection.');
    const allowed=new Set(listStoredWorkshopArchives(memory).map(e=>e.uid));
    assert(uids.every(uid=>allowed.has(uid)),'An original is still active or protected.');
    const staged=structuredClone(memory);
    for(const uid of uids){retainWorkshopSource(staged,staged.entries[uid]);delete staged.entries[uid];}
    return staged;
}
// New Scenes never pretend to own the old chat's message indices. Originals
// can be kept, or their source metadata moved into a non-injectable ledger.
export function stageStoredSceneEdit(memory,{sourceUids,parts,split=false,createEntry,olderMode='vector',position=0,deleteOriginals=false}={}){
    const plan=inspectStoredSceneSelection(memory,sourceUids,{split});
    assert(typeof createEntry==='function'&&Array.isArray(parts)&&(split?parts.length>=2&&parts.length<=16:parts.length===1),'Invalid Scene edit draft.');
    let staged=structuredClone(memory);const order=readSlothRecallOrder(memory,3,{storedOnly:true}),uids=[...order.olderUids,...order.recentUids];
    const selected=new Set(plan.sourceUids),anchor=plan.sourceUids.at(-1);
    const seen=new Set(Object.values(staged.entries).map(e=>e.uid));
    const max=Math.max(0,...Object.values(staged.entries).map(e=>sceneNumberFromTitle(e.comment)||0));
    assert(Number.isSafeInteger(max+parts.length),"Scene numbering overflow.");
    const writes=[];
    for(const [i,part] of parts.entries()){
        const entry=createEntry(staged);
        assert(safeUid(entry?.uid)&&!seen.has(entry.uid)&&staged.entries[entry.uid]===entry,'Invalid new Scene UID.');
        seen.add(entry.uid);
        entry.comment=String(max+i+1).padStart(3,'0')+' - '+workshopSceneTitle(part.title,plan.sourceTitle);
        entry.content=normalizeWorkshopSceneBody(part.content);
        entry.stmemorybooks=true;entry.STMB_collectedRanges=[];
        const keys=[...(split?[]:plan.sourceEntries.flatMap(e=>Array.isArray(e.key)?e.key:[])),...(Array.isArray(part.keywords)?part.keywords:[])];
        entry.key=[...new Set(keys.filter(k=>typeof k==='string').map(k=>k.trim()).filter(Boolean))].slice(0,64);
        entry.disable=false;entry.constant=false;entry.vectorized=true;entry.selective=true;entry.position=normalizeSlothInsertionPosition(position);entry.outletName='';
        if(olderMode==='keyword'&&!entry.key.length)entry.key=[...new Set(plan.sourceEntries.flatMap(e=>Array.isArray(e.key)?e.key:[]).filter(k=>typeof k==='string'&&k.trim()))].slice(0,16);
        writes.push({uid:entry.uid,title:entry.comment,after:entry.content});
    }
    for(const uid of selected){
        const entry=Object.values(staged.entries).find(e=>e.uid===uid);
        entry.STMB_slothWorkshopReplaced=true;
        entry.disable=true;entry.constant=false;entry.vectorized=false;entry.selective=false;
    }
    if(deleteOriginals)staged=stageStoredWorkshopArchiveCleanup(staged,plan.sourceUids);
    renumberWorkshopScenes(staged,uids.flatMap(uid=>uid===anchor?writes.map(w=>w.uid):selected.has(uid)?[]:[uid]),{storedOnly:true});
    for(const row of writes)row.title=staged.entries[row.uid].comment;
    const rotated=planNexusSceneRotation(staged,{olderMode,collection:true,previousMemory:memory,storedOnly:true});
    return {plan,writes,originalSnapshot:plan.sourceEntries[0],originalSnapshots:plan.sourceEntries,proposedMemory:rotated.proposedMemory,rotation:rotated.changes};
}
