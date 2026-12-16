import test from 'node:test';
import assert from 'node:assert/strict';
import {collectWithAdaptiveSource,reviewSlothDraftGroups,isSlothProviderContextRejection,SLOTH_SOURCE_WINDOW_MESSAGES} from './slothAdaptiveCollection.js';
import {stageWholeSlothNexus,slothSourceRanges} from './nexusCollectionPolicy.js';
import {prepareWholeSlothScenes} from './slothSingleRecovery.js';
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
test('split collection carries shared source to the next window without retracting completed coverage',async()=>{
 const calls=[];
 const r=await collectWithAdaptiveSource({messages:msg(52),initialState:empty,advance,
 run:async rows=>{
  const ids=rows.map(m=>m.id);calls.push(ids);
  const events=[{title:'Incident '+calls.length,complete:true,segments:[[ids[0],ids.at(-1)]],
   timeline:'Unknown',scene:'A letter arrived.',result:'The letter was received.'}];
  if(calls.length===1)events.push({complete:false,segments:[[ids.at(-1),ids.at(-1)]]});
  return {...prepareWholeSlothScenes({events},ids),edits:[]};
 }});
 assert.equal(calls.length,2);
 const shared=calls[0].at(-1);
 assert.equal(calls[1][0],shared);
 assert.deepEqual(r.scenes.map(s=>s.segments),[[[0,shared]],[[shared,51]]]);
 assert.deepEqual(r.scenes.map(s=>s.collectedRanges),[[[0,shared]],[[shared,51]]]);
 assert.deepEqual(r.openRanges,[]);
 assert.deepEqual(r.pendingRanges,[]);
});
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
 assert.ok(calls[0]<=SLOTH_SOURCE_WINDOW_MESSAGES);assert.ok(paid.length>1);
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

