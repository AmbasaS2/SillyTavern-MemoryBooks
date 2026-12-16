// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {stageNexusEdits} from './nexusCollectionPolicy.js';
import {commitSlothNexusMigration} from './nexusLegacyMigrationCommit.js';
import {assertSlothNexusEvidence} from './slothNexusEvidence.js';

const source=[
    {id:5,name:'A',mes:'I still cannot use my injured left arm.',is_user:false},
    {id:8,name:'B',mes:'I told A that the old promise is cancelled.',is_user:false},
];
const nexus=()=>({entries:{
    1:{uid:1,comment:'Core Memory',content:'A and B share a house.',constant:true,disable:false,position:0},
    2:{uid:2,comment:'Current Continuity',content:[
        '## Active Threads','The old promise remains unresolved.','','## Active Conditions',
        'A has an injured left arm.',
    ].join('\n'),constant:true,disable:false,position:0},
    3:{uid:3,comment:'NPC: C',content:'C remembers the old meeting.',disable:false,vectorized:true},
},stlo:{'doNotAlter':'preserved'}});
const mk=book=>{const uid=Object.values(book.entries).length+1;
    return book.entries[uid]={uid,comment:'',content:'',disable:false};};
const edits=[
    {kind:'continuity',action:'replace_exact',uid:2,
        find:'The old promise remains unresolved.',text:'B reported the promise was cancelled.',
        reason:'B explicitly reports that the old promise was cancelled.',
        supersession:'new_confirmed_information',
        evidence:[{messageId:8,quote:'I told A that the old promise is cancelled.'}]},
    {kind:'continuity',action:'append_section',uid:2,section:'Active Conditions',
        text:'A still cannot use the left arm.',
        reason:'A explicitly confirms a continuing physical limitation.',
        evidence:[{messageId:5,quote:'I still cannot use my injured left arm.'}]},
];

test('source-grounded unfinished incidents update Nexus alone, preserving legacy structures',async()=>{
    const original=nexus(),originalMemory={entries:{10:{uid:10,content:'untouched Scene'}}};
    const rawCopy=structuredClone(original);
    const accepted=edits.map(({reason,evidence,...edit})=>edit);
    const staged=stageNexusEdits(original,accepted,mk);
    assert.deepEqual(original,rawCopy);
    assert.match(staged.staged.entries[2].content,/B reported the promise/);
    assert.match(staged.staged.entries[2].content,/A still cannot use the left arm/);
    assert.deepEqual(staged.staged.entries[3],rawCopy.entries[3]);
    assert.deepEqual(staged.staged.stlo,rawCopy.stlo);
    let disk=structuredClone(original),writes=0;
    const result=await commitSlothNexusMigration({
        name:'Nexus',original,staged:staged.staged,
    },{
        operation:'Nexus current-state update',
        loadFresh:async()=>structuredClone(disk),
        save:async(_name,book)=>{writes++;disk=structuredClone(book);},
        withLock:async(_name,cb)=>cb(),verifyOrigin:()=>{},
    });
    assert.equal(result.success,true);assert.equal(writes,1);
    assert.deepEqual(disk,staged.staged);
    assert.deepEqual(originalMemory,{entries:{10:{uid:10,content:'untouched Scene'}}});
});
test('no-op and repeated append are blocked before any World Info write',()=>{
    const original=nexus();
    assert.throws(()=>stageNexusEdits(original,[{
        kind:'continuity',action:'append_section',uid:2,section:'Active Conditions',
        text:'A has an injured left arm.',
    }],mk),/already exists/);
    assert.throws(()=>stageNexusEdits(original,[{
        kind:'continuity',action:'replace_exact',uid:2,find:'A has an injured left arm.',
        text:'A has an injured left arm.',
    }],mk),/no change/);
    assert.deepEqual(original,nexus());
});

test('knowledge deltas cannot reverse an exact cited fact, and verified repeat updates keep existing roles',()=>{
    const original=nexus();
    original.entries[4]={uid:4,comment:'Core Rules',content:'Unrelated protected instructions.',disable:true,position:7};
    const fact='Mara does not know the dock code.';
    const source=new Map([[9,fact],[10,'Mara knows the dock code.']]);
    const knowledge={kind:'continuity',action:'append_section',uid:2,section:'Knowledge Boundaries',
        text:fact,evidence:[{messageId:9,quote:fact}]};
    const falseKnowledge={...knowledge,text:'Mara knows the dock code.'};
    for(const edit of [falseKnowledge,{...falseKnowledge,kind:'core',uid:1,action:'append'}]){
        assert.throws(()=>assertSlothNexusEvidence(edit,original,source,4),/Sensitive Nexus evidence/);
    }
    assert.doesNotThrow(()=>assertSlothNexusEvidence(falseKnowledge,original,source,3),'legacy evidence contract');
    assertSlothNexusEvidence(knowledge,original,source,4);
    const first=stageNexusEdits(original,[knowledge],mk).staged;
    assert.throws(()=>stageNexusEdits(first,[knowledge],mk),/already exists/);
    const update={kind:'continuity',action:'replace_exact',uid:2,find:fact,
        text:'Mara knows the dock code.',evidence:[{messageId:10,quote:'Mara knows the dock code.'}]};
    assertSlothNexusEvidence(update,first,source,4);
    const later=stageNexusEdits(first,[update],mk).staged;
    assert.ok(later.entries[2].content.includes(update.text));
    assert.ok(!later.entries[2].content.includes(fact));
    for(const uid of [1,3,4])assert.deepEqual(later.entries[uid],original.entries[uid]);
    assert.deepEqual(later.stlo,original.stlo);
});
test('Nexus-only collection stages the changed book and leaves Memory and Hide alone',()=>{
    const code=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const collector=code.slice(code.indexOf('export async function runNexusCollector'),code.indexOf('function isVisibleSceneMessage'));
    assert.match(collector,/if\(scenes.length\|\|createMain\) \{[\s\S]*stageMemoryScenes/);
    assert.match(collector,/const nexusStage=collection\.preparedNexus[\s\S]*stageWholeSlothNexus[\s\S]*if\(edits.length\|\|createMain\) \{[\s\S]*staged:nexusStage\?\.staged/);
    assert.match(collector,/if\(scenes.length\|\|edits.length\)\{\s*try \{\s*await updateCollectedLedger\(prior,scenes,/);
    assert.match(collector,/await savePreparedSlothOperation/);

    assert.match(collector,/slothHideAfter\s*===\s*true[\s\S]*hideAfter\?getSlothHideRanges\(scenes,chat,keepRecent,collection\.openRanges\):\[\]/);
    assert.doesNotMatch(collector,/await planApproval/);
    const prompt=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
    assert.match(prompt,/canonicalizeNewNexusTitles\(response.edits\)[\s\S]*stageNexusEdits\(staged, \[edit\]/);
    assert.doesNotMatch(prompt,/validateGroundedNexusEdits|npcNexusSubjectIsGrounded/);
    assert.match(prompt,/Deferred source is still visible/);
});
test('approved collection can save Memory alone and hides only the saved scenes',()=>{
    const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    assert.match(runtime,/const edits=nexusStage\?\.changes\?\?\[\],heldNexus=nexusStage\?\.held[\s\S]*if\(scenes.length\|\|createMain\)[\s\S]*if\(edits.length\|\|createMain\)/);
    assert.match(runtime,/commitSlothBooks/);
    assert.match(runtime,/getSlothHideRanges\(scenes,chat,approval\.keepRecent,collection\.openRanges\)/);
});
