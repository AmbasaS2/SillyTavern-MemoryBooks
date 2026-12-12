import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getSlothMaxResponseTokens} from './slothOutputBudget.js';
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
    assert.match(manual,/const readScenes=async\(\)=>\{\s*const memory=await loadServerWorld\(roles.memory,sceneController.signal\)/);
    assert.match(manual,/if\(saved&&sceneController&&!sceneReady&&!sceneLoading\)/);
    assert.match(manual,/finally\{sceneController\?\.abort\(\);\}/);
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
    assert.match(run,/await closeProgress\(\);\s*await onBackground\?\.\(\);\s*checkBeforeSave\(\);[\s\S]*?await collectWithAdaptiveSource/);
    assert.match(run,/setSlothCollectionProgress\(progressChatKey,text,\{kind,startedAt:collectionStartedAt,\.\.\.extra\}\)/);
    assert.match(run,/setSlothCollectionProgress\(progressChatKey, ''\)/);
    assert.match(index,/onBackground:async\(\)=>\{\s*if\(\(run\.action==='collect'\|\|run\.action==='partial'\)&&currentPopupInstance\?\.dlg===run\.owner&&run\.owner\?\.open\)\s*await currentPopupInstance\.completeCancelled\(\)/);
    assert.match(index,/const standaloneSide=\(\)=>runSlothMiniAction\('side','',\{onBackground:async\(\)=>\{/);
    assert.match(index,/'home-side': standaloneSide,\s*followup: standaloneSide/);
    assert.match(runtime,/await verifySource\(\);verifyOrigin\(\);\s*await onBackground\?\.\(\);verifyOrigin\(\);\s*return await runReviewedSlothSidePrompts/);
});
test('short workspace text buttons use intrinsic width and keep words together',()=>{
    const css=read('./style.css');
    assert.match(css,/\.stmb-sloth-recall-row \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, min\(46%, 8rem\)\)/);
    assert.doesNotMatch(css,/\.stmb-sloth-recall-row:has/);
    assert.match(css,/\.stmb-sloth-home-link \{[^}]*width: max-content;[^}]*word-break: keep-all;[^}]*writing-mode: horizontal-tb/);
    assert.match(css,/\.stmb-workspace \.menu_button \{[^}]*word-break: keep-all/);
});

test('standalone selection uses plain checkboxes and starts unselected except explicitly named commands',async()=>{
    const {runInNewContext}=await import('node:vm');
    const runtime=read('./nexusCollectorRuntime.js');
    const block=runtime.slice(runtime.indexOf('function sidePromptCheckboxes('),runtime.indexOf('function checkedSidePrompts('));
    const render=runInNewContext(block+'\nsidePromptCheckboxes',{
        html:s=>String(s),t:s=>s,sidePromptName:p=>p.name,slothSideBookName:()=> 'Dedicated',
        getActiveNexusRoleContext:()=>({character:{name:'Test'}})
    });
    const presets=[{id:'one',name:'Diary',destination:{book:'Notes'}},{id:'two',name:'NPC',destination:{book:'People'}}];
    const html=render(presets,'Choose');
    assert.equal((html.match(/type="checkbox"/g)||[]).length,2);
    assert.doesNotMatch(html,/\schecked|checkbox_label|line-through/);
    assert.match(html,/Diary.*Notes/);
    assert.equal((render(presets,'Choose',true).match(/ checked/g)||[]).length,2);
    const css=read('./style.css');
    assert.match(css,/\.stmb-side-choice > span\s*\{[^}]*text-decoration:none !important;opacity:1 !important/);
});

