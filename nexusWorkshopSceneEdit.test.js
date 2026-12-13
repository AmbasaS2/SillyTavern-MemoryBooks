import test from 'node:test';
import assert from 'node:assert/strict';
import {storedSceneCatalog,inspectStoredSceneSelection,stageStoredSceneEdit,validateStoredSplitDraft,validateStoredMergeCandidates} from './nexusWorkshopSceneEdit.js';
import {readSlothBookCoverage} from './slothMemoryBoundary.js';
import {readSlothRecallOrder,sceneNumberFromTitle} from './nexusSceneRotation.js';
import {workshopSceneBatches} from './slothWorkshopMaintenance.js';
const body=text=>'**Timeline**: yesterday\n\n**Scene**\n'+text+'\n\n**Result**\nCompleted.';
const entry=(uid,origin)=>({uid,comment:String(uid+1).padStart(3,'0')+' - Event '+uid,content:body('First incident concluded. Second incident concluded.'),stmemorybooks:true,constant:false,vectorized:true,selective:true,disable:false,key:['event'],...(origin?{STMB_chatId:origin,STMB_sourceRanges:[[uid*10,uid*10+9]],STMB_collectedRanges:[[uid*10,uid*10+9]]}:{STMB_slothRetconGenerated:true})});
const fixture=()=>({entries:Object.fromEntries([entry(0,'deleted-chat'),entry(1,'other-chat'),entry(2),entry(3,'other-chat'),entry(4)].map(e=>[e.uid,e]))});
const createEntry=book=>{const uid=Math.max(-1,...Object.keys(book.entries).map(Number))+1;return book.entries[uid]={uid};};
const draft=(title,text='Completed event')=>({title,content:body(text),keywords:[title]});
const numbers=book=>{const o=readSlothRecallOrder(book);return [...o.olderUids,...o.recentUids].map(uid=>sceneNumberFromTitle(book.entries[uid].comment));};
const coverage=book=>['deleted-chat','other-chat'].map(id=>readSlothBookCoverage(book,[id]));
test('saved catalog includes deleted-chat, unrelated origin and created memories without exposing their metadata',()=>{
  const book=fixture(),catalog=storedSceneCatalog(book);
  assert.equal(catalog.length,5);
  assert.ok(catalog.every(e=>!Object.hasOwn(e,'chatId')&&!Object.hasOwn(e,'ranges')));
  assert.equal(workshopSceneBatches(catalog,{merge:true,storedOnly:true}).count,5);
  assert.equal(validateStoredMergeCandidates(book,catalog,{candidates:[{uids:[0,1,2]}]})[0].sourceUids.length,3);
});
test('merge across chats and generated memories preserves each old source coverage and renumbers',()=>{
  const book=fixture(),before=structuredClone(book);
  const result=stageStoredSceneEdit(book,{sourceUids:[0,1,2],parts:[draft('Merged')],createEntry});
  assert.deepEqual(book,before);
  assert.deepEqual(coverage(result.proposedMemory),coverage(book));
  assert.deepEqual(numbers(result.proposedMemory),[1,2,3]);
  for(const uid of [0,1,2]){
    const old=result.proposedMemory.entries[uid];
    assert.ok(old.disable&&old.STMB_slothWorkshopReplaced);assert.equal(old.content,book.entries[uid].content);
  }
  const merged=result.proposedMemory.entries[result.writes[0].uid];
  assert.equal(merged.STMB_chatId,undefined);
  assert.deepEqual(merged.STMB_collectedRanges,[]);
  const repeated=stageStoredSceneEdit(result.proposedMemory,{sourceUids:[merged.uid,3],parts:[draft('Again')],createEntry});
  assert.deepEqual(coverage(repeated.proposedMemory),coverage(book));assert.deepEqual(numbers(repeated.proposedMemory),[1,2]);
});
test('split without source chat, repeat merge/split, maintain coverage and chronology',()=>{
  const book=fixture();
  for(const uid of [0,2]){
    const plan=inspectStoredSceneSelection(book,[uid],{split:true});
    const parts=validateStoredSplitDraft(plan,{parts:[{...draft('First'),evidence:'First incident concluded.'},{...draft('Second'),evidence:'Second incident concluded.'}]});
    const result=stageStoredSceneEdit(book,{sourceUids:[uid],parts,split:true,createEntry});
    assert.deepEqual(numbers(result.proposedMemory),[1,2,3,4,5,6]);
    assert.deepEqual(coverage(result.proposedMemory),coverage(book));
    const repeated=stageStoredSceneEdit(result.proposedMemory,{sourceUids:result.writes.map(x=>x.uid),parts:[draft('Together')],createEntry});
    assert.deepEqual(numbers(repeated.proposedMemory),[1,2,3,4,5]);
    assert.deepEqual(coverage(repeated.proposedMemory),coverage(book));
  }
});
test('protected and disabled entries remain outside Workshop selection; invented evidence is rejected',()=>{
  const book=fixture();book.entries[0].disable=true;book.entries[1].outletName='protected';book.entries[3].decorators=['@@']; 
  assert.deepEqual(storedSceneCatalog(book).map(e=>e.uid),[2,4]);
  assert.throws(()=>inspectStoredSceneSelection(book,[0,2]));
  const plan=inspectStoredSceneSelection(book,[2],{split:true});
  assert.throws(()=>validateStoredSplitDraft(plan,{parts:[{...draft('One'),evidence:'fabricated quote'},{...draft('Two'),evidence:'Second incident concluded.'}]}));
});

