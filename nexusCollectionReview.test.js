// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewSlothSceneDrafts, reviewSlothNexusDrafts } from './nexusCollectionReview.js';
import { stageNexusEdits, stageMemoryScenes } from './nexusCollectionPolicy.js';

const text='**Timeline**: Unknown\n\n**Scene**\nA promised to bring the letter. B accepted.\n\n**Result**\nB accepted the promise.';
const scene={id:'event-1',title:'Promised letter',content:text,
    keywords:['letter','promise','paper','nightfall','blue ink'],
    segments:[[2,3],[7,8]],messageIds:[2,3,7,8]};
const maker=book=>{
    const uid=Math.max(-1,...Object.keys(book.entries).map(Number))+1;
    return book.entries[uid]={uid,disable:false,position:0,key:[]};
};

test('reviewed Scene title, text and five keywords persist while source segments stay immutable',()=>{
    const original=structuredClone(scene);
    const changed=reviewSlothSceneDrafts([scene],[{
        title:'Answered letter',content:text.replace('bring','deliver'),
        keywords:['letter','promise','paper','morning','blue ink'],
    }]);
    assert.equal(changed[0].title,'Answered letter');
    assert.match(changed[0].content,/deliver/);
    assert.deepEqual(changed[0].segments,[[2,3],[7,8]]);
    assert.deepEqual(scene,original);
    const staged=stageMemoryScenes({entries:{}},changed,maker,{chatId:'chat-name'});
    assert.match(staged.staged.entries[0].content,/deliver/);
    assert.match(staged.staged.entries[0].comment,/Answered letter/);
    assert.deepEqual(staged.staged.entries[0].STMB_sourceRanges,[[2,3],[7,8]]);
});

test('reviewed Scene rejects missing fields and broken body layout',()=>{
    for(const forms of [
        [], [{title:'',content:text,keywords:scene.keywords}],
        [{title:'A\nB',content:text,keywords:scene.keywords}],
        [{title:'Valid',content:'A private correction without Result',keywords:scene.keywords}],
    ])assert.throws(()=>reviewSlothSceneDrafts([scene],forms));
});

test('Nexus direct edits preserve reason, original UID, source citations and other entries',()=>{
    const messages=[{id:2,mes:'I delivered the letter today and B replied.'}];
    const original={entries:{
        1:{uid:1,comment:'Current Continuity',content:'## Active Threads\nThe letter remains unanswered.\n\n## Active Conditions\nB is tired.'},
        2:{uid:2,comment:'Kinks',content:'Keep this unchanged',outletName:'Kinks',position:7},
    }};
    const op={kind:'continuity',action:'replace_exact',uid:1,
        find:'The letter remains unanswered.',text:'The letter was answered.',
        supersession:'observed_resolution',
        reason:'A confirmed the letter arrived and B replied.',
        evidence:[{messageId:2,quote:'I delivered the letter today and B replied.'}]};
    const reviewed=reviewSlothNexusDrafts([op],[{body:'The letter was answered today.'}]);
    assert.equal(reviewed[0].uid,op.uid);
    assert.equal(reviewed[0].find,op.find);
    assert.deepEqual(reviewed[0].evidence,op.evidence);
    assert.deepEqual(reviewSlothNexusDrafts([op,op],[{include:false},{body:'The letter was answered today.'}]),reviewed);
    const result=stageNexusEdits(original,reviewed,maker);
    assert.match(result.staged.entries[1].content,/answered today/);
    assert.equal(result.staged.entries[2].content,'Keep this unchanged');
    assert.equal(original.entries[1].content.includes('unanswered'),true);
});

test('Nexus direct edit fails before staging when a single exact span or special Outlet is crossed',()=>{
    const op={kind:'continuity',action:'append_section',uid:1,
        section:'Active Threads',text:'Letter is pending.',
        evidence:[{messageId:2,quote:'I am still waiting for a reply.'}],
        reason:'The reply remains explicitly outstanding.'};
    const old={entries:{1:{uid:1,comment:'Current Continuity',
        content:'## Active Threads\nStill waiting.\n\n## Active Conditions\nInjured wrist.'}}};
    const changed=reviewSlothNexusDrafts([op],[{body:'## Active Conditions\nInvented status'}]);
    assert.throws(()=>stageNexusEdits(old,changed,maker),/cannot introduce/);
    assert.deepEqual(old.entries[1].content,'## Active Threads\nStill waiting.\n\n## Active Conditions\nInjured wrist.');
    assert.throws(()=>reviewSlothNexusDrafts([op],[]),/missing/);
});

