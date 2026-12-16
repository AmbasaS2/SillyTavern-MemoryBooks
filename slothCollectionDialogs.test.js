import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {slothSourceRanges} from './nexusCollectionPolicy.js';

const source=readFileSync(new URL('./slothCollectionDialogs.js',import.meta.url),'utf8');
const snippet=source.slice(source.indexOf('export async function confirmSlothCollectionDiscard(')).replaceAll('export async','async').replaceAll('export function','function');
const fixture={status:'saved',scenes:[{comment:'Scene <one>',content:'Original scene.',STMB_sourceRanges:[[0,1]]}],
    nexusChanges:[{title:'Core Memory',before:'Original before.',after:'Original after.'}],
    savedRanges:[[0,1]],hiddenMessages:2,hiddenRanges:[[0,1]],hideAfter:true,elapsed:1000,sideCount:2};
function setup(answer){
    let root,options,type,showCount=0;
    const popups=[];
    class Popup{
        constructor(content,kind,_title,opts){
            root??=content;options??=opts;type??=kind;
            this.content=content;this.options=opts;this.type=kind;
            this.dlg={open:false,classList:{add(){}}};popups.push(this);
        }
        show(){
            showCount++;this.dlg.open=true;
            if(!Array.isArray(answer))return Promise.resolve(answer);
            return new Promise(resolve=>{this.resolve=resolve;});
        }
        async complete(result){
            this.result=result;
            if(this.options.onClosing&&!await this.options.onClosing(this)){this.result=undefined;return;}
            this.dlg.open=false;this.resolve?.(result);
        }
        completeCancelled(){return this.complete(null);}
    }
    const run=vm.runInNewContext(snippet+'\n({showSlothCollectionResult,createSlothReviewCloseGuard})',{
        document:{createElement:()=>({querySelectorAll:()=>[]})},Popup,POPUP_TYPE:{CONFIRM:1,TEXT:2},POPUP_RESULT:{AFFIRMATIVE:1,NEGATIVE:0,CANCELLED:null},
        markStmbPopup:x=>x,tr:(_key,fallback)=>fallback,label:(_key,fallback)=>fallback,
        html:x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
        number:n=>String(n),ranges:rs=>rs.map(x=>x.join('-')).join(','),pair:(a,b)=>a+' '+b,summary:x=>x,icon:()=>'',heading:x=>x,
    });
    return {run:run.showSlothCollectionResult,guard:run.createSlothReviewCloseGuard,popups,get root(){return root;},get options(){return options;},get type(){return type;},get showCount(){return showCount;}};
}
test('review uses Save and Cancel with translatable titles, before/after bodies and no saved result actions',async()=>{
    const h=setup(1);let mounted=0;
    assert.equal(await h.run(fixture,{review:true,show:popup=>{mounted++;return popup.show();}}),'save');
    assert.equal(mounted,1);assert.equal(h.type,1);assert.equal(h.options.okButton,'Save');assert.equal(h.options.cancelButton,'Cancel');
    assert.match(h.root.innerHTML,/<details class="stmb-collection-review-help">/);
    assert.match(h.root.innerHTML,/Cancel discards this collection/);
    assert.doesNotMatch(h.root.innerHTML,/class="stmb-collection-result-state"/);
    assert.equal((h.root.innerHTML.match(/class="stmb-collection-summary-inner"/g)||[]).length,2);
    assert.match(h.root.innerHTML,/Ranges to save/);
    assert.equal((h.root.innerHTML.match(/data-stmb-workshop-translation-group/g)||[]).length,2);
    assert.equal((h.root.innerHTML.match(/data-stmb-workshop-translate>/g)||[]).length,5);
    assert.match(h.root.innerHTML,/Scene &lt;one&gt;/);
    assert.doesNotMatch(h.root.innerHTML,/data-stmb-run-result|Saved to lorebooks/);

});
test('saved results retain stats, undo, translation groups and OK; failure retains retry',async()=>{
    const h=setup(3);
    assert.equal(await h.run({...fixture,undoId:'undo'}),'undo');
    assert.equal(h.type,2);assert.equal(h.options.okButton,'OK');
    assert.match(h.root.innerHTML,/data-stmb-run-result="2"/);
    assert.match(h.root.innerHTML,/data-stmb-run-result="3"/);
    assert.match(h.root.innerHTML,/data-stmb-workshop-translation-group/);
    const failed=setup(5);
    assert.equal(await failed.run({status:'failed',canRetry:true,elapsed:100}),'retry');
    assert.equal(failed.options.customButtons[0].result,5);
});

test('read-only collection cancel closes directly, with no nested dialog',async()=>{
    const h=setup([]),pending=h.run(fixture,{review:true});
    assert.ok(h.popups[0].dlg.open);
    await h.popups[0].complete(0);
    assert.equal(await pending,'cancel');
    assert.equal(h.popups.length,1);
    assert.equal(h.popups[0].dlg.open,false);
    const next=h.run(fixture,{review:true});
    await h.popups[1].complete(1);
    assert.equal(await next,'save');
    assert.ok(h.popups.every(p=>!p.dlg.open));
});
test('external cancel closes the review without opening another dialog',async()=>{
    const h=setup([]),pending=h.run(fixture,{review:true});
    await h.popups[0].completeCancelled();
    assert.equal(await pending,'cancel');
    assert.equal(h.popups.length,1);
    assert.ok(!h.popups[0].dlg.open);
});