test('old archive metadata without verifiable original ranges does not exclude active stored Scenes',()=>{
  const book=fixture();
  book.entries[0].STMB_slothSceneSplitFrom={version:1,sourceUid:999,sourceNumber:1,completionOrder:'original',partIndex:0,partsTotal:2};
  delete book.entries[0].STMB_sourceRanges;
  assert.ok(storedSceneCatalog(book).some(e=>e.uid===0));
  const result=stageStoredSceneEdit(book,{sourceUids:[0,1],parts:[draft('Merged')],createEntry});
  assert.ok(result.proposedMemory.entries[0].disable);
  assert.ok(result.proposedMemory.entries[result.writes[0].uid].content.includes('Completed'));
});

test('merge preview title and language do not identify or modify source records',()=>{
    const book=fixture(),snapshot=structuredClone(book),catalog=storedSceneCatalog(book);
    const row={uids:[0,3],displayTitle:'숲에서의 만남',reason:'같은 사건입니다.',evidence:['uid 0: “First incident concluded.”','uid 3: 같은 날의 결말입니다.']};
    const [choice]=validateStoredMergeCandidates(book,catalog,{candidates:[row]});
    assert.equal(choice.displayTitle,row.displayTitle);
    assert.deepEqual(choice.evidence,row.evidence);
    assert.deepEqual(choice.plan.sourceEntries.map(e=>e.comment),choice.titles);
    assert.throws(()=>validateStoredMergeCandidates(book,catalog,{candidates:[{...row,uids:[0,999]}]}));
    assert.throws(()=>validateStoredMergeCandidates(book,catalog,{candidates:[{...row,evidence:['uid 1: wrong source']}]}),
        {code:'STMB_SLOTH_WORKSHOP_EVIDENCE'});
    assert.deepEqual(validateStoredMergeCandidates(book,catalog,{candidates:[]}),[]);
    let skipped=0;
    const accepted=validateStoredMergeCandidates(book,catalog,{candidates:[
        {...row,uids:[0,999]},row,null,{...row,evidence:['uid 1: wrong source']},{...row,uids:[3,0]}
    ]},count=>{skipped+=count;});
    assert.equal(skipped,3);
    assert.deepEqual(accepted.map(c=>c.sourceUids),[[0,3]]);
    assert.throws(()=>validateStoredMergeCandidates(book,catalog,{candidates:[{}]}));
    assert.deepEqual(book,snapshot);
});
