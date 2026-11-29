import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSlothSharedTemplates,mergeSlothSideTemplates,normalizeSlothTrackerInterval,getSlothTrackerInterval} from './slothSharedSideLibrary.js';
test('shared library exposes Original prompts as read-only references and preserves owned Sloth identities',()=>{
 const original={key:'original-key',name:'Original',prompt:'text',enabled:true,settings:{lorebook:{targetLorebookName:'Other'}},triggers:{onInterval:{visibleMessages:10}}};
 const owned={key:'sloth-abc',name:'Shared',prompt:'new text',settings:{slothSharedPresetId:'sloth-abc'}};
 const records=projectSlothSharedTemplates({original,owned,clip:{key:'clip',name:'Clip',prompt:'text',specialKind:'clipReview'}});
 assert.deepEqual(records.map(r=>[r.id,r.builtin]),[['original:original-key',true],['sloth-abc',false]]);
 assert.deepEqual(mergeSlothSideTemplates([{id:'sloth-abc',text:'old'},{id:'sloth-def',text:'legacy'}],records).map(r=>[r.id,r.text]),[['sloth-def','legacy'],['original:original-key','text'],['sloth-abc','new text']]);
 assert.equal(records[0].destination,undefined);assert.equal(records[0].trackerInterval,undefined);
 assert.equal(original.settings.lorebook.targetLorebookName,'Other');assert.equal(original.enabled,true);
});
test('tracker interval is per character and defaults off',()=>{
 const settings={moduleSettings:{slothTrackerIntervals:{'[\"a.png\",\"sloth-abc\"]':12}}};
 assert.equal(getSlothTrackerInterval(settings,'sloth-abc',{avatarUrl:'a.png'}),12);
 assert.equal(getSlothTrackerInterval(settings,'sloth-abc',{avatarUrl:'b.png'}),0);
 for(const n of [-1,0,1.5,Infinity,10001,'bad'])assert.equal(normalizeSlothTrackerInterval(n),0);
});
