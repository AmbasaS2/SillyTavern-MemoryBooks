import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSlothWorkshopTranslationCache,resolveSlothWorkshopTranslations,validateSlothWorkshopTranslations,requestSlothWorkshopTranslationParts,isClearlyInWorkshopTarget,estimateWorkshopTranslationOutput,createSlothWorkshopTranslationSession} from './slothWorkshopDraftTranslation.js';
import {buildWorkshopDraftTranslationPrompt,buildSideDraftTranslationPrompt} from './slothSideDraftTranslation.js';

test('one request for distinct missing texts, locale-sensitive operation cache, and exact edit invalidation',async()=>{
    const cache=createSlothWorkshopTranslationCache(),calls=[];
    const request=async values=>{calls.push([...values]);return values.map(s=>'Translated '+s);};
    const resolve=(values,locale='ko')=>resolveSlothWorkshopTranslations(values,{locale,cache,request});
    const sources=['Reason','Before','After','Before','이미 한국어입니다.'];
    assert.deepEqual(await resolve(sources),['Translated Reason','Translated Before','Translated After','Translated Before','이미 한국어입니다.']);
    assert.deepEqual(calls,[['Reason','Before','After']]);
    await resolve(['Before','Edited after']);
    assert.deepEqual(calls.at(-1),['Edited after']);
    await resolve(['Before'],'ja');assert.deepEqual(calls.at(-1),['Before']);
    cache.clear();await resolve(['Before']);assert.equal(calls.length,4);
});
test('target-language skip is conservative, not a Latin-script or CJK-language guess',()=>{
    assert.ok(isClearlyInWorkshopTarget('안녕하세요! 123','ko-KR'));
    assert.ok(!isClearlyInWorkshopTarget('안녕하세요, Alice.','ko'));
    assert.ok(isClearlyInWorkshopTarget('こんにちは、東京。','ja-JP'));
    assert.ok(!isClearlyInWorkshopTarget('東京','ja'));
    assert.ok(!isClearlyInWorkshopTarget('Bonjour','en'));
    assert.ok(!isClearlyInWorkshopTarget('你好','zh-Hant'));
});
test('numbered reply mapping accepts reordered IDs but rejects missing, duplicate or malformed items',()=>{
    assert.deepEqual(validateSlothWorkshopTranslations({translations:[{id:2,text:'b'},{id:1,text:'a'}]},2),['a','b']);
    for(const translations of [[{id:1,text:'a'}],[{id:1,text:'a'},{id:1,text:'b'}],[{id:1,text:'a'},{id:3,text:'b'}],[{id:1,text:'a'},{id:2,text:' '}],[{id:'1',text:'a'},{id:2,text:'b'}]]){
        assert.throws(()=>validateSlothWorkshopTranslations({translations},2));
    }
    assert.throws(()=>validateSlothWorkshopTranslations(null,2));
});
test('split only on preflight refusal; malformed or paid errors are not automatically retried',async()=>{
    let attempts=0,paid=0;
    const result=await requestSlothWorkshopTranslationParts(['a','b','c'],async parts=>{
        attempts++;if(parts.length>1)throw Object.assign(Error('capacity'),{code:'STMB_SLOTH_INPUT_BUDGET'});
        paid++;return parts.map(s=>s.toUpperCase());
    });
    assert.deepEqual(result,['A','B','C']);assert.equal(paid,3);assert.equal(attempts,5);
    attempts=0;await assert.rejects(requestSlothWorkshopTranslationParts(['a','b'],async()=>{attempts++;throw Error('bad provider reply');}),/bad provider/);assert.equal(attempts,1);
    attempts=0;await assert.rejects(requestSlothWorkshopTranslationParts(['a'],async()=>{attempts++;throw Object.assign(Error('output too small'),{code:'STMB_SLOTH_TRANSLATION_OUTPUT_BUDGET'});}),/output too small/);assert.equal(attempts,1);
    assert.ok(estimateWorkshopTranslationOutput(['x'.repeat(4000)])>estimateWorkshopTranslationOutput(['short']));
});
test('translation prompt uses UI locale, source as data, one numbered JSON contract; side draft retains single output',()=>{
    const p=buildWorkshopDraftTranslationPrompt(['English','日本語'],'fr-FR');
    assert.match(p,/Translate ONLY the source text into French/);assert.match(p,/each input ID exactly once/);
    assert.ok(p.endsWith(JSON.stringify([{id:1,text:'English'},{id:2,text:'日本語'}])));
    assert.match(buildSideDraftTranslationPrompt('test','ko'),/Return only one complete translation/);
});
test('operation cache remains bounded; cancellation never publishes late results',async()=>{
    const cache=createSlothWorkshopTranslationCache();
    for(let i=0;i<260;i++)cache.set('ko','x'+i,'y'+i);
    assert.equal(cache.get('ko','x0'),undefined);assert.equal(cache.get('ko','x259'),'y259');
    const abort=new AbortController();let finish;
    const p=resolveSlothWorkshopTranslations(['late'],{locale:'ko',cache,signal:abort.signal,request:()=>new Promise(r=>finish=r)});
    abort.abort();finish(['late reply']);await assert.rejects(p);
    assert.equal(cache.get('ko','late'),undefined);
});

