import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./index.js',import.meta.url),'utf8');
const start=source.indexOf('function mountSlothPromptLibraries(');
const end=source.indexOf('\nfunction getSlothProfileConfiguration(',start);
function fixture(){
    const calls=[];
    const settings={id:'current'};
    const slots=new Map();
    const makeSlot=(name,open=false)=>{
        const drawer=new EventTarget();
        drawer.open=open;
        const slot={firstElementChild:null,closest:()=>drawer};
        slots.set(name,slot);
        const toggle=value=>{drawer.open=value;drawer.dispatchEvent(new Event('toggle'));};
        return {slot,drawer,toggle};
    };
    const content={
        querySelector:selector=>slots.get(selector.match(/slot="([^"]+)"/)[1]),
        contains:slot=>[...slots.values()].includes(slot),
    };
    const mount=name=>(slot,actual)=>{assert.equal(actual,settings);calls.push(name);slot.firstElementChild={draft:''};};
    const bind=vm.runInNewContext(source.slice(start,end)+'\nmountSlothPromptLibraries',{
        mountSlothCollectionPrompts:mount('summary'),mountSlothSidePromptSettings:mount('side'),
    });
    return {makeSlot,slots,calls,bind:()=>bind(content,settings)};
}
test('closed prompt drawers create no editors on popup open; mount once on demand',()=>{
    const f=fixture(),summary=f.makeSlot('summary'),side=f.makeSlot('side');
    f.bind();assert.deepEqual(f.calls,[]);
    summary.toggle(false);assert.deepEqual(f.calls,[]);
    summary.toggle(true);assert.deepEqual(f.calls,['summary']);
    summary.slot.firstElementChild.draft='unsaved';
    summary.toggle(false);summary.toggle(true);f.bind();
    assert.equal(summary.slot.firstElementChild.draft,'unsaved');
    side.toggle(true);side.toggle(false);side.toggle(true);
    assert.deepEqual(f.calls,['summary','side']);
});
test('refresh binds newly rendered placeholders, not detached drawers; restored open drawer mounts immediately',()=>{
    const f=fixture(),old=f.makeSlot('summary');f.bind();
    const next=f.makeSlot('summary',true),side=f.makeSlot('side');
    f.bind();assert.deepEqual(f.calls,['summary']);
    old.toggle(true);assert.deepEqual(f.calls,['summary']);
    assert.ok(next.slot.firstElementChild);
    side.toggle(true);assert.deepEqual(f.calls,['summary','side']);
});
test('refresh preserves mounted editors only and mounts after restoring drawer state',()=>{
    const refresh=source.slice(source.indexOf('async function refreshPopupContent('),source.indexOf('function processExistingMessages('));
    assert.match(refresh,/promptLibraries = .*\.filter\(slot=>slot\.firstElementChild\)/);
    assert.ok(refresh.indexOf('drawer.open = open')<refresh.indexOf('mountSlothPromptLibraries(content,settings)'));
});
