// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectNexusSceneSplit,inspectNexusSceneSplitAvailability,validateNexusSceneSplitProposal,
    stageNexusSceneSplit} from './nexusSceneSplit.js';
import {planNexusSceneRotation} from './nexusSceneRotation.js';
import {stageMemoryScenes} from './nexusCollectionPolicy.js';

const body=n=>'**Timeline**\nDay '+n+'\n\n**Scene**\nA specific cause, action and response for '+n+
    ' in the original narrative.\n\n**Result**\nThis event was completed.';
const make=(uid,n,ranges,chatId='chat-1')=>({
    uid,comment:String(n).padStart(3,'0')+' - Original '+n,content:body(n),
    constant:true,vectorized:false,selective:true,disable:false,
    key:['old-'+n],position:0,stmemorybooks:true,
    STMB_chatId:chatId,STMB_sourceRanges:ranges,
    STMB_history:{retainOriginal:'yes',id:uid},
});
const book=()=>({entries:{
    4:make(4,1,[[1,3]]),
    7:make(7,2,[[4,7]]),
    9:make(9,3,[[30,32],[35,38]]),
}});
const messages=[
    {id:30,name:'A',mes:'We first decided to visit the mountain together.'},
    {id:31,name:'B',mes:'The hiking trail was steep but we finished it.'},
    {id:32,name:'A',mes:'Our mountain hike ended at the station.'},
    {id:35,name:'B',mes:'Afterward, a separate plan to meet a friend began.'},
    {id:36,name:'A',mes:'We met the friend at a cafe after lunch.'},
    {id:37,name:'B',mes:'We ate cake and talked about their new home.'},
    {id:38,name:'A',mes:'The cafe meeting finished and we went home.'},
];
const raw={parts:[
    {title:'Hike through the mountains',reason:'The mountain hike has a distinct confirmed finish.',
        result:'The two hikers finished the mountain trail.',
        complete:true,segments:[[30,32]],
        evidence:[{messageId:32,quote:'Our mountain hike ended at the station.'}]},
    {title:'Cafe reunion with a friend',reason:'The meeting begins separately and has its own clear outcome.',
        result:'The separate cafe reunion ended and everyone returned home.',
        complete:true,segments:[[35,38]],
        evidence:[{messageId:36,quote:'We met the friend at a cafe after lunch.'}]},
]};
const drafts=()=>raw.parts.map(item=>({...item,content:body(item.title),keywords:['memory',item.title]}));
const maker=b=>{const uid=Math.max(...Object.values(b.entries).map(e=>e.uid))+1;
    return b.entries[uid]={uid,comment:'',content:'',disable:false};};

