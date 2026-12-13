import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {stageMemoryScenes,stageWholeSlothNexus,describeNexusCollectionEntry} from './nexusCollectionPolicy.js';
import {sceneRecallMode,isSlothRecallScene,readSlothRecallOrder} from './nexusSceneRotation.js';
import {stageWorkshopBulkSceneRecall,stageWorkshopRecallEntries,workshopRecallRows} from './slothWorkshopMaintenance.js';
import {readSlothBookCoverage} from './slothMemoryBoundary.js';
const create=book=>{
    const uid=Math.max(-1,...Object.values(book.entries).map(e=>e.uid))+1;
    return book.entries[uid]={uid};
};
const body=i=>'**Timeline**: Unknown\n\n**Scene**\nScene body '+i+'.\n\n**Result**\nOutcome '+i+'.';
const scene=i=>({title:'Event '+i,content:body(i),keywords:['key '+i],messageIds:[i],segments:[[i,i]],collectedRanges:[[i,i]]});
const collect=(book,ids)=>stageMemoryScenes(book,ids.map(scene),create,{chatId:'chat',olderMode:'vector'}).staged;
test('normal collection honors native World Info mode changes and rotates only automatic choices',()=>{
    const old=collect({entries:{}},[0,1,2,3,4]);
    assert.deepEqual(Object.values(old.entries).map(sceneRecallMode),['vector','vector','constant','constant','constant']);
    // The native editor changes the real flags, not the STMB marker.
    old.entries[0].constant=true;old.entries[0].vectorized=false;
    old.entries[3].constant=false;old.entries[3].vectorized=false;
    old.entries[4].disable=true;
    const before=structuredClone(old),next=collect(old,[5,6]);
    assert.deepEqual(old,before);
    assert.deepEqual(Object.values(next.entries).map(sceneRecallMode),['constant','vector','vector','keyword','disabled','constant','constant']);
    assert.deepEqual(readSlothRecallOrder(next).recentUids,[4,5,6]);
    for(const [id,mode] of [[0,'constant'],[3,'keyword'],[4,'disabled']]){
        assert.equal(next.entries[id].STMB_slothSceneRecallOverride,mode);
        assert.deepEqual(next.entries[id].STMB_sourceRanges,before.entries[id].STMB_sourceRanges);
        assert.equal(next.entries[id].content,before.entries[id].content);
    }
    assert.deepEqual(readSlothBookCoverage(next,['chat']).sort((a,b)=>a[0]-b[0]),Array.from({length:7},(_,i)=>[i,i]));
    next.entries[0].constant=false;next.entries[0].vectorized=true;
    next.entries[4].disable=false;next.entries[4].constant=true;
    const again=collect(next,[7]);
    assert.equal(sceneRecallMode(again.entries[0]),'vector');
    assert.equal(again.entries[0].STMB_slothSceneRecallOverride,'vector');
    assert.equal(sceneRecallMode(again.entries[4]),'constant');
    assert.equal(again.entries[4].STMB_slothSceneRecallOverride,'constant');
});
test('explicit individual and bulk changes persist without changing the default for new memories',()=>{
    const book=collect({entries:{}},[0,1,2,3,4]);
    const bulk=stageWorkshopBulkSceneRecall(book,'keyword').staged;
    assert.equal(bulk.entries[0].STMB_slothSceneRecallOverride,'keyword');
    assert.equal(bulk.entries[1].STMB_slothSceneRecallOverride,'keyword');
    const state={role:'memory',name:'Memory',original:bulk};
    const revised=stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:4,mode:'disabled'},{book:'Memory',uid:2,mode:'constant'}]).states[0].staged;
    const next=collect(revised,[5,6,7,8]);
    assert.equal(sceneRecallMode(next.entries[0]),'keyword');
    assert.equal(sceneRecallMode(next.entries[1]),'keyword');
    assert.equal(sceneRecallMode(next.entries[4]),'disabled');
    assert.equal(sceneRecallMode(next.entries[2]),'constant');
    assert.equal(sceneRecallMode(next.entries[5]),'vector');
    assert.deepEqual([6,7,8].map(uid=>sceneRecallMode(next.entries[uid])),['constant','constant','constant']);
    const replay=collect(next,[4]);
    assert.equal(Object.keys(replay.entries).length,Object.keys(next.entries).length);
    assert.equal(sceneRecallMode(replay.entries[4]),'disabled');
});
test('managed Nexus disabled in World Info is read and updated without changing flags; protected bodies stay out',()=>{
    const nexus={entries:{
        0:{uid:0,comment:'Core Memory',content:'DISABLED_CORE_FACT',disable:true,constant:true,key:['core']},
        1:{uid:1,comment:'Anchor - Gate',content:'DISABLED_ANCHOR_FACT',disable:true,vectorized:true,key:['gate']},
        2:{uid:2,comment:'Anchor - Archive',content:'ARCHIVE_BODY_SECRET',disable:true,STMB_slothLegacyArchive:true},
        3:{uid:3,comment:'PanelAssets',content:'PROTECTED_PANEL_SECRET',position:7},
        4:{uid:4,comment:'Unmanaged disabled',content:'UNMANAGED_SECRET',disable:true},
    }};
    const ai=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
    const start=ai.indexOf('function wholeSlothNexusGuidance('),end=ai.indexOf('/** One generation per source chunk;',start);
    const guidance=vm.runInNewContext(ai.slice(start,end)+'\nwholeSlothNexusGuidance',{describeNexusCollectionEntry});
    const prompt=guidance({nexus,settings:{}});
    assert.match(prompt,/DISABLED_CORE_FACT/);assert.match(prompt,/DISABLED_ANCHOR_FACT/);
    assert.doesNotMatch(prompt,/ARCHIVE_BODY_SECRET|PROTECTED_PANEL_SECRET|UNMANAGED_SECRET/);
    const result=stageWholeSlothNexus(nexus,[{uid:0,content:'Updated core'},{uid:1,content:'Updated anchor'}],create);
    assert.deepEqual(result.staged.entries[0],{...nexus.entries[0],content:'Updated core'});
    assert.deepEqual(result.staged.entries[1],{...nexus.entries[1],content:'Updated anchor'});
    const blocked=stageWholeSlothNexus(nexus,[{uid:2,content:'Do not overwrite'}],create);
    assert.equal(blocked.held[0].reason,'Protected');assert.deepEqual(blocked.staged,nexus);assert.equal(blocked.changes.length,0);
    const state={role:'nexus',name:'Nexus',original:nexus},rows=workshopRecallRows([state],'story');
    assert.ok(rows[0].allowed.includes('constant'));assert.ok(rows[1].allowed.includes('vector'));
    assert.deepEqual(rows[2].allowed,[]);assert.deepEqual(rows[3].allowed,[]);
    const enabled=stageWorkshopRecallEntries([state],'story',[{book:'Nexus',uid:0,mode:'constant'}]).states[0].staged;
    assert.equal(enabled.entries[0].disable,false);
});
test('scene read scope ignores injection but excludes archives and non-scene roles',()=>{
    const entry={uid:1,comment:'001 - Event',content:body(1),disable:true};
    assert.equal(isSlothRecallScene(entry),true);
    for(const field of ['STMB_slothLegacyArchive','STMB_slothSceneMergedInto','STMB_slothSceneSplitArchive','STMB_slothSideNote','STMB_sidePromptHistory']){
        assert.equal(isSlothRecallScene({...entry,[field]:true}),false);
    }
    assert.equal(isSlothRecallScene({...entry,position:7}),false);
});

