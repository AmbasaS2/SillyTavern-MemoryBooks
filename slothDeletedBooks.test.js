// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {slothManagedDeletionNames,planSlothBookDeletion,planSlothChatDeletionReset,deletedPairOverride} from './slothDeletedBooks.js';
import {canInitializeNexusBooks,getNexusCompanionPlan} from './nexusInitialSetup.js';
import {getCharacterNexusRoles,resolveCharacterNexusRole} from './nexusCharacterRoles.js';
import {scopeNexusWorldInfo} from './nexusWorldInfoScope.js';

const avatar='Mira.png',ref={type:'character',avatarUrl:avatar,fileName:'main'},key='character:'+avatar+':main';
const branch={...ref,fileName:'branch',mainChat:'main'},branchKey='character:'+avatar+':branch';
const roles={nexus:'N',memory:'M'},branchRoles={nexus:'BN',memory:'BM'};
const npc='sloth-npc-records',diary='diary';
const side=(...parts)=>JSON.stringify(parts);
const clone=structuredClone;
const settings=()=>({
    nexusCharacterRoles:{[avatar]:roles,'Other.png':{nexus:'ON',memory:'OM'}},
    nexusChatRoleOverrides:{[branchKey]:{version:1,avatar,...branchRoles,branchSource:'empty'}},
    nexusChatScopedWorlds:{[avatar]:['BN','BM','keep']},
    moduleSettings:{slothAutoLinkCharacterBooks:true,slothHideAfter:true,slothSidePresets:[{id:'custom',text:'Keep'}],
        slothSideBooks:{[side(avatar,npc)]:'NPC',[side(avatar,diary)]:':little-things:'},
        slothSideChatBooks:{[side(avatar,'branch',npc)]:'BNPC'},
        slothSideEntries:{[side(avatar,'main',npc)]:{book:'NPC',uid:1},[side(avatar,'branch',npc)]:{book:'BNPC',uid:2}},
        slothSideCharacterLinks:{[side(avatar,npc)]:true},slothTrackerIntervals:{[npc]:20}},
    originalSetting:{keep:true},
});
const markers=(chatKey=key,books=roles)=>({
    slothCollection:{chatKey,books,savedRanges:[[0,5]],undoTransactionId:'undo-1'},
    slothAutomatic:{chatKey,books,through:5},slothSourceConflict:{version:1,chatKey,books,from:0},
    slothUndoPending:{id:'undo-1',chatKey},slothCollectionDraft:{old:true},slothManualBoundary:{start:3},
    slothLegacyCoverage:{[JSON.stringify([books.nexus,books.memory])]:{chatKey,ranges:[[0,5]]}},
    slothChatProfile:{model:'keep'},highestMemoryProcessed:10,
    slothTrackerCheckpoints:{[npc]:{checkedThrough:4},[diary]:{checkedThrough:7}},
    unrelated:{keep:true},
});
const apply=(s,names)=>{const result=planSlothBookDeletion(s,names);if(result)Object.assign(s,result.patch);return result;};
const reset=(s,m,origin=ref,chatKey=key,opts)=>planSlothChatDeletionReset(s,origin,chatKey,m,opts);

