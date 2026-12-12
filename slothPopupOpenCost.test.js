import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
const section=(start,end)=>runtime.slice(runtime.indexOf(start),runtime.indexOf(end,runtime.indexOf(start)+1)).replace('export async function','async function');
test('memory overview opens without a single book read and cancels before hydration',async()=>{
    const calls=[];
    let popup;
    class Popup{
        constructor(root,_type,_title,opts){this.root=root;this.opts=opts;this.dlg={open:false,classList:{add(){}}};popup=this;}
        show(){calls.push('open');this.dlg.open=true;this.opts.onClosing();this.dlg.open=false;this.opts.onOpen();return Promise.resolve(0);}
    }
    const show=runInNewContext(section('export async function showSlothNexusHealth(){','export async function applySlothNexusRecallSettings(')+'\nshowSlothNexusHealth',{
        collectorBusy:false,AbortController,structuredClone,extension_settings:{STMemoryBooks:{}},
        getCurrentStmbChatRef:()=>({type:'character'}),getNexusRoleResolutionForChatRef:role=>({name:role}),
        assertSlothBookRoles(){},assertSideRenameReady(){},getStmbChatKey:()=> 'chat',
        document:{createElement:()=>({})},Popup,POPUP_TYPE:{TEXT:1},markStmbPopup:x=>x,t:s=>s,html:String,
        loadServerWorld:async()=>{calls.push('read');throw Error('unexpected read');},
        inspectSlothNexusHealth:async()=>{calls.push('count');throw Error('unexpected count');},
    });
    assert.equal((await show()).saved,false);
    assert.deepEqual(calls,['open']);
    assert.match(popup.root.innerHTML,/Preparing/);
});

test('workshop mode choice does not load scope on open or manual selection',async()=>{
    const calls=[],ok={},scope={};let chosen='',onChange,closing;
    const run=runInNewContext(section('async function chooseWorkshopSearchMode(','function workshopBatchRow(')+'\nchooseWorkshopSearchMode',{
        AbortController,POPUP_RESULT:{AFFIRMATIVE:1},html:String,t:s=>s,workshopText:(_k,f)=>f,
        workshopHeader:()=>'',workshopFooter:()=>'',workshopScopeNotice:()=>'',workshopExcerptNotice:()=> '',
        setSidePromptConfirmationAvailable:(_ok,valid)=>{ok.disabled=!valid;},
        workshopDialog:(_body,_button,opts)=>{
            closing=opts.onClosing;
            return {dlg:{open:true,querySelector:s=>s==='.popup-button-ok'?ok:s==='[data-workshop-auto-scope]'?scope:chosen?{value:chosen}:null,
                addEventListener:(_type,fn)=>{onChange=fn;}}};
        },
        showCollectionPopup:async()=>{
            calls.push('open');assert.equal(ok.disabled,true);
            chosen='manual';onChange({target:{name:'workshop-scan-mode'}});
            assert.equal(ok.disabled,false);assert.deepEqual(calls,['open']);assert.equal(await closing({result:1}),true);return 1;
        },
    });
    const result=await run({title:'Merge',icon:'merge',question:'?',profile:{},options:{},
        readScope:async()=>{calls.push('manual-confirm');return {catalog:[]};},loadPlan:async()=>{calls.push('read');throw Error('unexpected load');}});
    assert.equal(result.mode,'manual');assert.deepEqual(result.prepared.catalog,[]);
    assert.deepEqual(calls,['open','manual-confirm']);
});
test('auto discovery counts only after selection, and closing aborts the scope read',async()=>{
    let chosen='',onChange,controllerSignal;const ok={},scope={};let finish;
    const run=runInNewContext(section('async function chooseWorkshopSearchMode(','function workshopBatchRow(')+'\nchooseWorkshopSearchMode',{
        AbortController,POPUP_RESULT:{AFFIRMATIVE:1},html:String,t:s=>s,workshopText:(_k,f)=>f,
        workshopHeader:()=>'',workshopFooter:()=>'',workshopScopeNotice:()=>'',workshopExcerptNotice:()=> '',
        setSidePromptConfirmationAvailable:(_ok,valid)=>{ok.disabled=!valid;},
        workshopDialog:()=>({dlg:{open:true,querySelector:s=>s==='.popup-button-ok'?ok:s==='[data-workshop-auto-scope]'?scope:chosen?{value:chosen}:null,addEventListener:(_type,fn)=>{onChange=fn;}}}),
        showCollectionPopup:async()=>{
            assert.equal(controllerSignal,undefined);chosen='auto';onChange({target:{name:'workshop-scan-mode'}});
            assert.equal(ok.disabled,true);assert.ok(controllerSignal);return 0;
        },
    });
    const result=await run({title:'Merge',icon:'merge',question:'?',profile:{},options:{},
        loadPlan:signal=>{controllerSignal=signal;return new Promise(r=>{finish=r;});}});
    assert.equal(result,null);assert.equal(controllerSignal.aborted,true);
    finish({plan:{batches:[[1]],count:1},total:1});await Promise.resolve();
    assert.equal(ok.disabled,true);
});
