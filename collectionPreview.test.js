import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const src=file('collectionCompanions.js').replace(/^import .*$/gm,'').replaceAll('export ','');
const tr=file('slothWorkshopDraftTranslation.js');
const plan=tr.slice(tr.indexOf('export function isClearlyInWorkshopTarget'),tr.indexOf('export function createSlothWorkshopTranslationSession')).replaceAll('export ','');
function fixture(){
    const calls=[];
    const env={stableHashString:()=> '00000011',slothDebug:{error:(_,e)=>{throw e;}},
        __slbLoreLibraryBridge:{apiVersion:1,onMemoriesSaved:books=>calls.push(books)}};
    vm.runInNewContext(src+'\n'+plan,env);
    const scene={uid:0,comment:'First',content:'Body\r\nLine',key:['First']};
    const old={uid:0,comment:'Core',content:'Old'},updated={...old,content:'New'};
    const args={options:{translateCollected:true},roles:{memory:'M',nexus:'N'},
        scenes:[scene],edits:[{uid:0,title:'Core',before:'Old',after:'New'}],
        states:[{name:'M',original:{entries:{}},staged:{entries:{0:scene}}},
            {name:'N',original:{entries:{0:old}},staged:{entries:{0:updated}}}]};
    return {env,calls,args};
}
test('preview remains local until notified and maps only final text in each book',async()=>{
    const {env,calls,args}=fixture();
    const preview=env.createCollectionPreviewCache();
    const original=JSON.stringify(args);
    await env.resolveSlothWorkshopTranslations(['First','Body\nLine','Core','Old','New','한국어'],{
        locale:'ko-KR',cache:preview,request:async values=>values.map(x=>'번역 '+x)});
    assert.equal(calls.length,0);
    assert.equal(preview.get('ko-KR','한국어'),'한국어');
    await env.notifyCollected({...args,preview});
    assert.equal(calls.length,1);
    const [m,n]=calls[0].map(b=>b.changes[0].preview);
    assert.equal(m.fields.content.source,'Body\r\nLine');
    assert.equal(m.fields.content.text,'번역 Body\nLine');
    assert.equal(m.fields.comment.text,'번역 First');
    assert.equal(n.fields.content.text,'번역 New');
    assert.equal(n.fields.comment.text,'번역 Core');
    assert.equal(m.fields.key,undefined);
    assert.equal(JSON.stringify(args),original);
});
test('no transfer for disabled integration, unrelated text, prior operations or missing results',async()=>{
    const {env,calls,args}=fixture();
    const preview=env.createCollectionPreviewCache();
    preview.set('ko','Old','이전');
    preview.set('ko','First','제목');
    await env.notifyCollected({...args,options:{translateCollected:false},preview});
    assert.equal(calls.length,0);
    await env.notifyCollected({...args,preview});
    assert.equal(calls[0][1].changes[0].preview,undefined);
    assert.equal(calls[0][0].changes[0].preview.fields.content,undefined);
    await env.notifyCollected(args);
    assert.equal(calls[1][0].changes[0].preview,undefined);
    assert.equal(env.createCollectionPreviewCache().get('ko','First'),undefined);
});
