// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNexusSceneMergeCatalog, validateNexusSceneMergeCandidates } from './nexusSceneMergeProposals.js';

const scene = (uid,n,range,chatId='chat-A') => ({
    uid, comment: String(n).padStart(3,'0') + ' - Scene ' + n,
    content: '**Timeline**\nDay ' + n + '\n\n**Scene**\nEvent ' + n +
        ' with a cause and consequence.\n\n**Result**\nThis event ended.',
    disable:false,constant:true,vectorized:false,key:['entry-'+uid],STMB_chatId:chatId,
    STMB_sourceRanges:[range],position:0,
});
const book = () => ({entries:{
    1:scene(1,1,[0,4]),
    2:scene(2,2,[5,9]),
    3:scene(3,3,[10,14]),
    4:scene(4,4,[0,4],'another-AU'),
}});
const answer = {candidates:[{
    uids:[3,1],reason:'The initial conflict in Scene 1 is conclusively resolved in Scene 3.',
    evidence:['Scene 1 describes the original cause','Scene 3 describes the actual ending'],
}]};
test('catalog reads only current-chat completed Scenes without modifying original',()=>{
    const original=book(),snapshot=structuredClone(original);
    const c=buildNexusSceneMergeCatalog(original,['chat-A']);
    assert.deepEqual(c.map(e=>e.uid),[1,2,3]);
    assert.equal(c[0].content,original.entries[1].content);
    assert.deepEqual(original,snapshot);
});
test('AI candidates remain proposals, with noncontiguous source and intervening Scene preserved',()=>{
    const original=book(),c=buildNexusSceneMergeCatalog(original,['chat-A']);
    const accepted=validateNexusSceneMergeCandidates(original,c,answer);
    assert.deepEqual(accepted[0].sourceUids,[1,3]);
    assert.deepEqual(accepted[0].plan.sourceRanges,[[0,4],[10,14]]);
    assert.ok(accepted[0].plan.independentUids.includes(2));
    assert.ok(accepted[0].plan.independentUids.includes(4));
});
test('foreign AU and invented UID fail closed; repeated proposals collapse and reasons are advisory',()=>{
    const original=book(),c=buildNexusSceneMergeCatalog(original,['chat-A']);
    for(const candidates of [
        [{...answer.candidates[0],uids:[1,4]}],
        [{...answer.candidates[0],uids:[1,999]}],
    ]) assert.throws(()=>validateNexusSceneMergeCandidates(original,c,{candidates}));
    assert.equal(validateNexusSceneMergeCandidates(original,c,{candidates:[{...answer.candidates[0],evidence:[],reason:'short'}]}).length,1);
    assert.equal(validateNexusSceneMergeCandidates(original,c,{candidates:[answer.candidates[0],{...answer.candidates[0],uids:[1,3]}]}).length,1);
    assert.deepEqual(validateNexusSceneMergeCandidates(original,c,{candidates:[]}),[]);
});
test('missing chat identity and oversized input block scan; unrelated malformed/archived sources are excluded',()=>{
    assert.throws(()=>buildNexusSceneMergeCatalog(book(),[]),/stable source/);
    const missing=book();missing.entries[2].content='unfinished';
    assert.deepEqual(buildNexusSceneMergeCatalog(missing,['chat-A']).map(e=>e.uid),[1,3]);
    const oversized=book();oversized.entries[1].content+='x'.repeat(61000);
    assert.throws(()=>buildNexusSceneMergeCatalog(oversized,['chat-A']),/too large/);
    const corrupt=book();corrupt.entries[1].STMB_slothSceneMergedInto={version:1,targetUid:3};
    assert.deepEqual(buildNexusSceneMergeCatalog(corrupt,['chat-A']).map(e=>e.uid),[2,3]);
    assert.throws(()=>validateNexusSceneMergeCandidates(corrupt,buildNexusSceneMergeCatalog(corrupt,['chat-A']),{candidates:[{uids:[2,3]}]}),/archive/);
});
test('unsupported source references refuse candidate validation rather than selecting a different pair',()=>{
    const original=book(),c=buildNexusSceneMergeCatalog(original,['chat-A']);
    original.entries[2].STMB_canonicalEntryUid=1;
    assert.throws(()=>validateNexusSceneMergeCandidates(original,c,answer),/references/);
});

 test('oversized history can be explicitly scoped without weakening source validation',()=>{
 const original=book();original.entries[1].content+='x'.repeat(35000);original.entries[2].content+='y'.repeat(35000);
 assert.throws(()=>buildNexusSceneMergeCatalog(original,['chat-A']),/too large/);
 assert.equal(buildNexusSceneMergeCatalog(original,['chat-A'],{maxChars:Infinity}).length,3);
 assert.deepEqual(buildNexusSceneMergeCatalog(original,['chat-A'],{selectedUids:[1,3]}).map(e=>e.uid),[1,3]);
 assert.throws(()=>buildNexusSceneMergeCatalog(original,['chat-A'],{selectedUids:[1,4]}),/unknown/);
 });

test('more than twenty-four distinct merge proposals remain reviewable',()=>{
    const original={entries:Object.fromEntries(Array.from({length:9},(_,i)=>[i+1,scene(i+1,i+1,[i*2,i*2+1])]))};
    const catalog=buildNexusSceneMergeCatalog(original,['chat-A']);
    const candidates=[];
    for(let i=1;i<=9;i++)for(let j=i+1;j<=9;j++)candidates.push({uids:[i,j]});
    assert.equal(candidates.length,36);
    assert.equal(validateNexusSceneMergeCandidates(original,catalog,{candidates}).length,36);
});
