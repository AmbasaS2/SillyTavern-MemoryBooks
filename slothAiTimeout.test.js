import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizeSlothAiTimeout,withAiRequestTimeout,MAX_SLOTH_AI_TIMEOUT_SECONDS} from './slothAiTimeout.js';
const timeoutError = seconds=>Object.assign(new Error('AI request exceeded '+seconds+' seconds.'),{code:'STMB_SLOTH_AI_TIMEOUT'});
const file = path=>fs.readFileSync(new URL(path,import.meta.url),'utf8').replace(/\r\n/g,'\n');
test('opt-in request timeout defaults to disabled and normalizes saved/input values',()=>{
    for(const value of [undefined,null,'',0,-1,'oops',Infinity])assert.equal(normalizeSlothAiTimeout(value),0);
    assert.equal(normalizeSlothAiTimeout('25'),25);
    assert.equal(normalizeSlothAiTimeout(2.7),2);
    assert.equal(normalizeSlothAiTimeout(99999),MAX_SLOTH_AI_TIMEOUT_SECONDS);
});
test('disabled request keeps the original signal, result and error',async()=>{
    const signal=new AbortController().signal;
    const expected=new Error('provider failure');
    assert.equal(await withAiRequestTimeout({seconds:0,signal,timeoutError},actual=>{assert.equal(actual,signal);return 7;}),7);
    await assert.rejects(withAiRequestTimeout({seconds:0,signal,timeoutError},()=>{throw expected;}),e=>e===expected);
});
test('deadline aborts only the provider signal and returns timeout failure even when provider ignores abort',async()=>{
    const parent=new AbortController();
    let provider, resolveLate, count=0;
    await assert.rejects(withAiRequestTimeout({seconds:1,signal:parent.signal,timeoutError},signal=>{
        count++;provider=signal;return new Promise(resolve=>{resolveLate=resolve;});
    }),e=>e.code==='STMB_SLOTH_AI_TIMEOUT');
    assert.equal(count,1);
    assert.equal(parent.signal.aborted,false);
    assert.equal(provider.aborted,true);
    assert.equal(provider.reason.code,'STMB_SLOTH_AI_TIMEOUT');
    resolveLate('late result');
});
test('parent cancellation stays distinct from timeout and does not start a request when already cancelled',async()=>{
    const parent=new AbortController(),reason=new DOMException('User cancelled','AbortError');
    let called=0, child;
    const pending=withAiRequestTimeout({seconds:2,signal:parent.signal,timeoutError},signal=>{
        called++;child=signal;return new Promise(()=>{});
    });
    parent.abort(reason);
    await assert.rejects(pending,e=>e===reason);
    assert.equal(child.reason,reason);
    await assert.rejects(withAiRequestTimeout({seconds:2,signal:parent.signal,timeoutError},()=>{called++;}),e=>e===reason);
    assert.equal(called,1);
});
test('successful response and provider failure clear the request-scoped timer',async()=>{
    let child;
    const settings={seconds:1,timeoutError};
    const result=await withAiRequestTimeout(settings,signal=>{child=signal;return 'ok';});
    assert.equal(result,'ok');
    const failure=new Error('HTTP 503');
    await assert.rejects(withAiRequestTimeout(settings,()=>{throw failure;}),e=>e===failure);
    await new Promise(resolve=>setTimeout(resolve,1050));
    assert.equal(child.aborted,false);
});
test('Sloth AI options remain in the existing AI drawer and both boundary actions are real menu buttons',()=>{
    const html=file('./templates.js');
    const advanced=html.slice(html.indexOf('id="stmb-sloth-advanced-ai"'),html.indexOf('id="stmb-sloth-advanced-chat"'));
    for(const id of ['stmb-sloth-remember-profile','stmb-sloth-chat-profile-select','stmb-sloth-maintenance-profile','stmb-sloth-ai-timeout']){
        assert.equal(advanced.split('id="'+id+'"').length,2);
    }
    for(const id of ['stmb-sloth-maintenance-profile-help','stmb-sloth-ai-timeout-help']){
        assert.ok(advanced.includes('aria-controls="'+id+'"'));
        assert.match(advanced,new RegExp('id="'+id+'"[^>]+ hidden>'));
    }
    assert.match(html,/<button type="button" class="menu_button" data-stmb-sloth-action="boundary-set"/);
    assert.match(html,/<button type="button" class="menu_button" id="stmb-sloth-advanced-clear-boundary"[^>]* hidden>/);
});
test('Sloth runtime routes timeout only into provider phase and reviewed side/NPC requests',()=>{
    const raw=file('./stmemory.js'),collector=file('./nexusCollectionAI.js'),side=file('./sidePrompts.js'),index=file('./index.js');
    const start=raw.indexOf('export async function sendRawCompletionRequest(');
    const end=raw.indexOf('export async function requestCompletion(',start);
    const body=raw.slice(start,end);
    assert.ok(body.indexOf('await beforeRequest(')<body.indexOf('return withAiRequestTimeout('));
    assert.ok(body.indexOf('return withAiRequestTimeout(')<body.indexOf('await sendViaChatCompletionService('));
    assert.ok(body.indexOf('return withAiRequestTimeout(')<body.indexOf('await fetch('));
    assert.match(body,/await sendViaChatCompletionService\([^\n]+\);\n\s+signal\?\.throwIfAborted\(\)/);
    assert.match(collector,/requestCompletion\(\{[^}]*timeoutSeconds:settings\?\.moduleSettings\?\.slothAiTimeoutSeconds/);
    assert.equal(side.split('singleAttempt:true,timeoutSeconds:extension_settings?.STMemoryBooks?.moduleSettings?.slothAiTimeoutSeconds').length,3);
    assert.match(index,/slothAiTimeoutSeconds: 0/);
    assert.match(index,/settings\.moduleSettings\.slothAiTimeoutSeconds=seconds/);
    assert.match(index,/merge: \(\) => runCancellableSlothButton\(button, controls => runNexusSceneMerge\(\{\.\.\.maintenanceProfile/);
});
