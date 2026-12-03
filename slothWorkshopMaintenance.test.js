import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {workshopSceneBatches,workshopRecallRows,stageWorkshopRecallEntries,makeWorkshopRecord,readWorkshopHistory,appendWorkshopHistory,inspectWorkshopRecord} from './slothWorkshopMaintenance.js';
import {planNexusSceneRotation} from './nexusSceneRotation.js';
import {renderWorkshopRecallField} from './slothWorkshopUi.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
test('bounded discovery covers same-chat block pairs, never mixes AU origins',()=>{
 const rows=Array.from({length:8},(_,uid)=>({uid,chatId:uid<6?'a':'b',content:'x'.repeat(90)}));
 const plan=workshopSceneBatches(rows,{merge:true,maxChars:320,maxRequests:40});
 assert.equal(plan.count,8);
 assert.ok(plan.batches.every(batch=>new Set(batch.map(r=>r.chatId)).size===1&&JSON.stringify(batch).length<=320));
 for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)assert.ok(plan.batches.some(batch=>batch.some(r=>r.uid===i)&&batch.some(r=>r.uid===j)));
 assert.throws(()=>workshopSceneBatches(rows,{merge:true,maxChars:320,maxRequests:1}),/smaller scope/);
});
test('individual recall modes persist through rotation without changing latest three or outlets',()=>{
 const entries=Object.fromEntries(Array.from({length:5},(_,uid)=>[uid,{uid,comment:'Scene '+(uid+1),content:'**Scene**\nA.\n**Result**\nDone.',key:['a'],constant:uid>=2,vectorized:uid<2,selective:true,disable:false}]));
 const state={role:'memory',name:'Memory',original:{entries}};
 const rows=workshopRecallRows([state],'story');
 assert.deepEqual(rows[2].allowed,[]);
 assert.equal(rows[0].current,'vector');
 const {states}=stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:0,mode:'keyword'}]);
 assert.equal(state.original.entries[0].vectorized,true);
 const rotated=planNexusSceneRotation(states[0].staged,{olderMode:'vector'}).proposedMemory;
 assert.equal(rotated.entries[0].vectorized,false);
 assert.equal(rotated.entries[0].selective,true);
 assert.ok([2,3,4].every(uid=>rotated.entries[uid].constant));
 assert.throws(()=>stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:3,mode:'keyword'}]),/protected/);
});
test('icon-only selector uses existing blue/green circles and chain, with accessible text',()=>{
 const field=renderWorkshopRecallField('entry','Scene 1',['preserve','keyword','vector'],x=>x,x=>x,{iconOnly:true,currentMode:'vector'});
 assert.match(field,/data-mode="vector"[^>]*title="Vector"/);
 assert.match(field,/data-mode="keyword"[^>]*title="Keywords"/);
 assert.match(field,/fa-solid fa-link/);
 assert.match(field,/fa-solid fa-circle/);
 assert.doesNotMatch(field,/<span>Keywords<\/span>|<span>Vector<\/span>/);
});
test('bounded journal restores an added, changed and removed entry and refuses newer writes',()=>{
 const original={entries:{0:{uid:0,content:'old'},1:{uid:1,content:'removed'}},meta:1};
 const staged={entries:{0:{uid:0,content:'new'},2:{uid:2,content:'added'}},meta:2};
 const record=makeWorkshopRecord('story','split',[{name:'Memory',original,staged}],hash,{id:'r1',at:1});
 record.phase='ready';
 const history=appendWorkshopHistory(readWorkshopHistory(null,'story'),record);
 assert.equal(readWorkshopHistory(JSON.stringify(history),'story').records.length,1);
 const result=inspectWorkshopRecord(record,[{name:'Memory',original:staged}],hash);
 assert.equal(result.status,'ready');assert.deepEqual(result.states[0].staged,original);
 const edited=structuredClone(staged);edited.entries[0].content='newer';
 assert.equal(inspectWorkshopRecord(record,[{name:'Memory',original:edited}],hash).status,'blocked');
 assert.equal(inspectWorkshopRecord(record,[{name:'Memory',original}],hash).status,'restored');
});

test('keywordless older vector Scene can switch only with explicit keywords and keeps original content',()=>{
    const entries=Object.fromEntries(Array.from({length:5},(_,uid)=>[uid,{uid,comment:'Scene '+(uid+1),content:'**Scene**\nA.\n**Result**\nDone.',key:[],constant:uid>=2,vectorized:uid<2,selective:true,disable:false}]));
    const state={role:'memory',name:'Memory',original:{entries}};
    const rows=workshopRecallRows([state],'story');
    assert.deepEqual(rows[0].allowed,['keyword','vector']);
    assert.equal(rows[0].needsKeywords,true);
    assert.deepEqual(rows[2].allowed,[]);
    assert.throws(()=>stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:0,mode:'keyword',keywords:', , '}]),/requires at least one explicit keyword/);
    const {states}=stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:0,mode:'keyword',keywords:'red letter, Red Letter, promise'}]);
    assert.deepEqual(states[0].staged.entries[0].key,['red letter','promise']);
    assert.deepEqual(entries[0].key,[]);
    assert.equal(states[0].staged.entries[0].content,entries[0].content);
    assert.equal(planNexusSceneRotation(states[0].staged).proposedMemory.entries[0].vectorized,false);
    assert.throws(()=>stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:4,mode:'keyword',keywords:'x'}]),/protected/);
});
test('one icon trigger displays current mode and allows explicit missing-keyword entry',()=>{
    const field=renderWorkshopRecallField('entry-0','Long memory',['preserve','keyword','vector'],x=>x,x=>x,{iconOnly:true,currentMode:'vector',needsKeywords:true});
    assert.match(field,/data-current-mode="vector"/);
    assert.match(field,/data-workshop-target-icon><span[^>]*data-mode="vector"/);
    assert.match(field,/data-workshop-recall-choice="keyword"/);
    assert.match(field,/data-workshop-recall-keywords="entry-0"/);
    assert.match(field,/class="stmb-workshop-keywords" hidden/);
});
