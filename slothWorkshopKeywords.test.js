// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeWorkshopRecord,inspectWorkshopRecord} from './slothWorkshopMaintenance.js';
import {keywordCatalog,eligibleKeywords,cleanLiterals,keywordDiff,editLiterals,planKeywordBatches,keywordLanguageHint,
    keywordPrompt,parseKeywordPlans,changedKeys,stageKeywordPlans} from './slothWorkshopKeywords.js';

const ref={avatarUrl:'Alice.png',fileName:'demo'};
const entry=(uid,comment,extra={})=>({uid,comment,content:'The parcel was left at Maple Wharf.',key:[],keysecondary:[],disable:false,...extra});
const book=(role,...entries)=>({role,name:role,original:{entries:Object.fromEntries(entries.map(e=>[e.uid,e]))}});
function fixture(){
    const scene=entry(0,'001 - Delivery',{stmemorybooks:true,content:'**Scene**\nMaple Wharf.\n\n**Result**\nDelivered.',vectorized:true,
        keysecondary:['parcel'],selectiveLogic:3,STMB_sourceRanges:[[1,2]],order:123});
    const npc=book('npc',entry(0,'Courier',{STMB_slothNpcRecord:{version:1,storyKey:'a'}}));
    npc.original.extensions={stmbSlothNpcBook:{version:1,storyKey:'a'}};
    return [book('memory',scene,{...scene,uid:1,STMB_canonicalEntryUid:0},entry(2,'City description')),
        book('nexus',entry(0,'Core Memory',{constant:true}),entry(1,'Current Continuity'),entry(2,'Anchor - Parcel'),entry(3,'LT - Harbour'),
            entry(4,'NPC - Joe'),entry(5,'NPC - Special',{position:7}),entry(6,'System'),entry(7,'Anchor - Hidden',{disable:true}),
            entry(8,'Anchor - Outlet',{outletName:'other'}),entry(9,'Anchor - History',{STMB_sidePromptHistory:true})),npc];
}
const row=(keys=[],extra={})=>({id:'e1',title:'Delivery',kind:'scene',keywords:keys,secondaryKeywords:[],content:'At Maple Wharf.',...extra});
const answer=(r,mode,item)=>parseKeywordPlans([r],mode,{results:[{id:r.id,reason:'Specific.',...item}]})[0];
test('Workshop keyword scope respects book ownership, typed roles, archives, protected links and Outlets',()=>{
    const states=fixture();
    assert.deepEqual(keywordCatalog(states,'a',ref).map(x=>x.kind),['scene','core','continuity','lt','lt','npc','npc']);
    assert.throws(()=>keywordCatalog(states,'other',ref));
    states[0].original.extensions={stmbSlothBranchCopy:{avatar:ref.avatarUrl,branchChat:'different'}};
    assert.throws(()=>keywordCatalog(states,'a',ref));
    states[0].original.extensions={};states[1].original.entries[1].uid=0;
    assert.throws(()=>keywordCatalog(states,'a',ref));
});
test('selection never auto-regenerates existing literals, expressions or macros',()=>{
    for(const keys of [['City'],['/x/i'],['{{user}}']]){
        assert.equal(eligibleKeywords(row(keys),'generate',true),false);
        assert.equal(eligibleKeywords(row(keys),'generate',false),true);
    }
    assert.equal(eligibleKeywords(row([' ']),'generate',true),true);
    assert.equal(eligibleKeywords(row([]),'clean',true),false);
    assert.equal(eligibleKeywords(row([],{secondaryKeywords:['X']}),'delete',false),true);
});
test('deterministic cleanup matches ST case and trim behavior, preserving opaque and distinct keys',()=>{
    const r=row(['Maple Wharf','maple wharf','  ','Maple Wharf','/X/i','/X/i','{{user}}','{{user}}','maple'],{sensitive:true});
    assert.deepEqual(cleanLiterals(r),['Maple Wharf','maple wharf','/X/i','/X/i','{{user}}','{{user}}','maple']);
    assert.deepEqual(keywordDiff(r.keywords,cleanLiterals({...r,sensitive:false})).removed,['maple wharf','  ','Maple Wharf']);
    assert.deepEqual(cleanLiterals(row(['map','maple'],{whole:true})),['map','maple']);
});
test('cleaning uses exact substitutions only, preserving seven good cues and shared terms',()=>{
    const keys=['Maple Wharf','Brass key','Letters','A','B','C','D','feeling','{{user}}','/Map/i'];
    const a=answer(row(keys),'clean',{changes:[{from:'feeling',to:''}]});
    assert.deepEqual(a.keys,keys.filter(k=>k!=='feeling'));
    assert.deepEqual(answer(row(['Maple Wharf']),'clean',{changes:[]}).keys,['Maple Wharf']);
    for(const change of [{from:'missing',to:'x'},{from:'{{user}}',to:''},{from:'feeling',to:'/bad/'},{from:'B',to:'A'}])
        assert.throws(()=>answer(row(keys),'clean',{changes:[change]}));
});
test('no invented minimum, generation limit and locked keys apply to edited and model results',()=>{
    const r=row(['{{char}}','/map/i','old']);
    assert.deepEqual(answer(r,'generate',{keys:['Maple Wharf']}).keys,['{{char}}','/map/i','Maple Wharf']);
    assert.equal(changedKeys(answer(r,'generate',{keys:[]})),false);
    assert.equal(changedKeys(answer(r,'generate',{keys:['old']})),false);
    for(const keys of [[' '],['map','MAP'],['{{random:x}}'],['/map/i'],['A','B','C','D','E'],['a\nb'],[42]]){
        assert.throws(()=>editLiterals(r,'generate',keys));
    }
});
test('bounded batches cover every selected row once. Missing, extra and repeated response IDs fail closed',()=>{
    const rows=Array.from({length:37},(_,i)=>row([],{id:'e'+i}));
    const batches=planKeywordBatches(rows,950);
    assert.deepEqual(batches.flat(),rows);assert.ok(batches.length>1&&batches.length<rows.length/2);
    const a={id:'e0',keys:['Maple Wharf'],reason:'Delivery.'};
    const [withoutComment]=parseKeywordPlans([rows[0]],'generate',{results:[{id:'e0',keys:['Maple Wharf']}]});
    assert.deepEqual(withoutComment.keys,['Maple Wharf']);assert.equal(withoutComment.reason,'');
    for(const results of [[a],[a,a],[a,{...a,id:'foreign'}],[a,a,a]]){
        assert.throws(()=>parseKeywordPlans(rows.slice(0,2),'generate',{results}));
    }
    const hint=keywordLanguageHint([{mes:'비공개 대화'},{mes:'Private text'}]);
    const prompt=keywordPrompt(rows.slice(0,2),'generate',hint);
    assert.match(prompt,/Latin, Hangul/);assert.match(prompt,/English cues and reasons/);
    assert.doesNotMatch(prompt,/Private text|비공개 대화/);
});
test('approved plans change only keys, keep all role identities and enter the existing undo history',()=>{
    const states=fixture(),before=structuredClone(states),rows=keywordCatalog(states,'a',ref);
    const changes=stageKeywordPlans(states,rows.map(row=>({row,keys:['Maple Wharf']})));
    assert.deepEqual(states,before);
    assert.equal(changes.length,3);
    for(const {original,staged} of changes){
        for(const e of Object.values(staged.entries))assert.deepEqual({...e,key:original.entries[e.uid].key},original.entries[e.uid]);
    }
    const hash=v=>createHash('sha256').update(v).digest('hex');
    const record=makeWorkshopRecord('a','keys-generate',changes,hash,{id:'test',at:1});
    const saved=changes.map(c=>({...c,original:c.staged}));
    assert.equal(inspectWorkshopRecord(record,saved,hash).states.length,3);
    saved[0].original.entries[0].content='Concurrent edit.';
    assert.equal(inspectWorkshopRecord(record,saved,hash).status,'blocked');
    assert.deepEqual(stageKeywordPlans(states,[{row:rows[0],keys:[]}]),[]);
});

test('independent keyword answers retain exact IDs and collapse only equivalent literals',()=>{
    const rows=[row([],{id:'e1'}),row([],{id:'e2'})],skipped=[];
    const answers=parseKeywordPlans(rows,'generate',{results:[{id:'e1',keys:['Moon','moon','']},{id:'e2',keys:['/x/i']}]},r=>skipped.push(r.id));
    assert.deepEqual(answers.map(p=>p.keys),[['Moon']]);
    assert.deepEqual(skipped,['e2']);
    assert.deepEqual(answer(row(['A','B']),'clean',{changes:[{from:'B',to:''},{from:'B',to:''}]}).keys,['A']);
});
