import test from 'node:test';
import assert from 'node:assert/strict';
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
