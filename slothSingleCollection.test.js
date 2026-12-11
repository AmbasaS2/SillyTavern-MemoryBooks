import { renderPromptBlocks, hasCustomPromptBlockOrder } from './promptBlockOrder.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { SLOTH_R07_OPENING, SLOTH_R07_CLOSING, SLOTH_R07_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT } from './slothR07Prompt.js';
import { getActiveSlothSummaryPreset, getSlothSummaryPresets, SLOTH_BUILTIN_SUMMARY_PRESETS, isSlothBuiltinSummaryPresetId } from './slothSummaryPrompts.js';
import {readFileSync} from 'node:fs';
import {validateNexusEventPlan,stageNexusEdits,describeNexusCollectionEntry,getNexusRecallModes,stageNexusRecallSettings} from './nexusCollectionPolicy.js';
import {isCompletedSceneEntry,sceneNumberFromTitle,isSlothRecallScene} from './nexusSceneRotation.js';
import {validateSlothSceneResponse} from './nexusSlothScenePrompt.js';
import {parseSingleSlothCollectionDraft,normalizeSingleSlothPlan,finalizeSingleSlothScenes,joinSlothRecoveryScenes,buildSlothPendingDraft,filterSlothLockedRetryRows} from './slothSingleRecovery.js';
import {buildSidePromptHistoryRequest,resolveSidePromptHistory} from './sidePromptHistory.js';
import {slothSideStoryKey,canContinueSlothSideEntry} from './slothSidePrompts.js';
import {scopeNexusWorldInfo} from './nexusWorldInfoScope.js';
const src=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
const extract=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const make=book=>{let uid=0;while(book.entries[uid])uid++;return book.entries[uid]={uid};};
test('single collection sends the source once, reads active Nexus and only recent Scene outcomes, validates event ranges',async()=>{
    const messages=[{id:1,mes:'She opened the letter.'},{id:2,mes:'He read it aloud.'},{id:3,mes:'She asked another question.'}];
    const draft={events:[{title:'Letter',complete:true,reason:'One letter read',segments:[[1,2]],timeline:'Unknown',
        scene:'She opened the letter and he read it aloud.',result:'They read the letter.',keywords:['letter']}],
        deferred:[{reason:'Question unanswered',segments:[[3,3]]}],edits:[]};
    const calls=[], routes=[];
    let preset={id:'custom',text:'Summary'};
    const run=vm.runInNewContext(extract('function readSlothBatchScenes(', '\n/**')+'\n'+
        extract('export async function composeSingleSlothCollection(', '\nexport async function retryApprovedSlothScenes(')
            .replace('export async','async')+'\ncomposeSingleSlothCollection',{
        DEFAULT_SLOTH_COLLECTION_PROMPTS:{plan:'Plan'},getActiveSlothSummaryPreset:()=>preset,
        SLOTH_R07_OPENING,SLOTH_R07_CLOSING,
        renderPromptBlocks,hasCustomPromptBlockOrder,SCENE_KEYWORD_GUIDANCE:'Recall',compact:JSON.stringify,slothNexusGuidance:({nexus})=>JSON.stringify(nexus),
        isCompletedSceneEntry,sceneNumberFromTitle,isSlothRecallScene,validateNexusEventPlan,validateSlothSceneResponse,
        parseSingleSlothCollectionDraft,normalizeSingleSlothPlan,finalizeSingleSlothScenes,joinSlothRecoveryScenes,buildSlothPendingDraft,filterSlothLockedRetryRows,
        readSlothNexusEdits:raw=>({edits:raw.edits,skippedNexusEdits:0,pendingEdits:[],acceptedRawEdits:raw.edits}),
        requester:(_p,_s,_sig,one)=>async (prompt,phase,parse)=>{assert.equal(one,true);calls.push(prompt);routes.push([phase,_p]);return parse(JSON.stringify(draft),phase);},
        reviewSlothSceneDrafts:async({ask})=>{await ask('Review only','Summary review',JSON.parse);return new Map();},
        console:{warn(){}},
    });
    const memory={entries:Object.fromEntries([1,2,3,4].map(i=>[i,{uid:i,comment:i+' - Event',
        content:'**Timeline**: Unknown\n\n**Scene**\nPrivateScene'+i+'\n\n**Result**\nOutcome'+i}]))};
    memory.entries[4].disable=true;
    memory.entries[5]={...memory.entries[4],uid:5,comment:'005 - Archive',STMB_slothLegacyArchive:true,content:memory.entries[4].content.replace('Outcome4','ArchivedOutcome')};
    const opt={memory,nexus:{entries:{1:{content:'Core reference'}}},messages,settings:{}};
    const custom=await run({...opt,settings:{moduleSettings:{promptBlockOrders:{summary:['sceneTranscript','previousMemories','additionalContext','instructions']}}}});
    assert.equal(custom.scenes.length,1);
    assert.ok(calls[0].startsWith('Original source messages'));
    assert.ok(calls[0].indexOf('Outcome4')<calls[0].indexOf('Summary'));
    assert.equal(calls[0].split(messages[0].mes).length,2);
    calls.length=0;routes.length=0;
    const result=await run(opt);
    assert.equal(calls.length,1);
    assert.equal(calls[0].split(messages[0].mes).length,2);
    assert.match(calls[0],/Summary/);
    assert.doesNotMatch(calls[0],/Reading section/);
    assert.match(calls[0],/Core reference/);assert.match(calls[0],/Outcome4/);
    assert.doesNotMatch(calls[0],/Outcome1|PrivateScene|ArchivedOutcome/);
    assert.equal(result.scenes.length,1);assert.equal(result.plan.deferred.length,1);
    draft.events[0].segments=[[1,3]];
    let captured;
    const recovered=await run({...opt,onDraft:raw=>{captured=raw;}});
    assert.equal(calls.length,2);
    assert.equal(recovered.scenes.length,1);
    assert.deepEqual(Array.from(recovered.scenes[0].collectedRanges.flat()),[1,2]);
    assert.deepEqual(Array.from(recovered.pendingRanges.flat()),[3,3]);
    assert.match(captured,/Question unanswered/);
    const replay=await run({...opt,rawDraft:captured});
    assert.equal(calls.length,2,'recovery must not call AI');
    assert.equal(replay.replayed,true);
    assert.equal(replay.scenes.length,1);
    const partialReplay=await run({...opt,rawDraft:JSON.stringify(recovered.pendingDraft),lockedScenes:recovered.scenes});
    assert.equal(calls.length,2);
    assert.equal(partialReplay.scenes.length,1);
    assert.equal(partialReplay.scenes[0].content,recovered.scenes[0].content);
    assert.deepEqual(Array.from(partialReplay.scenes[0].collectedRanges.flat()),[1,2]);
    preset={id:'builtin',text:'Old built-in summary'};
    const fullSource=[...messages,...Array.from({length:93},(_,i)=>({id:i+4,mes:'Message '+(i+4)}))];
    await run({...opt,messages:fullSource});
    const builtInRequest=calls.at(-1);
    const sections=[...builtInRequest.matchAll(/^Reading section \d+ of 4 \| original IDs .*\n(\[.*\])$/gm)];
    assert.equal(sections.length,4);
    assert.deepEqual(sections.flatMap(([,json])=>JSON.parse(json)),fullSource);
    assert.match(builtInRequest,/titles do not establish source coverage/);
    assert.match(builtInRequest,/Tell the story from the first eligible section/);
    assert.doesNotMatch(builtInRequest,/Old built-in summary/);
    const copiedSettings={moduleSettings:{slothSummaryPresetId:'copy',slothSummaryPresets:[{id:'copy',name:'R07 copy',text:SLOTH_R07_DISPLAY_TEXT}]}};
    preset=getActiveSlothSummaryPreset(copiedSettings);
    assert.equal(preset.usesR07Writing,true);
    await run({...opt,messages:fullSource});
    assert.equal(calls.at(-1),builtInRequest,'a verbatim copy must send the identical request');
    copiedSettings.moduleSettings.slothSummaryPresets[0].text+='\n\nExtra custom guidance.';
    preset=getActiveSlothSummaryPreset(copiedSettings);
    await run({...opt,messages:fullSource});
    assert.match(calls.at(-1),/Extra custom guidance\./);
    assert.match(calls.at(-1),/Reading section 1 of 4/);
    assert.match(calls.at(-1),/titles do not establish source coverage/);
    const record=getSlothSummaryPresets(copiedSettings)[0];
    assert.equal(record.writingMode,'r07');
    copiedSettings.moduleSettings.slothSummaryPresets[0]={...record,
        text:record.text.replace('Write durable chronological Scene memories','Write carefully grounded chronological Scene memories')};
    preset=getActiveSlothSummaryPreset(copiedSettings);
    await run({...opt,messages:fullSource});
    assert.match(calls.at(-1),/Write carefully grounded chronological Scene memories/);
    assert.doesNotMatch(calls.at(-1),/Write durable chronological Scene memories/);
    assert.match(calls.at(-1),/Reading section 1 of 4/);
    assert.equal(calls.at(-1).split('Extra custom guidance.').length,2);
    copiedSettings.moduleSettings.slothSummaryPresets[0]={id:'copy',name:'Legacy copy',text:SLOTH_R07_LEGACY_DISPLAY_TEXT};
    preset=getActiveSlothSummaryPreset(copiedSettings);
    assert.equal(preset.usesR07Writing,true);
    await run({...opt,messages:fullSource});
    assert.match(calls.at(-1),/In the main negotiation/);
    assert.doesNotMatch(calls.at(-1),/Match emphasis to the actual incident/);
    assert.match(calls.at(-1),/Reading section 1 of 4/);
    copiedSettings.moduleSettings.slothSummaryPresets[0]={id:'copy',name:'Unrelated custom',text:'Keep my custom instructions.'};
    preset=getActiveSlothSummaryPreset(copiedSettings);
    await run({...opt,messages:fullSource});
    assert.match(calls.at(-1),/Keep my custom instructions/);
    assert.doesNotMatch(calls.at(-1),/Reading section/);
    for(const [id,target] of [['builtin-dense',520],['builtin-compact',320],['builtin-essential',170]]){
        preset=getActiveSlothSummaryPreset({moduleSettings:{slothSummaryPresetId:id}});
        const count=calls.length;
        await run({...opt,messages:fullSource});
        assert.equal(calls.length,count+1,'length preset must not generate an extra baseline or retry');
        const request=calls.at(-1);
        assert.match(request,new RegExp('maximum '+target+' English words per completed memory'));
        assert.match(request,/Timeline \+ Scene \+ Result, including headings/);
        assert.match(request,/ceiling, not a quota/);
        assert.match(request,/Exclude title, keywords, Nexus, source ranges and JSON/);
        assert.match(request,/FINAL OUTPUT CHECK:/);
        assert.match(request,/Do not merge, split, defer or omit incidents/);
        assert.doesNotMatch(request,/maximum (572|352|187) English words per Scene/);
        assert.match(request,/Reading section 1 of 4/);
        assert.doesNotMatch(request,/full connected prose|Write Scene in connected past-tense prose/);
        assert.equal(request.split(messages[0].mes).length,2);
        assert.ok(request.lastIndexOf('FINAL OUTPUT CHECK:')>request.indexOf('Original source messages'));
        const record=SLOTH_BUILTIN_SUMMARY_PRESETS.find(item=>item.id===id);
        const copy=getActiveSlothSummaryPreset({moduleSettings:{slothSummaryPresetId:'custom-copy',slothSummaryPresets:[{id:'custom-copy',name:'Copy',text:record.text}]}});
        assert.equal(copy.r07WritingText,preset.r07WritingText);
        assert.equal(copy.text,preset.text);
        preset=copy;
        await run({...opt,messages:fullSource});
        assert.equal(calls.at(-1),request);
    }
    preset={id:'custom',text:'Summary'};
    const primary={model:'primary'},reviewer={model:'reviewer'};
    let before=routes.length;
    await run({...opt,profile:primary,reviewProfile:reviewer,reviewSummaries:true});
    assert.deepEqual(routes.slice(before),[['Single collection',primary],['Summary review',reviewer]]);
    before=routes.length;
    await run({...opt,profile:primary,reviewProfile:reviewer,reviewSummaries:false});
    assert.deepEqual(routes.slice(before),[['Single collection',primary]]);
    before=routes.length;
    const missing=await run({...opt,profile:primary,reviewProfile:null,reviewSummaries:true});
    assert.equal(missing.reviewFailed,true);
    assert.deepEqual(routes.slice(before),[['Single collection',primary]]);
    before=routes.length;
    await run({...opt,profile:primary,reviewProfile:reviewer,reviewSummaries:true,rawDraft:captured});
    assert.equal(routes.length,before,'review model must not rerun a retained paid draft');
});
test('Nexus recall settings are independent; uninjected entries remain updateable and legacy NPC off resumes collection',()=>{
    const entries={entries:{}};
    const modes={core:'disabled',continuity:'keyword',lt:'constant',npc:'vector'};
    const options={recallModes:modes};
    assert.deepEqual(getNexusRecallModes({nexusRecallModes:modes}),modes);
    const ops=[{kind:'core',action:'create',title:'Core Memory',content:'They trust each other.'},
        {kind:'continuity',action:'create',title:'Current Continuity',content:'## Active Conditions\nInjured wrist.',keywords:['wrist']},
        {kind:'lt',action:'create',title:'LT - Piano',content:'She plays piano.'}];
    const {staged}=stageNexusEdits(entries,ops,make,options);
    assert.equal(staged.entries[0].disable,true);
    assert.equal(describeNexusCollectionEntry(staged.entries[0]).protected,false);
    assert.equal(staged.entries[1].constant,false);assert.deepEqual(staged.entries[1].key,['wrist']);
    assert.equal(staged.entries[2].constant,true);
    const revised=stageNexusEdits(staged,[{kind:'core',action:'append',uid:0,text:'She keeps her word.'}],make,options).staged;
    assert.match(revised.entries[0].content,/keeps her word/);assert.equal(revised.entries[0].disable,true);
    assert.throws(()=>stageNexusEdits(staged,[ops[0]],make,options),/Duplicate/);
    assert.equal(getNexusRecallModes({nexusRecallModes:{npc:'off'}}).npc,'vector');
    const npc=stageNexusEdits(staged,[{kind:'npc',action:'create',title:'NPC - Jane',content:'Friend.'}],make,{recallModes:{npc:'off'}}).staged;
    const entry=Object.values(npc.entries).find(e=>e.comment==='NPC - Jane');
    assert.equal(entry.vectorized,true);
    const updated=stageNexusEdits(npc,[{kind:'npc',action:'append',uid:entry.uid,text:'They met again.'}],make,{recallModes:{npc:'off'}}).staged;
    assert.match(updated.entries[entry.uid].content,/met again/);
});
test('story-scoped side output follows chapters but never a distinct AU',()=>{
    const avatar='A.png',ref={type:'character',avatarUrl:avatar,fileName:'chapter-1'};
    const roles={nexus:'N',memory:'M'},storyKey=slothSideStoryKey(ref,roles);
    const makeHistory=chat=>({...buildSidePromptHistoryRequest({key:'sloth-diary',name:'Diary'}, {},
        {chatId:chat,chatRef:{...ref,fileName:chat}},'Diary',[]),storyKey});
    const first=makeHistory('chapter-1'),next=makeHistory('chapter-2');
    const entry={uid:7,world:'Notes',comment:'Diary',content:'Prior text',STMB_slothSideNote:true,
        STMB_sidePromptHistory:{...first,version:1,sequence:1}};
    const book={entries:{7:entry}};
    assert.equal(resolveSidePromptHistory(book,next).latest,entry);
    assert.equal(canContinueSlothSideEntry(entry,'sloth-diary',{...ref,fileName:'chapter-2'},{storyKey}),true);
    assert.equal(resolveSidePromptHistory(book,{...next,storyKey:JSON.stringify([avatar,'AU N','AU M'])}).latest,null);
    const settings={nexusCharacterRoles:{[avatar]:roles}};
    const lists={characterLore:[entry]};
    scopeNexusWorldInfo(lists,{settings,ref:{...ref,fileName:'chapter-2'},avatar});
    assert.deepEqual(lists.characterLore,[entry]);
    const au={characterLore:[entry]};
    scopeNexusWorldInfo(au,{settings:{nexusCharacterRoles:{[avatar]:{nexus:'AU N',memory:'AU M'}}},ref,avatar});
    assert.deepEqual(au.characterLore,[]);
});

