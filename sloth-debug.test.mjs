import test from 'node:test';
import assert from 'node:assert/strict';
import {createSlothDebugLog} from './slothDebug.mjs';
test('diagnostics bound storage, preserve review codes and drop arbitrary text',()=>{
    const log=createSlothDebugLog('example','1.0');
    log.record('translation.review',{issues:['numbers','private text'],sourceLength:5,raw:'private',error:'api secret',profileId:'private',message:'private'});
    log.record('translation.review',{issues:['numbers','private text'],sourceLength:5});
    const entry=log.get()[0];
    assert.equal(entry.count,2);
    assert.equal(entry.level,'warning');
    assert.deepEqual(entry.data.issues,['numbers']);
    assert.ok(!log.dump().includes('private'));
    assert.ok(!log.dump().includes('api secret'));
    entry.data.issues.push('secret');
    assert.deepEqual(log.get()[0].data.issues,['numbers']);
    for(let i=0;i<300;i++)log.record('work.done',{count:i});
    assert.equal(log.get().length,200);
    assert.ok(JSON.parse(log.dump()).discarded>0);
    log.clear();
    assert.equal(log.get().length,0);
});
test('diagnostics do not retain error messages or raw API response',()=>{
    const log=createSlothDebugLog('example','1');
    const error=new Error('secret response');
    error.status=429;
    log.error('request.failed',error,{prompt:'secret prompt'});
    assert.equal(log.get()[0].level,'error');
    assert.equal(log.get()[0].data.statusCode,429);
    assert.ok(!log.dump().includes('secret'));
});

// Keep the state-transition check dependency-free. The browser smoke test covers sizing.
test('debug popup is compact when empty, grows on refresh, and returns to empty on filter/clear',async()=>{
    class Element {
        constructor(tag){this.tagName=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.handlers={};this.classList={add(){},toggle(){}};}
        append(...children){this.children.push(...children);}
        setAttribute(k,v){this.attrs[k]=v;}
        addEventListener(k,fn){this.handlers[k]=fn;}
        closest(){return null;}
        focus(){}
        select(){}
        setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;}
        get isConnected(){return true;}
    }
    const doc={createElement:tag=>new Element(tag),createTextNode:text=>text,documentElement:{lang:'ko'},defaultView:{navigator:{language:'ko',clipboard:{writeText:async()=>{}}}}};
    const log=createSlothDebugLog('example','1');
    let content;
    class Popup {
        constructor(body){content=body;this.dlg=new Element('dialog');}
        async show(){}
    }
    const {openSlothDebugPopup}=await import('./slothDebug.mjs');
    await openSlothDebugPopup(log,{doc,getPopup:()=>({Popup,POPUP_TYPE:{TEXT:1}})});
    const childrenOf=(node)=>[node,...node.children.filter(x=>x instanceof Element).flatMap(childrenOf)];
    const all=childrenOf(content);
    const empty=all.find(e=>e.dataset.slothDebugEmpty);
    const output=all.find(e=>e.tagName==='textarea');
    const button=label=>all.find(e=>e.tagName==='button'&&e.textContent===label);
    const filter=level=>all.find(e=>e.dataset.slothDebugFilter===level);
    const isEmpty=()=>{assert.equal(empty.style.display,'flex');assert.equal(output.style.display,'none');assert.equal(output.value,'');};
    isEmpty();
    log.record('work.done',{count:1});
    // No background render is performed.
    isEmpty();
    button('새로고침').handlers.click();
    assert.equal(empty.style.display,'none');
    assert.equal(output.style.display,'block');
    assert.match(output.value,/work\.done/);
    const copy=button('로그 복사').handlers.click;
    let written,legacyCalls=0;
    doc.defaultView.navigator.clipboard.writeText=async text=>{written=text;};
    await copy();
    assert.equal(JSON.parse(written).logs[0].type,'work.done');
    doc.defaultView.navigator.clipboard.writeText=async()=>{throw Error('denied');};
    doc.execCommand=()=>{legacyCalls++;return false;};
    await copy();
    assert.equal(legacyCalls,1);
    assert.equal(output.selectionEnd,output.value.length);
    assert.equal(JSON.parse(output.value).logs[0].type,'work.done');
    const retry=button('다시 복사').handlers.click;
    retry();assert.equal(legacyCalls,2);
    assert.ok(all.some(e=>e.textContent?.includes('길게')));
    doc.execCommand=cmd=>cmd==='copy';
    retry();assert.ok(all.some(e=>e.textContent==='로그를 복사했습니다.'));
    filter('error').handlers.click();
    isEmpty();
    filter('all').handlers.click();
    assert.match(output.value,/work\.done/);
    button('로그 비우기').handlers.click();
    isEmpty();
    assert.equal(log.get().length,0);
});

test('only known nested failure codes, phases and status values survive',()=>{
    const log=createSlothDebugLog('test','1');
    const error=Object.assign(new Error('secret'),{name:'secret',code:'STMB_SECRET',cause:{status:429,code:'STMB_PROVIDER_REQUEST_FAILED'}});
    for(let i=0;i<2;i++)log.error('collection.failed',error,{phase:'response',requestStatus:'response',finishReason:'secret',rawResponse:'secret'});
    assert.equal(log.get()[0].count,2);
    assert.equal(log.get()[0].data.errorCode,'STMB_PROVIDER_REQUEST_FAILED');
    assert.equal(log.get()[0].data.statusCode,429);
    assert.doesNotMatch(log.dump(),/secret/i);
});

test('collection source and undo failures retain only safe stages and codes',()=>{
    const log=createSlothDebugLog('Memory Books','test');
    for(const [operation,phase,code] of [['collect','prepare','SOURCE_CONFLICT'],['undo-latest','stage','UNDO_BOOK'],['undo-latest','prepare','UNDO_SOURCE']]){
        const errorCode='STMB_SLOTH_'+code;
        log.error(operation==='collect'?'collection.failed':'settings.failed',
            Object.assign(Error('private source'),{code:errorCode}),{operation,phase,book:'private title',key:'private key'});
        assert.deepEqual(log.get().at(-1).data,{operation,phase,errorCode,errorName:'Error'});
    }
    assert.doesNotMatch(log.dump(),/private/);
});