test('the newest completed Scene is the default with exact original source IDs',()=>{
    const b=book(),snap=structuredClone(b);
    const plan=inspectNexusSceneSplit(b,['chat-1']);
    assert.equal(plan.sourceUid,9);assert.equal(plan.sourceNumber,3);
    assert.deepEqual(plan.sourceRanges,[[30,32],[35,38]]);
    assert.deepEqual(plan.sourceIds,[30,31,32,35,36,37,38]);
    assert.deepEqual(b,snap);
});
test('approved split covers every original message exactly once without touching source',()=>{
    const b=book(),original=structuredClone(b);
    const plan=inspectNexusSceneSplit(b,['chat-1']);
    const validated=validateNexusSceneSplitProposal(plan,raw,messages);
    assert.deepEqual(validated.parts.map(p=>p.title),
        ['Hike through the mountains','Cafe reunion with a friend']);
    const result=stageNexusSceneSplit(b,{sourceUid:9,
        parts:drafts(),messages,createEntry:maker});
    assert.deepEqual(b,original);
    assert.deepEqual(result.plan.sourceSnapshot,original.entries[9]);
    const after=result.proposedMemory.entries;
    assert.deepEqual(after[4],{...original.entries[4],displayIndex:1,order:1,constant:false,vectorized:true,STMB_slothSceneRecallApplied:'vector'});
    assert.equal(after[9].content,original.entries[9].content);
    assert.equal(after[9].disable,true);
    assert.equal(after[9].constant,false);
    assert.equal(after[9].vectorized,false);
    assert.equal(after[9].selective,false);
    assert.deepEqual(after[9].STMB_slothSceneSplitArchive.source,original.entries[9]);
    assert.deepEqual(after[9].STMB_slothSceneSplitArchive.children,[10,11]);
    assert.equal(after[10].comment,'003 - Hike through the mountains');
    assert.equal(after[11].comment,'004 - Cafe reunion with a friend');
    assert.deepEqual(after[10].STMB_sourceRanges,[[30,32]]);
    assert.deepEqual(after[11].STMB_sourceRanges,[[35,38]]);
    assert.equal(after[10].STMB_chatId,'chat-1');
    assert.equal(after[11].STMB_chatId,'chat-1');
    assert.deepEqual(planNexusSceneRotation(result.proposedMemory).recentUids,[7,10,11]);
});
test('new future completed Scene preserves archived origin and rotates only active scenes',()=>{
    const split=stageNexusSceneSplit(book(),{sourceUid:9,parts:drafts(),
        messages,createEntry:maker}).proposedMemory;
    const scene={title:'A later event',content:body('later'),segments:[[50,51]],
        messageIds:[50,51],keywords:['later']};
    const after=stageMemoryScenes(split,[scene],maker,{chatId:'chat-1'}).staged;
    assert.equal(after.entries[9].disable,true);
    assert.equal(after.entries[9].content,book().entries[9].content);
    assert.equal(after.entries[12].comment,'005 - A later event');
    assert.deepEqual(planNexusSceneRotation(after).recentUids,[10,11,12]);
    assert.equal(inspectNexusSceneSplit(after, ['chat-1']).sourceUid, 12);
});
test('reversed model order uses actual completion IDs, not output order',()=>{
    const plan=inspectNexusSceneSplit(book(),['chat-1']);
    const v=validateNexusSceneSplitProposal(plan,{parts:[raw.parts[1],raw.parts[0]]},messages);
    assert.deepEqual(v.parts.map(p=>p.title),
        ['Hike through the mountains','Cafe reunion with a friend']);
});
test('missing or invented sources and wrong selected chat cannot be split',()=>{
    const plan=inspectNexusSceneSplit(book(),['chat-1']);
    for(const bad of [
        {parts:[raw.parts[0]]},
        {parts:[raw.parts[0],{...raw.parts[1],segments:[[36,38]]}]},
        {parts:[raw.parts[0],{...raw.parts[1],segments:[[31,38]]}]},
        {parts:[raw.parts[0],{...raw.parts[1],segments:[[35,39]]}]},
    ])assert.throws(()=>validateNexusSceneSplitProposal(plan,bad,messages));
    assert.equal(validateNexusSceneSplitProposal(plan,{parts:raw.parts.map(p=>({...p,evidence:[]}))},messages).parts.length,2);
    assert.throws(()=>inspectNexusSceneSplit(book(),['wrong-AU']),/another chat/);
    const hidden=messages.filter(m=>m.id!==37);
    assert.throws(()=>validateNexusSceneSplitProposal(plan,raw,hidden),/hidden or absent/);
});
test('splitting an earlier Scene preserves occurrence order and shifts later numbers',()=>{
    const earlier=book();
    earlier.entries[10]=make(10,4,[[39,41]]);
    earlier.entries[11]=make(11,5,[[42,44]]);
    assert.deepEqual(inspectNexusSceneSplitAvailability(earlier,['chat-1'],
        id=>messages.some(message=>message.id===id)).sources,[{uid:9,title:earlier.entries[9].comment}]);
    const {proposedMemory}=stageNexusSceneSplit(earlier,{sourceUid:9,
        parts:drafts(),messages,createEntry:maker});
    for(const uid of [4,7])assert.equal(proposedMemory.entries[uid].comment,earlier.entries[uid].comment);
    assert.equal(proposedMemory.entries[10].comment,"005 - Original 4");
    assert.equal(proposedMemory.entries[11].comment,"006 - Original 5");
    assert.equal(proposedMemory.entries[12].comment,'003 - Hike through the mountains');
    assert.equal(proposedMemory.entries[13].comment,'004 - Cafe reunion with a friend');
    assert.deepEqual(planNexusSceneRotation(proposedMemory).olderUids,[4,7,12]);
    assert.deepEqual(planNexusSceneRotation(proposedMemory).recentUids,[13,10,11]);
    const result=stageMemoryScenes(proposedMemory,[{title:'Later',content:body('Later'),
        segments:[[45,46]],messageIds:[45,46],keywords:['later']}],maker,{chatId:'chat-1'});
    assert.deepEqual(planNexusSceneRotation(result.staged).recentUids,[10,11,14]);
    assert.equal(result.staged.entries[14].comment,'007 - Later');
});

