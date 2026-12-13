// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {parseWorkshopObject} from './slothWorkshopResponse.js';
import {parseCompleteSlothObject} from './slothSingleRecovery.js';
import {createSlothDebugLog} from './slothDebug.mjs';
import {slothOutputLimitSuspected} from './slothOutputBudget.js';

const ai=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
test('the merge example is JSON and cites every example source',()=>{
    const sample=JSON.parse(ai.match(/Example format: (\{"candidates":.*\})'/)[1]).candidates[0];
    assert.deepEqual(sample.uids.map(uid=>'uid '+uid),sample.evidence.map(s=>s.split(':')[0]));
});
test('Workshop isolates one answer without rewriting quoted markup or salvaging rows',()=>{
    const value={candidates:[{reason:'a } " <think>actual quote</think> [1] {'}]};
    const json=JSON.stringify(value);
    for(const raw of [json,'[Answer]\n'+json+'\n[done]','<analysis>{ignored}</analysis>\n[분석 결과]\n```json\n'+json+'\n```','<think id="x">[]</think>Here it is: '+json+' End.']){
        assert.deepEqual(parseWorkshopObject(raw),value);
    }
    assert.throws(()=>parseCompleteSlothObject('[Answer] '+json));
    assert.deepEqual(parseWorkshopObject('{"parts":[],}'),{parts:[]});
    for(const [raw,code] of [
        [json+json,'WORKSHOP_EXTRACTION'],['<think>'+json,'WORKSHOP_EXTRACTION'],
        ['['+json+']','WORKSHOP_SCHEMA'],['Result: ['+json+']','WORKSHOP_EXTRACTION'],
        ['no response','WORKSHOP_EXTRACTION'],['{"parts":[{}','WORKSHOP_INCOMPLETE'],
        ['{"parts":[{"title":"unfinished','WORKSHOP_INCOMPLETE'],
        ['{"parts": [}}','MALFORMED_JSON'],['{"parts": nope}','MALFORMED_JSON'],
    ])assert.throws(()=>parseWorkshopObject(raw),{code:'STMB_SLOTH_'+code});
});
test('Workshop request → error log → explicit retry retains phase and usage without payloads',async()=>{
    const log=createSlothDebugLog('Memory Books','test'),prompts=[],popups=[];
    let text,full;
    const scope={
        parseWorkshopObject,parseStrictJSON:parseCompleteSlothObject,slothOutputLimitSuspected,
        getSlothMaxResponseTokens:()=>4096,resolveConnection:()=>({api:'test'}),assertProviderDidNotTruncate(full){
            if(full.choices[0].finish_reason==='length')throw Object.assign(Error('limit'),{code:'STMB_SLOTH_OUTPUT_TRUNCATED'});
        },
        requestCompletion:async args=>{prompts.push(args.prompt);return {text,full};},
        slothDebug:log,formatSlothException:e=>e.code,workshopText:(k,s)=>s,t:s=>s,workshopHeader:()=>'',workshopDialog:s=>s,html:s=>s,
        POPUP_RESULT:{AFFIRMATIVE:1},showCollectionPopup:async popup=>{popups.push(popup);text='[Result] {"candidates":[]}';return 1;},
    };
    const [requester,request]=vm.runInNewContext(ai.slice(ai.indexOf('function requester('),ai.indexOf('const compact='))+
        runtime.slice(runtime.indexOf('async function workshopRequest('),runtime.indexOf('async function runWorkshopDraftBatch('))+'\n[requester,workshopRequest]',scope);
    full={model:'z-ai/glm-5.3',usage:{prompt_tokens:123,completion_tokens:21},choices:[{finish_reason:'stop'}]};
    const run=()=>request({kind:'merge',verifyOrigin(){}},p=>requester({}, {},null,true,undefined,undefined,null,p)('private','Existing Scene merge candidates'));
    text='{"invalid":secret}';
    assert.deepEqual(await run(),{candidates:[]});
    assert.equal(prompts.length,2);assert.match(prompts[1],/one complete JSON/);
    assert.equal(popups.length,1);
    const record=log.get()[0].data;
    assert.equal(record.errorCode,'STMB_SLOTH_MALFORMED_JSON');
    assert.equal(record.requestPhase,'Existing Scene merge candidates');
    assert.equal(record.model,full.model);assert.equal(record.finishReason,'stop');
    assert.deepEqual([record.inputTokens,record.outputTokens],[123,21]);
    full.model='private';full.choices[0].finish_reason='length';
    scope.showCollectionPopup=()=>0;
    await assert.rejects(run(),{code:'STMB_WORKSHOP_CANCELLED'});
    assert.equal(prompts.length,3);assert.equal(log.get()[1].data.errorCode,'STMB_SLOTH_OUTPUT_TRUNCATED');
    assert.doesNotMatch(JSON.stringify(log.get()),/private|secret/);
});