test('standalone selection hands off only selected IDs after source verification, leaves settings unchanged, and cancellation starts no work',async()=>{
    const {runInNewContext}=await import('node:vm');
    const {getStandaloneSlothSidePresets,pickSlothSidePresets}=await import('./slothSidePrompts.js');
    const runtime=read('./nexusCollectorRuntime.js');
    const block=runtime.slice(runtime.indexOf('export async function runNexusSidePromptFollowup('),runtime.indexOf('function slothOperationProfileName(')).replace('export async','async');
    const selected='sloth-abc',excluded='sloth-def',chat=[{mes:'message 0',is_system:true},{mes:'message 1',is_system:false}],key=id=>JSON.stringify([ref.avatarUrl,id]);
    const settings={moduleSettings:{slothSidePresets:[{id:selected,name:'Only this',text:'One'},{id:excluded,name:'Other',text:'Two'}],slothSideBooks:{[key(selected)]:'A',[key(excluded)]:'B'},slothSideCharacterLinks:{[key(excluded)]:true}}};
    const original=structuredClone(settings),calls=[];
    let cancel=false;
    const context={collectorBusy:false,extension_settings:{STMemoryBooks:settings},structuredClone,
        getCurrentStmbChatRef:()=>ref,getMemoryBooksMode:()=> 'sloth',getStmbChatKey:()=> 'chat',
        getSlothSourceConflict:()=>false,getSceneMarkers:()=>({}),getStandaloneSlothSidePresets,pickSlothSidePresets,
        getSlothSideRunRoles:()=>({nexus:'',memory:'',standalone:true}),assertSlothSideRunRoles:()=>{},
        assertInheritedSlothUndoClear:async()=>{},isCompletedSceneEntry:()=>false,chat,
        fingerprintSlothChat:()=> 'fingerprint',assertSlothSideRunSource:()=>{},readReviewedChat:async()=>{calls.push('source');},
        collectionProfile:()=>({name:'AI'}),t:s=>s,html:s=>String(s),sidePromptCheckboxes:()=> '',
        checkedSidePrompts:()=>[selected],setSidePromptConfirmationAvailable:()=>{},
        showSlothSideForm:async({bind,markup,confirmLabel})=>{
            assert.match(markup,/<option value="range">/);
            assert.match(markup,/<option value="scene" disabled>Saved Scene/);
            assert.equal(confirmLabel,'Run');
            assert.match(markup,/Hidden messages are included/);
            const selector={value:'',addEventListener(){}},rangeRow={},rangeInput={value:''},sceneRow={},sceneInput={value:'',addEventListener(){}};
            const root={querySelector:id=>({'#stmb-sideprompt-source':selector,'#stmb-mini-side-range-row':rangeRow,'#stmb-mini-side-range':rangeInput,'#stmb-mini-side-scene-row':sceneRow,'#stmb-mini-side-scene':sceneInput})[id],addEventListener(){}};
            const valid=bind(root,{});
            assert.equal(rangeInput.value,'0-1');
            assert.equal(selector.value,'range');assert.equal(sceneRow.hidden,true);
            assert.equal(valid(),true);
            return !cancel;
        },
        setSlothCollectionProgress:(_key,message,extra)=>calls.push(['progress',message,extra?.kind]),
        runReviewedSlothSidePrompts:async options=>{assert.deepEqual(Array.from(options.source.ids),[0,1]);calls.push(['request',options.standalone,...options.presets.map(p=>p.id)]);return {saved:true};},
        toastr:{info(){}},
    };
    const run=runInNewContext(block+'\nrunNexusSidePromptFollowup',context);
    const result=await run({preferRange:true,onBackground:async()=>{calls.push('background');}});
    assert.equal(result.saved,true);
    assert.deepEqual(calls,[['progress','Preparing','side'],'source','background',['request',true,selected],['progress','',undefined]]);
    assert.deepEqual(settings,original);
    calls.length=0;cancel=true;
    assert.equal((await run({preferRange:true,onBackground:async()=>{calls.push('background');}})).saved,false);
    assert.deepEqual(calls,[]);
    assert.equal(context.collectorBusy,false);
});

