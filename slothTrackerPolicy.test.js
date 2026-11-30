import test from 'node:test';
import assert from 'node:assert/strict';
import {planSlothTracker,makeSlothTrackerCheckpoint} from './slothTrackerPolicy.js';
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
