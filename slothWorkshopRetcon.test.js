import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {stageMemoryScenes,listSlothUntrackedScenes} from './nexusCollectionPolicy.js';
import {readSlothBookCoverage} from './slothMemoryBoundary.js';
import {readSlothRecallOrder,sceneNumberFromTitle,isSlothRecallScene,planNexusSceneRotation} from './nexusSceneRotation.js';
import {stageNexusSceneSplit} from './nexusSceneSplit.js';
import {makeWorkshopRecord,inspectWorkshopRecord} from './slothWorkshopMaintenance.js';
import {hasForeignSlothRetconRole,buildSlothRetconCatalog,buildSlothRetconPrompt,validateSlothRetcon,stageSlothRetcon,makeSlothRetconBackup,stageSlothRetconRestore} from './slothWorkshopRetcon.js';
const story='synthetic-story',ref={avatarUrl:'synthetic.png',fileName:'one'};
function fixture(){
    return [{role:'nexus',name:'Nexus',original:{entries:{
        0:{uid:0,comment:'Core Memory',content:'They share a studio. They visited the coast.',constant:true,key:['studio']},
        1:{uid:1,comment:'NPC - Lee',content:'Lee lives near the coast.'},
        2:{uid:2,comment:'PanelAssets',content:'protected',position:7},
        3:{uid:3,comment:'Current Continuity',content:'disabled',disable:true}
    }}},{role:'memory',name:'Memory',original:{entries:{
        0:{uid:0,comment:'Scene 1 - Coast',content:'**Timeline**\nPast\n**Scene**\nThey visited the coast.\n**Result**\nThey returned home.',key:['coast'],STMB_slothSourceStart:2,constant:true},
        1:{uid:1,comment:'Scene 2 - Archive',content:'**Scene**\nArchived.\n**Result**\nEnd.',STMB_slothSceneMergedInto:{targetUid:0}}
    }}}];
}
const edit=(id,from,to)=>({id,reason:'Adjust the specified fact.',replacements:[{from,to}]});
test('revision uses managed active inventory and preserves unrelated fields',()=>{
    const states=fixture(),original=structuredClone(states),c=buildSlothRetconCatalog(states,story,ref);
    assert.equal(c.entries.length,3);assert.equal(c.excluded.length,3);
    assert.match(buildSlothRetconPrompt(c,'Change the destination.'),/entire eligible inventory/);
    const changes=validateSlothRetcon(c,{edits:[edit('e1','visited the coast','visited the hills'),edit('e3','visited the coast','visited the hills')]});
    const staged=stageSlothRetcon(states,c,changes,['e1','e3']);
    assert.deepEqual(states,original);
    assert.equal(staged[0].staged.entries[0].content,'They share a studio. They visited the hills.');
    assert.deepEqual(staged[0].staged.entries[0].key,['studio']);
    assert.deepEqual(staged[0].staged.entries[2],original[0].original.entries[2]);
    assert.equal(staged[1].staged.entries[0].STMB_slothSourceStart,2);
    assert.equal(staged[1].staged.entries[0].constant,true);
    assert.equal(staged[1].staged.entries[0].STMB_slothRetcon,undefined);
    const backup=makeSlothRetconBackup(staged,story);
    const current=staged.map(s=>({...s,original:s.staged}));
    assert.deepEqual(stageSlothRetconRestore(backup,current,story,ref).map(s=>s.staged),original.map(s=>s.original));
    current[0].original=structuredClone(current[0].original);current[0].original.entries[0].content+=' Later edit.';
    assert.throws(()=>stageSlothRetconRestore(backup,current,story,ref),/no longer/);
    assert.throws(()=>stageSlothRetconRestore(backup,current,'foreign',ref),/foreign/);
});
test('invalid ids, ambiguous or overlapping spans, macros and scene identity fail closed',()=>{
    const states=fixture(),c=buildSlothRetconCatalog(states,story,ref);
    for(const edits of [[edit('bad','x','y')],[edit('e1','absent','x')],[edit('e1','They','I')],[{...edit('e3','coast','hills'),title:'Scene 8 - Hills'}],[edit('e1','coast','{{user}}')],[edit('e3','**Result**','Result')],[{...edit('e1','share a studio','live together'),replacements:[{from:'share a studio',to:'live together'},{from:'a studio',to:'a room'}]}]]){
        assert.throws(()=>validateSlothRetcon(c,{edits}));
    }
    assert.deepEqual(validateSlothRetcon(c,{edits:[]}),[]);
});
test('inline scene headings and managed book ownership survive a revision',()=>{
    const states=fixture();
    states[1].original.entries[0].content=states[1].original.entries[0].content.replace('**Timeline**\nPast','**Timeline**: Past');
    const scene=buildSlothRetconCatalog(states,story,ref);
    assert.throws(()=>validateSlothRetcon(scene,{edits:[edit('e3','**Timeline**: ','')]}),/structure/);
    assert.equal(validateSlothRetcon(scene,{edits:[edit('e3','Past','Last spring')]}).length,1);
    states[0].original.extensions={stmbNexusSetup:{version:1,avatar:'different.png',role:'nexus'}};
    assert.throws(()=>buildSlothRetconCatalog(states,story,ref),/owned by another/);
    states[0].original.extensions.stmbNexusSetup.avatar=ref.avatarUrl;
    assert.equal(buildSlothRetconCatalog(states,story,ref).entries.length,3);
});
test('revision keeps requested facts as ordinary text and does not append an extra legacy canon field',()=>{
    const states=fixture(),catalog=buildSlothRetconCatalog(states,story,ref);
    const raw={edits:[edit('e1','They visited the coast.','')],canon:{id:'e1',fact:'They never visited the coast together.'}};
    const changes=validateSlothRetcon(catalog,raw);
    assert.equal(changes[0].after,'They share a studio. ');
    assert.equal(changes[0].canonFact,undefined);
    assert.equal(stageSlothRetcon(states,catalog,changes,['e1'])[0].staged.entries[0].STMB_slothRetcon,undefined);
    assert.equal(states[0].original.entries[0].content,'They share a studio. They visited the coast.');
});
test('shared exact NPC migration copies must be revised together',()=>{
    const states=fixture();
    states.push({role:'npc',name:'NPC',original:{extensions:{stmbSlothNpcBook:{version:1,storyKey:story}},entries:{0:{uid:0,comment:'Lee',content:'Lee lives near the coast.',STMB_slothNpcRecord:{version:1,storyKey:story,origin:{book:'Nexus',uid:1}}}}}});
    const c=buildSlothRetconCatalog(states,story,ref);
    const changes=validateSlothRetcon(c,{edits:[edit('e2','coast','hills')]});
    assert.equal(changes.length,2);
    assert.throws(()=>stageSlothRetcon(states,c,changes,['e2']),/both linked/);
    assert.equal(stageSlothRetcon(states,c,changes,changes.map(x=>x.id)).length,2);
    states[2].original.entries[0].STMB_slothNpcRecord.storyKey='other';
    assert.throws(()=>buildSlothRetconCatalog(states,story,ref),/Foreign/);
});
test('only selected proposed entries change; backup rejects altered nonrevision metadata',()=>{
    const states=fixture(),c=buildSlothRetconCatalog(states,story,ref);
    const changes=validateSlothRetcon(c,{edits:[edit('e1','coast','hills'),edit('e3','coast','hills')]});
    const staged=stageSlothRetcon(states,c,changes,['e1']);
    assert.equal(staged.length,1);
    const backup=makeSlothRetconBackup(staged,story);
    const current=[{...staged[0],original:staged[0].staged},states[1]];
    const invalid=structuredClone(backup);invalid.books[0].original.entries[2].content='tampered';
    assert.throws(()=>stageSlothRetconRestore(invalid,current,story,ref),/outside/);
});