test('standalone review permits an unchecked destination but still stops changed destinations or an unchecked automatic follow-up',async()=>{
    const {runInNewContext}=await import('node:vm');
    const {getStandaloneSlothSidePresets,getRunnableSlothSidePresets}=await import('./slothSidePrompts.js');
    const runtime=read('./nexusCollectorRuntime.js');
    const block=runtime.slice(runtime.indexOf('async function prepareSlothSideDestinations('),runtime.indexOf('export async function runNexusSidePromptFollowup('));
    const id='sloth-abc',key=JSON.stringify([ref.avatarUrl,id]);
    const settings={moduleSettings:{slothSidePresets:[{id,name:'Diary',text:'Record'}],slothSideBooks:{[key]:'Notes'},slothSideCharacterLinks:{}}};
    const presets=getStandaloneSlothSidePresets(settings,ref);
    const seen=[];
    const run=runInNewContext(block+'\nrunReviewedSlothSidePrompts',{
        extension_settings:{STMemoryBooks:settings},assertSideRenameReady:()=>{},getStandaloneSlothSidePresets,getRunnableSlothSidePresets,
        stringify:JSON.stringify,listSlothSideBooks:async()=>[],slothSideRunStoryKey:()=> 'story',
        getCharacterNexusRoles:()=>({}),sidePromptName:p=>p.name,resolveSlothSideBook:async()=>({name:'Notes',original:{entries:{}}}),
        SLOTH_NPC_RECORDS_ID:'npc-id',SLOTH_QUOTES_ID:'quotes-id',prepareReviewedSidePrompt:()=>({target:null}),proposeReviewedSidePrompt:async preset=>{seen.push(preset.id);return null;},
        t:s=>s,toastr:{info(){},warning(){}},console:{warn(){}},
    });
    const opts={ref,roles:{nexus:'',memory:'',standalone:true},presets,source:{entry:{content:''}},profile:{},verifyOrigin:()=>{},verifySource:async()=>{}};
    assert.equal((await run({...opts,standalone:true})).reason,'no-details');
    assert.deepEqual(seen,[id]);
    await assert.rejects(run({...opts,standalone:false}),/destination changed/);
    settings.moduleSettings.slothSideBooks[key]='Other';
    await assert.rejects(run({...opts,standalone:true}),/destination changed/);
    assert.deepEqual(seen,[id]);
});

