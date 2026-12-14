import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {createSlothUndoJournal,appendSlothUndoBook,readySlothUndoJournal,validateSlothUndoOrigin,stageSlothUndoBooks,restoreSlothUndoMarkers} from './slothUndoJournal.js';
import {getSlothSourceConflict,makeSlothDeletionRebase,verifiedSlothDeletionRebase} from './slothSourceIntegrity.js';
import {commitVerifiedWorldInfoBooks} from './nexusCollectionCommit.js';
import {slothSourceRanges} from './nexusCollectionPolicy.js';
const hash=x=>createHash('sha256').update(x).digest('hex');
const snapshot=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const source=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
const runtime=source.slice(source.indexOf('export async function runSlothUndoLatest('),source.indexOf('export async function runSlothTrackers(')).replace('export async function','async function');
const roles={nexus:'N',memory:'M'},chatKey='chat',clone=structuredClone;
function fixture({automatic=false,failReceipt=false,cancel=false,hide=false,failUnhide=false,prepared=false,missing=false}={}){
    const ref={type:'character',fileName:'c'},chat=Array.from({length:6},(_,i)=>({mes:'m'+i,name:'A',is_user:true}));
    const original={N:{entries:{1:{uid:1,content:'before'}}},M:{entries:{2:{uid:2,content:'old',STMB_chatId:'c',STMB_sourceRanges:[[0,1]]}}},S:{entries:{7:{uid:7,content:'side before'}}}};
    const after=clone(original);after.N.entries[1].content='after';after.M.entries[3]={uid:3,content:'new',STMB_chatId:'c',STMB_sourceRanges:[[2,5]]};after.S.entries[7].content='side after';
    const beforeReceipt={chatKey,books:roles,savedRanges:[[0,1]]},receipt={chatKey,books:roles,savedRanges:[[0,5]],undoTransactionId:'one'};
    let markers={slothCollection:beforeReceipt,other:'keep'};
    if(hide)chat[1].is_system=true;
    const state=name=>({name,original:original[name],staged:after[name]});
    let journal=createSlothUndoJournal({id:'one',chatKey,roles,states:[state('N'),state('M')],chat,sourceIds:[2,3,4,5],markers,chatIds:['c'],hideRanges:hide?[[2,2],[4,4]]:[]},hash);
    journal=appendSlothUndoBook(journal,state('S'),hash);
    if(!prepared)journal=readySlothUndoJournal(journal,receipt,hash);
    if(hide)for(const id of journal.hiddenIds)chat[id].is_system=true;
    markers={...markers,slothCollection:receipt};
    if(missing)journal=null;
    if(automatic){chat.splice(4);markers.slothSourceConflict={version:1,chatKey,from:4,reason:'delete',books:roles,rebase:makeSlothDeletionRebase({exact:true,start:4,end:5,count:2,previousLength:6,currentLength:4},chat,hash,'del',{memoryBook:after.M,chatIds:['c'],markers})};}
    let persisted=clone(markers),storedChat=clone(chat),books=clone(after),writes=[],events=[],localConflict=false,failAfterFirst=false;
    const stored=()=>[{chat_metadata:{STMemoryBooks:clone(persisted)}},...clone(storedChat)];
    const conflict=()=>new Error('persisted conflict');
    const check=()=>{if(snapshot(storedChat)!==snapshot(chat)||snapshot(persisted)!==snapshot(markers))throw conflict();};
    const env={structuredClone,Map,Set,console,collectorBusy:false,isSlothRoleSyncPending:()=>false,
        getCurrentStmbChatRef:()=>ref,getStmbChatKey:()=>chatKey,extension_settings:{STMemoryBooks:{moduleSettings:{slothAutoRollbackEnabled:true}}},
        recentSlothCollectionResult:{chatKey},getSlothRecentCollectionResult:()=>true,
        getMemoryBooksMode:()=> 'sloth',getSceneMarkers:()=>markers,chat,getNexusRoleResolutionForChatRef:role=>({name:roles[role]}),
        assertSlothBookRoles(){},assertSideRenameReady(){},refreshSlothPaidDraft:async()=>false,isSlothRecoveryUnavailable:()=>false,
        readUndoHistory:async()=>({journal:clone(journal)}),writeUndoHistory:async(handle,next)=>{events.push('journal:'+next.phase);journal=clone(next);handle.journal=clone(next);},
        getSlothSourceConflict,verifiedSlothDeletionRebase,sha256:hash,canonicalSlothWriteSnapshot:snapshot,slothWriteConflict:conflict,
        slothSourceRanges,hideChatMessageRange:async(start,end,unhide)=>{
            assert.equal(unhide,true);
            if(failUnhide&&start===4){failUnhide=false;throw Error('Hide write failed');}
            for(let id=start;id<=end;id++){chat[id].is_system=false;storedChat[id].is_system=false;}
        },
        readySlothUndoJournal,validateSlothUndoOrigin,stageSlothUndoBooks,restoreSlothUndoMarkers,commitVerifiedWorldInfoBooks,normalizeSlothWriteMarkers:v=>v||{},
        readCurrentSlothChatForWrite:async()=>{if(snapshot(storedChat)!==snapshot(chat))throw conflict();return stored();},readStoredSlothChat:async()=>stored(),
        listSlothSideBooks:async()=>Object.keys(books).map(file_id=>({file_id})),loadServerWorld:async name=>clone(books[name]),
        saveWorldInfo:async(name,book)=>{assert.equal(persisted.slothUndoPending?.id,'one');writes.push(name);books[name]=clone(book);if(failAfterFirst&&writes.length===1)storedChat[0].mes='external';},
        withBothWriteLanes:async(_names,fn)=>fn(),assertReviewedCache:()=>{if(localConflict)throw Error('local conflict');},
        worldInfoCache:new Map(),patchVerifiedSlothMetadata:async(_ref,patcher)=>{check();const next=await patcher(clone(markers));check();if(failReceipt&&!next.slothUndoPending){failReceipt=false;throw Error('receipt save failed');}markers=clone(next);persisted=clone(next);events.push(next.slothUndoPending?'pending':'receipt');},
        Popup:class{async show(){return cancel?0:1;}},markStmbPopup:x=>x,html:x=>x,t:x=>x,POPUP_TYPE:{CONFIRM:1},POPUP_RESULT:{AFFIRMATIVE:1},
        invalidateSlothAutomaticProgress(){},reloadEditor(){},toastr:{success(){},info(){}}
    };
    const run=runInNewContext(runtime+'\nrunSlothUndoLatest;',env);
    return {run:()=>run({automatic}),get books(){return books;},get markers(){return markers;},get journal(){return journal;},
        change:(id,from=id)=>{
            chat[id].mes=storedChat[id].mes='revised '+id;
            markers.slothSourceConflict={version:1,chatKey,from,reason:'edit',books:roles};
            persisted=clone(markers);
        },
        get text(){return storedChat.map(message=>message.mes);},
        hidden:()=>storedChat.flatMap((message,id)=>message.is_system?[id]:[]),
        original,after,writes,events,edit:()=>{books.S.entries[7].content='external';},stale:()=>{storedChat[0].mes='external';},setLocalConflict:()=>{localConflict=true;},failForward:()=>{failAfterFirst=true;}};
}
test('Hide undo restores only this collection visibility and resumes after an interrupted range',async()=>{
    const f=fixture({hide:true,failUnhide:true});
    assert.deepEqual(f.hidden(),[1,2,4]);
    await assert.rejects(f.run(),/Hide write failed/);
    assert.deepEqual(f.hidden(),[1,4]);
    assert.equal(f.markers.slothUndoPending.id,'one');
    assert.equal((await f.run()).saved,true);
    assert.deepEqual(f.hidden(),[1]);
    assert.deepEqual(f.books,f.original);
    assert.equal(f.markers.slothUndoPending,undefined);
});
test('actual undo runtime restores all books and receipt only after durable pending marker',async()=>{
    const f=fixture();assert.equal((await f.run()).saved,true);assert.deepEqual(f.books,f.original);assert.equal(f.markers.slothCollection.undoTransactionId,undefined);assert.equal(f.markers.other,'keep');assert.equal(f.journal.phase,'undone');assert.deepEqual(f.events,['journal:undoing','pending','receipt','journal:undone']);
});
test('runtime: cancel, changed book, stale persisted source and local edit never overwrite books',async()=>{
    const cancelled=fixture({cancel:true});assert.equal((await cancelled.run()).saved,false);assert.equal(cancelled.writes.length,0);
    const external=fixture();external.edit();await assert.rejects(external.run(),/changed/);assert.equal(external.writes.length,0);
    const stale=fixture();stale.stale();await assert.rejects(stale.run(),/conflict/);assert.equal(stale.writes.length,0);
    const local=fixture();local.setLocalConflict();await assert.rejects(local.run(),/local conflict/);assert.equal(local.writes.length,0);
});
test('runtime: verified deletion may undo automatically; failed receipt remains retryable',async()=>{
    const automatic=fixture({automatic:true});assert.equal((await automatic.run()).saved,true);assert.deepEqual(automatic.books,automatic.original);assert.equal(automatic.markers.slothSourceConflict,undefined);
    const retry=fixture({failReceipt:true});await assert.rejects(retry.run(),/receipt save failed/);assert.deepEqual(retry.books,retry.original);assert.equal(retry.markers.slothUndoPending.id,'one');assert.equal(retry.journal.phase,'undoing');assert.equal((await retry.run()).saved,true);assert.deepEqual(retry.books,retry.original);assert.equal(retry.markers.slothUndoPending,undefined);
});
test('runtime: persisted source changing during multi-book writes triggers conditional compensation',async()=>{
    const f=fixture();f.failForward();await assert.rejects(f.run(),/rolled back|no writes/);assert.deepEqual(f.books,f.after);assert.equal(f.markers.slothUndoPending.id,'one');assert.equal(f.journal.phase,'undoing');
});

