import {storedSceneCatalog,inspectStoredSceneSelection} from './nexusWorkshopSceneEdit.js';
import {collectWorkshopDrafts} from './slothWorkshopBatch.js';
import { renderPromptBlocks } from './promptBlockOrder.js';
import {normalizeWorkshopSceneBody,workshopSceneTitle} from './nexusSceneRotation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildNexusSceneMergeCatalog,validateNexusSceneMergeCandidates} from './nexusSceneMergeProposals.js';
import {workshopSceneBatches,workshopDiscoveryRow,WORKSHOP_DISCOVERY_CHARS,workshopRecallRows,workshopBulkRecallModes,stageWorkshopBulkSceneRecall,stageWorkshopRecallEntries,makeWorkshopRecord,readWorkshopHistory,appendWorkshopHistory,inspectWorkshopRecord} from './slothWorkshopMaintenance.js';
import {planNexusSceneRotation} from './nexusSceneRotation.js';
import {renderWorkshopRecallField} from './slothWorkshopUi.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const inventory=(count,length=6000,chatId='a')=>Array.from({length:count},(_,uid)=>({
    uid,chatId,title:String(uid+1)+' - Incident '+uid,number:uid+1,ranges:[[uid*2,uid*2+1]],
    content:'**Timeline**\nDay '+uid+'\n\n**Scene**\nCause '+uid+' — '+'x'.repeat(Math.floor(length/2))+' MIDDLE-'+uid+' '+'y'.repeat(Math.floor(length/2))+' ending '+uid+'.\n\n**Result**\nResolution '+uid+'.',
}));
test('small merge inventories use full text once per origin, never mix AUs',()=>{
    const rows=[...inventory(6,90),...inventory(2,90,'b').map(row=>({...row,uid:row.uid+6}))];
    const before=structuredClone(rows);
    const plan=workshopSceneBatches(rows,{merge:true});
    assert.equal(plan.count,8);assert.equal(plan.batches.length,2);assert.equal(plan.excerpted,0);
    assert.deepEqual(plan.batches,[rows.slice(0,6),rows.slice(6)]);
    assert.deepEqual(rows,before);
    assert.throws(()=>workshopSceneBatches(rows,{merge:true,maxRequests:1}),/smaller scope/);
    const near=inventory(4,9000);
    assert.equal(workshopSceneBatches(near,{merge:true}).excerpted,0,'no obsolete 24000-character half-budget');
});
test('large merge compares distant Scenes together in one bounded excerpt inventory, never repeats a row',()=>{
    const rows=inventory(36);
    const before=structuredClone(rows);
    const plan=workshopSceneBatches(rows,{merge:true});
    assert.equal(plan.batches.length,1);assert.equal(plan.count,rows.length);assert.equal(plan.excerpted,rows.length);
    const batch=plan.batches[0];
    assert.ok(JSON.stringify(batch).length<=WORKSHOP_DISCOVERY_CHARS);
    assert.deepEqual(batch.map(row=>row.uid),rows.map(row=>row.uid));
    assert.ok(batch.every(row=>row.content.includes('[…]')&&row.content.includes('**Timeline**')&&row.content.includes('**Result**')&&row.content.includes('Resolution '+row.uid)));
    assert.ok(batch.every(row=>row.content.includes('MIDDLE-'+row.uid)));
    assert.ok(batch.every((row,i)=>row.title===rows[i].title&&row.chatId===rows[i].chatId&&JSON.stringify(row.ranges)===JSON.stringify(rows[i].ranges)));
    assert.deepEqual(batch.map((row,i)=>workshopDiscoveryRow(rows[i],row.excerptLimit)),batch);
    assert.deepEqual(rows,before);
});
test('split keeps full bodies for small searches and uses bounded non-overlapping excerpts for large ones',()=>{
    const small=inventory(12,6000);
    const two=workshopSceneBatches(small);
    assert.equal(two.batches.length,2);assert.equal(two.excerpted,0);assert.deepEqual(two.batches.flat(),small);
    const rows=inventory(140,6000);
    const plan=workshopSceneBatches(rows);
    assert.ok(plan.batches.length>=1&&plan.batches.length<=3);
    assert.equal(plan.count,rows.length);assert.ok(plan.excerpted>0);
    assert.deepEqual(plan.batches.flat().map(row=>row.uid),rows.map(row=>row.uid));
    assert.ok(plan.batches.every(batch=>JSON.stringify(batch).length<=WORKSHOP_DISCOVERY_CHARS));
});
test('over-budget merge or split refuses automatic discovery instead of silently reducing scope',()=>{
    assert.throws(()=>workshopSceneBatches(inventory(140),{merge:true}),/smaller scope/);
    assert.throws(()=>workshopSceneBatches(inventory(500)),/smaller scope/);
    const manyOrigins=Array.from({length:4},(_,i)=>inventory(2,90,'chat-'+i).map(r=>({...r,uid:r.uid+i*2}))).flat();
    assert.throws(()=>workshopSceneBatches(manyOrigins,{merge:true,maxRequests:36}),/smaller scope/);
    const skipped=workshopSceneBatches([...inventory(2,90),{uid:10,chatId:'singleton',content:'single'},{uid:11,content:'no origin'}],{merge:true});
    assert.deepEqual(skipped.skipped.sort((a,b)=>a-b),[10,11]);
});
test('excerpt discovery submits bounded text but selects and drafts from full authoritative Scene records',async()=>{
    const rows=inventory(36), memory={entries:Object.fromEntries(rows.map(row=>[row.uid,{
        uid:row.uid,comment:row.title,content:row.content,STMB_chatId:row.chatId,STMB_sourceRanges:row.ranges,
        position:0,disable:false,constant:row.uid>=33,vectorized:row.uid<33,key:[],
    }]))};
    const snapshot=structuredClone(memory);
    const catalog=buildNexusSceneMergeCatalog(memory,['a'],{maxChars:Infinity});
    const batch=workshopSceneBatches(catalog,{merge:true}).batches[0];
    const source=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
    const start=source.indexOf('function workshopReviewLocale('),end=source.indexOf('/**',source.indexOf('export async function composeSlothMergedScene(',start));
    const requests=[];
    const api=vm.runInNewContext(source.slice(start,end).replace(/^export /gm,'')+'\n({suggestSlothSceneMerges,composeSlothMergedScene})',{
        translate:(fallback,key)=>key==='STMemoryBooks_Workshop_ReviewLocale'?'한국어':fallback,
        renderPromptBlocks,buildNexusSceneMergeCatalog,validateNexusSceneMergeCandidates,workshopDiscoveryRow,WORKSHOP_DISCOVERY_CHARS,
        requester:(_profile,_settings,_signal,singleAttempt)=>async(prompt,phase)=>{
            if(phase==='Existing Scene merge candidates'){
                assert.match(prompt,/displayTitle/);
                assert.match(prompt,/English for English memories/);assert.doesNotMatch(prompt,/한국어/);
                assert.doesNotMatch(prompt,/reason in English/);
            }else assert.doesNotMatch(prompt,/displayTitle|natural 한국어/);
            requests.push({prompt,phase,singleAttempt});
            return phase==='Existing Scene merge candidates'?{candidates:[{
                uids:[0,35],reason:'The initial cause in Scene 1 is resolved much later.',evidence:['Scene 1 cause','Scene 36 resolution'],
            }]}:{possible:false};
        },
    });
    const candidates=await api.suggestSlothSceneMerges({memory,chatIds:['a'],selectedUids:batch.map(row=>row.uid),excerptLimit:batch[0].excerptLimit});
    assert.equal(requests.length,1);assert.equal(requests[0].singleAttempt,true);
    const sent=JSON.parse(requests[0].prompt.split('\n\nCatalog:').at(-1).split('Catalog:\n\n').at(-1));
    assert.equal(sent.length,36);assert.ok(JSON.stringify(sent).length<=WORKSHOP_DISCOVERY_CHARS);
    assert.ok(sent.every(row=>row.excerpt===true));
    assert.match(requests[0].prompt,/provisional groups/);
    assert.equal(candidates[0].plan.sourceEntries[0].content,memory.entries[0].content);
    assert.equal(candidates[0].plan.sourceEntries[1].content,memory.entries[35].content);
    assert.equal(await api.composeSlothMergedScene({candidate:candidates[0]}),null);
    assert.equal(requests.length,2);assert.match(requests[1].prompt,/Independently verify the complete original texts/);
    const originals=JSON.parse(requests[1].prompt.split('Complete original Scene texts:\n\n').at(-1));
    assert.equal(originals[0].content,memory.entries[0].content);
    assert.equal(originals[1].content,memory.entries[35].content);
    assert.deepEqual(memory,snapshot);
});
test('discovery notice is wired before the request and in results, with localized warnings',()=>{
    const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const chooser=runtime.slice(runtime.indexOf('async function chooseWorkshopSearchMode'),runtime.indexOf('function workshopBatchRow'));
    assert.match(chooser,/mode\(\)!=='auto'\|\|prepared\|\|loading/);
    assert.match(chooser,/workshopScopeNotice\(result.plan.count,result.total,result.plan.batches.length\)\+workshopExcerptNotice\(result.plan\)/);
    assert.match(chooser,/mode\(\)==='auto'&&!!prepared\?\.plan\?\.batches.length/);
    assert.match(chooser,/finally\{controller.abort\(\);\}/);
    assert.match(runtime,/<\/p>'\+workshopExcerptNotice\(plan\)/);
    assert.match(runtime,/excerptLimit:batch\.find/);
    for(const locale of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const data=JSON.parse(readFileSync(new URL('./locales/'+locale+'.json',import.meta.url),'utf8'));
        assert.ok(data.STMemoryBooks_Workshop_ExcerptNotice?.trim(),locale);
    }
});
test('individual recall modes persist through rotation and explicitly override the recent-three default',()=>{
 const entries=Object.fromEntries(Array.from({length:5},(_,uid)=>[uid,{uid,comment:'Scene '+(uid+1),content:'**Scene**\nA.\n**Result**\nDone.',key:['a'],constant:uid>=2,vectorized:uid<2,selective:true,disable:false}]));
 const state={role:'memory',name:'Memory',original:{entries}};
 const rows=workshopRecallRows([state],'story');
 assert.deepEqual(rows[2].allowed,['constant','keyword','vector','disabled']);
 assert.equal(rows[0].current,'vector');
 const {states}=stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:0,mode:'keyword'}]);
 assert.equal(state.original.entries[0].vectorized,true);
 const rotated=planNexusSceneRotation(states[0].staged,{olderMode:'vector'}).proposedMemory;
 assert.equal(rotated.entries[0].vectorized,false);
 assert.equal(rotated.entries[0].selective,true);
 assert.ok([2,3,4].every(uid=>rotated.entries[uid].constant));
 const recent=stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:3,mode:'keyword'}]).states[0].staged;
 const rerotated=planNexusSceneRotation(recent,{olderMode:'vector',collection:true,previousMemory:recent}).proposedMemory;
 assert.equal(rerotated.entries[3].constant,false);
 assert.equal(rerotated.entries[3].vectorized,false);
 assert.equal(rerotated.entries[3].STMB_slothSceneRecallOverride,'keyword');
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
    assert.deepEqual(rows[0].allowed,['constant','keyword','vector','disabled']);
    assert.equal(rows[0].needsKeywords,true);
    assert.deepEqual(rows[2].allowed,['constant','keyword','vector','disabled']);
    assert.throws(()=>stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:0,mode:'keyword',keywords:', , '}]),/requires at least one explicit keyword/);
    const {states}=stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:0,mode:'keyword',keywords:'red letter, Red Letter, promise'}]);
    assert.deepEqual(states[0].staged.entries[0].key,['red letter','promise']);
    assert.deepEqual(entries[0].key,[]);
    assert.equal(states[0].staged.entries[0].content,entries[0].content);
    assert.equal(planNexusSceneRotation(states[0].staged).proposedMemory.entries[0].vectorized,false);
    const recent=stageWorkshopRecallEntries([state],'story',[{book:'Memory',uid:4,mode:'keyword',keywords:'x'}]).states[0].staged;
    assert.deepEqual(recent.entries[4].key,['x']);
    assert.equal(recent.entries[4].constant,false);
    const protectedBook=structuredClone(state);protectedBook.original.entries[4].position=7;
    assert.throws(()=>stageWorkshopRecallEntries([protectedBook],'story',[{book:'Memory',uid:4,mode:'keyword',keywords:'x'}]),/protected/);
});
test('one icon trigger displays current mode and allows explicit missing-keyword entry',()=>{
    const field=renderWorkshopRecallField('entry-0','Long memory',['preserve','keyword','vector'],x=>x,x=>x,{iconOnly:true,currentMode:'vector',needsKeywords:true});
    assert.match(field,/data-current-mode="vector"/);
    assert.match(field,/data-workshop-target-icon><span[^>]*data-mode="vector"/);
    assert.match(field,/data-workshop-recall-choice="keyword"/);
    assert.match(field,/data-workshop-recall-keywords="entry-0"/);
    assert.match(field,/class="stmb-workshop-keywords" hidden/);
});

