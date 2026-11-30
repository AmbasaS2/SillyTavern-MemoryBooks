import test from 'node:test';
import assert from 'node:assert/strict';
import {createSidePromptDocumentWriter,stageBuiltInSidePromptWriting} from './sidePromptDocumentWritePolicy.js';
test('concurrent stale shared-file writes cannot erase the first approved change',async()=>{
    let disk={version:2,prompts:{original:{prompt:'old'}},sets:{}};
    let writes=0;
    const writer=createSidePromptDocumentWriter({read:async()=>structuredClone(disk),write:async doc=>{writes++;disk=structuredClone(doc);}});
    const before=JSON.stringify(disk);
    const a=structuredClone(disk),b=structuredClone(disk);
    a.prompts.first={prompt:'first'};b.prompts.second={prompt:'second'};
    const result=await Promise.allSettled([writer(a,before),writer(b,before)]);
    assert.equal(result[0].status,'fulfilled');assert.equal(result[1].status,'rejected');assert.equal(writes,1);
    assert.deepEqual(disk,a);
    b.prompts.first=a.prompts.first;await writer(b,JSON.stringify(a));assert.deepEqual(disk,b);
});
test('remote edits and missing readback fail without overwriting a newer file',async()=>{
    let disk={prompts:{a:{prompt:'A'}}},writes=0;
    const writer=createSidePromptDocumentWriter({read:async()=>structuredClone(disk),write:async()=>{writes++;disk={prompts:{external:{prompt:'newer'}}};}});
    await assert.rejects(writer({prompts:{}},JSON.stringify({prompts:{}})),/changed/);assert.equal(writes,0);
    await assert.rejects(writer({prompts:{}},JSON.stringify(disk)),/not verified/);assert.equal(writes,1);
    assert.equal(disk.prompts.external.prompt,'newer');
});
test('built-in writing reset preserves execution settings, custom definitions and sets',()=>{
    const before={version:2,prompts:{cast:{name:'edited',prompt:'old',responseFormat:'old',enabled:true,settings:{lorebook:'keep'},triggers:{onInterval:{visibleMessages:10}}},custom:{prompt:'mine'}},sets:{s:{items:['cast']}}};
    const builtins={cast:{name:'Cast',prompt:'default',responseFormat:'format',enabled:false,triggers:{}},missing:{name:'New',prompt:'new',enabled:true}};
    const {doc,count}=stageBuiltInSidePromptWriting(before,builtins);
    assert.equal(count,2);assert.equal(doc.prompts.cast.prompt,'default');assert.equal(doc.prompts.cast.enabled,true);
    assert.deepEqual(doc.prompts.cast.settings,before.prompts.cast.settings);assert.deepEqual(doc.prompts.cast.triggers,before.prompts.cast.triggers);
    assert.deepEqual(doc.prompts.custom,before.prompts.custom);assert.deepEqual(doc.sets,before.sets);
    assert.equal(doc.prompts.missing.enabled,false);assert.equal(before.prompts.cast.prompt,'old');
});