test('860 messages use proactive quality windows even with a very large context',async()=>{
 const rows=msg(860),windows=[];
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async window=>{
   assert.ok(window.length<=50);windows.push(window.map(m=>m.id));return result(window.map(m=>m.id));
 }});
 assert.equal(windows.length,18);assert.deepEqual(windows.flat(),rows.map(m=>m.id));assert.deepEqual(r.pendingRanges,[]);
});
test('long Korean source does not split solely on byte size when context fits',async()=>{
 const rows=msg(30).map(m=>({...m,mes:'긴 메시지 '.repeat(300)})),sizes=[];
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async window=>{
   sizes.push(window.length);return result(window.map(m=>m.id));
 }});
 assert.deepEqual(sizes,[30]);assert.deepEqual(r.scenes.flatMap(s=>s.messageIds),rows.map(m=>m.id));
});
test('long source still splits when its actual request exceeds context capacity',async()=>{
 const rows=msg(30).map(m=>({...m,mes:'긴 메시지 '.repeat(300)})),attempts=[],paid=[];
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async window=>{
   attempts.push(window.length);
   if(window.length>10)throw blocked();
   const ids=window.map(m=>m.id);paid.push(...ids);return result(ids);
 }});
 assert.equal(attempts[0],30);assert.deepEqual(paid,rows.map(m=>m.id));assert.deepEqual(r.pendingRanges,[]);
});
test('provider context refusals stop both collection and review after one request',async()=>{
 const refusal=phase=>Object.assign(Error('context rejected'),{code:'STMB_SLOTH_PROVIDER_CONTEXT',slothCollectionPhase:phase});
 let calls=0;
 const rows=msg(10);
 await assert.rejects(collectWithAdaptiveSource({messages:rows,initialState:empty,advance:()=>assert.fail('staged'),
   run:async()=>{calls++;throw refusal('Single collection');}}),{code:'STMB_SLOTH_PROVIDER_CONTEXT'});
 assert.equal(calls,1);
 await assert.rejects(reviewSlothDraftGroups([scene([0]),scene([1])],rows,async()=>{
   calls++;throw refusal('Summary review');
 }),{code:'STMB_SLOTH_PROVIDER_CONTEXT'});
 assert.equal(calls,2);
});
test('provider context recognition excludes paid truncation, auth, throttling and generic errors',()=>{
 const http=(status,body)=>Object.assign(Error('request failed'),{code:'STMB_PROVIDER_REQUEST_FAILED',status,providerBody:body});
 assert.equal(isSlothProviderContextRejection(http(400,'{"error":{"code":"context_length_exceeded"}}')),true);
 assert.equal(isSlothProviderContextRejection(http(400,'maximum context length exceeded')),true);
 assert.equal(isSlothProviderContextRejection(http(429,'maximum context length exceeded')),false);
 assert.equal(isSlothProviderContextRejection(http(500,'maximum context length exceeded')),false);
 assert.equal(isSlothProviderContextRejection(http(400,'invalid api key')),false);
 const service=message=>Object.assign(Error(message),{code:'STMB_PROVIDER_REQUEST_FAILED'});
 assert.equal(isSlothProviderContextRejection(service('maximum context length exceeded')),true);
 assert.equal(isSlothProviderContextRejection(service('maximum context length is 8192 tokens')),true);
 assert.equal(isSlothProviderContextRejection(service('Response not OK')),false);
 assert.equal(isSlothProviderContextRejection(Error('maximum context length exceeded')),false);
 assert.equal(isSlothProviderContextRejection(Object.assign(Error('context length exceeded'),{code:'STMB_SLOTH_OUTPUT_TRUNCATED'})),false);
});
test('unclassified isolated turn remains pending and is distinct from open incident',async()=>{
 const rows=msg(860);
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async window=>{
   const ids=window.map(m=>m.id);
   return result(ids.filter(id=>id!==45&&id!==859),{plan:{deferred:ids.includes(859)?[{messageIds:[859]}]:[]}});
 }});
 assert.deepEqual(r.unclassifiedRanges,[[45,45]]);
 assert.deepEqual(r.pendingRanges,[[45,45],[859,859]]);
});
test('summary review splits only its drafts and uses assigned original messages',async()=>{
 const rows=msg(8),scenes=[{...scene([0,1]),id:'a'},{...scene([4,5]),id:'b'},{...scene([6,7]),id:'c'}],calls=[];
 const review=await reviewSlothDraftGroups(scenes,rows,async (group,source)=>{
  if(group.length>1)throw Object.assign(blocked(),{slothCollectionPhase:'Summary review'});
  calls.push(source.map(m=>m.id));return {repairs:group.map(s=>({id:s.id}))};
 });
 assert.deepEqual(calls,[[0,1],[4,5],[6,7]]);
 assert.deepEqual(review.repairs.map(r=>r.id),['a','b','c']);
});

test('a full open window stays pending without losing original source',async()=>{
 const rows=msg(100),calls=[];
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async window=>{
   const ids=window.map(m=>m.id);calls.push(ids);assert.ok(ids.length<=50);
   if(calls.length===1)return result([],{plan:{deferred:[{messageIds:ids}]}});
   return result(ids);
 }});
 assert.deepEqual(calls,[rows.slice(0,50).map(m=>m.id),rows.slice(50).map(m=>m.id)]);
 assert.deepEqual(r.pendingRanges,[[0,49]]);
 assert.deepEqual(r.unclassifiedRanges,[]);
 assert.deepEqual(r.scenes.flatMap(s=>s.messageIds),rows.slice(50).map(m=>m.id));
});
test('balanced source windows replan around carried open messages',async()=>{
 const rows=msg(60),calls=[];
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async window=>{
   const ids=window.map(m=>m.id);calls.push(ids);assert.ok(ids.length<=50);
   if(calls.length===1)return result(ids.slice(0,-5),{plan:{deferred:[{messageIds:ids.slice(-5)}]}});
   return result(ids);
 }});
 assert.deepEqual(calls,[rows.slice(0,30).map(m=>m.id),rows.slice(25).map(m=>m.id)]);
 assert.deepEqual(r.pendingRanges,[]);
 assert.deepEqual(r.scenes.flatMap(s=>s.messageIds),rows.map(m=>m.id));
});
test('50 messages fit in a single request; 51 are partitioned even without context pressure',async()=>{
 for(const count of [50,51,60,80,110]){
  const rows=msg(count),calls=[];
  await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async window=>{
   const ids=window.map(m=>m.id);calls.push(ids);return result(ids);
  }});
  assert.deepEqual(calls.map(ids=>ids.length),({50:[50],51:[26,25],60:[30,30],80:[40,40],110:[37,37,36]})[count]);
  assert.deepEqual(calls.flat(),rows.map(m=>m.id));
 }
});