test('combined Scene draft accepts readable text without a separate title or causal explanation, with one request',async()=>{
    const code=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
    const a=code.indexOf('export async function composeSlothMergedScene('),b=code.indexOf('/**',a+1);let calls=0;
    const compose=vm.runInNewContext(code.slice(a,b).replace('export async','async')+'\ncomposeSlothMergedScene',{
        renderPromptBlocks,normalizeWorkshopSceneBody,workshopSceneTitle,requester:(_p,_s,_signal,singleAttempt)=>async()=>{
            assert.equal(singleAttempt,true);calls++;return {scene:'The dispute ended.'};
        }
    });
    const result=await compose({candidate:{plan:{sourceEntries:[{uid:1,comment:'001 - Earlier',content:'Earlier scene.'},{uid:2,comment:'002 - Later',content:'Later scene.'}],sourceRanges:[[0,1]]},evidence:[]}});
    assert.equal(result.title,'Later');assert.match(result.content,/The dispute ended\./);assert.equal(calls,1);
});

test('bulk recall preserves keywordless and unrelated malformed or protected Scenes',()=>{
    const rows=inventory(5,100);
    const original={entries:Object.fromEntries(rows.map((row,i)=>[i,{uid:i,comment:row.title,content:row.content,
        constant:i>=2,vectorized:i<2,selective:true,key:i===1?[]:['key '+i],position:0}]))};
    original.entries[1].STMB_slothSceneRecallOverride='vector';
    original.entries[7]={uid:7,comment:'Not numbered',content:'Old record.',constant:true};
    original.entries[8]={uid:8,comment:'999 - protected',content:rows[0].content,position:7,outletName:'special',group:'unrelated',constant:true};
    const snapshot=structuredClone(original);
    const selectable=workshopRecallRows([{role:'memory',name:'Memory',original}],'story');
    assert.ok(selectable.find(r=>r.uid===0).allowed.includes('keyword'));
    assert.equal(selectable.find(r=>r.uid===7).allowed.length,0);
    assert.equal(selectable.find(r=>r.uid===8).allowed.length,0);
    const result=stageWorkshopBulkSceneRecall(original,'keyword');
    assert.deepEqual(result.skipped,[1]);
    assert.equal(result.staged.entries[0].vectorized,false);
    for(const uid of [1,7,8])assert.deepEqual(result.staged.entries[uid],snapshot.entries[uid]);
    assert.deepEqual(original,snapshot);
});