test('Sloth collection generates once without a plan approval and validates before saving',()=>{
    const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const template=readFileSync(new URL('./templates.js',import.meta.url),'utf8');
    const source=readFileSync(new URL('./index.js',import.meta.url),'utf8');
    const collection=runtime.slice(runtime.indexOf('export async function runNexusCollector'),runtime.indexOf('function isVisibleSceneMessage'));
    assert.match(collection,/await collectWithAdaptiveSource[\s\S]*stageMemoryScenes[\s\S]*await savePreparedSlothOperation/);
    assert.doesNotMatch(collection,/await planApproval|await confirmSlothCollectionStart|await showSlothRetryPrompt|await analyzeSlothEvents/);
    assert.match(collection,/showProgress\('Validating','STMemoryBooks_SlothValidating'\)/);
    assert.match(collection,/else if \(!presentResult\) \{\s*toastr\.info\(t\([^\n]*'STMemoryBooks_SlothAnalyzing'/);
    assert.doesNotMatch(collection,/draftApproval|download/);
    assert.match(collection,/getSlothHideRanges\(scenes,chat,approval\.keepRecent,collection\.openRanges\)[\s\S]*if \(!receiptVerified\)[\s\S]*await hideChatMessageRange/);
    assert.match(template,/id="stmb-sloth-tab" role="tab" aria-selected="true"/);
    assert.match(template,/id="stmb-original-panel"[^>]*role="tabpanel"[^>]*hidden/);
    assert.match(source,/getSceneData\(\{[^}]*warnOnHiddenMessages: false/);
    assert.match(source,/const \{profileIndex,stConnectionProfileId\}=getSlothProfileConfiguration\(settings\)/);
    assert.match(source,/collect: \(\) => runCancellableSlothButton\(button, controls =>\s*runSlothCollectorWithConnectionGuidance\(\{ profileIndex, stConnectionProfileId, \.\.\.controls, presentResult:true \}\)/);
});

test('manual normal collection confirms its exact source before any generation; automatic and explicit partial ranges do not prompt twice',()=>{
    const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const source=readFileSync(new URL('./index.js',import.meta.url),'utf8');
    const collection=runtime.slice(runtime.indexOf('export async function runNexusCollector'),runtime.indexOf('function isVisibleSceneMessage'));
    const confirmation=readFileSync(new URL('./slothCollectionDialogs.js',import.meta.url),'utf8');
    assert.match(collection,/const localPreflight=interactiveRange\|\|\(!automatic&&!range&&!retry\);/);
    assert.equal((collection.match(/await confirmSlothSourceRange\(/g)||[]).length,1);
    assert.ok(collection.indexOf('await confirmSlothSourceRange')<collection.indexOf('await collectWithAdaptiveSource'));
    assert.doesNotMatch(collection,/rememberPaidSlothDraft|choosePaidSlothDraft|partialReplay/);
    assert.match(confirmation,/slothSourceRanges\(messages.map\(message => message.id\)\)/);
    assert.match(confirmation,/number\(rows.length\)/);
    assert.match(confirmation,/ok\.toggleAttribute\('disabled', disabled\);\s*ok\.setAttribute\('aria-disabled', String\(disabled\)\);/);
    const picker=confirmation.slice(confirmation.indexOf('export async function showSlothCollectionPreflight('),confirmation.indexOf('export function openSlothCollectionProgress('));
    assert.doesNotMatch(picker,/loadRange|hydration|await prepareRange|setTimeout|completeAffirmative/);
    assert.match(picker,/confirmed = prepareRange\(range, preview\);[\s\S]*if \(await show\(popup\) !== POPUP_RESULT.AFFIRMATIVE\) return null;/);
    const rangePicker=collection.slice(collection.indexOf('const local=activeSource(ref,null'),collection.indexOf('const {originalBooks}=origin;'));
    assert.match(rangePicker,/activeSource\(ref,null,roleNames,-1,interactiveRange\?\[0,chat.length-1\]:null,initial,true\)[\s\S]*await confirmSlothSourceRange\(local,signal,[\s\S]*if\(!confirmed\) return \{saved:false,reason:'range-cancelled'\};[\s\S]*origin=await readCollectionOrigin\(signal\);[\s\S]*activeSource\(ref,origin.originalBooks.memory,roleNames,-1,range,initial\)/);
    assert.ok(rangePicker.indexOf('if(!confirmed)')<rangePicker.indexOf('await readCollectionOrigin(signal)'));
    assert.match(source,/if\(action==='collect'\)await runSlothCollectionEntryPoint\(\{\.\.\.controls,presentResult:!direct\}\)/);
    assert.match(source,/else await runSlothCollectionEntryPoint\(\{\.\.\.controls,interactiveRange:true,presentResult:!direct\}\)/);
    assert.match(source,/name: "nextmemory",\s*callback: handleNextMemoryCommand/);
    assert.match(source,/async function handleNextMemoryCommand\([^)]*\) \{\s*if \(!isOriginalMemoryBooksChat\(\)\) return runSlothMiniAction\('collect', '', \{ direct: true \}\);/);
    assert.match(source,/collect: \(\) => runCancellableSlothButton\(button, controls =>\s*runSlothCollectorWithConnectionGuidance\(/);
    assert.match(source,/popup.dlg.classList.add\('stmb-mini-collection-popup'\)/);
    assert.match(confirmation,/popup.dlg.classList.add\('stmb-mini-collection-popup'\)/);
});