test('revision protects a book assigned to another character while allowing the current story role',()=>{
    const names=['Nexus','Memory'], avatar=ref.avatarUrl;
    const settings={nexusCharacterRoles:{[avatar]:{nexus:names[0]}},nexusChatRoleOverrides:{}};
    assert.equal(hasForeignSlothRetconRole(settings,avatar,names),false);
    settings.nexusChatRoleOverrides.current={version:1,avatar,memory:names[1]};
    assert.equal(hasForeignSlothRetconRole(settings,avatar,names),false);
    settings.nexusChatRoleOverrides.foreign={version:1,avatar:'other.png',memory:names[1]};
    assert.equal(hasForeignSlothRetconRole(settings,avatar,names),true);
    delete settings.nexusChatRoleOverrides.foreign;
    settings.nexusCharacterRoles['other.png']={nexus:names[0]};
    assert.equal(hasForeignSlothRetconRole(settings,avatar,names),true);
});

test('old marked entries are ordinary on new revision and legacy backups remain restorable',()=>{
    const states=fixture(),c=buildSlothRetconCatalog(states,story,ref);
    const changes=validateSlothRetcon(c,{edits:[edit('e1','visited the coast','visited the hills')]});
    const staged=stageSlothRetcon(states,c,changes,['e1']);
    staged[0].staged.entries[0].STMB_slothRetcon={version:1};
    const current=[{...staged[0],original:staged[0].staged},states[1]];
    const legacyBackup=makeSlothRetconBackup(staged,story);
    assert.deepEqual(stageSlothRetconRestore(legacyBackup,current,story,ref)[0].staged,states[0].original);
    const c2=buildSlothRetconCatalog(current,story,ref);
    const next=validateSlothRetcon(c2,{edits:[edit('e1','visited the hills','visited the park')]});
    const revised=stageSlothRetcon(current,c2,next,['e1']);
    assert.equal(revised[0].staged.entries[0].STMB_slothRetcon,undefined);
});