test('split readiness distinguishes missing memories, source chats, and hidden source messages',()=>{
    assert.equal(inspectNexusSceneSplitAvailability({entries:{}},['chat-1'],()=>false).reason,'empty-memory');
    assert.equal(inspectNexusSceneSplitAvailability(book(),['another-chat'],()=>false).reason,'other-chat');
    assert.equal(inspectNexusSceneSplitAvailability(book(),['chat-1'],()=>false).reason,'unavailable-messages');
});
test('neighboring source overlap and other chat are allowed; incomplete targets and custom references are refused',()=>{
    const crossChat=book();crossChat.entries[9].STMB_chatId='another-AU';
    assert.equal(inspectNexusSceneSplit(crossChat,['chat-1'],7).sourceUid,7);
    const outOfOrder=book();outOfOrder.entries[4].STMB_sourceRanges=[[13,14]];
    assert.equal(inspectNexusSceneSplit(outOfOrder,['chat-1'],7).sourceUid,7);
    const stlo=book();stlo.stlo={entries:[9]};
    assert.throws(()=>inspectNexusSceneSplit(stlo,['chat-1']),/STLO root/);
    const outlet=book();outlet.entries[9].position=7;
    assert.throws(()=>inspectNexusSceneSplit(outlet,['chat-1']),/Outlet/);
    const broken=book();broken.entries[9].content='Unfinished';
    assert.throws(()=>inspectNexusSceneSplit(broken,['chat-1']),/incomplete/);
    const reference=book();reference.entries[7].STMB_canonicalEntryUid=9;
    assert.throws(()=>inspectNexusSceneSplit(reference,['chat-1']),/canonical/);
    const overlap=book();overlap.entries[7].STMB_sourceRanges=[[35,36]];
    assert.equal(inspectNexusSceneSplit(overlap,['chat-1']).sourceUid,9);
});
test('tampering or re-enabling archived originals and orphaning children fails during rotation',()=>{
    const valid=stageNexusSceneSplit(book(),{sourceUid:9,
        parts:drafts(),messages,createEntry:maker}).proposedMemory;
    for(const change of [
        b=>{b.entries[9].disable=false;},
        b=>{b.entries[9].content='Different original Scene';},
        b=>{b.entries[9].STMB_history={id:0};},
        b=>{b.entries[9].STMB_slothSceneSplitArchive.children=[10,99];},
        b=>{b.entries[10].STMB_sourceRanges=[[30,30]];},
        b=>{b.entries[11].STMB_slothSceneSplitFrom.sourceUid=100;},
        b=>{delete b.entries[9].STMB_slothSceneSplitArchive.completionOrder;},
    ]){
        const mutated=structuredClone(valid);change(mutated);
        assert.throws(()=>planNexusSceneRotation(mutated),/split|source bounds/);
    }
    assert.throws(()=>inspectNexusSceneSplit(valid,['chat-1']),/previously repaired/);
});
test('existing latest-only split receipts still rotate after loading',()=>{
    const previous=stageNexusSceneSplit(book(),{sourceUid:9,
        parts:drafts(),messages,createEntry:maker}).proposedMemory;
    delete previous.entries[9].STMB_slothSceneSplitArchive.completionOrder;
    for(const uid of [10,11])delete previous.entries[uid].STMB_slothSceneSplitFrom.completionOrder;
    assert.deepEqual(planNexusSceneRotation(previous).recentUids,[7,10,11]);
});
test('keyword recall never resurrects an archived original',()=>{
    const out=stageNexusSceneSplit(book(),{sourceUid:9,parts:drafts(),
        messages,createEntry:maker,olderMode:'keyword'}).proposedMemory;
    assert.equal(out.entries[9].disable,true);
    assert.equal(out.entries[9].vectorized,false);
    assert.equal(out.entries[9].selective,false);
    assert.equal(out.entries[4].selective,true);
    assert.equal(out.entries[4].vectorized,false);
});

test('split preserves the full reviewed prose and actual source partition even without title, Result heading or keywords',()=>{
    const b=book();
    b.entries[40]={uid:40,comment:'Old note',content:'Unrelated text.'};
    const parts=[{...raw.parts[0],title:'001 - Mountain',content:'The hike ended at the station.',keywords:undefined},
        {...raw.parts[1],title:undefined,result:undefined,content:'Everyone returned home.',keywords:'cafe'}];
    const staged=stageNexusSceneSplit(b,{sourceUid:9,parts,messages,createEntry:maker});
    const entries=staged.proposedMemory.entries;
    assert.deepEqual(entries[40],b.entries[40]);assert.deepEqual(entries[9].STMB_slothSceneSplitArchive.source,b.entries[9]);
    const children=staged.writes.map(w=>entries[w.uid]);
    assert.equal(children[0].comment,'003 - Mountain');
    assert.match(children[0].content,/The hike ended at the station\./);
    assert.match(children[1].content,/Everyone returned home\./);
    assert.deepEqual(children.map(c=>c.STMB_sourceRanges),[[[30,32]],[[35,38]]]);
    assert.deepEqual(children[1].key,['cafe']);
});