const weighted=(weights)=>weights.map((w,id)=>({id,mes:String(w)}));
const countWeights=text=>text.split('\n').reduce((sum,value)=>sum+Number(value),0);
test('60,000 raw input tokens and 50 messages are independent limits',async()=>{
 for(const [weights,expected] of [
  [Array(30).fill(2000),[30]],
  [Array(31).fill(2000),[16,15]],
  [Array(40).fill(2000),[20,20]],
  [Array(50).fill(2000),[25,25]],
  [Array(50).fill(1000),[50]],
  [Array(51).fill(1000),[26,25]],
  [Array(110).fill(2000),[27,28,28,27]],
  [[59000,1001,59000],[1,1,1]]
 ]){
  const rows=weighted(weights),calls=[];
  await collectWithAdaptiveSource({messages:rows,countSourceTokens:countWeights,initialState:empty,advance,run:async window=>{
   calls.push(window.map(m=>m.id));
   assert.ok(countWeights(window.map(m=>m.mes).join('\n'))<=60000);
   return result(window.map(m=>m.id));
  }});
  assert.deepEqual(calls.map(c=>c.length),expected);
  assert.deepEqual(calls.flat(),rows.map(m=>m.id));
 }
});
test('raw token budget includes carried messages',async()=>{
 const rows=weighted(Array(8).fill(15000)),calls=[];
 const r=await collectWithAdaptiveSource({messages:rows,countSourceTokens:countWeights,initialState:empty,advance,run:async window=>{
   const ids=window.map(m=>m.id);calls.push(ids);
   assert.ok(countWeights(window.map(m=>m.mes).join('\n'))<=60000);
   if(calls.length===1)return result(ids.slice(0,-1),{plan:{deferred:[{messageIds:[ids.at(-1)]}]}});
   return result(ids);
 }});
 assert.deepEqual(calls,[[0,1,2,3],[3,4,5],[6,7]]);assert.deepEqual(r.pendingRanges,[]);
});
test('an oversized carried incident stays pending; an indivisible long message stays intact',async()=>{
 const rows=weighted([61000,59000,1000,1500]),calls=[];
 const r=await collectWithAdaptiveSource({messages:rows,countSourceTokens:countWeights,initialState:empty,advance,run:async window=>{
   const ids=window.map(m=>m.id);calls.push(ids);
   if(calls.length===1)return result([],{plan:{deferred:[{messageIds:ids}]}});
   return result(ids);
 }});
 assert.deepEqual(calls,[[0],[1],[2,3]]);assert.deepEqual(r.pendingRanges,[[0,0]]);
});
test('normal balanced message windows require one source count each; failed tokenizer uses token estimate',async()=>{
 let counts=0;const calls=[];
 await collectWithAdaptiveSource({messages:msg(101),countSourceTokens:async()=>{counts++;return 1000;},initialState:empty,advance,run:async window=>{
  calls.push(window.length);return result(window.map(m=>m.id));
 }});
 assert.equal(counts,3);assert.deepEqual(calls,[34,34,33]);
 const rows=msg(31).map(m=>({...m,mes:'가'.repeat(2000)})),fallback=[];
 await collectWithAdaptiveSource({messages:rows,countSourceTokens:async()=>{throw Error('tokenizer unavailable');},initialState:empty,advance,run:async window=>{
  fallback.push(window.length);return result(window.map(m=>m.id));
 }});
 assert.deepEqual(fallback,[16,15]);
});

