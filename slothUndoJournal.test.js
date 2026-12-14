import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createSlothUndoJournal,appendSlothUndoBook,readySlothUndoJournal,validateSlothUndoOrigin,stageSlothUndoBooks,restoreSlothUndoMarkers,getInheritedSlothUndoOrigin,hasLocalSlothUndoPending} from './slothUndoJournal.js';
const hash=v=>createHash('sha256').update(v).digest('hex');
const roles={nexus:'N',memory:'M'},chatKey='chat';
const N={entries:{1:{uid:1,content:'before',constant:true},9:{uid:9,content:'protected',outletName:'x'}}},M={entries:{2:{uid:2,content:'old scene',STMB_chatId:'c',STMB_sourceRanges:[[0,1]],constant:true}}};
const afterN=structuredClone(N),afterM=structuredClone(M);
afterN.entries[1].content='after';afterM.entries[2].constant=false;afterM.entries[3]={uid:3,content:'new scene',constant:true};
const side={entries:{7:{uid:7,content:'old side'}}},afterSide={entries:{7:{uid:7,content:'new side'}}};
const chat=Array.from({length:6},(_,id)=>({mes:'m'+id,name:'x',is_system:false}));
const receipt={chatKey,books:roles,savedRanges:[[0,1]]},markers={slothCollection:receipt,other:{keep:true}};
const current={chatKey,books:roles,savedRanges:[[0,5]],undoTransactionId:'one'};
const state=(name,original,staged)=>({name,original,staged});
function journal(){let j=createSlothUndoJournal({id:'one',chatKey,roles,states:[state('N',N,afterN),state('M',M,afterM)],chat,sourceIds:[2,3,4,5],markers,chatIds:['c']},hash);
 j=appendSlothUndoBook(j,state('S',side,afterSide),hash);return readySlothUndoJournal(j,current,hash);}
const fresh=()=>new Map([['N',structuredClone(afterN)],['M',structuredClone(afterM)],['S',structuredClone(afterSide)]]);
test('only a valid marker for another chat of the same character is treated as inherited',()=>{
 const ref={type:'character',avatarUrl:'A.png',fileName:'branch'};
 const pending={version:1,id:'one',chatKey:'character:A.png:parent'};
 assert.equal(getInheritedSlothUndoOrigin(pending,ref).fileName,'parent');
 assert.equal(hasLocalSlothUndoPending({slothUndoPending:pending},ref),false);
 for(const other of ['character:A.png:branch','character:B.png:parent','group:42:parent','character:A.png:../parent']){
  assert.equal(hasLocalSlothUndoPending({slothUndoPending:{...pending,chatKey:other}},ref),true);
 }
 assert.equal(hasLocalSlothUndoPending({slothUndoPending:{...pending,version:2}},ref),true);
});
test('inverse restores Nexus content, Scene creation and rotation, Side Prompt and receipt without touching protected entries',()=>{
 const j=journal(),m={...markers,slothCollection:current};
 assert.equal(validateSlothUndoOrigin(j,{chatKey,roles,markers:m,chat},hash),true);
 const states=stageSlothUndoBooks(j,fresh(),hash);
 assert.deepEqual(states.map(s=>s.staged),[N,M,side]);
 assert.deepEqual(restoreSlothUndoMarkers(m,j),markers);
});
test('all books and chat identity must match; no partial overwrite on changed or missing book',()=>{
 const j=journal(),books=fresh();books.get('S').entries[7].content='later edit';
 assert.throws(()=>stageSlothUndoBooks(j,books,hash),/changed/);
 books.delete('S');assert.throws(()=>stageSlothUndoBooks(j,books,hash),/missing/);
 for(const input of [{chatKey:'other'},{roles:{nexus:'N',memory:'other'}},{markers:{...markers,slothCollection:{...current,undoTransactionId:'another'}}},{chat:chat.map((m,i)=>i===2?{...m,mes:'edited'}:m)}]){
  assert.throws(()=>validateSlothUndoOrigin(j,{chatKey,roles,markers:{...markers,slothCollection:current},chat,...input},hash));
 }
});
test('verified tail deletion only; prior coverage, middle deletion and ambiguous conflict block',()=>{
 const j=journal(),deletion={start:4,end:5,previousLength:6,currentLength:4,receiptDigest:hash(JSON.stringify(current))};
 const conflict={chatKey,books:roles,from:4,reason:'delete'};
 const context={chatKey,roles,markers:{...markers,slothCollection:current,slothSourceConflict:conflict},chat:chat.slice(0,4),deletion};
 assert.equal(validateSlothUndoOrigin(j,context,hash),true);
 assert.throws(()=>validateSlothUndoOrigin(j,{...context,deletion:null},hash));
 assert.throws(()=>validateSlothUndoOrigin(j,{...context,deletion:{...deletion,end:4}},hash));
 assert.throws(()=>validateSlothUndoOrigin({...j,priorThrough:4},context,hash));
 assert.throws(()=>validateSlothUndoOrigin(j,{...context,deletion:{...deletion,receiptDigest:'stale'}},hash));
});
test('retry after book save is idempotent, prepared history cannot be used, repeated book updates merge inverse',()=>{
 const j=journal(),books=fresh();books.set('N',structuredClone(N));
 assert.throws(()=>stageSlothUndoBooks(j,books,hash));
 assert.deepEqual(stageSlothUndoBooks({...j,phase:'undoing'},books,hash).map(s=>s.staged),[N,M,side]);
 assert.throws(()=>validateSlothUndoOrigin({...j,phase:'prepared'},{chatKey,roles,markers:{slothCollection:current},chat},hash));
 let prepared=createSlothUndoJournal({id:'one',chatKey,roles,states:[state('N',N,afterN),state('M',M,afterM)],chat,sourceIds:[2,3],markers,chatIds:['c']},hash);
 const later=structuredClone(afterN);later.entries[1].content='side in Nexus';
 prepared=appendSlothUndoBook(prepared,state('N',afterN,later),hash);
 prepared=readySlothUndoJournal(prepared,current,hash);
 const currentBooks=fresh();currentBooks.set('N',later);
 assert.deepEqual(stageSlothUndoBooks(prepared,currentBooks,hash)[0].staged,N);
});