test('split permits shared source messages and repeated spans, preserves coverage and archive, and rotates by stable completion order',()=>{
    const b=book();b.entries[9].STMB_collectedRanges=[[30,32],[35,37]];
    const original=structuredClone(b);
    const parts=[
        {...drafts()[0],segments:[[30,32],[31,32],[35,35],[38,38]]},
        {...drafts()[1],segments:[[35,38]]}
    ];
    const result=stageNexusSceneSplit(b,{sourceUid:9,parts,messages,createEntry:maker});
    const after=result.proposedMemory.entries;
    assert.deepEqual(after[9].STMB_slothSceneSplitArchive.source,original.entries[9]);
    assert.deepEqual(after[10].STMB_sourceRanges,[[30,32],[35,35],[38,38]]);
    assert.deepEqual(after[10].STMB_collectedRanges,[[30,32],[35,35]]);
    assert.deepEqual(after[11].STMB_collectedRanges,[[35,37]]);
    assert.deepEqual(planNexusSceneRotation(result.proposedMemory).recentUids,[7,10,11]);
    assert.deepEqual(b,original);
    const invalid=structuredClone(result.proposedMemory);invalid.entries[10].STMB_sourceRanges=[[30,31],[35,35],[38,38]];
    assert.throws(()=>planNexusSceneRotation(invalid),/omit or add/);
});

test('five independent reviewed parts preserve the original archive and pass future rotation',()=>{
    const b=book(),original=structuredClone(b);
    const parts=[[[30,30]],[[31,32]],[[35,35]],[[36,36]],[[37,38]]].map((segments,i)=>({
        title:'Part '+i,complete:true,segments,result:'Completed event '+i,content:body(i),keywords:['part '+i]
    }));
    const out=stageNexusSceneSplit(b,{sourceUid:9,parts,messages,createEntry:maker}).proposedMemory;
    assert.deepEqual(b,original);
    const archive=out.entries[9].STMB_slothSceneSplitArchive;
    assert.equal(archive.children.length,5);
    assert.deepEqual(archive.source,original.entries[9]);
    assert.equal(planNexusSceneRotation(out).recentUids.length,3);
});
test('unrelated protected group and Outlet records survive a split unchanged',()=>{
    const b=book();
    Object.assign(b.entries[4],{group:'independent',position:7,outletName:'Special'});
    const before=structuredClone(b.entries[4]);
    const out=stageNexusSceneSplit(b,{sourceUid:9,parts:drafts(),messages,createEntry:maker}).proposedMemory;
    assert.deepEqual(out.entries[4],before);
    assert.throws(()=>inspectNexusSceneSplit(b,['chat-1'],4),/group or Outlet/);
});

test('20 Scenes: split 002 into four, shift every subsequent Scene, and append 024',()=>{
    const source={entries:Object.fromEntries(Array.from({length:20},(_,i)=>[i+1,make(i+1,i+1,i===1?[[30,32],[35,38]]:[[100+i*3,102+i*3]])]))};
    const original=structuredClone(source);
    const parts=[[[30,31]],[[32,32]],[[35,36]],[[37,38]]].map((segments,i)=>({title:'Part '+(i+1),segments,content:body(i),keywords:['part'],complete:true}));
    const result=stageNexusSceneSplit(source,{sourceUid:2,parts,messages,createEntry:maker});
    const out=result.proposedMemory;
    assert.deepEqual(source,original);
    assert.deepEqual(result.writes.map(w=>w.title.slice(0,3)),['002','003','004','005']);
    assert.equal(out.entries[3].comment.slice(0,3),'006');
    assert.equal(out.entries[20].comment.slice(0,3),'023');
    const active=Object.values(out.entries).filter(e=>!e.STMB_slothSceneSplitArchive).sort((a,b)=>a.displayIndex-b.displayIndex);
    assert.deepEqual(active.map(e=>e.displayIndex),Array.from({length:23},(_,i)=>i+1));
    assert.deepEqual(active.map(e=>e.order),active.map(e=>e.displayIndex));
    assert.deepEqual(out.entries[2].STMB_slothSceneSplitArchive.source,original.entries[2]);
    const next=stageMemoryScenes(out,[{title:'Next',content:body('next'),segments:[[200,201]],messageIds:[200,201],keywords:['next']}],maker,{chatId:'chat-1'});
    assert.equal(next.writes[0].title,'024 - Next');
});

test('splitting an After Scene preserves its placement for both replacement entries',()=>{
 const b=book();b.entries[9].position=1;
 const result=stageNexusSceneSplit(b,{sourceUid:9,parts:drafts(),messages,createEntry:maker});
 assert.equal(result.proposedMemory.entries[9].position,1);
 assert.equal(result.proposedMemory.entries[10].position,1);
 assert.equal(result.proposedMemory.entries[11].position,1);
 assert.equal(result.proposedMemory.entries[7].position,0);
 assert.equal(b.entries[9].disable,false);
});
