// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const file = name => readFileSync(new URL(name, import.meta.url),'utf8');

test('Sloth role selectors are character-only and offer Nexus plus Memory', () => {
    const source=file('./templates.js');
    const start=source.indexOf('id="stmb-sloth-roles-title"');
    assert.ok(start>0);
    const picker=source.slice(source.indexOf('{{#*inline "slothRolePicker"}}'),source.indexOf('{{/inline}}'));
    assert.match(picker, /id="stmb-sloth-role-nexus"/);
    assert.match(picker, /id="stmb-sloth-role-memory"/);
    assert.match(source.slice(start), /{{#unless slothChatOverrideActive}}{{> slothRolePicker}}{{\/unless}}/);
    assert.ok(source.lastIndexOf('{{#unless isGroupChat}}',start)>0);
    assert.doesNotMatch(source, /stmb-linked-books/);
    assert.match(source, /STMemoryBooks_SlothRolesDescription/);
});

test('Korean role setup labels are explicit and hidden-range guidance is formal', () => {
    const ko=JSON.parse(file('./locales/ko-kr.json'));
    assert.equal(ko.STMemoryBooks_SlothRolesTitle, '로어북 준비');
    assert.ok(ko.STMemoryBooks_SlothRoleSaved.startsWith('🦥 게으름뱅이'));
    assert.ok(ko.STMemoryBooks_NexusRotationEnabled.startsWith('🦥 게으름뱅이'));
    assert.match(ko.STMemoryBooks_NoVisibleMessages, /있습니다.*선택하세요/);
    assert.match(ko.STMemoryBooks_SlothPromptHelp, /기본 지침을 사용합니다/);
});

test('Sloth visual rules use scoped theme variables, not forced fonts', () => {
    const css=file('./style.css');
    const block=css.slice(css.indexOf('/* 🦥 Sloth System'));
    assert.ok(block.includes('.popup.stmb-popup .stmb-sloth-roles'));
    assert.match(block,/SmartThemeBorderColor/);
    assert.doesNotMatch(block,/font-family\s*:/i);
    assert.doesNotMatch(block.replace(/\/\*[\s\S]*?\*\//g,''),/@font-face|https?:\/\//i);
    assert.match(block,/@media \(max-width: 620px\)/);
});


test('Sloth exposes setup and settings without opening the original tab',()=>{
    const source=file('./index.js');
    assert.match(source,/runNexusCollector\(\{/);
    assert.match(source,/const slothFirstSetup = canStartNexusSetup\(/);
    assert.match(source,/slothRoleMemory\.state === 'ready' && slothRoleNexus\.state === 'ready'/);
    const html=file('./templates.js');
    const sloth=html.slice(0,html.indexOf('id="stmb-original-panel" class='));
    assert.match(sloth,/STMemoryBooks_SlothNoBooksYet/);
    for(const action of ['companion','followup','merge','split']) {
        assert.ok(sloth.includes('data-stmb-sloth-action="'+action+'"'),action);
    }
    for(const slot of ['summary','side']) assert.ok(sloth.includes('data-stmb-prompt-library-slot="'+slot+'"'));
    const advanced=sloth.slice(sloth.indexOf('id="stmb-sloth-advanced"'));
    assert.doesNotMatch(advanced,/\/sloth-collect|new-profile|edit-profile|side-prompt-advanced/);
    assert.match(advanced,/stmb-sloth-advanced-ai[\s\S]+stmb-sloth-advanced-chat[\s\S]+stmb-sloth-hide-recent[\s\S]+stmb-sloth-chat-books[\s\S]+stmb-sloth-advanced-mini[\s\S]+stmb-sloth-composer-enabled[\s\S]+stmb-sloth-icon-inline/);
    assert.match(sloth,/id="stmb-sloth-home"[\s\S]+data-stmb-sloth-action="collect"[\s\S]+id="stmb-sloth-advanced"/);
    assert.match(advanced,/stmb-sloth-composer-enabled[\s\S]+stmb-sloth-composer-position[\s\S]+stmb-sloth-composer-size[\s\S]+stmb-sloth-icon-trigger/);
    assert.match(sloth,/<details id="stmb-sloth-lorebooks" class=/);
    assert.match(sloth,/class="fa-solid fa-book"/);
    assert.doesNotMatch(sloth,/<details id="stmb-sloth-collection-settings"[^>]*\bopen\b/);
    for (const id of ['stmb-sloth-auto','stmb-sloth-side-prompts','stmb-manage-memories','stmb-sloth-advanced']) {
        assert.match(sloth,new RegExp('<details id="'+id+'" class='));
    }
    assert.match(source,/function syncSlothHomeStatus[\s\S]+?summarizeSlothUncollectedMessages\(/);
    assert.match(source,/panel\.hidden \|\| panel\.dataset\.modeActive !== 'true'/);
    assert.doesNotMatch(source,/mountSlothCollectionFooter/);
    assert.doesNotMatch(sloth,/option value="jev"/);
    assert.match(sloth,/id="stmb-sloth-linked-books-only"/);
    assert.match(source,/slothLinkedBooksOnly \? \[\] : sloth\.worldNames\.filter/);
    assert.match(html,/data-stmb-sloth-action="collect" data-i18n="STMemoryBooks_SlothCollectButton"/);
    assert.match(sloth,/id="stmb-sloth-home-notice"[\s\S]+id="stmb-sloth-home-range"[\s\S]+id="stmb-sloth-home-count"[\s\S]+id="stmb-sloth-home-scope"[\s\S]+data-stmb-sloth-action="collect"/);
    assert.doesNotMatch(sloth,/stmb-sloth-manual-help|stmb-sloth-mini-preview/);
    const css=file('./style.css');
    assert.match(css,/\.popup\.stmb-popup \.stmb-sloth-review/);
    assert.match(css,/\.stmb-memorybooks-workspace:has\(#stmb-sloth-panel:not\(\[hidden\]\)\)\s*\{\s*height: fit-content !important/);
    assert.match(css,/\.stmb-sloth-home button\[data-stmb-sloth-action="collect"\]\s*\{[\s\S]*?min-height: 44px/);
    assert.match(css,/\.stmb-sloth-advanced-fields \.stmb-sloth-select-row\s*\{[\s\S]+?grid-template-columns: minmax\(0, 1fr\)/);
    assert.match(css,/\.stmb-sloth-advanced-fields \.stmb-sloth-hide-setting\s*\{[\s\S]+?grid-template-columns: minmax\(0, 1fr\)/);
});

test('Side Prompt has one always-visible preset selector and independent disclosure',()=>{
    const dialogs=file('./slothSettingsDialogs.js');
    assert.match(dialogs,/heading\.prepend\(card\.checkbox,selection\.querySelector\('select'\)\)/);
    assert.match(dialogs,/selection\.replaceWith\(tools\)/);
    assert.match(dialogs,/body\.before\(target\.querySelector\('\.stmb-side-card-options'\)\)/);
    assert.match(dialogs,/body\.hidden=!expanded;\s*toggle\.setAttribute\('aria-expanded',String\(expanded\)\)/);
    assert.doesNotMatch(dialogs,/stmb-side-card-toggle span/);
    assert.match(dialogs,/stmb-side-card-toggle'\)\.setAttribute\('aria-label'/);
});

test('AU chat-only lorebook switch is opt-in and routed separately from character defaults', () => {
    const template = file('./templates.js');
    assert.match(template, /id="stmb-sloth-chat-override"/);
    assert.match(template, /\{\{#if slothChatOverrideAvailable\}\}/);
    assert.match(template, /STMemoryBooks_SlothChatOverrideHelp/);
    const runtime = file('./nexusCharacterRolesRuntime.js');
    assert.match(runtime, /getNexusChatRoleOverride\(/);
    assert.match(runtime, /getStmbChatKey\(chatRef\)/);
    const source = file('./index.js');
    assert.match(source, /setNexusChatRoleOverride\(settings\.nexusChatRoleOverrides/);
    assert.match(source, /clearNexusChatRoleOverride\(settings\.nexusChatRoleOverrides/);
    assert.match(source, /setCharacterNexusRole\(settings\.nexusCharacterRoles/);
    assert.match(source, /moveNexusChatRoleOverrides/);
    assert.match(source, /removeNexusChatRoleOverrides/);
    assert.match(file('./style.css'), /\.popup\.stmb-popup \.stmb-sloth-chat-override/);
    for (const locale of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr',
        'ms-my','pt-br','ru-ru','zh-cn','zh-tw']) {
        const data=JSON.parse(file('./locales/'+locale+'.json'));
        for (const key of ['SlothChatOverride','SlothChatOverrideHelp',
            'SlothChatOverrideInvalid','SlothChatOverrideUnavailable']) {
            assert.ok(data['STMemoryBooks_'+key],locale+':'+key);
        }
    }
});

test('injection settings use a closed drawer with aligned compact label and mode columns',()=>{
    const html=file('./templates.js'),css=file('./style.css'),js=file('./index.js');
    assert.match(html,/<details id="stmb-sloth-injection-settings" class=/);
    assert.doesNotMatch(html,/<details id="stmb-sloth-injection-settings"[^>]*\bopen\b/);
    assert.match(html,/stmb-sloth-recall-columns[\s\S]*#each slothRecallSections[\s\S]*#each fields/);
    assert.match(html,/class="stmb-sloth-recall-value" hidden/);
    assert.match(html,/data-stmb-recall-trigger/);
    assert.match(html,/data-stmb-recall-choice/);
    assert.match(css,/\.stmb-sloth-recall-columns \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
    assert.match(js,/syncSlothRecallPicker\(e.target\)/);
    assert.doesNotMatch(js,/SlothNPCOff/);
});

test('recall popover uses an intrinsic horizontal row under its trigger',()=>{
    const js=file('./index.js'),css=file('./style.css');
    const choices=file('./slothWorkshopUi.js').split('const preserve=')[0];
    assert.match(js,/const choices = SLOTH_RECALL_CHOICES;/);
    assert.deepEqual([...choices.matchAll(/\['(constant|keyword|vector|disabled)'/g)].map(m=>m[1]),['constant','keyword','vector','disabled']);
    const position=js.slice(js.indexOf('function positionSlothRecallPicker('),js.indexOf('function showSlothIconPicker('));
    assert.match(position,/const width=menu\.getBoundingClientRect\(\)\.width/);
    assert.match(position,/anchor\.left\+\(anchor\.width-width\)\/2/);
    assert.match(position,/anchor\.bottom\+gap-origin\.top/);
    assert.doesNotMatch(position,/menu\.style\.width/);
    assert.match(css,/\.stmb-sloth-icon-popover\.stmb-sloth-recall-popover\s*\{[\s\S]*?flex-flow: row nowrap;[\s\S]*?width: max-content; max-width: calc\(100vw - 16px\); padding: 3px/);
    assert.match(css,/\.stmb-sloth-recall-popover \.stmb-sloth-recall-icon\s*\{[\s\S]*?flex: 0 0 29px; width: 29px/);
});
test('recall row fits two or four options, stays centered when possible, and clamps at screen edges',()=>{
    const js=file('./index.js');
    const body=js.slice(js.indexOf('function positionSlothRecallPicker('),js.indexOf('function showSlothIconPicker('));
    const cases=[
        {width:1280,left:720,bottom:240,options:4,expected:668},
        {width:1280,left:720,bottom:240,options:2,expected:700},
        {width:390,left:332,bottom:440,options:4,expected:249},
        {width:390,left:332,bottom:440,options:2,expected:312},
        {width:390,left:9,bottom:440,options:4,expected:8},
    ];
    for(const c of cases) {
        const document={documentElement:{clientWidth:c.width}};
        const position=vm.runInNewContext(body+'\npositionSlothRecallPicker',{document});
        const intrinsic=c.options*29+(c.options-1)*3+8;
        const menu={style:{},getBoundingClientRect:()=>({width:intrinsic})};
        const trigger={getBoundingClientRect:()=>({width:29,left:c.left,bottom:c.bottom})};
        position(menu,trigger);
        assert.equal(menu.style.width,undefined,'do not stretch or shrink the intrinsic row');
        assert.equal(parseFloat(menu.style.left),c.expected);
        assert.equal(menu.style.top,(c.bottom+4)+'px');
        assert.ok(parseFloat(menu.style.left)+intrinsic<=c.width-8);
    }
    const document={documentElement:{clientWidth:390}};
    const position=vm.runInNewContext(body+'\npositionSlothRecallPicker',{document});
    const menu={style:{},getBoundingClientRect:()=>({width:69}),offsetParent:{getBoundingClientRect:()=>({left:160,top:90})}};
    const trigger={getBoundingClientRect:()=>({width:29,left:160,bottom:119})};
    position(menu,trigger,false);
    assert.equal(menu.style.left,'-20px');
    assert.equal(menu.style.top,'33px');
});

test('Memory Workshop groups existing actions and all settings drawers start closed',()=>{
    const source=file('./templates.js');
    const panel=source.slice(source.indexOf('id="stmb-sloth-panel"'),source.indexOf('id="stmb-original-panel" class='));
    assert.deepEqual([...panel.matchAll(/<details id="([^"]+)"[^>]*\sopen(?:\s|>)/g)].map(m=>m[1]),[]);
    const start=panel.indexOf('<details id="stmb-manage-memories"');
    const block=panel.slice(start,panel.indexOf('</details>',start));
    assert.match(block,/<summary><i class="fa-solid fa-wrench"[^>]*><\/i><span data-i18n="STMemoryBooks_SlothManageBooks">Memory Workshop<\/span><\/summary>/);
    assert.ok(start>panel.indexOf('<details id="stmb-sloth-advanced"'));
    assert.equal((block.match(/class="stmb-workshop-action"/g)||[]).length,16);
    assert.match(block,/hidden data-stmb-sloth-action="nexus-held"/);
    assert.equal((block.match(/class="stmb-workshop-overview"/g)||[]).length,1);
    assert.doesNotMatch(block,/id="stmb-sloth-workshop-recovery"/);
    assert.match(file('./index.js'),/replace\(oldMaintenance,newMaintenance,content\.querySelector\('#stmb-sloth-panel'\)\);/);
    assert.deepEqual([...block.matchAll(/data-stmb-sloth-action="([^"]+)"/g)].map(m=>m[1]),[
        'nexus-health','nexus-held','nexus-health-review','retcon','merge','split','compress','keys-generate','keys-clean','keys-delete','archive-cleanup','recall-apply','legacy-coverage','npc-migrate','undo-latest','retcon-restore','collection-stats']);
    assert.equal((block.match(/class="stmb-workshop-tools"/g)||[]).length,5);
    assert.doesNotMatch(block,/\bon(?:click|toggle)=|MutationObserver|ResizeObserver|setInterval|requestAnimationFrame/);
    const js=file('./index.js');
    const dispatcher=js.slice(js.indexOf('async function runSlothSettingsAction('),js.indexOf('let slothStatusRefreshTimer'));
    assert.match(dispatcher,/'nexus-health': async \(\) => \{\s+if \(await showSlothNexusHealth\(\)==='analyze'\) return actions\['nexus-health-review'\]\(\)/);
    assert.match(dispatcher,/'nexus-health-review': \(\) => runCancellableSlothButton/);
    assert.match(dispatcher,/'archive-cleanup': \(\) => runSlothWorkshopArchiveCleanup\(\)/);
    assert.match(dispatcher,/'legacy-coverage': \(\) => reviewSlothLegacyCoverage\(\)/);
    assert.doesNotMatch(dispatcher,/MutationObserver|ResizeObserver|setInterval|requestAnimationFrame/);
    const css=file('./style.css');
    assert.match(css,/#stmb-sloth-panel \.stmb-workspace-drawer > summary \{[\s\S]*?display: flex;[\s\S]*?min-block-size: 24px/);
    assert.match(css,/\.stmb-workshop-action \{[\s\S]*?width: 100%;[\s\S]*?min-height: 48px;[\s\S]*?background: transparent/);
    assert.match(css,/@container \(min-width: 410px\) \{[\s\S]+?repeat\(2,minmax\(0,1fr\)\)/);
    assert.match(css,/\.stmb-workshop-overview \{[\s\S]*?width: 100%/);
    for(const code of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const data=JSON.parse(file('./locales/'+code+'.json'));
        for(const key of ['SlothManageBooks','SlothHealthReviewTitle','SlothWorkshopEditing','SlothWorkshopManual','SlothWorkshopLorebooks','SlothWorkshopHistory','SlothLegacyCoverage','SlothRetconTitle','SlothRetconRestore'])
            assert.ok(data['STMemoryBooks_'+key],code+': '+key);
        assert.notEqual(data.STMemoryBooks_SlothManageBooks,data.STMemoryBooks_SlothHealthReviewTitle);
    }
    const ko=JSON.parse(file('./locales/ko-kr.json'));
    assert.equal(ko.STMemoryBooks_SlothManageBooks,'기억 정비소');
    assert.equal(ko.STMemoryBooks_SlothHealthTitle,'기억 개요');
    assert.equal(ko.STMemoryBooks_SlothWorkshopManual,'Scene 정비');
    assert.equal(ko.STMemoryBooks_SlothMergeButton,'Scene 병합');
    assert.equal(ko.STMemoryBooks_SlothSplitButton,'Scene 분할');
    assert.equal(ko.STMemoryBooks_SlothCompress,'사건 줄이기');
    assert.equal(ko.STMemoryBooks_SlothHealthReviewTitle,'Nexus 분석 및 정리');
    assert.equal(ko.STMemoryBooks_SlothLegacyCoverage,'요약 건너뛸 구간 등록');
});


test('branch options are optional, collapsed and mutually exclusive; the regular override remains available',()=>{
    const html=file('./templates.js');
    const start=html.indexOf('<details id="stmb-sloth-chat-books"');
    const panel=html.slice(start,html.indexOf('</details>',start));
    assert.ok(start>html.indexOf('id="stmb-sloth-hide-recent"')&&start<html.indexOf('id="stmb-sloth-advanced-mini"'));
    assert.equal((html.match(/id="stmb-sloth-chat-books"/g)||[]).length,1);
    assert.doesNotMatch(panel.split('>')[0],/\bopen\b/);
    assert.ok(panel.indexOf('id="stmb-sloth-chat-override"')<panel.indexOf('{{#if slothBranch}}'));
    assert.doesNotMatch(panel,/id="stmb-sloth-chat-override"[^>]+disabled/);
    assert.match(panel,/{{#if slothChatOverrideActive}}{{#if slothRoleChoicesAvailable}}{{> slothRolePicker}}/);
    assert.match(panel,/aria-controls="stmb-sloth-branch-help"/);
    assert.match(panel,/id="stmb-sloth-branch-help"[^>]+hidden/);
    assert.equal((panel.match(/type="radio" name="stmb-sloth-branch-choice"/g)||[]).length,2);
    assert.doesNotMatch(panel,/branch-linked|stmb-sloth-copy-on-branch|SlothBranchNeedsBooks/);
    const source=file('./index.js');
    assert.doesNotMatch(source,/SlothBranchChooseBooks|slothCopyOnBranch|useSlothLinkedBooks/);
    assert.match(source,/await prepareSlothBranch\(\{copy:e.target.value==='copy'\}\)/);
    assert.match(source,/replace\(oldChatBooks,newChatBooks,oldChatBooks.parentElement\)/);
});
test('advanced settings group AI, chat management and reminders with the mini menu',()=>{
    const html=file('./templates.js');const p=html.slice(html.indexOf('id="stmb-sloth-advanced"'),html.indexOf('id="stmb-manage-memories"'));
    const order=['SlothAdvancedAI','stmb-sloth-remember-profile','stmb-sloth-chat-profile-select','stmb-sloth-summary-review','stmb-sloth-review-profile','stmb-sloth-side-translation-profile','stmb-sloth-maintenance-profile','SlothAdvancedChat','stmb-sloth-auto-link-character-books','stmb-sloth-auto-rollback','stmb-sloth-hide-after','stmb-sloth-hide-recent','stmb-sloth-chat-books','SlothAdvancedRemindersMenu','stmb-sloth-memory-reminders','stmb-sloth-memory-reminder-interval','stmb-sloth-composer-enabled','stmb-sloth-composer-size'];
    let last=-1;for(const x of order){const next=p.indexOf(x);assert.ok(next>last,x);last=next;}
    assert.equal((p.match(/class="stmb-workspace-drawer stmb-sloth-advanced-group"/g)||[]).length,3);
    assert.match(p,/Works even when automatic collection is off/);
    assert.match(p,/Undo the latest verified collection and its Hide changes in Memory Workshop/);
});


test('auto link lives in Advanced while the selection filter stays with role choices; Hide controls occupy separate rows',()=>{
    const h=file('./templates.js'),start=h.indexOf('id="stmb-sloth-advanced"');
    assert.ok(h.indexOf('id="stmb-sloth-auto-link-character-books"')>start);
    assert.ok(h.indexOf('id="stmb-sloth-linked-books-only"')<start);
    assert.equal((h.match(/id="stmb-sloth-auto-link-character-books"/g)||[]).length,1);
    assert.match(h,/id="stmb-sloth-hide-after"[\s\S]+?<\/div>[\s\S]+?<label for="stmb-sloth-hide-recent"/);
    assert.match(h,/aria-controls="stmb-sloth-hide-recent-help"/);
    assert.match(h,/aria-controls="stmb-sloth-remember-profile-help"/);
});


test('Scene merge asks for consent before AI analysis',()=>{
    const code=file('./nexusCollectorRuntime.js');
    const body=code.slice(code.indexOf('export async function runNexusSceneMerge('),code.indexOf('async function chooseWorkshopSplitCandidate('));
    assert.ok(body.indexOf('await chooseWorkshopSearchMode')>=0);
    assert.ok(body.indexOf('await chooseWorkshopSearchMode')<body.indexOf('await runWorkshopScan'));
    assert.match(body,/if\(!choice\)return \{saved:false\}/);
    const chooser=code.slice(code.indexOf('async function chooseWorkshopSearchMode'),code.indexOf('async function chooseWorkshopScenes'));
    assert.match(chooser,/showCollectionPopup\(popup,options.signal\)!==POPUP_RESULT.AFFIRMATIVE/);
});


test('Workshop cancel or error releases only its own lock, not unrelated disabled controls',async()=>{
    const js=file('./index.js');
    const start=js.indexOf('let slothSettingsActionActive=false;');
    const end=js.indexOf('// Mutation tracking',start);
    assert.ok(start>=0&&end>start);
    const block=js.slice(start,end);
    const other={disabled:true,dataset:{stmbSlothAction:'nexus-health'}};
    const npc={disabled:false,dataset:{stmbSlothAction:'npc-migrate'}};
    const next={disabled:false,dataset:{stmbSlothAction:'recall-apply'}};
    let calls=0,release;
    const popup={querySelector:()=>other,querySelectorAll:()=>[npc,other,next]};
    const ctx={hasSlothDeletionWork:()=>false,cancelSlothCollectionFrom:()=>false,activeSlothCollectionButton:null,activeSlothMiniOperation:null,
        isSlothOperationBusy:()=>false,getMemoryBooksMode:()=> 'sloth',getCurrentStmbChatRef:()=>({}),getStmbChatKey:()=> 'chat',
        getSlothSourceConflict:()=>false,getSceneMarkers:()=>({}),getSlothProfileConfiguration:()=>({}),
        hasLocalSlothUndoPending:()=>false,migrateSlothNpcBook:()=>new Promise(resolve=>{release=resolve}),
        applySlothNexusRecallSettings:async()=>{calls++;return {saved:false};},
        currentPopupInstance:null,console,toastr:{warning(){},error(){}},translate:value=>value};
    const action=vm.runInNewContext(block+'\nrunSlothSettingsAction',ctx);
    const pending=action(npc,popup,{});
    assert.equal(npc.disabled,true);
    await action(next,popup,{});
    assert.equal(calls,0);
    release({saved:false});await pending;
    assert.equal(npc.disabled,false);
    assert.equal(other.disabled,true);
    await action(next,popup,{});
    assert.equal(calls,1);
    assert.equal(next.disabled,false);
});

test('NPC management is optional and outside the two required role selectors',()=>{
    const html=file('./templates.js');
    const role=html.slice(html.indexOf('id="stmb-sloth-lorebooks"'),html.indexOf('id="stmb-sloth-collection-settings"'));
    assert.doesNotMatch(role,/stmb-sloth-role-npc/);
    const start=html.indexOf('id="stmb-sloth-npc-settings"');
    assert.ok(start>html.indexOf('id="stmb-sloth-side-prompts"'));
    assert.ok(start<html.indexOf('id="stmb-sloth-advanced"'));
    const block=html.slice(start,html.indexOf('</details>',start));
    assert.match(block,/stmb-sloth-role-npc/);
    assert.match(block,/SlothNpcOptionalNone/);
    assert.match(block,/data-stmb-sloth-action="npc-migrate"/);
    assert.match(file('./index.js'),/replace\(oldNpc,newNpc,content\.querySelector\('#stmb-sloth-side-prompts'\)\)/);
});
test('NPC Workshop opens its first read-only popup before server validation',()=>{
    const js=file('./nexusCollectorRuntime.js');
    const body=js.slice(js.indexOf('export async function migrateSlothNpcBook('),js.indexOf('async function reviewSlothSideDrafts('));
    const first=body.indexOf('await showCollectionPopup(first)');
    assert.ok(first>0);
    assert.doesNotMatch(body.slice(body.indexOf('        // Opening the first dialog'),first),/\bawait\b/);
    for(const required of ['await readCurrentSlothChatForWrite(ref)','await verifyDisk(name)','await listSlothSideBooks()']){
        assert.ok(body.indexOf(required,first)>first,required);
    }
    assert.ok(body.indexOf('await listSlothSideBooks()',first)<body.indexOf('await loadServerWorld(name)',first));
});
test('Korean mini-menu labels are compact; picker button contains just the selected icon',()=>{
    const ko=JSON.parse(file('./locales/ko-kr.json'));
    for(const [key,label] of Object.entries({Toggle:'미니 메뉴 인풋창에 표시',Position:'아이콘 위치',Size:'아이콘 크기',Icon:'아이콘 고르기'}))
        assert.equal(ko['STMemoryBooks_SlothComposer'+key],label);
    const html=file('./templates.js'),start=html.indexOf('id="stmb-sloth-icon-trigger"');
    const button=html.slice(start,html.indexOf('</button>',start));
    assert.match(button,/\{\{slothComposerIcon.className\}\}/);
    assert.doesNotMatch(button,/<span|SlothChooseIcon/);
    assert.match(button,/aria-labelledby="stmb-sloth-composer-icon-label"/);
});
test('Sloth Side Prompt settings omit the built-in restore toolbar',()=>{
    const js=file('./slothSettingsDialogs.js');
    assert.doesNotMatch(js,/restoreBuiltInSidePromptWriting|SlothRestoreBuiltins/);
    assert.match(js,/target\.append\(list,legacy\)/);
    assert.match(js,/querySelector\('\.stmb-side-controls'\)\.prepend\(add\)/);
});

test('summary review model selector is independent and disabled when optional review is off',()=>{
    const html=file('./templates.js'),source=file('./index.js');
    const start=html.indexOf('id="stmb-sloth-review-profile"'),end=html.indexOf('</select>',start);
    const toggle=html.indexOf('id="stmb-sloth-summary-review"');
    const collection=html.indexOf('id="stmb-sloth-collection-settings"');
    const advanced=html.indexOf('id="stmb-sloth-advanced"');
    assert.ok(collection<advanced&&advanced<toggle&&toggle<start);
    assert.equal((html.match(/id="stmb-sloth-summary-review"/g)||[]).length,1);
    assert.ok(advanced<start&&start<html.indexOf('id="stmb-sloth-side-translation-profile"'));
    assert.equal((html.match(/id="stmb-sloth-review-profile"/g)||[]).length,1);
    assert.match(html.slice(advanced,end),/\{\{#if slothCharacterAvailable\}\}[\s\S]+?id="stmb-sloth-review-profile"/);
    const select=html.slice(start,end);
    assert.match(select,/unless slothSummaryReview/);
    assert.match(select,/value="inherit"/);
    assert.match(select,/isReviewProfile/);
    assert.match(select,/reviewSelected/);
    assert.match(source,/settings\.moduleSettings\.slothReviewProfile/);
    assert.match(source,/reviewProfile\.disabled=!e\.target\.checked/);
});

test('advanced opt-in settings keep their values and wrap the two mini-menu fields',()=>{
    const html=file('./templates.js'),source=file('./index.js'),css=file('./style.css');
    assert.match(html,/id="stmb-sloth-reminder-interval-row"[^>]+\{\{#unless slothMemoryReminders\}\}hidden\{\{\/unless\}\}/);
    assert.match(html,/id="stmb-sloth-mini-options"[^>]+\{\{#unless slothComposerEnabled\}\}hidden\{\{\/unless\}\}/);
    assert.match(html,/class="stmb-sloth-mini-fields">[\s\S]+?id="stmb-sloth-composer-position"[\s\S]+?id="stmb-sloth-composer-size"[\s\S]+?<\/div>\s*<div class="stmb-sloth-select-row stmb-sloth-icon-field/);
    assert.match(source,/if\(options\)options.hidden=!e.target.checked/);
    assert.match(source,/if\(row\)row.hidden=!e.target.checked/);
    assert.match(css,/\.stmb-sloth-mini-fields \{[^}]*flex-wrap:wrap/);
    assert.match(css,/\.stmb-sloth-mini-options > \.stmb-sloth-icon-field \{[^}]*display:\s*flex/);
    assert.match(html,/id="stmb-sloth-icon-popover" class="stmb-sloth-icon-inline" hidden/);
});
test('Side Prompt translation AI is a separate advanced selector',()=>{
    const html=file('./templates.js'),source=file('./index.js'),runtime=file('./nexusCollectorRuntime.js');
    const start=html.indexOf('id="stmb-sloth-side-translation-profile"'),end=html.indexOf('</select>',start);
    assert.ok(start>html.indexOf('id="stmb-sloth-advanced"'));
    assert.ok(start<html.indexOf('id="stmb-sloth-memory-reminders"'));
    assert.match(html.slice(start,end),/value="inherit"[\s\S]+isTranslationProfile[\s\S]+translationSelected/);
    assert.match(source,/slothSideTranslationProfile/);
    assert.match(runtime,/resolveSlothTranslationProfile\(settings,profile\)/);
    assert.match(runtime,/profile:translationProfile/);
});

test('default collection AI stays in Collection and chat AI is disclosed only when enabled',()=>{
    const h=file('./templates.js'),source=file('./index.js'),css=file('./style.css');
    const collection=h.indexOf('id="stmb-sloth-collection-settings"'),advanced=h.indexOf('id="stmb-sloth-advanced"');
    const remember=h.indexOf('id="stmb-sloth-remember-profile"'),profile=h.indexOf('id="stmb-sloth-profile-select"');
    const chat=h.indexOf('id="stmb-sloth-chat-profile-select"'),review=h.indexOf('id="stmb-sloth-review-profile"');
    assert.ok(collection<profile&&profile<advanced&&advanced<remember&&remember<chat&&chat<review);
    assert.match(h.slice(collection,advanced),/data-i18n="STMemoryBooks_SlothAIModule"/);
    assert.match(h.slice(advanced,chat),/data-i18n="STMemoryBooks_SlothChatCollectionAI"/);
    assert.equal(JSON.parse(file('./locales/ko-kr.json')).STMemoryBooks_SlothChatCollectionAI,'이 채팅에만 사용할 별도 AI');
    for(const id of ['stmb-sloth-profile-select','stmb-sloth-chat-profile-select'])
        assert.equal(h.split('id="'+id+'"').length-1,1);
    assert.match(h,/id="stmb-sloth-chat-profile-row"[^>]+\{\{#unless slothRememberProfile\}\}hidden/);
    assert.match(h,/id="stmb-sloth-chat-profile-select"[^>]+\{\{#unless slothRememberProfile\}\}disabled\{\{\/unless\}\}/);
    assert.doesNotMatch(css,/#stmb-sloth-chat-profile-row\[hidden\]/);
    assert.match(h.slice(chat,h.indexOf('</select>',chat)),/slothChatMissing[\s\S]+isChatProfile[\s\S]+chatSelected/);
    assert.match(source,/if\(id==='stmb-sloth-chat-profile-select'\)\{\s*const hidden=!markers\.slothChatProfile;\s*select\.disabled=hidden;/);
    assert.match(source,/'stmb-sloth-profile-select':defaultValue/);
    assert.match(source,/'stmb-sloth-chat-profile-select':chatValue/);
});

test('actual profile change handler keeps global and chat-only settings independent and toggles enabled state',async()=>{
    const {parseSlothProfileChoice,getSlothProfileChoice,getSlothProfileOptionValue,setGlobalSlothProfileChoice,setSlothChatProfileChoice}=await import('./slothProfileSelection.js');
    const source=file('./index.js');
    const sync=source.slice(source.indexOf('function syncSlothProfileSelectors('),source.indexOf('async function runSlothCollectionEntryPoint('));
    const start=source.indexOf("    if(e.target.matches('#stmb-sloth-profile-select,");
    const handler=source.slice(start,source.indexOf('    if (e.target.matches("#stmb-profile-select"))',start));
    const settings={defaultProfile:0,profiles:[{profileKey:'a',name:'A'},{profileKey:'b',name:'B'}],moduleSettings:{slothProfileName:'A'}};
    const markers={};
    const makeSelect=()=>({value:'',disabled:false,options:[{value:'0'},{value:'1'},{value:'st:chat'},{value:'inherit'}],querySelectorAll(){return[];},append(o){this.options.push(o);}});
    const nodes=new Map([['stmb-sloth-profile-select',makeSelect()],['stmb-sloth-chat-profile-select',makeSelect()],['stmb-sloth-remember-profile',{}],['stmb-sloth-chat-profile-row',{}]]);
    const dlg={open:true,querySelector:q=>nodes.get(q.slice(1))};
    const currentPopupInstance={dlg,stmbSlothChatKey:'test'};
    let saves=0,metadataSaves=0;
    const api=vm.runInNewContext(sync+'\n(async function change(e){'+handler+'})',{
        settings,currentPopupInstance,popupElement:dlg,getSceneMarkers:()=>markers,getStmbChatKey:()=>'test',getCurrentStmbChatRef:()=>({}),getMemoryBooksMode:()=>'sloth',
        parseSlothProfileChoice,getSlothProfileChoice,getSlothProfileOptionValue,setGlobalSlothProfileChoice,setSlothChatProfileChoice,
        structuredClone,saveSettings:async()=>{saves++;},saveMetadataForCurrentContext:()=>{metadataSaves++;},translate:s=>s,
        syncSlothAutomaticStatus:()=>{},
    });
    const apply=(id,value,checked)=>api({target:{id,value,checked,matches:()=>true}});
    const value=id=>nodes.get(id).value;
    const visible=()=>!nodes.get('stmb-sloth-chat-profile-row').hidden;
    await apply('stmb-sloth-profile-select','0');
    assert.equal(visible(),false);
    assert.equal(nodes.get('stmb-sloth-chat-profile-select').disabled,true);
    await apply('stmb-sloth-remember-profile','',true);
    assert.equal(visible(),true);
    assert.equal(nodes.get('stmb-sloth-chat-profile-select').disabled,false);
    assert.equal(value('stmb-sloth-chat-profile-select'),'0');
    assert.equal(markers.memoryProfileKey,'a');
    await apply('stmb-sloth-chat-profile-select','st:chat');
    assert.equal(settings.moduleSettings.slothProfileKey,'a');
    assert.equal(getSlothProfileChoice(settings,markers).id,'chat');
    assert.equal(value('stmb-sloth-profile-select'),'0');
    await apply('stmb-sloth-profile-select','1');
    assert.equal(settings.moduleSettings.slothProfileKey,'b');
    assert.equal(settings.defaultProfile,1);
    assert.equal(getSlothProfileChoice(settings,markers).id,'chat');
    assert.equal(value('stmb-sloth-chat-profile-select'),'st:chat');
    await apply('stmb-sloth-remember-profile','',false);
    assert.equal(visible(),false);
    assert.equal(getSlothProfileChoice(settings,markers).key,'b');
    assert.equal(markers.memoryProfileKey,undefined);
    assert.equal(nodes.get('stmb-sloth-chat-profile-select').disabled,true);
    const before=metadataSaves;
    await apply('stmb-sloth-chat-profile-select','0');
    assert.equal(metadataSaves,before);
    assert.equal(settings.moduleSettings.slothProfileKey,'b');
    assert.equal(saves,2);
});

test('R4 Workshop changes only the current settings view and restores home position',()=>{
    const js=file('./index.js');
    const code=js.slice(js.indexOf('function setSlothWorkshopView('),js.indexOf('/** Setup event listeners for settings popups',js.indexOf('function setSlothWorkshopView(')));
    let flags=new Set(),backFocus=0,homeFocus=0;
    const content={scrollTop:142};
    const panel={hidden:false,dataset:{modeActive:'true'}};
    const workshop={open:false,querySelector:()=>({focus:()=>backFocus++})};
    const root={
        hasAttribute:name=>flags.has(name),
        toggleAttribute:(name,value)=>value?flags.add(name):flags.delete(name),
        querySelector:selector=>selector==='#stmb-manage-memories'?workshop:selector==='#stmb-sloth-panel'?panel:{focus:()=>homeFocus++},
    };
    const setView=vm.runInNewContext(code+'\nsetSlothWorkshopView',{currentPopupInstance:{dlg:root,content}});
    setView(root,true);
    assert.ok(flags.has('data-stmb-workshop-view'));assert.equal(workshop.open,true);
    assert.equal(content.scrollTop,0);assert.equal(backFocus,1);
    content.scrollTop=58;
    setView(root,true,false);
    setView(root,false);
    assert.equal(workshop.open,false);assert.equal(flags.size,0);
    assert.equal(content.scrollTop,142);assert.equal(homeFocus,1);
    panel.hidden=true;
    setView(root,true);
    assert.equal(flags.size,0);
});


test('Sloth Hide defaults on without overriding an existing choice', () => {
    const source = file('./index.js');
    const defaultMatch = source.match(/slothHideAfter: (true|false),/);
    assert.equal(defaultMatch?.[1], 'true');
    const migration = source.match(/if \(settings\.moduleSettings\.slothHideAfter === undefined\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(migration);
    for (const initial of [undefined, false, true]) {
        const settings = { moduleSettings: initial === undefined ? {} : { slothHideAfter: initial } };
        vm.runInNewContext(migration, { settings, defaultSettings: { moduleSettings: { slothHideAfter: true } } });
        assert.equal(settings.moduleSettings.slothHideAfter, initial === undefined ? true : initial);
    }
    assert.equal(JSON.parse(file('./locales/ko-kr.json')).STMemoryBooks_SlothRunRemainingMetric, '이번 범위 미수집');
});

test('home Side Prompts launches the shared popup without opening the settings drawer',async()=>{
    const js=file('./index.js'),tpl=file('./templates.js');
    const home=tpl.slice(tpl.indexOf('class="stmb-sloth-home-actions"'),tpl.indexOf('data-stmb-collection-progress'));
    assert.match(home,/data-stmb-sloth-action="home-side"/);
    assert.doesNotMatch(home,/data-stmb-sloth-drawer="stmb-sloth-side-prompts"/);
    assert.doesNotMatch(js,/data-stmb-sloth-side-run/);
    const block=js.slice(js.indexOf('let slothSettingsActionActive=false;'),js.indexOf('// Mutation tracking',js.indexOf('let slothSettingsActionActive=false;')));
    const calls=[];
    const button={disabled:false,dataset:{stmbSlothAction:'home-side'}};
    const owner={};
    let release;
    const ctx={hasSlothDeletionWork:()=>false,cancelSlothCollectionFrom:()=>false,activeSlothCollectionButton:null,activeSlothMiniOperation:null,
        isSlothOperationBusy:()=>false,getMemoryBooksMode:()=> 'sloth',getCurrentStmbChatRef:()=>({}),getStmbChatKey:()=> 'chat',
        getSlothSourceConflict:()=>false,getSceneMarkers:()=>({}),getSlothProfileConfiguration:()=>({}),
        hasLocalSlothUndoPending:()=>false,runSlothMiniAction:action=>{calls.push(action);return new Promise(resolve=>{release=resolve;});},
        currentPopupInstance:null,console,toastr:{warning(){},error(error){throw Error(error);}},translate:value=>value};
    const action=vm.runInNewContext(block+'\nrunSlothSettingsAction',ctx);
    const pending=action(button,owner,{});
    assert.equal(button.disabled,true);
    assert.deepEqual(calls,['side']);
    await action(button,owner,{});
    assert.deepEqual(calls,['side']);
    release('');await pending;
    assert.equal(button.disabled,false);
    assert.match(block,/followup: standaloneSide/);
});