test('pending undo marker must identify this journal and is cleared only with receipt restoration',()=>{
 const j=journal(),pending={version:1,chatKey,id:j.id},m={...markers,slothCollection:current,slothUndoPending:pending};
 assert.equal(validateSlothUndoOrigin({...j,phase:'undoing'},{chatKey,roles,markers:m,chat},hash),true);
 assert.throws(()=>validateSlothUndoOrigin(j,{chatKey,roles,markers:{...m,slothUndoPending:{...pending,id:'different'}},chat},hash),/different undo/);
 assert.deepEqual(restoreSlothUndoMarkers(m,j),markers);
});

test('only an explicit latest edit undo accepts a mismatch and keeping the original requires exact source proof',()=>{
 const j=journal(),conflict={version:1,reason:'edit',chatKey,books:roles,from:5};
 const m={...markers,slothCollection:current,slothSourceConflict:conflict};
 const ctx={chatKey,roles,markers:m,chat};
 const changed={...ctx,chat:chat.map((msg,i)=>i===5?{...msg,mes:'swipe',swipe_id:1}:msg)};
 assert.throws(()=>validateSlothUndoOrigin(j,changed,hash));
 assert.throws(()=>validateSlothUndoOrigin(j,{...changed,editMode:'verify'},hash));
 assert.equal(validateSlothUndoOrigin(j,{...ctx,editMode:'verify'},hash),true);
 const undo={...changed,editMode:'undo'};
 assert.equal(validateSlothUndoOrigin(j,undo,hash),true);
 const damaged=structuredClone(j);damaged.source.at(-1)[1]=null;
 assert.throws(()=>validateSlothUndoOrigin(damaged,undo,hash),{code:'STMB_SLOTH_UNDO_SOURCE'});
 assert.throws(()=>validateSlothUndoOrigin(j,{...undo,markers:{...m,slothManualBoundary:{start:4}}},hash),{code:'STMB_SLOTH_UNDO_BOUNDARY'});
 for(const patch of [{chatKey:'branch'},{from:1},{from:6},{books:{...roles,nexus:'other'}},{reason:'delete'}])
  assert.throws(()=>validateSlothUndoOrigin(j,{...undo,markers:{...m,slothSourceConflict:{...conflict,...patch}}},hash));
 for(const altered of [chat.slice(0,5),chat.map((msg,i)=>i===5?{...msg,is_system:true}:msg)])
  assert.throws(()=>validateSlothUndoOrigin(j,{...undo,chat:altered},hash),{code:'STMB_SLOTH_UNDO_VISIBILITY'});
});
