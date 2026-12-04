import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {makeWorkshopRecord,readWorkshopHistory,appendWorkshopHistory,inspectWorkshopRecord,workshopHistoryKey} from './slothWorkshopMaintenance.js';
import {makeSlothRetconUndo,stageSlothRetconUndo,slothRetconUndoKey} from './slothRetconUndo.js';
import {buildSlothRetconCatalog,validateSlothRetcon,stageSlothRetcon} from './slothWorkshopRetcon.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const ref={avatarUrl:'synthetic.png',fileName:'one'},story='synthetic-story';
function fixture(){
    const states=[{role:'nexus',name:'Core',original:{entries:{
        0:{uid:0,comment:'Core Memory',content:'They share a studio. They visited the coast.',constant:true,key:['studio']},
        1:{uid:1,comment:'PanelAssets',position:7,content:'Protected'}
    }}},{role:'memory',name:'Memory',original:{entries:{
        0:{uid:0,comment:'Scene 1 - Coast',content:'**Timeline**\nPast\n**Scene**\nThey visited the coast.\n**Result**\nThey returned home.',key:['coast'],constant:true}
    }}}];
    const c=buildSlothRetconCatalog(states,story,ref);
    const changes=validateSlothRetcon(c,{edits:c.entries.map(e=>({id:e.id,reason:'Revise the destination.',replacements:[{from:'visited the coast',to:'visited the hills'}]}))});
    const staged=stageSlothRetcon(states,c,changes,c.entries.map(e=>e.id));
    const history=makeSlothRetconUndo(states,staged,story,hash);
    const current=states.map(s=>({...s,original:staged.find(b=>b.name===s.name)?.staged||s.original}));
    return {states,staged,history,current};
}
test('one inverse contains only the changed old entries; undo restores exact originals',()=>{
    const {states,history,current}=fixture();
    assert.equal(history.books.length,2);
    assert.ok(history.books.every(b=>b.entries.length===1&&!Object.hasOwn(b,'original')&&!Object.hasOwn(b,'staged')));
    assert.ok(!JSON.stringify(history).includes('Protected'));
    const undone=stageSlothRetconUndo(history,current,story,ref,hash);
    assert.deepEqual(undone.map(s=>s.staged),states.map(s=>s.original));
    assert.equal(slothRetconUndoKey(story),'sloth-retcon-undo:'+story);
});
test('interrupted apply/undo is reversible only from verified before/after states',()=>{
    const {states,history,current}=fixture();
    const partial=[current[0],states[1]];
    const result=stageSlothRetconUndo(history,partial,story,ref,hash);
    assert.equal(result.length,1);assert.equal(result[0].name,'Core');
    assert.deepEqual(result[0].staged,states[0].original);
    assert.deepEqual(stageSlothRetconUndo(history,states,story,ref,hash),[]);
});
test('newer edits, foreign scope, corrupted inverse and removed bindings are rejected',()=>{
    const {history,current}=fixture();
    const later=structuredClone(current);later[0].original.entries[1].content='Later edit';
    assert.throws(()=>stageSlothRetconUndo(history,later,story,ref,hash),/changed after/);
    assert.throws(()=>stageSlothRetconUndo(history,current,'other',ref,hash),/foreign/);
    assert.throws(()=>stageSlothRetconUndo(history,current.slice(0,1),story,ref,hash),/foreign/);
    const corrupt=structuredClone(history);corrupt.books[0].entries[0][2].content='Tampered';
    assert.throws(()=>stageSlothRetconUndo(corrupt,current,story,ref,hash),/baseline/);
});
test('one subsequent revision replaces the previous inverse rather than accumulating snapshots',()=>{
    const {history,current}=fixture();
    const c=buildSlothRetconCatalog(current,story,ref);
    const changes=validateSlothRetcon(c,{edits:[{id:c.entries[0].id,reason:'Change studio',replacements:[{from:'share a studio',to:'share an office'}]}]});
    const staged=stageSlothRetcon(current,c,changes,[changes[0].id]);
    const newest=makeSlothRetconUndo(current,staged,story,hash);
    assert.equal(newest.books.length,1);assert.equal(newest.books[0].entries.length,1);
    assert.ok(newest.books[0].entries[0][2].content.includes('visited the hills'));
    assert.notDeepEqual(newest,history);
});


