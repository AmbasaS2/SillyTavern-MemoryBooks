import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveSlothSideRunRoles,slothSideRunStoryKey,slothSideStoryKey,buildSlothSideReference,canContinueSlothSideEntry} from './slothSidePrompts.js';
import {validateSidePromptHistoryRequest,resolveSidePromptHistory} from './sidePromptHistory.js';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const ref={type:'character',avatarUrl:'A.png',fileName:'story'};
const unassigned={state:'mode-pending',name:''};
const ready=name=>({state:'ready',name});
test('standalone side prompts have a distinct history scope without phantom books; invalid roles remain blocked',()=>{
    const roles=resolveSlothSideRunRoles(unassigned,unassigned);
    assert.deepEqual(roles,{nexus:'',memory:'',standalone:true});
    const key=slothSideRunStoryKey(ref,roles);
    assert.deepEqual(JSON.parse(key),['A.png',null,null]);
    assert.equal(slothSideStoryKey(ref,roles),'');
    assert.equal(slothSideRunStoryKey(ref,resolveSlothSideRunRoles(ready('N'),ready('M'))),JSON.stringify(['A.png','N','M']));
    assert.deepEqual(JSON.parse(slothSideRunStoryKey(ref,resolveSlothSideRunRoles(ready('N'),unassigned))),['A.png','N',null]);
    for(const state of ['missing','detached','shared','branch-pending','invalid-override','missing-character']){
        assert.equal(resolveSlothSideRunRoles({state,name:'Broken'},unassigned),null);
    }
    assert.equal(resolveSlothSideRunRoles(ready('N'),ready('N')),null);
    const history={templateKey:'diary',chatKey:JSON.stringify(['character','A.png','story']),chatId:'story',titleBase:'Diary',group:'Diary-story',titleSource:'name',append:false,legacyTitles:[],storyKey:key};
    assert.doesNotThrow(()=>validateSidePromptHistoryRequest(history));
    const entry={uid:1,content:'Previous note',comment:'Diary',STMB_sidePromptHistory:{...history,version:1,sequence:1}};
    assert.equal(resolveSidePromptHistory({entries:{1:entry}},history).latest,entry);
    assert.equal(resolveSidePromptHistory({entries:{1:entry}},{...history,storyKey:JSON.stringify(['A.png','N','M'])}).latest,null);
    assert.equal(canContinueSlothSideEntry(entry,'diary',ref,{storyKey:key}),true);
    assert.throws(()=>validateSidePromptHistoryRequest({...history,storyKey:JSON.stringify(['B.png',null,null])}));
    assert.throws(()=>validateSidePromptHistoryRequest({...history,storyKey:JSON.stringify(['A.png','same','same'])}));
    assert.deepEqual(JSON.parse(buildSlothSideReference({content:''},null)),{savedScene:'',nexus:[]});
});
test('manual and tracker side-only paths share the guarded optional role scope; memory collection keeps its paired guard',()=>{
    const runtime=read('./nexusCollectorRuntime.js'),tpl=read('./templates.js');
    const manual=runtime.slice(runtime.indexOf('export async function runNexusSidePromptFollowup('),runtime.indexOf('function slothOperationProfileName('));
    assert.match(manual,/getSlothSideRunRoles\(ref,settings\)/);
    assert.match(manual,/roles\.memory \? await loadServerWorld\(roles\.memory, signal\) : null/);
    assert.match(manual,/assertSlothSideRunSource\(ref, roles, scene\.ids/);
    assert.match(runtime,/roles\.nexus \? await loadServerWorld\(roles\.nexus, signal\) : null/);
    const tracker=runtime.slice(runtime.indexOf('export async function runSlothTrackers('),runtime.indexOf('export async function resetSlothTrackerCheckpoint('));
    assert.match(tracker,/getSlothSideRunRoles\(ref,settings\)/);
    assert.match(tracker,/assertSlothSideRunSource\(ref,roles,ids,fingerprint,options\)/);
    assert.match(tpl,/\{\{#if slothCharacterAvailable\}\}\s*<button type="button" class="menu_button stmb-sloth-side-inline-confirm"/);
});
test('collection closes only the preparation popup and releases its settings owner before making the AI request',()=>{
    const runtime=read('./nexusCollectorRuntime.js'),index=read('./index.js');
    const run=runtime.slice(runtime.indexOf('export async function runNexusCollector('),runtime.indexOf('export async function runSlothSceneCompression('));
    assert.match(run,/await closeProgress\(\);\s*await onBackground\?\.\(\);\s*checkBeforeSave\(\);\s*showProgress\('Waiting for response'/);
    assert.match(run,/setSlothCollectionProgress\(progressChatKey,text,\{kind,\.\.\.extra\}\)/);
    assert.match(run,/setSlothCollectionProgress\(progressChatKey, ''\)/);
    assert.match(index,/onBackground:async\(\)=>\{\s*if\(\(run\.action==='collect'\|\|run\.action==='partial'\).*currentPopupInstance\?\.dlg===run\.owner&&run\.owner\?\.open\)\s*await currentPopupInstance\.completeCancelled\(\)/);
    assert.match(index,/if \(operation\?\.action==='followup' && operation\.owner===popup\.dlg && !operation\.saving\)/);
});
test('short workspace text buttons use intrinsic width and keep words together',()=>{
    const css=read('./style.css');
    assert.match(css,/\.stmb-sloth-recall-row \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, min\(46%, 8rem\)\)/);
    assert.doesNotMatch(css,/\.stmb-sloth-recall-row:has/);
    assert.match(css,/\.stmb-sloth-home-link \{[^}]*width: max-content;[^}]*word-break: keep-all;[^}]*writing-mode: horizontal-tb/);
    assert.match(css,/\.stmb-workspace \.menu_button \{[^}]*word-break: keep-all/);
});
