import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,readdirSync} from 'node:fs';
import {normalizeSlothMaxResponseTokens,getSlothMaxResponseTokens,slothOutputLimitSuspected,DEFAULT_SLOTH_MAX_RESPONSE_TOKENS} from './slothOutputBudget.js';
import {createSlothExceptionFormatter} from './sloth-notification-policy.js';
import {parseWholeSlothCollection} from './slothSingleRecovery.js';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const section=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return src.slice(i,j);};
const old={moduleSettings:{maxTokens:4000}};
test('Sloth defaults to 20k independently of an existing Original output limit; saved explicit Sloth values win',()=>{
    assert.equal(DEFAULT_SLOTH_MAX_RESPONSE_TOKENS,20000);
    assert.equal(getSlothMaxResponseTokens(old),20000);
    assert.equal(getSlothMaxResponseTokens({moduleSettings:{maxTokens:0,slothMaxResponseTokens:16000}}),16000);
    assert.equal(getSlothMaxResponseTokens({moduleSettings:{maxTokens:4000,slothMaxResponseTokens:'25000'}}),25000);
    for(const value of [undefined,null,'',0,-1,'bad',1.1,Infinity,true,[],{}])assert.equal(normalizeSlothMaxResponseTokens(value),20000);
    assert.equal(old.moduleSettings.maxTokens,4000);
});
const stmemory=read('./stmemory.js');
const actualTruncationCheck=vm.runInNewContext(section(stmemory,'export function assertProviderDidNotTruncate(','/**\n * Generates memory using AI').replace(/^export /,'')+'\nassertProviderDidNotTruncate',{
    makeAIError:(code,message)=>Object.assign(new Error(message),{code}),
});
test('provider-confirmed truncation has a distinct safe Sloth code; Original keeps its prior errors',()=>{
    for(const full of [{choices:[{finish_reason:'length'}]},{stop_reason:'max_tokens'},{truncated:true}]){
        assert.throws(()=>actualTruncationCheck(full,'private reply',true),error=>error.code==='STMB_SLOTH_OUTPUT_TRUNCATED'&&!Object.hasOwn(error,'rawResponse'));
        assert.throws(()=>actualTruncationCheck(full,'private reply'),error=>error.code.startsWith('PROVIDER_TRUNCATION'));
    }
    assert.doesNotThrow(()=>actualTruncationCheck({choices:[{finish_reason:'stop'}]},'{}',true));
});
test('known or suspected output truncation and missing body display safe localized causes without requiring a console',()=>{
    const ko=JSON.parse(read('./locales/ko-kr.json'));
    const warnings=[];
    const api=createSlothExceptionFormatter(()=> 'ko-kr',(fallback,key)=>ko[key]??fallback,e=>warnings.push(e));
    for(const [code,key] of [['STMB_SLOTH_OUTPUT_TRUNCATED','SlothOutputTruncated'],['STMB_SLOTH_OUTPUT_LIMIT_SUSPECTED','SlothOutputLimitSuspected'],['STMB_SLOTH_EMPTY_RESPONSE','SlothEmptyResponse']]){
        const message=api.format({code,message:'PRIVATE',rawResponse:'PRIVATE'},'generic failure');
        assert.equal(message,ko['STMemoryBooks_'+key]);
        assert.doesNotMatch(message,/PRIVATE|generic failure/);
    }
    assert.equal(warnings.length,0);
});
const ai=read('./nexusCollectionAI.js');
function requestFixture({full={},text='{"events":[],"edits":[]}',tokens,failBudget=false}={}){
    const states=[],requests=[];
    const actual=vm.runInNewContext(section(ai,'function requester(','const originalMessages=')+'\nrequester',{
        getSlothMaxResponseTokens,slothOutputLimitSuspected,
        resolveConnection:()=>({api:'nanogpt',model:'z-ai/glm-5.3'}),
        oai_settings:{openai_max_tokens:4000,reasoning_effort:'high'},
        preflightSingleSlothCollection:async request=>{states.push('budget');if(failBudget)throw Object.assign(new Error('blocked'),{code:'STMB_SLOTH_INPUT_BUDGET'});return {input:39131,output:request.body.max_tokens};},
        assertProviderDidNotTruncate:actualTruncationCheck,
        translate:s=>s,parseStrictJSON:JSON.parse,
        requestCompletion:async args=>{
            await args.beforeRequest({body:{max_tokens:args.extra.max_tokens}});
            states.push('send');requests.push(args);
            return {text,full};
        },
    });
    const s={moduleSettings:{maxTokens:4000,...(tokens===undefined?{}:{slothMaxResponseTokens:tokens})}};
    return {states,requests,run:()=>actual({},s,null,true,()=>{},()=>{},null,(_phase,key)=>states.push(key))('source','Single collection',parseWholeSlothCollection)};
}
test('whole collection publishes waiting only after preflight, then processing after response; sends one 20k request',async()=>{
    const f=requestFixture({full:{usage:{completion_tokens:4000},choices:[{finish_reason:'stop'}]}});
    assert.equal((await f.run()).events.length,0);
    assert.deepEqual(f.states,['budget','STMemoryBooks_SlothMiniWaiting','send','STMemoryBooks_SlothMiniProcessingResponse']);
    assert.equal(f.requests.length,1);
    assert.equal(f.requests[0].maxResponseTokens,20000);
    assert.equal(f.requests[0].extra.max_tokens,20000);
    assert.equal(f.requests[0].extra.reasoning_effort,'high');
    assert.equal(f.requests[0].singleAttempt,true);
});
test('capacity rejection never displays waiting, never sends the request',async()=>{
    const f=requestFixture({failBudget:true});
    await assert.rejects(f.run(),{code:'STMB_SLOTH_INPUT_BUDGET'});
    assert.deepEqual(f.states,['budget']);
    assert.equal(f.requests.length,0);
});
test('provider cutoff at a lower limit is not mislabeled as broken JSON; no second paid request',async()=>{
    const f=requestFixture({full:{choices:[{finish_reason:'length'}],usage:{completion_tokens:4000}},text:'{"events":['});
    await assert.rejects(f.run(),{code:'STMB_SLOTH_OUTPUT_TRUNCATED'});
    assert.equal(f.requests.length,1);
});
test('without provider finish reason, an unusable response at the requested cap is only suspected truncation',async()=>{
    const f=requestFixture({tokens:4000,full:{usage:{completion_tokens:4000}},text:'{"events":['});
    await assert.rejects(f.run(),{code:'STMB_SLOTH_OUTPUT_LIMIT_SUSPECTED'});
    assert.equal(f.requests.length,1);
    const valid=requestFixture({tokens:4000,full:{usage:{completion_tokens:4000}}});
    assert.equal((await valid.run()).events.length,0,'a valid complete response at the cap must not be rejected');
    const malformed=requestFixture({full:{usage:{completion_tokens:4000}},text:'{"events":['});
    await assert.rejects(malformed.run(),{code:'STMB_SLOTH_MALFORMED_JSON'});
    const empty=requestFixture({full:{usage:{completion_tokens:100}},text:''});
    await assert.rejects(empty.run(),{code:'STMB_SLOTH_EMPTY_RESPONSE'});
    assert.equal(slothOutputLimitSuspected({usage:{completion_tokens:4000}},20000),false);
});
test('mini-menu consumes the shared progress clock and stops reporting Preparing when a result is shown',()=>{
    const js=read('./index.js'),ctx={getStmbChatKey:()=> 'chat',getSlothCollectionProgress:()=>ctx.progress,slothMiniLabel:x=>x,
        activeSlothMiniOperation:{chatKey:'chat',action:'collect',startedAt:1000},activeSlothAutomaticOperation:null,activeSlothCollectionButton:null,progress:null};
    const readStatus=vm.runInNewContext(section(js,'function readSlothMiniStatus()','function cancelSlothMiniOperation(')+'\nreadSlothMiniStatus',ctx);
    assert.equal(readStatus().text,'preparing');
    ctx.progress={chatKey:'chat',kind:'collect',text:'Waiting',startedAt:9000};
    assert.equal(readStatus().text,'Waiting');assert.equal(readStatus().startedAt,9000);
    ctx.progress={...ctx.progress,text:'Processing'};
    assert.equal(readStatus().text,'Processing');assert.equal(readStatus().startedAt,9000);
    ctx.progress=null;assert.equal(readStatus(),null);
    const runtime=read('./nexusCollectorRuntime.js');
    assert.match(runtime,/setSlothCollectionProgress\(progressChatKey,text,\{kind,startedAt:collectionStartedAt,\.\.\.extra\}\)/);
    assert.match(runtime,/recordSlothCollectionRun\(runMetric,undefined,finishedAt\)/);
    assert.match(runtime,/elapsed:Math.max\(0,finishedAt-collectionStartedAt\)/);
});
test('Sloth-specific setting, preflight cap, scoped bold weights and all 11 translations',()=>{
    const html=read('./templates.js'),js=read('./index.js'),css=read('./style.css'),dialogs=read('./slothCollectionDialogs.js');
    const drawer=section(html,'id="stmb-sloth-advanced-ai"','id="stmb-sloth-advanced-chat"');
    assert.match(drawer,/id="stmb-sloth-max-response-tokens"[^>]+value="\{\{slothMaxResponseTokens\}\}"/);
    assert.match(js,/updateSharedMemorySetting\(settings,'slothMaxResponseTokens',tokens,popupElement\)/);
    assert.match(js,/slothMaxResponseTokens:getSlothMaxResponseTokens\(settings\)/);
    assert.match(dialogs,/pair\(tr\('SlothMaxResponseTokens','Max response tokens'\),number\(maxResponseTokens\)\)/);
    assert.match(css,/\.stmb-collection-preflight \.stmb-mini-range-summary > dt \{ font-weight:600; \}/);
    assert.match(css,/\.stmb-collection-preflight \.stmb-mini-range-summary > dd \{ font-weight:400; \}/);
    const keys=['SlothMaxResponseTokens','SlothMaxResponseTokensHelp','SlothOutputTruncated','SlothOutputLimitSuspected','SlothEmptyResponse','SlothMiniProcessingResponse','SlothFailureRequest'];
    const locales=readdirSync(new URL('./locales',import.meta.url)).filter(x=>x.endsWith('.json')&&!x.startsWith('en'));
    assert.equal(locales.length,11);
    for(const file of locales){const d=JSON.parse(read('./locales/'+file));for(const key of keys)assert.ok(d['STMemoryBooks_'+key]?.trim(),file+' '+key);}
});