test('bulk injection updates preserve content, mixed legacy role safety, and skip missing keys',()=>{
    const original={entries:{0:{uid:0,comment:'Long-Term Memory',constant:true,content:'[Essential facts / ongoing world state]\nThey trust.\n[Enduring relationship / shared priorities]\nThey agree.'},1:{uid:1,comment:'LT - Piano',content:'She plays.'},2:{uid:2,comment:'PanelAssets',outletName:'PanelAssets',content:'Never change'}}};
    const {staged,changed,skipped}=stageNexusRecallSettings(original,{nexusRecallModes:{core:'disabled',lt:'keyword'}});
    assert.deepEqual(changed,[0]);assert.deepEqual(skipped,[1]);assert.equal(staged.entries[0].disable,true);
    assert.deepEqual(describeNexusCollectionEntry(staged.entries[0]).roles,['core']);
    assert.equal(describeNexusCollectionEntry(staged.entries[0]).protected,false);
    assert.equal(staged.entries[0].content,original.entries[0].content);
    assert.deepEqual(staged.entries[2],original.entries[2]);
    const updated=stageNexusEdits(staged,[{kind:'core',action:'replace_exact',uid:0,find:'They trust.',text:'They trust fully.'}],make).staged;
    assert.match(updated.entries[0].content,/trust fully/);
});