function fakeGroup(texts,editable=false){
    const selector='[data-stmb-workshop-translation-group]',nodes=[];
    const group={isConnected:true,matches:q=>q===selector,tagName:'SECTION',
        querySelectorAll:q=>q==='[data-stmb-workshop-translate]'?nodes:[],
        querySelector:()=>null,prepend(button){this.button=button;},
        ownerDocument:{createElement:tag=>({tagName:tag.toUpperCase(),hidden:false,setAttribute(){},
            listeners:{},addEventListener(k,v){this.listeners[k]=v;},fire(k){return this.listeners[k]?.();},remove(){this.removed=true;}})}};
    for(const text of texts)nodes.push({tagName:editable?'TEXTAREA':'PRE',isConnected:true,hidden:false,textContent:text,value:text,
        closest:()=>group,listeners:{},after(node){this.preview=node;},addEventListener(k,v){this.listeners[k]=v;},fire(k){return this.listeners[k]?.();}});
    return {group,nodes};
}
test('one visible group toggle, cached originals, no mutation of editable fields',async()=>{
    const {group,nodes}=fakeGroup(['Reason','Before','After'],true),calls=[];
    const session=createSlothWorkshopTranslationSession({labels:{translate:'Translate',original:'Original'},locale:'ko',
        request:async values=>{calls.push(values);return values.map(x=>'T '+x);}});
    session.mount(group);const button=group.button;session.mount(group);assert.equal(group.button,button);assert.equal(calls.length,0);
    await button.fire('click');assert.deepEqual(calls,[['Reason','Before','After']]);
    assert.ok(nodes.every(n=>n.hidden&&n.preview.readOnly));assert.equal(nodes[1].value,'Before');
    await button.fire('click');assert.ok(nodes.every(n=>!n.hidden));
    await button.fire('click');assert.equal(calls.length,1);
    await button.fire('click');nodes[2].value='Edited';nodes[2].fire('input');
    await button.fire('click');assert.deepEqual(calls[1],['Edited']);assert.equal(nodes[2].value,'Edited');
    session.dispose();
});
test('group disposed or edited while waiting cannot display stale results',async()=>{
    const {group,nodes}=fakeGroup(['old'],true);let finish;
    const session=createSlothWorkshopTranslationSession({labels:{translate:'Translate',original:'Original'},locale:'ko',request:()=>new Promise(r=>finish=r)});
    session.mount(group);
    const pending=group.button.fire('click');nodes[0].value='new';nodes[0].fire('input');finish(['stale']);await pending;
    assert.ok(!nodes[0].hidden);assert.equal(nodes[0].preview,undefined);
    const next=group.button.fire('click');session.dispose();finish(['late']);await next;assert.equal(nodes[0].preview,undefined);
});
test('all Workshop translation entry points are explicitly grouped, no background effects or persistence',()=>{
    const rt=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const health=readFileSync(new URL('./slothNexusHealthReviewDialog.js',import.meta.url),'utf8');
    for(const [start,end] of [['export async function migrateSlothNpcBook(','async function runReviewedSlothSidePrompts('],['export async function runSlothRetcon(','export async function runSlothRetconRestore('],['export async function runSlothSceneCompression(','export async function runNexusSceneMerge('],['export async function runNexusSceneSplit(','import { slothToastr']]){
        const part=rt.slice(rt.indexOf(start),rt.indexOf(end,rt.indexOf(start)+1));assert.match(part,/data-stmb-workshop-translation-group|reviewWorkshopBatch\(/);
    }
    assert.match(health,/data-stmb-workshop-translation-group/);
    assert.doesNotMatch(readFileSync(new URL('./slothWorkshopDraftTranslation.js',import.meta.url),'utf8'),/MutationObserver|ResizeObserver|setInterval|localStorage|saveWorldInfo|fetch\(/);
});


test('successful capacity-split pieces stay reusable after a later piece fails',async()=>{
    const cache=createSlothWorkshopTranslationCache();
    const request=(values,signal,onTranslated)=>requestSlothWorkshopTranslationParts(values,async parts=>{
        if(parts.length>1)throw Object.assign(Error('capacity'),{code:'STMB_SLOTH_INPUT_BUDGET'});
        if(parts[0]==='b')throw Error('provider failed');
        return ['A'];
    },signal,onTranslated);
    await assert.rejects(resolveSlothWorkshopTranslations(['a','b'],{cache,locale:'ko',request}),/provider failed/);
    assert.equal(cache.get('ko','a'),'A');
    assert.equal(cache.get('ko','b'),undefined);
    const calls=[];
    assert.deepEqual(await resolveSlothWorkshopTranslations(['a','b'],{cache,locale:'ko',request:async parts=>{calls.push(parts);return ['B'];}}),['A','B']);
    assert.deepEqual(calls,[['b']]);
});

test('Workshop title translation stays inline and editable titles retain their input shape',async()=>{
    const {group,nodes}=fakeGroup(['Title','Editable title','Body']);
    nodes[0].tagName='SPAN';nodes[1].tagName='INPUT';
    const session=createSlothWorkshopTranslationSession({labels:{translate:'Translate',original:'Original'},locale:'ko',request:async values=>values.map(x=>'T '+x)});
    session.mount(group);await group.button.fire('click');
    assert.equal(nodes[0].preview.tagName,'SPAN');
    assert.equal(nodes[1].preview.tagName,'INPUT');
    assert.equal(nodes[1].preview.readOnly,true);
    assert.equal(nodes[1].value,'Editable title');
    assert.equal(nodes[2].preview.tagName,'PRE');
    await group.button.fire('click');assert.ok(nodes.every(n=>!n.hidden));
    session.dispose();
});

test('shared Workshop preview notices start only for missing translations and finish before displaying',async()=>{
    const {group,nodes}=fakeGroup(['Original'],true),events=[];
    const session=createSlothWorkshopTranslationSession({
        labels:{translate:'Translate',original:'Original'},locale:'ko',
        onStart:()=>{events.push('start');return ()=>events.push('finish');},
        onPreview:()=>{assert.ok(nodes[0].hidden&&nodes[0].preview.readOnly);events.push('preview');},
        request:async sources=>{events.push('request');return sources.map(x=>'T '+x);}
    });
    session.mount(group);
    await group.button.fire('click');
    assert.deepEqual(events,['start','request','finish','preview']);
    await group.button.fire('click');
    assert.deepEqual(events,['start','request','finish','preview']);
    await group.button.fire('click');
    assert.deepEqual(events,['start','request','finish','preview','preview']);
    assert.equal(nodes[0].value,'Original');
    session.dispose();
});
test('Workshop translation failure and aborted results clear progress without a preview notice',async()=>{
    const {group}=fakeGroup(['Original']),events=[];let finish;
    const session=createSlothWorkshopTranslationSession({labels:{translate:'Translate',original:'Original'},locale:'ko',
        onStart:()=>{events.push('start');return ()=>events.push('finish');},
        onPreview:()=>events.push('preview'),onError:()=>events.push('error'),
        request:()=>new Promise((resolve,reject)=>finish={resolve,reject})});
    session.mount(group);
    let pending=group.button.fire('click');finish.reject(Error('offline'));await pending;
    assert.deepEqual(events,['start','finish','error']);
    pending=group.button.fire('click');session.dispose();finish.resolve(['late']);await pending;
    assert.deepEqual(events,['start','finish','error','start','finish']);
});


test('Workshop read-only translations reuse the original display element and raw source',async()=>{
    const {group,nodes}=fakeGroup(['Reason','**Result**\nOriginal memory.']),calls=[],renders=[];
    nodes[0].tagName='P';
    nodes[1].tagName='DIV';
    nodes[1].matches=q=>q==='.stmb-workshop-full-text';
    nodes[1].classList={add(){}};
    nodes[1].closest=q=>q==='details'?null:group;
    const session=createSlothWorkshopTranslationSession({
        labels:{translate:'Translate',original:'Original'},locale:'ko',
        renderMarkdown:(node,text)=>{renders.push(text);node.textContent='Rendered '+text;},
        request:async values=>{calls.push(values);return values.map(x=>'T '+x);}
    });
    session.mount(group);
    await group.button.fire('click');
    assert.equal(nodes[0].textContent,'T Reason');
    assert.equal(nodes[1].textContent,'Rendered T **Result**\nOriginal memory.');
    assert.ok(nodes.every(n=>!n.hidden&&!n.preview));
    await group.button.fire('click');
    assert.equal(nodes[0].textContent,'Reason');
    assert.equal(nodes[1].textContent,'Rendered **Result**\nOriginal memory.');
    await group.button.fire('click');
    assert.deepEqual(calls,[['Reason','**Result**\nOriginal memory.']]);
    assert.ok(renders.length>=3);
    session.dispose();
});

test('stored preview is default, original checkbox restores exact original, no API calls or editable mutation',async()=>{
    const {group,nodes}=fakeGroup(['Title','Saved body','Draft body']),calls=[],availability=[];
    nodes[0].tagName='SPAN';nodes[1].tagName='P';nodes[2].tagName='TEXTAREA';
    const session=createSlothWorkshopTranslationSession({labels:{translate:'Translate',original:'Original'},locale:'ko',
        renderMarkdown:()=>{},onStoredAvailability:value=>availability.push(value),
        request:async values=>{calls.push(values);return values.map(x=>'T '+x);}
    });
    session.mount(group);
    session.setStoredLookup(s=>({'Title':'Translated title','Saved body':'Translated body','Draft body':'Must not replace'})[s]);
    assert.equal(nodes[0].textContent,'Translated title');
    assert.equal(nodes[1].textContent,'Translated body');
    assert.equal(nodes[2].value,'Draft body');
    assert.equal(availability.at(-1),true);
    assert.equal(calls.length,0);
    session.setShowStored(false);
    assert.equal(nodes[0].textContent,'Title');
    assert.equal(nodes[1].textContent,'Saved body');
    session.setShowStored(true);
    await group.button.fire('click');
    assert.deepEqual(calls,[['Draft body']]);
    assert.equal(nodes[2].value,'Draft body');
    session.dispose();
});

test('proposal page translates distinct fields together on demand, without modifying or reversing originals',async()=>{
    const calls=[],groups=[fakeGroup(['Reason','Before'],true),fakeGroup(['Reason','After'],true)];
    const session=createSlothWorkshopTranslationSession({proposal:true,labels:{translate:'Translate',original:'Original'},
        locale:'ko',request:async values=>{calls.push(values);return values.map(x=>'번역 '+x);},
        reverseRequest:async()=>{throw new Error('Read-only translations cannot be reversed.');}});
    for(const {group,nodes} of groups){
        for(const node of nodes){node.ownerDocument=group.ownerDocument;node.hasAttribute=()=>false;}
        session.mount(group);
    }
    assert.equal(calls.length,0);
    assert.equal(await session.togglePage(),true);
    assert.deepEqual(calls,[['Reason','Before','After']]);
    assert.ok(groups.every(({nodes})=>nodes.every(n=>n.preview.readOnly&&n.hidden)));
    assert.equal(session.hasDirty(),false);
    assert.equal(await session.togglePage(),false);
    assert.equal(groups[1].nodes[1].value,'After');
    assert.equal(await session.togglePage(),true);
    assert.equal(calls.length,1);
    session.abort();
});

test('a conflicting preview ID stays original while independent mappings survive',()=>{
    const raw={translations:[{id:1,text:'one'},{id:1,text:'one'},{id:2,text:'two'},{id:2,text:'other'}]};
    assert.deepEqual(validateSlothWorkshopTranslations(raw,3,true),['one',null,null]);
    assert.throws(()=>validateSlothWorkshopTranslations(raw,3));
});