test('whole-body revisions accept harmless repeated proposals and omitted explanations but never unknown IDs',()=>{
    const states=fixture(),c=buildSlothRetconCatalog(states,story,ref);
    const revised={id:'e1',content:'They share a studio. They visited the hills.'};
    const out=validateSlothRetcon(c,{edits:[revised,revised]});
    assert.equal(out.length,1);
    assert.equal(validateSlothRetcon(c,{edits:[{id:'e1',content:c.entries[0].content}]}).length,0);
    assert.throws(()=>validateSlothRetcon(c,{edits:[{...revised,id:'e99'}]}),/Unknown/);
});

test('live whole-body revision normalizes Scene presentation and preserves existing numbered identity',()=>{
    const states=fixture(),catalog=buildSlothRetconCatalog(states,story,ref);
    const change=validateSlothRetcon(catalog,{edits:[{id:'e3',title:'Scene 88 - Revised visit',content:'They met at the library and returned home.'}]})[0];
    assert.equal(change.title,'001 - Revised visit');assert.match(change.after,/They met at the library and returned home\./);
    assert.match(change.after,/\*\*Result\*\*/);
    const next=stageSlothRetcon(states,catalog,[change],['e3'])[0];
    assert.equal(next.staged.entries[0].STMB_slothSourceStart,2);
    assert.throws(()=>validateSlothRetcon(catalog,{edits:[{id:'e3',content:'{{user}} was there.'}]}),/macros/);
});

test('blank title in a valid Anchor body revision preserves its existing title',()=>{
    const states=fixture();
    states[0].original.entries[7]={uid:7,comment:'Anchor - Journey',content:'Old story.',vectorized:true,STMB_slothNexusKind:'lt'};
    const catalog=buildSlothRetconCatalog(states,story,ref);
    const entry=catalog.entries.find(e=>e.uid===7&&e.role==='nexus');
    assert.ok(entry);
    const changes=validateSlothRetcon(catalog,{edits:[{id:entry.id,title:'  ',content:'Revised story.'}]});
    assert.equal(changes[0].title,'Anchor - Journey');
    const staged=stageSlothRetcon(states,catalog,changes,[entry.id]);
    assert.equal(staged[0].staged.entries[7].content,'Revised story.');
    assert.equal(staged[0].staged.entries[7].comment,'Anchor - Journey');
});