test('Side Prompt cancellation preserves the same editable review and only confirmed discard closes it',async()=>{
    const h=setup([]);
    let closed=0,valid=false;
    const parent={dlg:{open:true},completeCancelled:async()=>{closed++;parent.dlg.open=false;}};
    const guard=h.guard(()=>parent,{side:true,valid:()=>valid});
    assert.equal(guard({result:1}),false);
    valid=true;assert.equal(guard({result:1}),true);
    assert.equal(guard({result:0}),false);assert.equal(guard({result:0}),false);
    assert.equal(h.popups.length,1);
    assert.match(h.popups[0].content.innerHTML,/Cancel Side Prompts\?/);
    assert.match(h.popups[0].content.innerHTML,/Side Prompt changes from this run will not be saved/);
    await h.popups[0].complete(0);await new Promise(resolve=>setImmediate(resolve));
    assert.equal(closed,0);assert.equal(parent.dlg.open,true);
    assert.equal(guard({result:null}),false);
    await h.popups[1].complete(1);await new Promise(resolve=>setImmediate(resolve));
    assert.equal(closed,1);assert.equal(parent.dlg.open,false);
});

test('Hide shows only the actual ranges for preview and saved results; off and unverified stay distinct',async()=>{
    for(const review of [true,false]){
        const h=setup(1);
        await h.run({...fixture,hiddenMessages:43,hiddenRanges:[[0,42]]},{review});
        assert.match(h.root.innerHTML,/Hide 0-42/);
        assert.doesNotMatch(h.root.innerHTML,/Hide 43|Hidden: 43/);
        const noHide=setup(1);await noHide.run({...fixture,hideAfter:false,hiddenMessages:0,hiddenRanges:[]},{review});
        assert.match(noHide.root.innerHTML,/Hide Off/);
        const unknown=setup(1);await unknown.run({...fixture,hiddenMessages:null,hiddenRanges:[]},{review});
        assert.match(unknown.root.innerHTML,/Hide Not verified/);
        const empty=setup(1);await empty.run({...fixture,hiddenMessages:0,hiddenRanges:[]},{review});
        assert.doesNotMatch(empty.root.innerHTML,/Hide 0|Hidden: 0/);
    }
    const css=readFileSync(new URL('./style.css',import.meta.url),'utf8');
    assert.match(css,/\.stmb-collection-result-popup\s*\{[^}]*max-height:min\(620px,76dvh,calc\(100dvh - 24px\)\)!important/s);
    assert.match(css,/\.stmb-collection-result-popup \.popup-content\s*\{[^}]*overflow-y:auto!important/s);
    assert.match(css,/\.stmb-collection-result-popup \.popup-controls \{ flex:0 0 auto; \}/);
});

test('range picker is immediately editable and confirms local selection in one native close',async()=>{
    const snippet=source.slice(source.indexOf('function firstSourceIndexAtOrAfter('),source.indexOf('export function openSlothCollectionProgress(')).replace('export async','async');
    const callbacks={},input={value:'',addEventListener:(event,fn)=>callbacks[event]=fn};
    const summary={innerHTML:''},focus={value:'focus'},ok={disabled:null,toggleAttribute(_name,value){this.disabled=value;},setAttribute(){}};
    let dialog,root;
    class NativePopup{
        constructor(content,type,title,options){root=content;this.options=options;this.dlg={open:false,classList:{add(){}},querySelector:()=>ok,hasAttribute:()=>false};dialog=this;}
        show(){this.dlg.open=true;return new Promise(r=>{this.resolve=r;});}
        async complete(result){
            this.value=this.result=result;
            if(!await this.options.onClosing(this)){this.value=this.result=undefined;return;}
            this.dlg.open=false;this.resolve(this.value);
        }
        completeAffirmative(){return this.complete(1);}
    }
    const run=vm.runInNewContext(snippet+'\nshowSlothCollectionPreflight',{
        Popup:NativePopup,POPUP_TYPE:{CONFIRM:1},POPUP_RESULT:{AFFIRMATIVE:1},markStmbPopup:x=>x,
        document:{createElement:()=>({querySelector:s=>s.includes('run-range')?input:s.includes('run-source')?summary:s.includes('run-focus')?focus:null})},
        tr:(_k,v)=>v,label:(_k,v)=>v,html:String,heading:x=>x,summary:x=>x,pair:()=>'',number:String,
        slothSourceRanges,sourceRange:rows=>rows.map(x=>x.id).join(','),ranges:()=>'',setTimeout,
        parseSlothMiniRange:(value)=>value==='0-200'?[0,200]:null,
    });
    const messages=Array.from({length:201},(_,id)=>({id})).filter(({id})=>![3,28,39,44].includes(id));let calls=0;
    const pending=run(messages,{roleNames:{nexus:'N',memory:'M'},interactiveRange:true,chatLength:201,
        prepareRange:(range,preview)=>{calls++;assert.equal(preview.length,197);return {range,selection:preview};},show:p=>p.show()});
    assert.ok(dialog.dlg.open);assert.match(root.innerHTML,/autofocus data-stmb-run-range/);
    assert.equal(input.value,'0-200');assert.match(summary.innerHTML,/197 messages/);assert.equal(ok.disabled,false);assert.equal(calls,0);
    input.value='invalid';callbacks.input();assert.equal(ok.disabled,true);
    input.value='0-200';callbacks.input();assert.equal(ok.disabled,false);
    await dialog.complete(1);
    const value=await pending;
    assert.equal(calls,1);assert.equal(value.range.join('-'),'0-200');assert.equal(value.oneTimeRequest,'focus');
    const cancelled=run(messages,{roleNames:{nexus:'N',memory:'M'},interactiveRange:true,chatLength:201,
        prepareRange:()=>assert.fail('Cancel must not prepare source'),show:p=>p.show()});
    assert.ok(dialog.dlg.open);await dialog.complete(0);assert.equal(await cancelled,null);
});
