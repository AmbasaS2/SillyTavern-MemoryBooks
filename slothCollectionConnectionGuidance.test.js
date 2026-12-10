import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./index.js',import.meta.url),'utf8');
const functions=source.slice(source.indexOf('function focusSlothCollectionAI('),source.indexOf('async function runSlothCollectionEntryPoint('));
function harness(result,{chatProfile=false,changeChat=false}={}){
    const calls=[];let key='old';
    const outer={open:false,parentElement:{closest:()=>null}};
    const inner={open:false,parentElement:{closest:()=>outer}};
    const target={closest:()=>inner,focus:()=>calls.push('focus'),scrollIntoView:()=>calls.push('scroll')};
    const root={querySelector:s=>s==='#stmb-sloth-panel'?{dataset:{modeActive:'true'},hidden:false}:(calls.push(s),target),hasAttribute:()=>false};
    const api=vm.runInNewContext(functions+'\n({focusSlothCollectionAI,runSlothCollectorWithConnectionGuidance})',{
        getSceneMarkers:()=>chatProfile?{slothChatProfile:{}}:{},getStmbChatKey:()=>key,
        runNexusCollector:async options=>{calls.push(['collect',options.guideConnection]);if(changeChat)key='new';if(result instanceof Error)throw result;return result;},
        showSettingsPopup:options=>{calls.push(['popup',options.originChatKey]);api.focusSlothCollectionAI(root);},
        translate:(_source,key)=>key,toastr:{info:message=>calls.push(['toast',message])},
    });return {api,calls,inner,outer};
}
test('manual configuration failures guide to the correct existing AI selector and open its drawers',async()=>{
    for(const [code,chatProfile,selector,key] of [
        ['STMB_AI_CONNECTION_REQUIRED',false,'#stmb-sloth-profile-select','STMemoryBooks_Runtime_ChooseAnAIProfileBeforeStartingSlothCollection'],
        ['STMB_AI_MODEL_REQUIRED',true,'#stmb-sloth-chat-profile-select','STMemoryBooks_SlothChooseCollectionModel']]){
        const result={saved:false,reason:'ai-configuration',configurationCode:code};
        const {api,calls,inner,outer}=harness(result,{chatProfile});
        assert.equal(await api.runSlothCollectorWithConnectionGuidance({}),result);
        assert.deepEqual(calls,[['collect',true],['popup','old'],selector,'focus','scroll',['toast',key]]);
        assert.equal(inner.open,true);assert.equal(outer.open,true);
    }
});
test('normal result, provider error, aborted or changed chat do not open settings or issue a second collection',async()=>{
    const success={saved:true};const ok=harness(success);
    assert.equal(await ok.api.runSlothCollectorWithConnectionGuidance({}),success);
    assert.deepEqual(ok.calls,[['collect',true]]);
    const error=Object.assign(new Error('HTTP 429'),{code:'STMB_PROVIDER_REQUEST_FAILED'});const failure=harness(error);
    await assert.rejects(failure.api.runSlothCollectorWithConnectionGuidance({}),e=>e===error);assert.deepEqual(failure.calls,[['collect',true]]);
    const config={saved:false,reason:'ai-configuration',configurationCode:'STMB_AI_MODEL_REQUIRED'};
    const changed=harness(config,{changeChat:true});await changed.api.runSlothCollectorWithConnectionGuidance({});assert.deepEqual(changed.calls,[['collect',true]]);
    const aborted=harness(config);await aborted.api.runSlothCollectorWithConnectionGuidance({signal:{aborted:true}});assert.deepEqual(aborted.calls,[['collect',true]]);
});
