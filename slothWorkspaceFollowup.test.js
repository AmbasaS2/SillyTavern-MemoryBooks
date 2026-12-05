// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSlothHideRanges, normalizeSlothVisibleTail } from './nexusCollectionPolicy.js';
import { getCompressibleScene, getSlothCompressionInstructions, stageSlothSceneCompression, stageSlothCompressionReview } from './nexusSceneCompression.js';
import { getActiveSlothSummaryPreset } from './slothSummaryPrompts.js';

const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');

test('approved Hide excludes visible recent turns, deferred turns and previously hidden messages',()=>{
    const chat = Array.from({length:11},(_,id)=>({mes:`Turn ${id}`,is_system:id===2||id===9}));
    chat[5].mes='';
    const events=[{messageIds:[0,1,2,4,5,6,7,8,9,10]}];
    assert.deepEqual(getSlothHideRanges(events,chat,2),[[0,1],[4,4],[6,7]]);
    assert.deepEqual(getSlothHideRanges(events,chat,0),[[0,1],[4,4],[6,8],[10,10]]);
    assert.deepEqual(getSlothHideRanges(events,chat,20),[]);
    assert.equal(normalizeSlothVisibleTail(''),0);
    assert.equal(normalizeSlothVisibleTail(6),6);
});

test('approved Hide keeps the last six collected messages even when a newer event is deferred', () => {
    const chat = Array.from({length: 201}, (_, id) => ({mes: `Turn ${id}`}));
    const events = [{messageIds: Array.from({length: 171}, (_, id) => id)}];
    assert.deepEqual(getSlothHideRanges(events, chat, 6), [[0, 164]]);
    events[0].messageIds.splice(163, 1);
    assert.deepEqual(getSlothHideRanges(events, chat, 6), [[0, 162], [164, 164]]);
});

test('summary presets keep the built-in summary and preserve old instructions only as a summary preset',()=>{
    const builtin=getActiveSlothSummaryPreset();
    assert.equal(builtin.id,'builtin');
    assert.ok(builtin.text.includes('What to preserve'));
    assert.ok(builtin.text.includes("Keep independent agreement conditions separate; when consent or a crossed boundary changes the relationship, retain who did what, the actual response and any specific apology, prioritizing a short exact line of dialogue that carries the condition or repair."));
    assert.doesNotMatch(builtin.text,/event planner|Update Nexus|Output contract|STRICT JSON/);
    const settings={moduleSettings:{slothCollectionPrompt:'Keep concise humor.'}};
    const old=getActiveSlothSummaryPreset(settings);
    assert.equal(old.id,'previous');
    assert.match(old.text,/Keep concise humor\.$/);
    settings.moduleSettings.slothSummaryPresets=[{id:'a',name:'Direct',text:'Write short prose.'}];
    settings.moduleSettings.slothSummaryPresetId='a';
    assert.equal(getActiveSlothSummaryPreset(settings).text,'Write short prose.');
    const ai=source('./nexusCollectionAI.js');
    assert.match(ai,/async function composeSingleSlothCollection[\s\S]+?getActiveSlothSummaryPreset\(settings\)/);
    assert.match(ai,/async function composeSlothScene[\s\S]+?getActiveSlothSummaryPreset\(settings\)/);
});

test('compression changes only text within Scene, keeps the original once and varies length and focus',()=>{
    const scene=('Mira told Avi alone where she had stored the letter. The lantern was kept in the alcove.\n\n' +
        'The note was read aloud. Mira asked that nobody assume the sealing wax had been sent.').trim();
    const entry={uid:14,comment:'017 - Letter',constant:true,key:['wax'],STMB_sourceRanges:[[1,3]],
        content:`**Timeline**: Unknown\n\n**Scene**\n${scene}\n\n**Result**\nAvi received the letter.`};
    const parts=getCompressibleScene(entry);
    assert.equal(parts.scene,scene);
    const long=getSlothCompressionInstructions(scene,75,['voice']);
    const short=getSlothCompressionInstructions(scene,55,['relationships']);
    assert.ok(long.target>short.target);
    assert.match(long.instructions,/humor/);
    assert.match(short.instructions,/emotions|emotional/);
    const draft='Mira told Avi privately where the letter was stored. The note was read aloud. No wax delivery was confirmed.';
    const next=stageSlothSceneCompression(entry,{scene:draft},short.target);
    assert.equal(next.content,entry.content.replace(scene,draft));
    assert.deepEqual({...next,content:entry.content,STMB_slothCompression:undefined},{...entry,STMB_slothCompression:undefined});
    assert.equal(next.STMB_slothCompression.originalContent,entry.content);
    assert.equal(getCompressibleScene({...entry,disable:true}),null);
    assert.equal(getCompressibleScene({...entry,position:7}),null);
    assert.equal(getCompressibleScene({...entry,outletName:'QA panel'}),null);
    assert.throws(()=>stageSlothSceneCompression({...entry,position:7},{scene:draft},short.target),/nonempty Scene body/);
    assert.equal(getCompressibleScene({...entry,stmemorybooks:true})?.scene,scene);
    assert.equal(stageSlothSceneCompression(entry,{scene:'Short.'},short.target).content,entry.content.replace(scene,'Short.'));
});

test('compression keeps a short nonfinal quote when voice was explicitly selected',()=>{
    const scene='Avi said, “Even the stairs have alibis.” Mira gave Avi a key and told him to return it by dawn. He agreed, kept his route choice, and stepped aside. At the closed door, Mira asked “Who will you tell about the letter?” Avi remained silent.';
    const {target,voiceCues}=getSlothCompressionInstructions(scene,55,['voice']);
    assert.deepEqual(voiceCues,['Even the stairs have alibis.']);
    const entry={content:`**Timeline**: Unknown\n\n**Scene**\n${scene}\n\n**Result**\nMira gave Avi the key.`};
    assert.ok(stageSlothSceneCompression(entry,{scene:'Mira gave Avi the key. He agreed to return it by dawn and kept his route choice. She asked whom he would tell.'},target,voiceCues).content);
    assert.ok(stageSlothSceneCompression(entry,{scene:'“Even the stairs have alibis,” Avi joked. He agreed to return Mira’s key by dawn.'},target,voiceCues).content);
});


test('compression review edits the complete draft while retaining its original snapshot and metadata',()=>{
    const scene='The original narrative is deliberately long enough for compression. '.repeat(4);
    const entry={uid:14,comment:'017 - Letter',constant:true,key:['wax'],STMB_sourceRanges:[[1,3]],
        content:'**Timeline**: 2025/11/13\n\n**Scene**\n'+scene+'\n\n**Result**\nThe letter was kept.'};
    const draft=stageSlothSceneCompression(entry,{scene:'The letter arrived.'},100);
    assert.equal(stageSlothCompressionReview(draft,draft.content),draft);
    const content=draft.content.replace('2025/11/13','2025/11/14').replace('The letter was kept.','The letter was delivered.');
    const edited=stageSlothCompressionReview(draft,content);
    assert.deepEqual(edited,{...draft,content});
    assert.equal(edited.STMB_slothCompression.originalContent,entry.content);
    assert.deepEqual(edited.STMB_sourceRanges,entry.STMB_sourceRanges);
    const windows={...draft,content:draft.content.replace(/\n/g,'\r\n')};
    assert.equal(stageSlothCompressionReview(windows,draft.content),windows);
    assert.throws(()=>stageSlothCompressionReview(draft,'  '),/nonempty Scene body/);
});
