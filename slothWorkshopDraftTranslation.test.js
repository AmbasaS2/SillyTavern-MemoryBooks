import test from 'node:test';
import assert from 'node:assert/strict';
import {createSlothWorkshopTranslationSession} from './slothWorkshopDraftTranslation.js';
function node(tag='PRE'){
    const listeners={};
    return {tagName:tag,hidden:false,isConnected:true,textContent:'Original',value:'Original',setAttribute(){},
        before(x){this.button=x;},after(x){this.preview=x;},addEventListener(k,v){listeners[k]=v;},fire(k){return listeners[k]?.();},
        ownerDocument:{createElement:t=>node(t.toUpperCase())}};
}
test('preview is click-only, cached and never modifies editable original',async()=>{
    const source=node('TEXTAREA'),root={querySelectorAll:()=>[source]};
    let calls=0;const session=createSlothWorkshopTranslationSession({labels:{original:'Original',translate:'Translate'},request:async()=>{calls++;return 'Translated';}});
    session.mount(root);const button=source.button;session.mount(root);assert.equal(source.button,button);assert.equal(calls,0);
    await button.fire('click');assert.equal(calls,1);assert.equal(source.hidden,true);assert.equal(source.value,'Original');
    assert.equal(source.preview.value,'Translated');assert.equal(source.preview.readOnly,true);
    await button.fire('click');assert.equal(source.hidden,false);
    await button.fire('click');assert.equal(calls,1);
    await button.fire('click');source.value='Edited';source.fire('input');await button.fire('click');assert.equal(calls,2);assert.equal(source.value,'Edited');
    session.dispose();
});
test('late response after disposal or changed input never shows stale translation',async()=>{
    const source=node('TEXTAREA');let finish;
    const session=createSlothWorkshopTranslationSession({labels:{original:'Original',translate:'Translate'},request:()=>new Promise(resolve=>{finish=resolve;})});
    session.mount({querySelectorAll:()=>[source]});const request=source.button.fire('click');
    source.value='Edited';source.fire('input');finish('Old translation');await request;
    assert.equal(source.hidden,false);assert.equal(source.preview,undefined);
    const second=source.button.fire('click');session.dispose();finish('Late');await second;
    assert.equal(source.preview,undefined);
});