test('reviewed Sloth requests use the same single-attempt route as collection, with real target preparation',async()=>{
    const {runInNewContext}=await import('node:vm');
    const {guardArchivedNexusSidePromptWrite}=await import('./nexusLegacyMigration.js');
    const {parseCompleteSlothObject}=await import('./slothSingleRecovery.js');
    const {normalizeSlothSideKeywords}=await import('./slothSidePrompts.js');
    const side=read('./sidePrompts.js');
    const slice=(start,end)=>side.slice(side.indexOf(start),side.indexOf(end,side.indexOf(start)+1));
    const calls=[],staged=[];
    let reply='Here is the note: {"content":"A complete note.","keywords":["letter"]}';
    const history={templateKey:'diary',chatKey:JSON.stringify(['character','A.png','story']),chatId:'story',
        titleBase:'Diary',group:'Diary-story',titleSource:'name',append:false,legacyTitles:[]};
    const context={
        getSlothMaxResponseTokens,extension_settings:{STMemoryBooks:{moduleSettings:{}}},oai_settings:{},console:{debug(){},warn(){}},
        MODULE_NAME:'test',normalizeCompletionSource:s=>s,
        requestCompletion:async request=>{calls.push(request.singleAttempt);return {text:reply,full:{}};},
        assertProviderDidNotTruncate:()=>{},throwIfStmbStopped:()=>{},
        createStmbInFlightTask:()=>({epoch:1,signal:new AbortController().signal,throwIfStopped(){},finish(){}}),
        AbortSignal,resolveSidePromptConnection:()=>({api:'openai',model:'fixture'}),
        getSidePromptHistory:()=>structuredClone(history),resolveSidePromptHistory,canContinueSlothSideEntry,
        guardArchivedNexusSidePromptWrite,parseCompleteSlothObject,normalizeSlothSideKeywords,
        getUnifiedSidePromptTitle:()=> 'Diary',SLOTH_DIARY_ID:'diary',SLOTH_QUOTES_ID:'quotes',
        SLOTH_NO_SIDE_DETAILS:'[[NO_NEW_DETAILS]]',collectTemplateRuntimeMacros:()=>[],
        buildSlothSideReference:()=>'',buildPrompt:()=>'',ensureSidePromptTextNotBlank:()=>true,
        stageLorebookEntriesBatch:(_name,book,rows)=>{staged.push(...rows);return {lorebookData:book};},
        buildSlothNpcPrompt:()=>'',listSlothNpcRecords:()=>[],readSlothNpcChanges:()=>[],
    };
    const api=runInNewContext([
        slice('async function runLLM(','export function resolveSidePromptConnection('),
        slice('async function runSidePromptAttempt(','function ensureSidePromptTextNotBlank('),
        slice('export async function proposeReviewedNpcRecords(','export async function runAfterMemory(').replaceAll('export async','async').replaceAll('export function','function'),
        '({prepareReviewedSidePrompt,proposeReviewedSidePrompt,proposeReviewedNpcRecords,runSidePromptAttempt})',
    ].join('\n'),context);
    const preset={id:'diary',name:'Diary',text:'Write.',destination:{book:'Notes'}};
    const book={entries:{}},storyKey=JSON.stringify(['A.png','N','M']);
    const draft=await api.proposeReviewedSidePrompt(preset,'Notes',book,{},null,{content:''},{chatRef:ref,storyKey,recallMode:'keyword'});
    assert.equal(draft.text,'A complete note.');
    draft.stage(book,draft.text,draft.keywords);
    assert.equal(staged[0].entryOverrides.selective,true);
    assert.deepEqual(staged[0].entryOverrides.key,['letter']);
    reply='{"records":[]}';
    await api.proposeReviewedNpcRecords(preset,{original:book,name:'NPC'},[],null,{ref,storyKey});
    await api.runSidePromptAttempt({taskLabel:'Original',finalPrompt:'prompt',conn:{api:'openai',model:'fixture'},runEpoch:1});
    assert.deepEqual(calls,[true,true,false]);
    const foreign={entries:{5:{uid:5,comment:'Diary',content:'Foreign',STMB_sidePromptHistory:{...history,storyKey:'foreign'}}}};
    assert.throws(()=>api.prepareReviewedSidePrompt({...preset,destination:{book:'Notes',entry:{uid:5}}},foreign,{chatRef:ref,storyKey}),/target entry changed/);
    assert.equal(calls.length,3);
});


test('NPC recording keeps its execution preset while destination and run settings share the NPC management panel',()=>{
    const settings=read('./slothSettingsDialogs.js'),tpl=read('./templates.js'),index=read('./index.js'),css=read('./style.css');
    assert.match(settings,/getSlothSidePresets\(settings\)\.filter\(record=>record\.id!==SLOTH_NPC_RECORDS_ID\)/);
    assert.match(settings,/const generalSlots=selected\.filter\(id=>id!==SLOTH_NPC_RECORDS_ID\)/);
    for(const id of ['stmb-sloth-role-npc','stmb-sloth-npc-linked','stmb-sloth-npc-recall','stmb-sloth-npc-tracker'])assert.ok(tpl.includes('id="'+id+'"'));
    assert.match(index,/setSlothSideLinked\(settings,SLOTH_NPC_RECORDS_ID,ref,e\.target\.checked\)/);
    assert.match(css,/\.stmb-side-npc > button \{[^}]*gap: 6px;/);
    assert.match(settings,/target\.stmbRefreshSideDestinations/);
    assert.match(index,/stmbRefreshSideDestinations\?\.\(\)/);
});
