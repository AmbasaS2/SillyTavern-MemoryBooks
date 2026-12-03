import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./slothCollectionDialogs.js', import.meta.url), 'utf8');

test('collection clock is bounded, skips hidden/duplicate writes and cleans up without altering cancellation or save lock', async () => {
    let now = 0, writes = 0, cancelled = 0, timer, closeHook, shown = false;
    const make = () => ({ textContent:'', hidden:false, disabled:false, value:0, setAttribute(){}, append(){}, addEventListener(name,fn){this[name]=fn;} });
    const clock = make();
    let text = '';
    Object.defineProperty(clock,'textContent',{get:()=>text,set:value=>{text=value;writes++;}});
    const progress=make(), status=make(), note=make();
    const rows=Array.from({length:3},()=>({...make(),parentElement:make()}));
    const root={...make(),querySelector:s=>({'progress':progress,'[role="status"]':status,'time':clock,'[data-stmb-save-note]':note})[s],querySelectorAll:()=>rows};
    const cancelButton=make();
    const doc={hidden:false,createElement:tag=>tag==='div'?root:cancelButton};
    class Popup {
        constructor(_root,_type,_label,options){this.dlg={open:false,classList:{add(){}}};this.buttonControls=make();closeHook=options.onClosing;}
        show(){this.dlg.open=true;shown=true;return Promise.resolve();}
        async completeCancelled(){assert.equal(closeHook(),true);this.dlg.open=false;}
    }
    const run=vm.runInNewContext(source.slice(source.indexOf('export function openSlothCollectionProgress('),source.indexOf('export async function showSlothCollectionResult(')).replace('export function','function')+'\nopenSlothCollectionProgress',{
        document:doc,Popup,POPUP_TYPE:{TEXT:1},markStmbPopup:x=>x,
        label:(_key,value)=>value,tr:(_key,value)=>value,html:x=>x,heading:x=>x,
        Date:{now:()=>now},setInterval:(fn,ms)=>{assert.equal(ms,3000);assert.equal(timer,undefined);timer=fn;return 1;},clearInterval:id=>{assert.equal(id,1);timer=undefined;},
    });
    let dialog=run(()=>cancelled++);
    assert.ok(shown);assert.equal(text,'0:00');assert.equal(writes,1);
    timer();assert.equal(writes,1);
    now=3000;timer();assert.equal(text,'0:03');
    doc.hidden=true;now=6000;timer();assert.equal(text,'0:03');
    doc.hidden=false;dialog.update(1,'Working');assert.equal(text,'0:06');assert.equal(progress.value,2);
    cancelButton.click();cancelButton.click();assert.equal(cancelled,1);
    await dialog.close();assert.equal(timer,undefined);
    dialog=run(()=>cancelled++);
    dialog.update(2,'Saving',true);assert.equal(cancelButton.disabled,true);assert.equal(note.hidden,false);
    cancelButton.click();assert.equal(cancelled,1);assert.equal(closeHook(),false);
    await dialog.close();assert.equal(timer,undefined);
});

test('settings popup uses native show and retired timing module is absent from runtime', () => {
    const index=readFileSync(new URL('./index.js',import.meta.url),'utf8');
    const bundle=readFileSync(new URL('./index.build.js',import.meta.url),'utf8');
    assert.match(index,/const showing = popup\.show\(\);/);
    for(const content of [index,bundle]) assert.doesNotMatch(content,/stmbPopupDiag|popupDiagnosticsEnabled|STMB popup diagnostic|beginPopupDiagnostic/);
});
