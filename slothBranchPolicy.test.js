import test from 'node:test';
import assert from 'node:assert/strict';
import {usesSlothBranchBooks,getSlothBranchSelection,isSlothBranchRef,slothBranchPairBlocked,slothBranchSideDestinationAllowed,isReservedSlothBranchBook,assertSlothBranchTip,stageSlothBranchBook,stageSlothBranchMarkers,sameSlothBranchSideOwner} from './slothBranchPolicy.js';
import {isManagedNexusWorld,scopeNexusWorldInfo} from './nexusWorldInfoScope.js';
const parent={type:'character',avatarUrl:'A.png',fileName:'parent'},child={...parent,fileName:'parent - Branch #1',mainChat:'parent'};
const parentKey='character:A.png:parent',childKey='character:A.png:'+child.fileName;
const parentRoles={nexus:'N',memory:'M'},childRoles={nexus:'Sloth Nexus Branch 1234567890abcdef',memory:'Sloth Memory Branch 1234567890abcdef'};
const side='Sloth Side Branch 1234567890abcdef',skey=JSON.stringify([child.avatarUrl,child.fileName,'sloth-abc']);
const settings=()=>({nexusCharacterRoles:{'A.png':parentRoles},nexusChatRoleOverrides:{},moduleSettings:{slothSideChatBooks:{[skey]:side}}});
test('a native branch or checkpoint uses linked books by default, without an opt-in or inherited marker',()=>{
 const s=settings();
 assert.equal(isSlothBranchRef({...parent,fileName:child.fileName}),false);
 assert.equal(isSlothBranchRef(child),true);
 for(const ref of [child,{...child,slothUseLinkedParent:'parent'},{...child,slothBranchPrepared:true,slothBranchSource:'empty'}]){
   assert.equal(usesSlothBranchBooks(s,ref,childKey),false);
   assert.equal(slothBranchPairBlocked(s,ref,childKey,null),false);
   assert.equal(slothBranchSideDestinationAllowed(s,ref,childKey,'N'),true);
   const lists={characterLore:[{world:'N'},{world:'M'},{world:'ordinary'},{world:side}]};
   scopeNexusWorldInfo(lists,{settings:s,ref,chatKey:childKey,avatar:'A.png'});
   // A reserved side book still requires the matching story; normal parent books stay injected.
   assert.ok(lists.characterLore.some(e=>e.world==='N'));
   assert.ok(lists.characterLore.some(e=>e.world==='M'));
   assert.ok(!lists.characterLore.some(e=>e.world===side));
 }
 s.nexusChatRoleOverrides[childKey]={version:1,avatar:'A.png',...parentRoles};
 assert.equal(usesSlothBranchBooks(s,child,childKey),false);
 assert.equal(slothBranchPairBlocked(s,child,childKey,parentRoles),false);
});
test('branch selection, generation scope and pending gates isolate both parents and branches',()=>{
 const s=settings();assert.equal(isSlothBranchRef(child),true);
 assert.equal(slothBranchSideDestinationAllowed(s,parent,parentKey,side),false);
 s.nexusChatRoleOverrides[childKey]={version:1,avatar:'A.png',...childRoles,branchSource:'verified-tip',branchPending:true};
 assert.equal(slothBranchPairBlocked(s,child,childKey,childRoles),true);
 let lists={characterLore:[{world:'N'},{world:'M'},{world:'ordinary'},{world:side}]};scopeNexusWorldInfo(lists,{settings:s,ref:child,chatKey:childKey,avatar:'A.png'});
 assert.deepEqual(lists.characterLore.map(e=>e.world),['ordinary']); // an actual pending copy must not inject any branch-owned book
 delete s.nexusChatRoleOverrides[childKey].branchPending;
 assert.equal(slothBranchPairBlocked(s,child,childKey,childRoles),false);assert.equal(slothBranchSideDestinationAllowed(s,child,childKey,'N'),false);
 assert.equal(slothBranchSideDestinationAllowed(s,child,childKey,childRoles.nexus),true);
 assert.equal(slothBranchSideDestinationAllowed(s,child,childKey,side),true);assert.equal(isReservedSlothBranchBook(s,parentKey,childRoles.nexus),true);
 assert.equal(isManagedNexusWorld(s,side),true);
 const group={globalLore:[{world:side},{world:'ordinary'}]};
 scopeNexusWorldInfo(group,{settings:s,ref:{type:'group'},chatKey:'group:one'});
 assert.deepEqual(group.globalLore.map(e=>e.world),['ordinary']);
});
test('only equal source tips copy, and side history is retargeted without importing other stories or recovery',()=>{
 const chat=[{name:'A',mes:'one',is_user:true,swipes:['one']},{name:'B',mes:'two'}];
 assert.equal(assertSlothBranchTip(chat,structuredClone(chat)),true);
 assert.equal(assertSlothBranchTip(chat,[chat[0],{...chat[1],swipe_id:0,swipes:['two']}]),true);
 assert.throws(()=>assertSlothBranchTip(chat,[chat[0],{...chat[1],swipe_id:1,swipes:['alternate','two']}]),/exact saved tip/);
 assert.throws(()=>assertSlothBranchTip(chat,chat.slice(0,1)),/exact saved tip/);
 assert.throws(()=>assertSlothBranchTip(chat,[chat[0],{...chat[1],mes:'changed'}]),/exact saved tip/);
 const history={storyKey:JSON.stringify(['A.png','N','M']),chatKey:JSON.stringify(['character','A.png','parent']),chatId:'parent'};
 const book={entries:{1:{uid:1,STMB_slothSideNote:true,content:'note',STMB_sidePromptHistory:history,STMB_sidePromptRegeneration:{version:2,chatId:'parent'}},2:{uid:2,STMB_slothSideNote:true,STMB_sidePromptHistory:{storyKey:'other'}},3:{uid:3,content:'ordinary'}},extensions:{stmbSlothSideBook:{version:1,avatar:'A.png'}}};
 const opts={parent,child,parentRoles,childRoles,mappings:new Map(),sourceName:'S',kind:'side',chatLength:2};
 const staged=stageSlothBranchBook(book,opts);assert.deepEqual(Object.keys(staged.entries),['1']);
 assert.equal(staged.entries[1].STMB_sidePromptHistory.storyKey,JSON.stringify(['A.png',childRoles.nexus,childRoles.memory]));
 assert.equal(staged.entries[1].STMB_sidePromptHistory.chatId,child.fileName);assert.equal(staged.entries[1].STMB_sidePromptRegeneration,undefined);
 const s=settings();s.nexusChatRoleOverrides[childKey]={version:1,avatar:'A.png',...childRoles,branchSource:'verified-tip'};
 assert.equal(sameSlothBranchSideOwner(staged,child,s),true);assert.equal(sameSlothBranchSideOwner(staged,parent,s),false);assert.equal(book.entries[1].STMB_sidePromptHistory.chatId,'parent');
 assert.throws(()=>stageSlothBranchBook({entries:{1:{STMB_chatId:'parent',STMB_sourceRanges:[[0,3]]}}},{...opts,kind:'memory'}),/beyond/);
});
test('branch setup imports only verified receipts, never parent drafts or pending undo',()=>{
 const markers={slothCollection:{chatKey:parentKey,books:parentRoles,savedRanges:[[0,1]],undoTransactionId:'parent'},slothUndoPending:{chatKey:parentKey},slothAutomatic:{},slothTrackerCheckpoints:{x:{}},slothCollectionDraft:{},other:'keep'};
 const args={parentKey,childKey,parentRoles,childRoles,chatLength:2,copy:true};
 const next=stageSlothBranchMarkers(markers,markers,args);
 assert.deepEqual(next.slothCollection,{chatKey:childKey,books:childRoles,savedRanges:[[0,1]]});assert.equal(next.other,'keep');assert.equal(next.slothUndoPending,undefined);assert.equal(next.slothTrackerCheckpoints,undefined);assert.equal(next.slothCollectionDraft,undefined);
 assert.equal(stageSlothBranchMarkers(markers,markers,{...args,copy:false}).slothCollection,undefined);
 assert.throws(()=>stageSlothBranchMarkers({slothCollection:{chatKey:childKey}},markers,args),/already/);
 assert.throws(()=>stageSlothBranchMarkers({}, {...markers,slothCollection:{...markers.slothCollection,savedRanges:[[0,9]]}},args),/receipt/);
});

test('prepared copy metadata and old generated names are compatible, but clearing the override returns to linked books',()=>{
 const s=settings(),ref={...child,slothBranchPrepared:true,slothBranchSource:'empty'};
 s.nexusChatRoleOverrides[childKey]={version:1,avatar:'A.png',...childRoles};
 assert.equal(getSlothBranchSelection(s,ref,childKey),'empty');
 assert.equal(usesSlothBranchBooks(s,child,childKey),true);
 delete s.nexusChatRoleOverrides[childKey];
 assert.equal(usesSlothBranchBooks(s,ref,childKey),false);
 s.nexusChatRoleOverrides[childKey]={version:1,avatar:'A.png',...parentRoles,branchSource:''};
 assert.equal(usesSlothBranchBooks(s,ref,childKey),false);
});
