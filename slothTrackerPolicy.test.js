import test from 'node:test';
import assert from 'node:assert/strict';
import {planSlothTracker,makeSlothTrackerCheckpoint,makeSlothTrackerPending,stageSlothTrackerReceipt,reconcileSlothTrackerReceipt,SLOTH_TRACKER_RECEIPTS} from './slothTrackerPolicy.js';
const chat=Array.from({length:12},(_,i)=>({mes:'m'+i,is_system:i%3===0}));
const fp=(messages,ranges)=>JSON.stringify(ranges.map(([a,b])=>messages.slice(a,b+1).map(m=>m.mes)));
test('trackers count visible messages, stay independent and retain unchecked backlog after failed attempt',()=>{
 assert.equal(planSlothTracker(chat,'chat',null,0,fp),null);
 assert.equal(planSlothTracker(chat.slice(0,3),'chat',null,3,fp),null);
 const plan=planSlothTracker(chat,'chat',null,3,fp);
 assert.deepEqual(plan.ids,[1,2,4,5,7,8,10,11]);
 const attempted=makeSlothTrackerCheckpoint(chat,'chat',11,fp,-1);
 assert.equal(planSlothTracker(chat,'chat',attempted,3,fp),null);
 const longer=[...chat,...Array.from({length:3},(_,i)=>({mes:'n'+i}))];
 const retry=planSlothTracker(longer,'chat',attempted,3,fp);
 assert.equal(retry.ids[0],1);
 const checked={...attempted,checkedThrough:11};
 assert.deepEqual(planSlothTracker(longer,'chat',checked,3,fp).ids,[12,13,14]);
 const changed=structuredClone(longer);changed[1].mes='edited';
 assert.deepEqual(planSlothTracker(changed,'chat',checked,3,fp),{blocked:true});
 assert.deepEqual(planSlothTracker(longer,'other',checked,3,fp),{blocked:true});
});
test('tracker bounded processing keeps oldest unprocessed source rather than skipping it',()=>{
 const long=Array.from({length:500},(_,i)=>({mes:String(i)}));
 const p=planSlothTracker(long,'chat',null,500,fp);
 assert.equal(p.ids.length,200);assert.equal(p.ids[0],0);assert.equal(p.ids.at(-1),199);assert.equal(p.attemptedThrough,499);
});

test('recover a committed tracker save without repeating AI after a failed checkpoint write',()=>{
    const hash=value=>'hash:'+value;
    const before={entries:{4:{uid:4,content:'before'}},extensions:{other:true}};
    const staged={entries:{4:{uid:4,content:'updated'},5:{uid:5,content:'new'}},extensions:{other:true}};
    const attempt=makeSlothTrackerCheckpoint(chat,'chat',11,fp,-1);
    const pending=makeSlothTrackerPending(attempt,{id:'attempt-1',name:'NPC',isNew:false,destinationKey:'NPC',storyKey:'story',reviewedThrough:8,original:before,hash});
    assert.deepEqual(reconcileSlothTrackerReceipt(before,pending,'npc',hash),{status:'not-saved',next:attempt});
    stageSlothTrackerReceipt(staged,before,pending,'npc',hash);
    assert.equal(staged.extensions.other,true);
    const result=reconcileSlothTrackerReceipt(staged,pending,'npc',hash);
    assert.equal(result.status,'committed');
    assert.equal(result.next.checkedThrough,8);
    assert.equal(result.next.attemptedThrough,11);
    assert.equal(result.next.pendingSave,undefined);
    // An unrelated later edit is not a reason to regenerate already saved work.
    staged.entries[9]={uid:9,content:'unrelated'};
    assert.equal(reconcileSlothTrackerReceipt(staged,pending,'npc',hash).status,'committed');
    staged.entries[4].content='modified after save';
    assert.equal(reconcileSlothTrackerReceipt(staged,pending,'npc',hash).status,'conflict');
    assert.equal(reconcileSlothTrackerReceipt(null,pending,'npc',hash).status,'conflict');
    assert.equal(reconcileSlothTrackerReceipt({entries:staged.entries},pending,'npc',hash).status,'conflict');
    assert.equal(reconcileSlothTrackerReceipt(staged,pending,'other',hash).status,'conflict');
});
test('unwritten new tracker book can clear only the pending marker; mismatched receipt blocks',()=>{
    const hash=value=>'hash:'+value;
    const original={entries:{}};
    const attempt=makeSlothTrackerCheckpoint(chat,'chat',11,fp,-1);
    const pending=makeSlothTrackerPending(attempt,{id:'new',name:'Diary',isNew:true,destinationKey:'create',storyKey:'story',reviewedThrough:11,original,hash});
    assert.deepEqual(reconcileSlothTrackerReceipt(null,pending,'diary',hash),{status:'not-saved',next:attempt});
    const staged={entries:{1:{uid:1,content:'new'}}};
    stageSlothTrackerReceipt(staged,original,pending,'diary',hash);
    staged.extensions[SLOTH_TRACKER_RECEIPTS][JSON.stringify(['chat','diary'])].checkedThrough=10;
    assert.equal(reconcileSlothTrackerReceipt(staged,pending,'diary',hash).status,'conflict');
});
