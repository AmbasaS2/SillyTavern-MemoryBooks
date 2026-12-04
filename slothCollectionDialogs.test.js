import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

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
    assert.match(h.root.innerHTML,/Nothing has been saved yet/);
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

test('cancel opens a separate confirmation; continue keeps the original review; confirmed cancel closes it',async()=>{
    const h=setup([]),pending=h.run(fixture,{review:true});
    const first=h.popups[0];assert.ok(first.dlg.open);
    await first.complete(0);
    assert.equal(h.popups.length,2);
    const second=h.popups[1];
    assert.match(second.content.innerHTML,/Cancel memory collection\?/);
    assert.match(second.content.innerHTML,/<p>[^<]*will not be saved\.<\/p><p>[^<]*No messages will be hidden\.<\/p>/);
    assert.equal(second.options.cancelButton,'Continue reviewing');
    assert.equal(second.options.defaultResult,0);
    assert.equal(first.dlg.open,true);
    await second.complete(0);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(first.dlg.open,true);
    assert.equal(h.popups[0],first);
    await first.complete(0);
    assert.equal(h.popups.length,3);
    await h.popups[2].complete(1);
    assert.equal(await pending,'cancel');
    assert.equal(first.dlg.open,false);
});
test('after choosing continue, Save approves without reopening the review',async()=>{
    const h=setup([]),pending=h.run(fixture,{review:true});
    await h.popups[0].complete(0);await h.popups[1].complete(0);
    await new Promise(resolve=>setImmediate(resolve));
    await h.popups[0].complete(1);
    assert.equal(await pending,'save');assert.equal(h.popups.length,2);
});
test('external abort closes both confirmation and review; it cannot leave a pending dialog',async()=>{
    const controller=new AbortController();
    const h=setup([]),pending=h.run(fixture,{review:true,signal:controller.signal});
    await h.popups[0].complete(0);
    controller.abort();
    await h.popups[0].completeCancelled();
    assert.equal(await pending,'cancel');
    await new Promise(resolve=>setImmediate(resolve));
    assert.ok(h.popups.every(p=>!p.dlg.open));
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