const hash=text=>createHash('sha256').update(text).digest('hex');
const body=(text,date='2026/01/01')=>'**Timeline**: '+date+'\n\n**Scene**\n'+text+'\n\n**Result**\nThe event concluded.';
const maker=book=>{let uid=0;while(Object.hasOwn(book.entries,uid))uid++;return book.entries[uid]={uid};};
const order=book=>{const x=readSlothRecallOrder(book);return [...x.olderUids,...x.recentUids];};
const actualBody=body;
const event=(i,chatId='one')=>({title:'Original '+i,content:actualBody('Event '+i),messageIds:[i*2,i*2+1],segments:[[i*2,i*2+1]],collectedRanges:[[i*2,i*2+1]],keywords:['event '+i]});
function storyFixture(count=20){
    const memory=stageMemoryScenes({entries:{}},Array.from({length:count},(_,i)=>event(i)),maker,{chatId:'one'}).staged;
    return [{role:'nexus',name:'Nexus',original:{entries:{0:{uid:0,comment:'Core Memory',content:'They are dating.',constant:true,key:['couple']},1:{uid:1,comment:'Current Continuity',content:'They are students.',constant:true},2:{uid:2,comment:'PanelAssets',content:'Protected',position:7}}}},
        {role:'memory',name:'Memory',original:memory}];
}
const getState=(states,role)=>states.find(s=>s.role===role);
const currentStates=(states,staged)=>states.map(s=>({...s,original:staged.find(x=>x.name===s.name)?.staged||s.original}));
function checkUndo(states,staged){
    const record=makeWorkshopRecord(story,'retcon',staged,hash,{id:'revision',at:1});
    const undo=inspectWorkshopRecord(record,currentStates(states,staged),hash);
    assert.equal(undo.status,'ready');
    for(const restored of undo.states)assert.deepEqual(restored.staged,states.find(s=>s.name===restored.name).original);
    return record;
}
test('twenty real collected Scenes accept an invented past incident between existing slots without fake source IDs',()=>{
    const states=storyFixture(),original=structuredClone(states);
    const before=states[1].original,c=buildSlothRetconCatalog(states,story,ref);
    assert.equal(c.sceneOrder.length,20); // actual stmemorybooks entries were previously excluded
    before.entries[3].constant=true;before.entries[3].vectorized=false;
    const manual=structuredClone(before.entries[3]);
    const after=c.sceneOrder[7];
    const changes=validateSlothRetcon(c,{edits:[],creates:[{kind:'scene',after,title:'Birthday party',content:actualBody('They celebrated a birthday.'),keywords:['birthday'],uid:999,STMB_sourceRanges:[[0,99]],STMB_chatId:'fake'}]});
    const staged=stageSlothRetcon(states,c,changes,changes.map(x=>x.id)),next=getState(staged,'memory').staged;
    assert.equal(Object.keys(next.entries).length,21);
    assert.deepEqual(order(next).slice(6,11),[6,7,20,8,9]);
    assert.equal(next.entries[20].comment,'009 - Birthday party');
    assert.equal(next.entries[8].comment,'010 - Original 8');
    assert.equal(next.entries[19].comment,'021 - Original 19');
    const generated=next.entries[20];assert.equal(generated.STMB_slothRetconGenerated,true);
    for(const k of ['STMB_chatId','STMB_start','STMB_end','STMB_sourceRanges','STMB_collectedRanges','STMB_discontiguous'])assert.equal(Object.hasOwn(generated,k),false,k);
    for(const [uid,entry] of Object.entries(before.entries)){
        const after=next.entries[uid];assert.equal(after.uid,entry.uid);assert.equal(after.content,entry.content);
        assert.deepEqual(after.STMB_sourceRanges,entry.STMB_sourceRanges);
        assert.deepEqual(after.STMB_collectedRanges,entry.STMB_collectedRanges);
    }
    assert.equal(next.entries[3].constant,manual.constant);
    assert.deepEqual(readSlothRecallOrder(next).recentUids,[17,18,19]);
    assert.deepEqual(readSlothBookCoverage(next,['one']),readSlothBookCoverage(before,['one']));
    assert.deepEqual(readSlothBookCoverage(next,['new-room']),[]);
    assert.deepEqual(listSlothUntrackedScenes(next,{fileName:'one'},100),[]);
    const reloaded=buildSlothRetconCatalog(currentStates(states,staged),story,ref);
    assert.ok(reloaded.entries.some(e=>e.uid===20&&e.role==='memory'));
    checkUndo(states,staged);
    assert.deepEqual(states[0],original[0]);
});
test('time skip appends multiple scenes, updates Core and Current, creates an Anchor and normal collection continues in a new chat',()=>{
    const states=storyFixture(4),c=buildSlothRetconCatalog(states,story,ref);
    const changes=validateSlothRetcon(c,{edits:[
        {id:c.entries.find(e=>e.kind==='core').id,content:'They are partners and live together.'},
        {id:c.entries.find(e=>e.kind==='continuity').id,content:'## Present Handoff\nFive years later, they live together.'}
    ],creates:[2027,2028,2031].map((year,i)=>({kind:'scene',after:'end',title:'Year '+year,content:actualBody('Milestone '+i,String(year)+'/01/01'),keywords:['milestone '+i]})).concat([
        {kind:'anchor',title:'First apartment',content:'They chose their first apartment together.',keywords:['apartment']}
    ])});
    const staged=stageSlothRetcon(states,c,changes,changes.map(x=>x.id),{positions:{nexus:1,memory:1}});
    const memory=getState(staged,'memory').staged,nexus=getState(staged,'nexus').staged;
    assert.equal(memory.entries[0].position,0);assert.equal(memory.entries[4].position,1);assert.equal(memory.entries[6].position,1);
    assert.equal(nexus.entries[3].position,1);assert.equal(nexus.entries[0].position,states[0].original.entries[0].position);
    assert.deepEqual(order(memory),[0,1,2,3,4,5,6]);assert.deepEqual(readSlothRecallOrder(memory).recentUids,[4,5,6]);
    assert.equal(memory.entries[0].comment,'001 - Original 0');
    assert.equal(memory.entries[6].comment,'007 - Year 2031');
    assert.equal(nexus.entries[0].content,'They are partners and live together.');
    assert.match(nexus.entries[1].content,/Five years later/);
    assert.equal(nexus.entries[3].comment,'Anchor - First apartment');
    assert.equal(nexus.entries[3].vectorized,true);assert.deepEqual(nexus.entries[2],states[0].original.entries[2]);
    const following=stageMemoryScenes(memory,[event(0)],maker,{chatId:'new-room'}).staged;
    assert.equal(following.entries[7].comment,'008 - Original 0');
    assert.deepEqual(readSlothBookCoverage(following,['new-room']),[[0,1]]);
    assert.deepEqual(readSlothRecallOrder(following).recentUids,[5,6,7]);
    checkUndo(states,staged);
});
test('a wholly invalidated source-backed Scene is retired from recall while its true source coverage remains',()=>{
    const states=storyFixture(4),before=states[1].original;
    // Verify the legacy single span path as well.
    delete before.entries[1].STMB_sourceRanges;delete before.entries[1].STMB_collectedRanges;
    const c=buildSlothRetconCatalog(states,story,ref);
    const changes=validateSlothRetcon(c,{edits:[{id:c.sceneOrder[1],action:'remove'}]});
    const staged=stageSlothRetcon(states,c,changes,[changes[0].id]),memory=staged[0].staged;
    const removed=memory.entries[1];
    assert.equal(removed.uid,1);assert.equal(removed.disable,true);
    assert.equal(isSlothRecallScene(removed),false);
    assert.equal(removed.STMB_chatId,'one');
    assert.deepEqual(readSlothBookCoverage(memory,['one']),readSlothBookCoverage(before,['one']));
    assert.deepEqual(order(memory),[0,2,3]);
    const later=stageMemoryScenes(memory,[event(4)],maker,{chatId:'one'}).staged;
    assert.equal(later.entries[1].disable,true);assert.deepEqual(order(later),[0,2,3,4]);
    assert.ok(!buildSlothRetconCatalog(currentStates(states,staged),story,ref).entries.some(e=>e.role==='memory'&&e.uid===1));
    checkUndo(states,staged);
});
test('multiple new records can be selectively saved into an empty linked story, including missing singleton roles',()=>{
    const states=storyFixture(1);states[0].original.entries={};states[1].original.entries={};
    const c=buildSlothRetconCatalog(states,story,ref);
    assert.match(buildSlothRetconPrompt(c,'Start the story five years later.'),/SCENE ORDER/);
    const changes=validateSlothRetcon(c,{creates:[
        {kind:'scene',title:'First event',content:'First completed event.'},
        {kind:'scene',title:'Second event',content:'Second completed event.'},
        {kind:'core memory',content:'They share a home.'},
        {kind:'current continuity',content:'They are at home.'}
    ]});
    const staged=stageSlothRetcon(states,c,changes,['new-2','new-3','new-4']);
    const memory=getState(staged,'memory').staged,nexus=getState(staged,'nexus').staged;
    assert.equal(memory.entries[0].comment,'001 - Second event');assert.equal(memory.entries[0].constant,true);
    assert.equal(nexus.entries[0].comment,'Core Memory');assert.equal(nexus.entries[1].comment,'Current Continuity');
    assert.equal(Object.keys(memory.entries).length,1);
    checkUndo(states,staged);
});
test('past insertion within a split family preserves its archive and source UID/ranges, and removal does not break the family',()=>{
    const states=storyFixture(4),old=states[1].original;
    const messages=[{id:2,mes:'First event was done.'},{id:3,mes:'Second event was done.'}];
    const split=stageNexusSceneSplit(old,{sourceUid:1,messages,createEntry:maker,parts:[
        {title:'First part',content:actualBody('First event was done.'),result:'First ended.',segments:[[2,2]],keywords:['first']},
        {title:'Second part',content:actualBody('Second event was done.'),result:'Second ended.',segments:[[3,3]],keywords:['second']}
    ]}).proposedMemory;
    states[1].original=split;
    const c=buildSlothRetconCatalog(states,story,ref);
    const first=c.entries.find(e=>e.role==='memory'&&e.uid===4);
    const changes=validateSlothRetcon(c,{creates:[{kind:'scene',after:first.id,title:'Between parts',content:actualBody('A new intervening event.'),keywords:['intervening']}]});
    const staged=stageSlothRetcon(states,c,changes,[changes[0].id]),memory=staged[0].staged;
    assert.deepEqual(order(memory),[0,4,6,5,2,3]);
    assert.deepEqual(memory.entries[1],split.entries[1]);
    for(const uid of [4,5])assert.deepEqual(memory.entries[uid].STMB_slothSceneSplitFrom,split.entries[uid].STMB_slothSceneSplitFrom);
    assert.deepEqual(planNexusSceneRotation(memory,{collection:true}).recentUids,[5,2,3]);
    checkUndo(states,staged);
    const now=currentStates(states,staged),nc=buildSlothRetconCatalog(now,story,ref);
    const remove=validateSlothRetcon(nc,{edits:[{id:nc.entries.find(e=>e.role==='memory'&&e.uid===4).id,action:'remove'}]});
    const next=stageSlothRetcon(now,nc,remove,[remove[0].id])[0].staged;
    assert.deepEqual(order(next),[0,6,5,2,3]);assert.deepEqual(next.entries[1],split.entries[1]);
});
test('memory revision invokes the existing requester exactly once for mixed creation and update',async()=>{
    const source=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
    const a=source.indexOf('export async function suggestSlothRetcon('),b=source.indexOf('// Optional preview only;',a);
    let calls=0;
    const suggest=vm.runInNewContext(source.slice(a,b).replace('export async','async')+'\nsuggestSlothRetcon',{
        buildSlothRetconPrompt,validateSlothRetcon,translate:s=>s,workshopReviewLocale:()=> '日本語',requester:()=>async prompt=>{
            calls++;assert.match(prompt,/natural 日本語/);assert.match(prompt,/time skip/);return {creates:[{kind:'scene',after:'end',title:'New year',content:'A new fictional event.'}]};
        }
    });
    const c=buildSlothRetconCatalog(storyFixture(2),story,ref);
    const result=await suggest({catalog:c,instruction:'Generate a five-year time skip',profile:{},settings:{},verifyOrigin:()=>{}});
    assert.equal(result.length,1);assert.equal(calls,1);
});