test('full deletion clears only matching roles and collection state, without touching source/settings or surviving side books',()=>{
    const s=settings(),before=clone(s),m=markers(),old=clone(m);
    const plan=planSlothBookDeletion(s,['N','M']);
    assert.deepEqual(s,before,'planning is read-only');
    Object.assign(s,plan.patch);
    assert.equal(s.nexusCharacterRoles[avatar],undefined);
    assert.deepEqual(s.nexusCharacterRoles['Other.png'],before.nexusCharacterRoles['Other.png']);
    assert.deepEqual(s.nexusChatRoleOverrides,before.nexusChatRoleOverrides);
    assert.deepEqual(s.moduleSettings,before.moduleSettings);
    assert.deepEqual(s.originalSetting,before.originalSetting);
    const next=reset(s,m);
    assert.deepEqual(m,old);
    for(const field of ['slothCollection','slothAutomatic','slothSourceConflict','slothUndoPending','slothCollectionDraft','slothManualBoundary','slothLegacyCoverage'])
        assert.equal(next.markers[field],undefined,field);
    assert.deepEqual(next.markers.slothChatProfile,old.slothChatProfile);
    assert.deepEqual(next.markers.slothTrackerCheckpoints,old.slothTrackerCheckpoints);
    assert.equal(next.markers.highestMemoryProcessed,10,'Original mode fields are not Sloth progress');
    assert.deepEqual(next.markers.unrelated,old.unrelated);
    assert.equal(next.retireUndo,true);
    assert.equal(reset(s,next.markers),null,'a completed reset never repeats');
    assert.equal(canInitializeNexusBooks({character:{avatar},ref,key,settings:s}),true);
});
test('one missing book keeps its companion and exact surviving Memory evidence',()=>{
    for(const deleted of ['N','M']){
        const s=settings(),m=markers();
        apply(s,[deleted]);
        const kept=deleted==='N'?'M':'N';
        const role=deleted==='N'?'memory':'nexus';
        assert.equal(s.nexusCharacterRoles[avatar][role],kept);
        assert.equal(s.nexusCharacterRoles[avatar][deleted==='N'?'nexus':'memory'],'');
        assert.equal(getNexusCompanionPlan({character:{avatar},ref,key,settings:s,linkedBooks:[kept]}).existing,kept);
        const next=reset(s,m).markers;
        assert.equal(next.slothCollection,undefined);
        assert.equal(next.slothAutomatic,undefined);
        assert.equal(next.slothManualBoundary===undefined,deleted==='M');
    }
});
test('detached or still present books and unrelated deleted filenames do not become deletion plans',()=>{
    const s=settings();
    assert.equal(planSlothBookDeletion(s,[]),null);
    assert.equal(planSlothBookDeletion(s,['NotManaged',':little-things:']),null);
    assert.equal(resolveCharacterNexusRole({roles:s.nexusCharacterRoles,avatar,role:'memory',linkedBooks:[],worldNames:['M']}).state,'detached');
    assert.equal(reset(s,markers()),null);
});
test('unopened chat resets old receipts after same names are reused, not its newer acknowledged receipt',()=>{
    const s=settings(),inactive={...ref,fileName:'another'},inactiveKey='character:'+avatar+':another';
    const old=markers(inactiveKey);
    apply(s,['N','M']);
    s.nexusCharacterRoles[avatar]={...roles};
    const reloaded=JSON.parse(JSON.stringify(s));
    const next=reset(reloaded,old,inactive,inactiveKey).markers;
    assert.equal(next.slothCollection,undefined);
    assert.equal(next.slothManualBoundary,undefined);
    next.slothCollection={chatKey:inactiveKey,books:roles,savedRanges:[[10,12]]};
    assert.equal(reset(reloaded,next,inactive,inactiveKey),null);
    assert.equal(reset(reloaded,markers(branchKey,branchRoles),branch,branchKey,{independent:true}),null);
});
test('sequential removal still clears manual start for an unopened chat when the pair becomes empty',()=>{
    const s=settings();
    apply(s,['N']);const first=reset(s,markers()).markers;
    assert.equal(first.slothManualBoundary.start,3);
    apply(s,['M']);const second=reset(s,first).markers;
    assert.equal(second.slothManualBoundary,undefined);
    assert.equal(s.nexusCharacterRoles[avatar],undefined);
});
test('explicit branch remains isolated; empty override is eligible for its own initial pair',()=>{
    const s=settings();
    apply(s,['BN','BM']);
    assert.deepEqual(s.nexusCharacterRoles[avatar],roles);
    assert.equal(s.nexusChatRoleOverrides[branchKey].nexus,'');
    assert.equal(s.nexusChatRoleOverrides[branchKey].memory,'');
    assert.equal(s.nexusChatRoleOverrides[branchKey].branchSource,'empty');
    assert.ok(deletedPairOverride(s,branch,branchKey));
    assert.ok(canInitializeNexusBooks({character:{avatar},ref:branch,key:branchKey,settings:s}));
    assert.equal(canInitializeNexusBooks({character:{avatar},ref,key,settings:s}),false);
    const lists={characterLore:[{world:'N'},{world:'M'},{world:'ordinary'}]};
    scopeNexusWorldInfo(lists,{settings:s,ref:branch,chatKey:branchKey,avatar});
    assert.deepEqual(lists.characterLore,[{world:'ordinary'}],'never fall back to the parent pair');
    assert.equal(reset(s,markers()),null);
    assert.equal(reset(s,markers(branchKey,branchRoles),branch,branchKey,{independent:true}).markers.slothCollection,undefined);
});
test('incomplete branch creation reserves names, even while its new files do not exist',()=>{
    const s=settings();
    s.nexusChatRoleOverrides[branchKey].branchPending=true;
    assert.ok(!slothManagedDeletionNames(s).includes('BN'));
    assert.ok(!slothManagedDeletionNames(s).includes('BNPC'));
    assert.equal(planSlothBookDeletion(s,['BN','BM','BNPC']),null);
});
test('NPC or side destination deletion removes only that binding/selector and tracker progress',()=>{
    const s=settings(),m=markers();
    apply(s,['NPC']);
    assert.equal(s.moduleSettings.slothSideBooks[side(avatar,npc)],undefined);
    assert.equal(s.moduleSettings.slothSideEntries[side(avatar,'main',npc)],undefined);
    assert.equal(s.moduleSettings.slothSideBooks[side(avatar,diary)],':little-things:');
    assert.equal(s.moduleSettings.slothSideChatBooks[side(avatar,'branch',npc)],'BNPC');
    assert.equal(s.moduleSettings.slothSideCharacterLinks[side(avatar,npc)],true);
    assert.deepEqual(s.nexusCharacterRoles[avatar],roles);
    const next=reset(s,m);
    assert.deepEqual(next.markers.slothCollection,m.slothCollection);
    assert.equal(next.retireUndo,false);
    assert.deepEqual(next.markers.slothTrackerCheckpoints,{[diary]:{checkedThrough:7}});
    assert.equal(reset(s,markers(branchKey,branchRoles),branch,branchKey,{independent:true}),null);
});
test('a later unrelated surviving receipt and undo are not cleared by an old scope deletion',()=>{
    const s=settings();apply(s,['N','M']);
    s.nexusCharacterRoles[avatar]={nexus:'NewN',memory:'NewM'};
    const m=markers(key,{nexus:'NewN',memory:'NewM'});
    m.slothLegacyCoverage['["N","M"]']={chatKey:key,ranges:[[0,5]]};
    const next=reset(s,m).markers;
    assert.deepEqual(next.slothCollection,m.slothCollection);
    assert.deepEqual(next.slothUndoPending,m.slothUndoPending);
    assert.equal(next.slothLegacyCoverage['["N","M"]'],undefined);
    assert.deepEqual(next.slothManualBoundary,m.slothManualBoundary);
});
test('original mode and other character profiles are not rewritten by the pure reset plan',()=>{
    const s=settings();apply(s,['N','M']);
    const other={...ref,avatarUrl:'Other.png'};
    assert.equal(reset(s,markers('character:Other.png:main',{nexus:'ON',memory:'OM'}),other,'character:Other.png:main'),null);
});