test('normal collection gives Core and Continuity independent soft role-wide targets and conservative lifecycle rules',()=>{
    const ai=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
    const start=ai.indexOf('function wholeSlothNexusGuidance('),end=ai.indexOf('/** One generation per source chunk;',start);
    const guidance=vm.runInNewContext(ai.slice(start,end)+'\nwholeSlothNexusGuidance',{describeNexusCollectionEntry});
    const nexus={entries:{
        0:{uid:0,comment:'Core Memory',content:'A keeps a promise. A keeps a promise. B knows a secret.',constant:true,key:['core']},
        1:{uid:1,comment:'Current Continuity',content:'## Present Handoff\nAt the gate.\n## Active Conditions\nA has a broken wrist.',constant:true,key:['current']},
        2:{uid:2,comment:'Anchor - Gate',content:'Distinct gate memory.',vectorized:true,key:['gate']},
    }};
    const prompt=guidance({nexus,settings:{}});
    assert.match(prompt,/400–600 English words total across the Core role/);
    assert.match(prompt,/200–350 English words total across the Continuity role/);
    assert.match(prompt,/not a minimum or a hard limit/g);
    assert.match(prompt,/never delete unique information merely because it is old, unmentioned or over a word target/i);
    assert.match(prompt,/do not assume an older Scene contains it/i);
    assert.match(prompt,/replace Present Handoff with one concise paragraph/);
    assert.match(prompt,/not as completed bullets in Current/);
    assert.match(prompt,/mere silence or elapsed time is not resolution/);
    assert.match(prompt,/never rename, split or migrate its UID/);
    assert.match(prompt,/Scene length preset does not control these Nexus targets/);
    assert.match(prompt,/B knows a secret/);
    assert.match(prompt,/A has a broken wrist/);
    const historical=guidance({nexus,settings:{},partialSource:true});
    assert.match(historical,/Do not replace Present Handoff or retire newer live state based on this slice/);
    const first=guidance({nexus:{entries:{}},settings:{},initial:true});
    assert.match(first,/First collection: create only source-supported memories, never empty placeholders/);
    assert.match(first,/400–600 English words/);
    assert.match(first,/200–350 English words/);
    const result=stageWholeSlothNexus(nexus,[
        {uid:0,content:'## Promises\n- A keeps a promise.\n## Knowledge\n- B knows a secret.'},
        {uid:1,content:'## Present Handoff\nAt the clinic.\n## Active Conditions\n- A is awaiting discharge.'}
    ],create);
    assert.deepEqual(result.staged.entries[0],{...nexus.entries[0],content:'## Promises\n- A keeps a promise.\n## Knowledge\n- B knows a secret.'});
    assert.deepEqual(result.staged.entries[1],{...nexus.entries[1],content:'## Present Handoff\nAt the clinic.\n## Active Conditions\n- A is awaiting discharge.'});
    assert.deepEqual(result.staged.entries[2],nexus.entries[2]);
});