test('verified prepared inverse can finish undo; a missing historical record is not fabricated',async()=>{
    const prepared=fixture({prepared:true});
    assert.equal((await prepared.run()).saved,true);assert.deepEqual(prepared.books,prepared.original);
    const missing=fixture({missing:true});assert.equal((await missing.run()).reason,'no-undo-record');assert.equal(missing.writes.length,0);
});

test('manual undo of one changed turn restores Memory, Nexus and Side without undoing the edit or earlier Hide',async()=>{
    for(const id of [2,5]){
        const f=fixture({hide:true});
        f.change(id);
        assert.equal((await f.run()).saved,true);
        assert.equal(f.text[id],'revised '+id);
        assert.deepEqual(f.books,f.original);
        assert.deepEqual(f.hidden(),[1]);
        assert.deepEqual(f.markers.slothCollection.savedRanges,[[0,1]]);
        assert.equal(f.markers.slothSourceConflict,undefined);
    }
});
test('a changed turn does not bypass earlier source, second mismatch, book, cancel or interrupted write checks',async()=>{
    const early=fixture();early.change(1);
    const extra=fixture();extra.change(5);extra.change(3);
    for(const f of [early,extra]){
        await assert.rejects(f.run(),{code:'STMB_SLOTH_UNDO_SOURCE',undoPhase:'prepare'});
        assert.equal(f.writes.length,0);
    }
    const external=fixture();external.change(5);external.edit();
    await assert.rejects(external.run(),{code:'STMB_SLOTH_UNDO_BOOK',undoPhase:'stage'});
    assert.equal(external.writes.length,0);
    const cancel=fixture({cancel:true});cancel.change(5);
    assert.equal((await cancel.run()).saved,false);assert.equal(cancel.writes.length,0);
    const retry=fixture({failReceipt:true});retry.change(5);
    await assert.rejects(retry.run(),/receipt save failed/);
    assert.equal((await retry.run()).saved,true);
    assert.deepEqual(retry.books,retry.original);
    assert.equal(retry.text[5],'revised 5');
});