const src=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
function harness({mode='sloth',failList=false,failSettings=false,failMetadata=false,failAfterMetadata=false}={}){
    let s=settings(),m=markers(),stored=clone(m),persistedSettings=clone(s),lists=0,saves=0,patches=0,undoWrites=0;
    let undo={id:'undo-1'},syncing=false,refNow=ref;
    const host={world_names:['N','M','ON','OM','BN','BM','keep','NPC','BNPC','unrelated'],world_info:{charLore:[{name:'Mira',extraBooks:['N','M','BN','BM','NPC','unrelated']}]},
        charSetAuxWorlds(name,books){host.world_info.charLore.find(row=>row.name===name).extraBooks=books;}};
    const env={extension_settings:{STMemoryBooks:s},menu_type:'character',worldInfoHost:host,
        slothManagedDeletionNames,planSlothBookDeletion,planSlothChatDeletionReset,possibleLorebookRenames:new Map(),
        pendingSideRenames:settings=>settings.moduleSettings.slothSidePendingRenames||[],
        getCurrentStmbChatRef:()=>refNow,getStmbChatKey:r=>'character:'+(r||refNow).avatarUrl+':'+(r||refNow).fileName,
        getMemoryBooksMode:()=>mode,usesSlothBranchBooks:(_s,r)=>r.fileName==='branch',hasSlothNpcChatBinding:()=>false,
        getSceneMarkers:()=>m,collectorBusy:false,isSlothRoleSyncPending:()=>syncing,withSlothRoleSync:async task=>{assert.equal(syncing,false);syncing=true;try{return await task();}finally{syncing=false;}},
        listSlothSideBooks:async()=>{lists++;if(failList)throw Error('network failed');return host.world_names.map(file_id=>({file_id}));},
        saveSettings:async()=>{saves++;if(failSettings)throw Error('save failed');persistedSettings=clone(s);},
        readNexusSetupSettings:async()=>({extensions:clone(persistedSettings)}),
        waitForProgressChatSave:async()=>{},patchVerifiedSlothMetadata:async(r,patcher)=>{
            if(failMetadata)throw Error('metadata busy');
            assert.equal(r,refNow);m=await patcher(clone(m));if(failAfterMetadata)throw Error("metadata save failed");stored=clone(m);patches++;return m;
        },
        readCurrentSlothChatForWrite:async()=>[{chat_metadata:{STMemoryBooks:stored}}],
        slothWriteConflict:()=>Error('conflict'),canonicalSlothWriteSnapshot:JSON.stringify,normalizeSlothWriteMarkers:v=>v,
        readUndoHistory:async()=>({journal:undo}),writeUndoHistory:async()=>{undoWrites++;undo=null;},
        getSlothRecentCollectionResult:()=>true,recentSlothCollectionResult:{chatKey:key},invalidateSlothAutomaticProgress:()=>{},console,
    };
    const a=src.indexOf('const nativeSlothDeleteIntents='),b=src.indexOf('async function resolveSlothSideBook(',a);
    assert.ok(a>=0&&b>a);
    const api=vm.runInNewContext(src.slice(a,b).replace(/export (async )?function/g,'$1function')+
        '\n({begin:beginSlothLorebookDeletion,run:reconcileSlothDeletedBooks,queue:reconcileSlothDeletionQueue,has:hasSlothDeletionWork})',env);
    return {api,env,host,remove:(...names)=>host.world_names=host.world_names.filter(n=>!names.includes(n)),setListFailure:v=>failList=v,setSaveFailure:v=>failSettings=v,setMetadataFailure:v=>failMetadata=v,
        get s(){return s},get m(){return m},get stored(){return stored},get lists(){return lists},get saves(){return saves},get patches(){return patches},get undoWrites(){return undoWrites},
        open(r,metadata){refNow=r;m=metadata;stored=clone(metadata);}};
}
test('real reconciliation path: ordinary editor change and canceled delete make no calls, confirmed delete resets once',async()=>{
    const h=harness();
    assert.equal(h.api.has(),false);
    assert.equal(await h.api.run({nativeOnly:true}),false);
    h.api.begin('N',h.host.world_names);
    assert.equal(await h.api.run({nativeOnly:true}),false);
    assert.equal(h.lists,0);
    h.api.begin('M',h.host.world_names);
    h.remove('N','M');
    assert.equal(await h.api.run({nativeOnly:true}),true);
    assert.equal(h.s.nexusCharacterRoles[avatar],undefined);
    assert.equal(h.m.slothCollection,undefined);
    assert.equal(h.m.slothManualBoundary,undefined);
    assert.deepEqual(h.host.world_info.charLore[0].extraBooks,['BN','BM','NPC','unrelated']);
    assert.equal(h.undoWrites,1);
    assert.equal(h.lists,1);assert.equal(h.saves,1);assert.equal(h.patches,1);
    assert.equal(await h.api.run(),false);
    assert.equal(h.lists,1);assert.equal(h.saves,1);assert.equal(h.patches,1);
});
test('real reconciliation path: failed inventory, protected rename and transient native overwrite do not erase roles',async()=>{
    const h=harness({failList:true});h.remove('N');
    await assert.rejects(h.api.run(),/network failed/);
    assert.deepEqual(h.s.nexusCharacterRoles[avatar],roles);assert.equal(h.patches,0);
    h.setListFailure(false);
    h.env.possibleLorebookRenames.set('N-new',{oldBook:'N',expires:Date.now()+60000,explicit:true});
    assert.equal(await h.api.run(),false);
    assert.deepEqual(h.s.nexusCharacterRoles[avatar],roles);
    h.env.possibleLorebookRenames.clear();
    // Native import/overwrite can temporarily remove a file, without a delete intent.
    assert.equal(await h.api.run({nativeOnly:true}),false);
    assert.deepEqual(h.s.nexusCharacterRoles[avatar],roles);
});
test('real reconciliation path: settings failure leaves stale bindings safely retryable; metadata failure retains persistent epoch',async()=>{
    const h=harness({failSettings:true});h.remove('N','M');
    await assert.rejects(h.api.run(),/save failed/);
    assert.deepEqual(h.s.nexusCharacterRoles[avatar],roles);assert.equal(h.patches,0);
    h.setSaveFailure(false);h.setMetadataFailure(true);
    await assert.rejects(h.api.run(),/metadata busy/);
    assert.equal(h.s.nexusCharacterRoles[avatar],undefined);
    assert.ok(h.s.slothDeletionLedger.serial);
    assert.ok(h.m.slothCollection);
    h.setMetadataFailure(false);
    assert.equal(await h.api.run(),true);
    assert.equal(h.m.slothCollection,undefined);
    assert.equal(h.saves,2);
});
test('real reconciliation path: deletion during collection is recorded, then same-name recreation cannot revive its receipt',async()=>{
    const h=harness();h.env.collectorBusy=true;
    h.api.begin('N',h.host.world_names);h.remove('N');
    assert.equal(await h.api.run({nativeOnly:true}),false);
    assert.deepEqual(h.s.nexusCharacterRoles[avatar],roles);assert.equal(h.patches,0);
    h.host.world_names.push('N');
    h.env.collectorBusy=false;
    assert.equal(await h.api.run(),true);
    assert.deepEqual(h.s.nexusCharacterRoles[avatar],{nexus:'',memory:'M'});
    assert.equal(h.m.slothCollection,undefined);
});
test('real reconciliation path: Original mode preserves chat metadata; later Sloth open can reset its stale receipt',async()=>{
    const h=harness({mode:'original'});h.remove('N','M');
    await h.api.run();
    assert.equal(h.s.nexusCharacterRoles[avatar],undefined);
    assert.ok(h.m.slothCollection);assert.equal(h.patches,0);
    h.env.getMemoryBooksMode=()=> 'sloth';
    assert.equal(await h.api.run(),true);
    assert.equal(h.m.slothCollection,undefined);
});