test('uneven message sizes balance token pressure without exceeding either ceiling or adding requests',async()=>{
 const rows=weighted([20000,20000,20000,...Array(30).fill(1000)]),calls=[];
 const r=await collectWithAdaptiveSource({messages:rows,countSourceTokens:countWeights,initialState:empty,advance,run:async window=>{
   calls.push(window.map(m=>m.id));assert.ok(window.length<=50);
   assert.ok(countWeights(window.map(m=>m.mes).join('\n'))<=60000);
   return result(window.map(m=>m.id));
 }});
 assert.deepEqual(calls.map(ids=>countWeights(ids.map(id=>rows[id].mes).join('\n'))),[40000,50000]);
 assert.deepEqual(calls.flat(),rows.map(m=>m.id));assert.deepEqual(r.pendingRanges,[]);
});
test('provider refusal on a later window leaves earlier work staged but never resends a request',async()=>{
 const attempts=[],staged=[];
 await assert.rejects(collectWithAdaptiveSource({messages:msg(60),initialState:empty,advance:(state,r)=>{
   staged.push(r.scenes[0].messageIds);return advance(state,r);
 },run:async window=>{
   attempts.push(window.length);
   if(attempts.length===2)throw Object.assign(Error('context rejected'),{code:'STMB_SLOTH_PROVIDER_CONTEXT',slothCollectionPhase:'Single collection'});
   return result(window.map(m=>m.id));
 }}),{code:'STMB_SLOTH_PROVIDER_CONTEXT'});
 assert.deepEqual(attempts,[30,30]);assert.equal(staged.length,1);
});

test('exact unchanged source counts are reused across replans only for a stable tokenizer',async()=>{
 for(const scenario of ['stable','model changed','source changed','failed count','no context']){
  const rows=msg(100),counts=[],windows=[];
  let model='model-a';
  await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,
   getSourceTokenContext:()=>scenario==='no context'?null:model,
   countSourceTokens:async text=>{
    counts.push(text);
    if(scenario==='failed count'&&counts.length===2)throw Error('tokenizer unavailable');
    return 1000;
   },
   run:async window=>{
    const ids=window.map(m=>m.id);windows.push(ids);
    if(windows.length===1){
     if(scenario==='model changed')model='model-b';
     if(scenario==='source changed')rows[50].mes+=' edited';
     return result([],{plan:{deferred:[{messageIds:ids}]}});
    }
    return result(ids);
   }
  });
  assert.deepEqual(windows.map(w=>w.length),[50,50],scenario);
  assert.deepEqual(windows.flat(),rows.map(m=>m.id),scenario);
  assert.equal(counts.length,scenario==='stable'?2:3,scenario);
  if(scenario==='source changed')assert.match(counts.at(-1),/edited/);
 }
});

test('regression: 51 completed turns with scattered shared-open IDs do not leave 47 uncollected',async()=>{
 const excluded=new Set([326,351,362,367]);
 const rows=Array.from({length:51},(_,n)=>({id:n+323,mes:'message '+n}));
 const calls=[];
 const r=await collectWithAdaptiveSource({messages:rows,initialState:empty,advance,run:async source=>{
  const ids=source.map(m=>m.id);calls.push(ids);
  const open=ids.filter(id=>!excluded.has(id));
  const events=[{title:'Completed incident',complete:true,segments:slothSourceRanges(ids),
   scene:'The action ended.',result:'They finished the action.'}];
  if(open.length)events.push({complete:false,segments:slothSourceRanges(open)});
  return {...prepareWholeSlothScenes({events},ids),edits:[]};
 }});
 assert.ok(calls.length>=2);
 assert.deepEqual(slothSourceRanges([...new Set(r.scenes.flatMap(s=>s.collectedRanges.flatMap(([a,b])=>
  Array.from({length:b-a+1},(_,i)=>a+i))))].sort((a,b)=>a-b)),[[323,373]]);
 assert.deepEqual(r.pendingRanges,[]);
 assert.deepEqual(r.openRanges,[[323,325],[327,350],[352,361],[363,366],[368,373]]);
 assert.deepEqual(r.unclassifiedRanges,[]);
});