function runtimeStore(initial=null,{failWrite=false,failRead=false,conflictWrite=false,acceptWithoutUndo=false,books=[]}={}){
    let record=initial,revision=initial?'initial':null,reads=0,writes=0,commits=0,prompts=0,lastPopup='';
    const source=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const code=source.slice(source.indexOf('function workshopEnvelope('),source.indexOf('async function commitWorkshopBooks('));
    const details=source.slice(source.indexOf('function workshopDetails('),source.indexOf('function workshopScopeText('));
    const run=vm.runInNewContext(details+'\n'+code+'\npersistWorkshopChange',{
        makeWorkshopRecord,readWorkshopHistory,appendWorkshopHistory,inspectWorkshopRecord,workshopHistoryKey,
        slothSideStoryKey:()=>story,sha256:hash,stringify:JSON.stringify,Date,
        workshopText:(_k,s)=>s,console:{warn(){}},recoveryLane:async(_key,task)=>task(),
        workshopDialog:body=>body,workshopHeader:title=>title,html:s=>s,t:s=>s,POPUP_RESULT:{AFFIRMATIVE:1},
        showCollectionPopup:async popup=>{prompts++;lastPopup=popup;return acceptWithoutUndo?1:0;},
        getSlothSideDestination:()=>({}),extension_settings:{STMemoryBooks:{}},SLOTH_NPC_RECORDS_ID:'npc',
        loadServerWorld:async name=>books.find(b=>b.name===name).original,
        slothRecoveryStore:{read:async()=>{reads++;if(failRead)throw Error('read failed');return {record,revision};},replace:async(_key,next,expected)=>{
            if(conflictWrite)throw Object.assign(Error('revision conflict'),{code:'STMB_SLOTH_RECOVERY_CONFLICT'});
            if(failWrite)throw Error('write failed');
            assert.equal(expected,revision);record=structuredClone(next);revision='r'+(++writes);return {record,revision};
        }}
    });
    return {run:(states,staged,task=async()=>{})=>run(ref,{nexus:'Core',memory:'Memory'},'retcon',staged,async()=>{commits++;await task();},()=>{}),
        stats:()=>({record,reads,writes,commits,prompts,lastPopup})};
}
test('Workshop inverse is durable before save and marked ready only after commit',async()=>{
    const {states,staged,current}=fixture(),h=runtimeStore();
    await h.run(states,staged,async()=>{
        assert.equal(h.stats().writes,1);
        assert.equal(JSON.parse(h.stats().record.raw).records[0].phase,'prepared');
    });
    assert.equal(h.stats().commits,1);assert.equal(h.stats().writes,2);
    const record=JSON.parse(h.stats().record.raw).records[0];
    assert.equal(record.phase,'ready');
    assert.deepEqual(inspectWorkshopRecord(record,current,hash).states.map(s=>s.staged),states.map(s=>s.original));
});
test('history failure does not write memories; compensation preserves prior history; partial failure preserves inverse',async()=>{
    const {states,staged}=fixture();
    let h=runtimeStore(null,{failWrite:true});
    const cancelled=await h.run(states,staged);assert.equal(cancelled.success,false);assert.equal(h.stats().commits,0);assert.equal(h.stats().prompts,1);
    h=runtimeStore();
    await assert.rejects(h.run(states,staged,async()=>{throw Error('rolled back');}),/rolled back/);
    assert.equal(h.stats().writes,2);assert.equal(JSON.parse(h.stats().record.raw).records.length,0);
    h=runtimeStore();
    await assert.rejects(h.run(states,staged,async()=>{throw Object.assign(Error('partial'),{partialRecovery:true});}),/partial/);
    assert.equal(h.stats().writes,1);assert.equal(JSON.parse(h.stats().record.raw).records[0].phase,'prepared');
});
test('interrupted multi-book Workshop change cannot be overwritten by another apply',async()=>{
    const {states,staged,current}=fixture();
    const record=makeWorkshopRecord(story,'retcon',staged,hash,{id:'pending',at:1});
    const h=runtimeStore({raw:JSON.stringify({version:1,storyKey:story,records:[record]})},{books:[current[0],states[1]]});
    await assert.rejects(h.run([current[0],states[1]],staged),/interrupted Workshop change/);
    assert.equal(h.stats().writes,0);assert.equal(h.stats().commits,0);
});

test('undo storage failure asks once; explicit approval saves once without guaranteed undo',async()=>{
    const {states,staged}=fixture();
    for(const failure of [{failWrite:true},{failRead:true}]){
        const h=runtimeStore(null,{...failure,acceptWithoutUndo:true});
        const result=await h.run(states,staged);
        assert.equal(result.success,true);assert.equal(result.undoRecorded,false);
        assert.equal(h.stats().prompts,1);assert.equal(h.stats().commits,1);
    }
    const h=runtimeStore(null,{conflictWrite:true,acceptWithoutUndo:true});
    await assert.rejects(h.run(states,staged),/revision conflict/);
    assert.equal(h.stats().prompts,0);assert.equal(h.stats().commits,0);
    const failed=runtimeStore(null,{failWrite:true,acceptWithoutUndo:true});
    await assert.rejects(failed.run(states,staged,async()=>{throw Error('real save failed');}),/real save failed/);
    assert.equal(failed.stats().prompts,1);assert.equal(failed.stats().commits,1);
});

test('undo warning explains possible causes in native collapsed details',async()=>{
    const {states,staged}=fixture(),h=runtimeStore(null,{failWrite:true});
    await h.run(states,staged);
    const popup=h.stats().lastPopup;
    assert.match(popup,/<details class="stmb-workshop-more"><summary>Details<\/summary>/);
    assert.match(popup,/temporary server outage/);
    assert.match(popup,/undo-record size limit/);
    assert.match(popup,/invalid format/);
    assert.match(popup,/does not mean the AI response or lorebook content is incorrect/);
    assert.equal(h.stats().commits,0);
});
