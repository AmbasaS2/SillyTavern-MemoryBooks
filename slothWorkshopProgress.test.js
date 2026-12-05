import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('function startSlothProgressNotice('),source.indexOf('function showSlothTranslationPreviewNotice('));
function setup(){
    const events=[],toast={stop(){}};
    let ownerOpen=true;
    const run=vm.runInNewContext(helper+'\nrunWorkshopModelTask',{
        t:value=>value,getStmbChatKey:()=> 'chat',
        toastr:{info(message){assert.equal(ownerOpen,false);events.push(['toast',message]);return toast;},clear(value,options){assert.equal(value,toast);assert.equal(options.force,true);events.push(['clear']);}},
        setSlothCollectionProgress(key,message){events.push(['status',key,message]);}
    });
    return {events,run,options:{ref:{},kind:'retcon',onBackground:async()=>{ownerOpen=false;events.push(['close']);},verifyOrigin(){} }};
}
test('Workshop closes its owner before model work and clears only its own toast before review',async()=>{
    const {events,run,options}=setup();
    const result=await run(options,async()=>{events.push(['request']);return 'draft';},'draft');
    assert.equal(result,'draft');
    assert.deepEqual(events,[['close'],['toast','Writing memory drafts…'],['status','chat','Writing memory drafts…'],['request'],['clear'],['status','chat','']]);
});
test('Workshop request failure and cancellation release progress without opening another modal',async()=>{
    const {events,run,options}=setup();
    await assert.rejects(run(options,async()=>{throw Error('model rejected');}),/model rejected/);
    assert.deepEqual(events.slice(-2),[['clear'],['status','chat','']]);
    const aborted=new AbortController();aborted.abort();
    const count=events.length;
    await assert.rejects(run({...options,signal:aborted.signal},async()=>assert.fail('must not request')));
    assert.equal(events.length,count);
});