test('length presets are immutable built-ins, preserve default and custom settings, and are not serialized as user prompts',()=>{
    const ids=['builtin','builtin-dense','builtin-compact','builtin-essential'];
    assert.deepEqual(SLOTH_BUILTIN_SUMMARY_PRESETS.map(record=>record.id),ids);
    assert.deepEqual(SLOTH_BUILTIN_SUMMARY_PRESETS.map(record=>record.name),['🦥 Default (no length limit)','🦥 Dense (target 520 words)','🦥 Compact (target 320 words)','🦥 Essential (target 170 words)']);
    const koLabels=JSON.parse(readFileSync(new URL('./locales/ko-kr.json',import.meta.url),'utf8'));
    assert.deepEqual(SLOTH_BUILTIN_SUMMARY_PRESETS.map(record=>koLabels['STMemoryBooks_'+record.nameKey]),['🦥 디폴트 (분량 제한 없음)','🦥 밀도형 (목표치 520단어)','🦥 압축형 (목표치 320단어)','🦥 핵심형 (목표치 170단어)']);
    assert.ok(SLOTH_BUILTIN_SUMMARY_PRESETS.every(record=>record.builtin&&Object.isFrozen(record)));
    assert.equal(SLOTH_BUILTIN_SUMMARY_PRESETS[0].text,SLOTH_R07_DISPLAY_TEXT);
    assert.equal(getActiveSlothSummaryPreset({moduleSettings:{}}).id,'builtin');
    const settings={moduleSettings:{slothSummaryPresetId:'builtin-compact',slothCollectionPrompt:'Older instructions',
        slothSummaryPresets:[...SLOTH_BUILTIN_SUMMARY_PRESETS.map(record=>({...record,text:'Overwritten'})),{id:'personal',name:'Personal',text:'Own instructions'}]}};
    assert.ok(ids.every(isSlothBuiltinSummaryPresetId));
    assert.deepEqual(getSlothSummaryPresets(settings).map(record=>record.id),['personal']);
    assert.match(getActiveSlothSummaryPreset(settings).text,/maximum 320 English words per completed memory/);
    settings.moduleSettings.slothSummaryPresetId='personal';
    assert.equal(getActiveSlothSummaryPreset(settings).text,'Own instructions');
    const ui=readFileSync(new URL('./slothSettingsDialogs.js',import.meta.url),'utf8');
    assert.match(ui,/SLOTH_BUILTIN_SUMMARY_PRESETS\.map/);
    assert.match(ui,/records\.filter\(record=>!isSlothBuiltinSummaryPresetId\(record\.id\)/);
    for(const locale of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const labels=JSON.parse(readFileSync(new URL('./locales/'+locale+'.json',import.meta.url),'utf8'));
        for(const record of SLOTH_BUILTIN_SUMMARY_PRESETS)assert.ok(labels['STMemoryBooks_'+record.nameKey],locale+' '+record.nameKey);
    }
});

test('copies of both former length preset generations keep their exact authored budgets in both writing paths',()=>{
    for(const [id,name,oldName,target,max,oldTarget,oldMax] of [
        ['builtin-dense','Dense','Dense (75%)',500,550,300,330],
        ['builtin-compact','Compact','Compact (55%)',300,330,220,242],
        ['builtin-essential','Essential','Essential (35%)',150,165,140,154]
    ]){
        const priorities={"Dense":"Retain vivid causal and emotional details, characteristic humor, short dialogue anchors, and concrete recall cues. Combine repeated reactions and remove routine movement, redundant explanations and incidental description first.","Compact":"Use dense connected prose. Fold setup and repeated exchanges into short clauses. Preserve the turning points, individual agency, actual replies, meaningful emotional changes, and the most distinctive short quotes or humor that carry the event.","Essential":"Write compact connected archival prose around the cause, consequential choices and replies, actual outcome and final state. Retain character-specific voice through a short distinctive dialogue anchor or concrete action when present. Integrate each essential commitment, boundary, knowledge difference and relationship change into concise clauses. Keep only concrete secondary details that affect continuity or recall."};
        const middle=priorities[name]+' Keep the original writing rules for causal coverage, actor-specific voice, humor, facts, chronology, emotional intensity, knowledge, commitments, exact outcome and unresolved states. Compress phrasing and incidental or repeated details before losing a meaningful fact. Preserve the distinct incidents and their source ranges; do not merge, split, defer or omit incidents merely to fit a word budget.';
        const combined=['Scene length budget ('+name+'): aim for '+target+' English words or fewer across Timeline, Scene and Result COMBINED in EACH completed memory; maximum '+target+' English words per completed memory. This is a ceiling, not a quota. Use fewer words whenever sufficient. Apply the tighter applicable budget if the overall response or another writing path has a smaller limit. This combined limit takes precedence over any general length guidance.',middle,'Count the words of Timeline, Scene and Result together, including their headings. Exclude the title, keywords, Nexus updates, source ranges and JSON syntax. Keep Timeline brief and Result to one concise sentence; leave the remaining words for Scene. Before returning the complete JSON, silently estimate the combined word count for each completed memory and condense its wording until it fits the maximum. Do not return word counts or a separate draft.'].join(' ');
        const combinedText=SLOTH_R07_DISPLAY_TEXT+'\n\n'+combined;
        const combinedCopy=getActiveSlothSummaryPreset({moduleSettings:{slothSummaryPresetId:'custom',slothSummaryPresets:[{id:'custom',name:'Custom',text:combinedText}]}});
        assert.equal(combinedCopy.r07WritingText,combinedText);
        assert.equal(combinedCopy.text,getActiveSlothSummaryPreset({moduleSettings:{}}).text+'\n\n'+combined);
        assert.equal(combinedCopy.boundedWriting,undefined);
        for(const [legacyName,legacyTarget,legacyMax] of [[name,target,max],[oldName,oldTarget,oldMax]]){
            const guidance=['Scene length budget ('+legacyName+'): aim for '+legacyTarget+' English words or fewer in EACH completed Scene prose field; maximum '+legacyMax+' English words per Scene. Use less for simple events. Apply the tighter applicable budget if the overall response or another writing path has a smaller limit.',middle,'This word budget applies only to Scene prose, not title, Timeline, Result, keywords, Nexus updates, source ranges or JSON. Before returning the complete JSON, silently estimate each Scene word count and condense wording that exceeds its maximum. Do not return word counts or a separate draft.'].join(' ');
            const text=SLOTH_R07_DISPLAY_TEXT+'\n\n'+guidance;
            const copy=getActiveSlothSummaryPreset({moduleSettings:{slothSummaryPresetId:'custom',slothSummaryPresets:[{id:'custom',name:'Custom',text}]}});
            assert.equal(copy.r07WritingText,text);
            assert.match(copy.text,new RegExp('maximum '+legacyMax+' English words per Scene'));
            assert.equal(copy.text,getActiveSlothSummaryPreset({moduleSettings:{}}).text+'\n\n'+guidance);
        }
    }
});