test('partial independent deletion offers only its missing companion without falling back to the parent',()=>{
    const s=settings();apply(s,['BN']);
    assert.deepEqual(getNexusCompanionPlan({character:{avatar},ref:branch,key:branchKey,settings:s,linkedBooks:['BM','N','M']}),
        {existing:'BM',existingRole:'memory',missingRole:'nexus'});
    assert.equal(getNexusCompanionPlan({character:{avatar},ref:branch,key:branchKey,settings:s,linkedBooks:['N','M']}),null);
    assert.deepEqual(s.nexusCharacterRoles[avatar],roles);
});

test('unverified local reset never clears its verification requirement on a failed metadata save',async()=>{
    const h=harness({failAfterMetadata:true});h.remove('N','M');
    await assert.rejects(h.api.run(),/metadata save failed/);
    assert.equal(h.m.slothCollection,undefined);
    assert.ok(h.stored.slothCollection);
    assert.equal(h.api.has(),true);
    await assert.rejects(h.api.run(),/conflict/);
    assert.equal(h.api.has(),true);
});
test('fresh setup acknowledges past deletions before a reused book name gets a new receipt',async()=>{
    const s=settings();apply(s,['N','M']);
    const other={...ref,avatarUrl:'New.png'},otherKey='character:New.png:main';
    const newMarkers={};
    const a=src.indexOf('async function updateCollectedLedger('),b=src.indexOf('function assertSlothBookRoles(',a);
    let saved=newMarkers;
    const run=vm.runInNewContext(src.slice(a,b)+'\nupdateCollectedLedger',{
        extension_settings:{STMemoryBooks:s},getStmbChatKey:()=>otherKey,assertOrigin(){},
        chat:[],
        readReviewedChat:async()=>saved.slothCollection,patchVerifiedSlothMetadata:async(_,patch)=>{saved=patch(saved);},
        stringify:JSON.stringify,legacyPairKey:p=>JSON.stringify([p.nexus,p.memory]),
    });
    await run({savedRanges:[]},[{collectedRanges:[[0,2]]}],other,roles,[],'',null,{},2,'',true);
    assert.equal(saved.slothDeletionEpoch,s.slothDeletionLedger.serial);
    assert.equal(reset(s,saved,other,otherKey),null);
});

test('only a confirmed collection may reconcile under its own lock, and a changed origin stops the write',async()=>{
    const h=harness();
    h.env.collectorBusy=true;
    h.remove('N','M');
    assert.equal(await h.api.run(),false);
    assert.equal(h.saves,0);
    let current=true;
    const verify=()=>{if(!current)throw Error('different chat');};
    const list=h.env.listSlothSideBooks;
    h.env.listSlothSideBooks=async()=>{current=false;return list();};
    await assert.rejects(h.api.queue(false,verify),/different chat/);
    assert.equal(h.saves,0);
    assert.equal(h.patches,0);
    h.env.listSlothSideBooks=list;
    current=true;
    assert.equal(await h.api.queue(false,verify),true);
    assert.equal(h.saves,1);
    assert.equal(h.patches,1);
    assert.equal(h.env.collectorBusy,true);
});
