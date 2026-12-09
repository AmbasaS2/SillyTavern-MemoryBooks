import test from 'node:test';
import assert from 'node:assert/strict';
import {collectWithAdaptiveSource} from './slothAdaptiveCollection.js';
import {stageWholeSlothNexus,slothSourceRanges} from './nexusCollectionPolicy.js';
const msg=(n)=>Array.from({length:n},(_,id)=>({id,mes:'message '+id}));
const blocked=()=>Object.assign(Error('capacity'),{code:'STMB_SLOTH_INPUT_BUDGET',slothCollectionPhase:'Single collection',budget:{input:90000,output:20000,reserve:10000,limit:100000}});
const scene=(ids)=>({messageIds:ids,segments:slothSourceRanges(ids),collectedRanges:slothSourceRanges(ids),start:ids[0],end:ids.at(-1)});
const result=(ids,extras={})=>({scenes:ids.length?[scene(ids)]:[],edits:[],plan:{deferred:[]},inputTokens:2000,inputTokensExact:true,...extras});
const empty={nexus:{entries:{}},memory:{entries:{}}};
const advance=(state,r)=>{
 const create=book=>{let uid=0;while(book.entries[uid])uid++;return book.entries[uid]={uid};};
 const x=stageWholeSlothNexus(state.nexus,r.edits,create);
 return {state:{nexus:x.staged,memory:state.memory},changes:x.changes};
};
test('small input keeps one normal request and original result',async()=>{
 const rows=msg(8),value=result(rows.map(m=>m.id));let n=0;
 const r=await collectWithAdaptiveSource({messages:rows,initial:true,initialState:empty,run:async()=>{n++;return value;},advance:()=>assert.fail('no temporary staging')});
 assert.equal(n,1);assert.equal(r,value);
});
test('800 messages are automatically partitioned; original source and Nexus stay intact until approval',async()=>{
 const rows=msg(800),calls=[],paid=[],original=structuredClone(empty);
 const r=await collectWithAdaptiveSource({messages:rows,initial:true,partialSource:false,initialState:original,advance,
 run:async(window,state,opts)=>{
  calls.push(window.length);
  if(window.length>140)throw blocked();
  paid.push({ids:window.map(m=>m.id),opts,previous:state.nexus.entries[0]?.content});
  const ids=window.map(m=>m.id);
  return result(ids,{edits:state.nexus.entries[0]?[{uid:0,content:'Through '+ids.at(-1)}]:[{action:'create',kind:'core',title:'Core Memory',content:'Through '+ids.at(-1)}]});
 }});
 assert.equal(calls[0],800);assert.ok(paid.length>1);
 assert.deepEqual(paid.flatMap(p=>p.ids),rows.map(m=>m.id));assert.equal(paid[0].opts.initial,true);
 assert.equal(paid[0].opts.partialSource,true);assert.equal(paid.at(-1).opts.partialSource,false);
 assert.ok(paid.slice(1).every(p=>p.previous&&p.opts.splitContinuation));
 assert.deepEqual(original,empty);assert.equal(r.preparedNexus.changes.length,1);
 assert.equal(r.preparedNexus.changes[0].action,'create');assert.equal(r.preparedNexus.staged.entries[0].content,'Through 799');
 assert.deepEqual(r.pendingRanges,[]);assert.equal(r.inputTokens,paid.length*2000);
});
test('unfinished boundary source is carried into the next window, and final open source stays pending',async()=>{
 const rows=msg(10);let paid=0;const windows=[];
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async(window)=>{
  if(window.length>6)throw blocked();
  const ids=window.map(m=>m.id);windows.push(ids);
  if(paid++===0){const open=ids.at(-1);return result(ids.slice(0,-1),{plan:{deferred:[{messageIds:[open]}]}});}
  if(ids.at(-1)===9)return result(ids.slice(0,-1),{plan:{deferred:[{messageIds:[9]}]}});
  return result(ids);
 }});
 assert.equal(windows[1][0],windows[0].at(-1));
 assert.deepEqual(r.pendingRanges,[[9,9]]);
 assert.deepEqual(r.scenes.flatMap(s=>s.messageIds).sort((a,b)=>a-b),rows.slice(0,-1).map(m=>m.id));
});
test('paid errors or review capacity errors do not retry collection; single unsplittable source fails without staging',async()=>{
 for(const error of [Error('provider error'),Object.assign(blocked(),{slothCollectionPhase:'Summary review'})]){
  let count=0;await assert.rejects(collectWithAdaptiveSource({messages:msg(800),initialState:empty,advance,run:async()=>{count++;throw error;}}),e=>e===error);
  assert.equal(count,1);
 }
 let staged=0;await assert.rejects(collectWithAdaptiveSource({messages:msg(5),initialState:empty,advance:()=>staged++,run:async()=>{throw blocked();}}),{code:'STMB_SLOTH_INPUT_BUDGET'});assert.equal(staged,0);
});
test('cancel during partition never advances the draft',async()=>{
 const controller=new AbortController();let n=0;
 await assert.rejects(collectWithAdaptiveSource({messages:msg(20),initialState:empty,signal:controller.signal,advance:()=>assert.fail('cancelled stage'),
 run:async()=>{if(n++===0)throw blocked();controller.abort();return result([0]);}}),{name:'AbortError'});
});