test('role-wide current recall indicators reflect real flags, including mixed and disabled modes, without defaults or writes',()=>{
    const memory={entries:Object.fromEntries(inventory(8,30).map(({uid,title,content})=>[uid,{uid,comment:title,content,
        constant:uid===0||uid>=5,vectorized:uid===1,selective:true,disable:uid===3,key:['memory']}]))};
    memory.entries[4].STMB_slothLegacyArchive=true;
    // Excluded protected records and the latest three must not contaminate
    // the older-Scene summary.
    memory.entries[8]={...memory.entries[5],uid:8,comment:'999 - Protected',position:7,disable:true};
    const nexus={entries:{
        0:{uid:0,comment:'Core Memory',content:'Core',constant:true},
        1:{uid:1,comment:'Current Continuity',content:'Continuity',vectorized:true},
        2:{uid:2,comment:'Anchor - A',content:'A',constant:false,vectorized:false},
        3:{uid:3,comment:'Anchor - B',content:'B',vectorized:true},
        4:{uid:4,comment:'Anchor - C',content:'C',disable:true},
        5:{uid:5,comment:'Anchor - D',content:'D',constant:true},
        6:{uid:6,comment:'Core Memory',content:'Archive',disable:true,STMB_slothLegacyArchive:true},
    }};
    const npc={extensions:{stmbSlothNpcBook:{version:1,storyKey:'story'}},entries:{
        1:{uid:1,comment:'NPC - Person',content:'NPC record',vectorized:true,
            STMB_slothNpcRecord:{version:1,storyKey:'story',name:'Person',aliases:[]}},
        2:{uid:2,comment:'NPC - Foreign',content:'Foreign record',disable:true,
            STMB_slothNpcRecord:{version:1,storyKey:'different',name:'Foreign',aliases:[]}},
    }};
    const states=[{role:'memory',name:'Memory',original:memory},{role:'nexus',name:'Nexus',original:nexus},{role:'npc',name:'NPC',original:npc}];
    const before=structuredClone(states);
    const summary=workshopBulkRecallModes(workshopRecallRows(states,'story'));
    assert.deepEqual(summary,{core:['constant'],continuity:['vector'],lt:['constant','keyword','vector','disabled'],
        npc:[],older:['constant','keyword','vector','disabled'],npcBook:['vector']});
    assert.deepEqual(states,before);
    assert.deepEqual(workshopBulkRecallModes([]),{core:[],continuity:[],lt:[],npc:[],older:[],npcBook:[]});
});

