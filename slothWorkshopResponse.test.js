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
    assert.deepEqual(parseCompleteSlothObject('[Answer] '+json+' [done]'),value);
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
const merge='Existing Scene merge candidates';
test('isolate actual provider output, bypass framing, preserve strings and skip unrelated examples',()=>{
    const data={merge_candidates:[{source_uids:['003',7,3],title:'A [tag] <think>x</think>',explanation:'One incident',citations:[{uid:'3',text:'the start'}]}]};
    const answer='[1] {example} {"note":"unrelated"} (answer) '+JSON.stringify(data)+' [end: ok]';
    const full={choices:[{message:{reasoning:'{"candidates":[]}',content:[
        {type:'reasoning',text:'{"candidates":[]}'},{type:'output_text',text:answer}
    ]}}]};
    const parsed=parseWorkshopObject('bad flattened response',merge,full);
    assert.deepEqual(parsed.candidates[0],{uids:[3,7],displayTitle:'A [tag] <think>x</think>',reason:'One incident',evidence:['uid 3: the start']});
    assert.deepEqual(parseWorkshopObject(JSON.stringify(JSON.stringify(data)),merge),parsed);
    assert.deepEqual(parseWorkshopObject(JSON.stringify({answer:JSON.stringify(data)}),merge),parsed);
    assert.deepEqual(parseWorkshopObject('intro <think>{"candidates":[]}</think>'+answer,merge),parsed);
    assert.deepEqual(parseWorkshopObject('{"candidates":[]}</think>'+answer,merge),parsed);
    assert.throws(()=>parseWorkshopObject('',merge,{choices:[{message:{content:[{type:'thinking',text:answer}]}}]}));
    assert.throws(()=>parseWorkshopObject(answer+'{"candidates":[]}',merge));
    assert.deepEqual(parseWorkshopObject('',merge,{choices:[{message:{tool_calls:[{function:{arguments:JSON.stringify(data)}}]}}]}),parsed);
});
test('GLM-shaped discovery preserves independent candidates around a fused row without guessing membership',()=>{
    const text=[
        '{"candidates":[',
        '{"uids":[0,1],"displayTitle":"An event":"A single cause.","evidence":["uid 0: Start","uid 1: End"]},',
        '{"uids":[2,3],"evidence":["uid 2: textuids":[4,5],"evidence":["uid 4: unsafe"]},',
        '{"uids":[6,"7"]}',
        ']}',
    ].join('\n');
    const rows=parseWorkshopObject(text,merge).candidates;
    assert.deepEqual(rows.map(x=>x?.uids),[[0,1],undefined,[6,7]]);
    assert.equal(rows[0].reason,'A single cause.');
    const both=parseWorkshopObject('{"candidates":[{"uids":[0,1],"title":"A","displayTitle":"B","reason":"one","explanation":"two"}]}',merge);
    assert.deepEqual(both.candidates[0].uids,[0,1]);
    assert.throws(()=>parseWorkshopObject(text.slice(0,-2),merge));
    assert.throws(()=>parseWorkshopObject(text,'Workshop Scene split draft'));
    assert.deepEqual(parseWorkshopObject('[{"scene_uids":"0, 1"}]',merge).candidates[0].uids,[0,1]);
    assert.deepEqual(parseWorkshopObject('{"candidates":[]}',merge),{candidates:[]});
});
test('normalize field spelling and presentation only for the active Workshop task',()=>{
    const read=(phase,value)=>parseWorkshopObject('[response] '+JSON.stringify(value)+' [end.]',phase);
    assert.equal(read('Workshop Scene split discovery',{splitCandidates:[{scene_uid:'02'}]}).candidates[0].uid,2);
    assert.equal(read('Workshop Scene split draft',{split_parts:[{body:'text',complete:'false'}]}).parts[0].complete,false);
    assert.equal(read('Workshop draft translation',{translations:[{id:'1',translation:'읽기'}]}).translations[0].id,1);
    assert.deepEqual(read('Workshop keywords',{results:[{id:'e1',keywords:['A'] }]}).results[0].keys,['A']);
    assert.deepEqual(read('Memory revision',{edits:[{id:'e2',body:'Body'}]}).edits,[{id:'e2',content:'Body'}]);
    const change={edits:[{target_uid:'0',body:'A'}],disable_uids:['3']};
    assert.deepEqual(read('Nexus health review',{findings:[{change}]}).findings[0].change,{edits:[{uid:'0',content:'A'}],disableUids:['3']});
    assert.deepEqual(read('Shorten saved Scene',{data:{body:'kept'}}),{content:'kept'});
    assert.equal(parseWorkshopObject('{possible:true,content:"first\nsecond",}', 'Combined Scene draft').content,'first\nsecond');
    assert.throws(()=>parseWorkshopObject('{"possible":true,"content":"unfinished','Combined Scene draft'));
    assert.throws(()=>read('Combined Scene draft',{content:'one',body:'two'}));
});
