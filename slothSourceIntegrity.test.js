import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectSlothSourceMutation,stageSlothSourceRepair,repairSlothSourceMarkers} from './slothSourceIntegrity.js';
import {createSlothBoundaryResolver} from './slothMemoryBoundary.js';
const chatKey='a',roles={nexus:'N',memory:'M'};
const book={entries:{
  1:{uid:1,STMB_chatId:'a',STMB_start:0,STMB_end:2,content:'first'},
  2:{uid:2,STMB_chatId:'a',STMB_sourceRanges:[[5,6],[9,9]],STMB_collectedRanges:[[5,6]],content:'second',constant:true},
  3:{uid:3,STMB_chatId:'b',STMB_start:0,STMB_end:20,content:'other chat'},
}};
const markers={slothCollection:{chatKey,books:roles,savedRanges:[[0,2],[5,6]]},slothAutomatic:{chatKey,through:9}};
const context={markers,chatKey,roles,memoryBook:book,chatIds:['a']};
test('deleting uncollected tail does not mark valid source stale; deleting a gap shifts later source indices',()=>{
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'delete',start:10}}),null);
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'edit',start:4}}),null);
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'delete',start:4}}).from,4);
 assert.equal(inspectSlothSourceMutation({...context,change:{kind:'edit',start:9}}).from,9);
});
test('repair only invalidates numeric source metadata for this chat, retaining original UID, content and recall',()=>{
 const {staged,changed}=stageSlothSourceRepair(book,['a'],4);
 assert.deepEqual(changed,['2']);
 assert.deepEqual(staged.entries[1],book.entries[1]);
 assert.deepEqual(staged.entries[3],book.entries[3]);
 assert.equal(staged.entries[2].uid,2);assert.equal(staged.entries[2].content,'second');assert.equal(staged.entries[2].constant,true);
 assert.deepEqual(staged.entries[2].STMB_slothInvalidSource.STMB_sourceRanges,[[5,6],[9,9]]);
 assert.deepEqual(staged.entries[2].STMB_collectedRanges,[]);
 assert.equal(staged.entries[2].STMB_sourceRanges,undefined);
 assert.deepEqual(stageSlothSourceRepair(staged,['a'],4).changed,[]);
 assert.deepEqual(book.entries[2].STMB_sourceRanges,[[5,6],[9,9]]);
});
test('conflict suppresses divider until verified correction and does not fabricate saved ranges',()=>{
 const conflict=inspectSlothSourceMutation({...context,change:{kind:'delete',start:4}});
 const stale={...markers,slothSourceConflict:conflict};
 const resolver=createSlothBoundaryResolver(()=> 'proof');
 const chat=Array.from({length:10},()=>({mes:'x'}));
 assert.equal(resolver.resolve({...context,chat,markers:stale}),null);
 const review={version:1,chatKey,ranges:[[4,5]],fingerprint:'proof'};
 const fixed=repairSlothSourceMarkers(stale,conflict,roles,review);
 assert.deepEqual(fixed.slothCollection.savedRanges,[[0,2]]);
 assert.equal(fixed.slothAutomatic,undefined);assert.equal(fixed.slothSourceConflict,undefined);
 assert.deepEqual(fixed.slothLegacyCoverage['["N","M"]'],review);
});