test('manual merge submits one ordered full selection for drafting without discovery or a causal veto',async()=>{
    const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');
    const ai=source('./nexusCollectionAI.js'),runtime=source('./nexusCollectorRuntime.js');
    const entries=inventory(6,90).map(({uid,title,content})=>({uid,comment:title,content,key:['cue'],stmemorybooks:true,constant:uid>=3,disable:false,position:0}));
    const memory={entries},before=structuredClone(memory),requests=[];
    const start=ai.indexOf('export async function composeSlothMergedScene(');
    const composeSlothMergedScene=vm.runInNewContext(ai.slice(start,ai.indexOf('/**',start)).replace('export async','async')+'\ncomposeSlothMergedScene',{
        renderPromptBlocks,normalizeWorkshopSceneBody,workshopSceneTitle,
        requester:(_p,_s,_signal,singleAttempt)=>async(prompt,phase)=>{
            assert.equal(singleAttempt,true);
            requests.push({prompt,phase});
            return {title:'Two days',content:'The letter arrived. Separately, a storm began.'};
        },
    });
    const begin=runtime.indexOf('export async function runNexusSceneMerge(');
    const code=runtime.slice(begin,runtime.indexOf('async function chooseWorkshopSplitCandidates(',begin));
    const noop=()=>{};
    let reviewed=false;
    const run=vm.runInNewContext(code.replace('export async','async')+'\nrunNexusSceneMerge',{
        structuredClone,collectorBusy:false,createSlothWorkshopTranslationCache:()=>new Map(),
        extension_settings:{STMemoryBooks:{}},getCurrentStmbChatRef:()=>({type:'character',fileName:'test'}),
        getStmbChatKey:()=>1,getNexusRoleResolutionForChatRef:name=>({name,state:'ready'}),
        collectionProfile:()=>({}),t:s=>s,workshopText:(_k,s)=>s,assertSlothBookRoles:noop,setSlothCollectionProgress:noop,
        loadServerWorld:()=>memory,storedSceneCatalog,inspectStoredSceneSelection,readSlothWorkshopScenes:()=>({total:6}),
        chooseWorkshopSearchMode:()=>({mode:'manual'}),chooseWorkshopScenes:rows=>[rows[5],rows[0],rows[2]],
        assertReviewedCache:noop,canonicalSlothWriteSnapshot:JSON.stringify,composeSlothMergedScene,
        runWorkshopDraftBatch:(rows,options,generate)=>collectWorkshopDrafts(rows,{generate:row=>generate(row)}),
        reviewWorkshopBatch:({results,keys})=>{
            assert.equal(results.length,1);
            assert.deepEqual(Array.from(keys(results[0].row)),[0,2,5]);
            assert.equal(results[0].draft.title,'Two days');
            reviewed=true;
            return null;
        },
    });
    assert.equal((await run()).reason,'save-cancelled');
    assert.ok(reviewed);
    assert.deepEqual(memory,before);
    assert.equal(requests.length,1);
    const [{prompt,phase}]=requests;
    assert.equal(phase,'Combined Scene draft');
    assert.doesNotMatch(prompt,/possible|evidence citations|causal incident|proposed causal reason/i);
    assert.match(prompt,/even unrelated events/);
    assert.deepEqual(JSON.parse(prompt.split('Complete original Scene texts:').at(-1)),
        [0,2,5].map(uid=>({uid,title:entries[uid].comment,content:entries[uid].content,keywords:entries[uid].key})));
});
