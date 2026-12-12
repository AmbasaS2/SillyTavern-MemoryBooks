import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setSharedMemorySetting,isSharedAutomaticSetting} from './sharedMemorySettings.js';
import vm from 'node:vm';
import {getSlothAutomaticSettings} from './slothAutomaticCollection.js';
import {normalizeReminderInterval} from './memoryReminders.js';
import {getSlothMaxResponseTokens} from './slothOutputBudget.js';
import {normalizeSlothVisibleTail} from './nexusCollectionPolicy.js';
import {setChatProfileSelection} from './profileSelection.js';
import {setGlobalSlothProfileChoice,setSlothChatProfileChoice} from './slothProfileSelection.js';
const original=()=>({autoSummaryEnabled:false,autoSummaryTriggerMode:'messages',autoSummaryInterval:50,autoSummaryTokenThreshold:4000,slothAutoEnabled:false,slothAutoMode:'tokens',slothAutoMessages:50,slothAutoTokens:50000,autoHideMode:'last',slothHideAfter:true,manualMemoryReminders:false,automaticMemoryReminders:true,slothMemoryReminders:true,maxTokens:10000,slothMaxResponseTokens:20000,slothInsertionPositions:{nexus:1,memory:0},slothReviewProfile:{kind:'connection',id:'review'}});
test('explicit common settings mirror in both directions without touching unrelated values',()=>{
    const p=original();
    for(const [a,b,x,y] of [
        ['slothAutoTokens','autoSummaryTokenThreshold',63000,10000],
        ['slothAutoMessages','autoSummaryInterval',700,8],
        ['slothAutoRollbackEnabled','autoRollbackEnabled',true,false],
        ['slothMemoryReminders','manualMemoryReminders',false,true],
        ['slothMemoryReminderInterval','manualMemoryReminderInterval',85,19],
        ['slothHideRecent','unhiddenEntriesCount',100,3],
        ['slothMaxResponseTokens','maxTokens',17000,22000],
    ]){
        setSharedMemorySetting(p,a,x);assert.equal(p[b],x);
        setSharedMemorySetting(p,b,y);assert.equal(p[a],y);
    }
    assert.equal(p.automaticMemoryReminders,true);
    assert.deepEqual(p.slothInsertionPositions,{nexus:1,memory:0});
    assert.deepEqual(p.slothReviewProfile,{kind:'connection',id:'review'});
    setSharedMemorySetting(p,'maxTokens',0);assert.equal(p.slothMaxResponseTokens,22000);
});
test('enabling uses the explicit source trigger and mode changes carry the chosen threshold',()=>{
    const p=original();
    setSharedMemorySetting(p,'slothAutoEnabled',true);
    assert.equal(p.autoSummaryEnabled,true);assert.equal(p.autoSummaryTriggerMode,'tokens');assert.equal(p.autoSummaryTokenThreshold,50000);
    setSharedMemorySetting(p,'autoSummaryTriggerMode','messages');
    assert.equal(p.slothAutoMode,'messages');assert.equal(p.slothAutoMessages,p.autoSummaryInterval);
    setSharedMemorySetting(p,'autoSummaryEnabled',false);assert.equal(p.slothAutoEnabled,false);
    setSharedMemorySetting(p,'autoSummaryInterval',12);
    setSharedMemorySetting(p,'autoSummaryEnabled',true);assert.equal(p.slothAutoMessages,12);assert.equal(p.slothAutoEnabled,true);
});
test('unset Sloth token threshold shares the new default without migrating existing choices',()=>{
    const p=original();
    delete p.slothAutoTokens;
    setSharedMemorySetting(p,'slothAutoEnabled',true);
    assert.equal(p.slothAutoTokens,40000);
    assert.equal(p.autoSummaryTokenThreshold,40000);
    const originalMode=original();
    delete originalMode.autoSummaryTokenThreshold;
    setSharedMemorySetting(originalMode,'autoSummaryTriggerMode','tokens');
    assert.equal(originalMode.autoSummaryTokenThreshold,4000);
    assert.equal(originalMode.slothAutoTokens,4000);
});
test('hide toggle shares enabled state but does not force last into all',()=>{
    const p=original();
    setSharedMemorySetting(p,'slothHideAfter',true);assert.equal(p.autoHideMode,'last');
    setSharedMemorySetting(p,'autoHideMode','none');assert.equal(p.slothHideAfter,false);
    setSharedMemorySetting(p,'slothHideAfter',true);assert.equal(p.autoHideMode,'all');
    setSharedMemorySetting(p,'autoHideMode','last');assert.equal(p.slothHideAfter,true);
});
test('global and chat Memory Books profile selections are bidirectional, independent overrides survive',()=>{
    const s={profiles:[{profileKey:'a',name:'A'},{profileKey:'b',name:'B'}],defaultProfile:0,moduleSettings:{slothMaintenanceProfile:{kind:'connection',id:'work'}}};
    const m={};
    assert.equal(setGlobalSlothProfileChoice(s,{kind:'profile',key:'b'}),true);
    assert.equal(s.defaultProfile,1);assert.equal(s.moduleSettings.slothProfileKey,'b');
    assert.equal(setChatProfileSelection(s,m,'0'),true);assert.deepEqual(m.slothChatProfile,{kind:'profile',key:'a'});
    assert.equal(setSlothChatProfileChoice(s,m,{kind:'profile',key:'b'}),true);assert.equal(m.memoryProfileKey,'b');
    assert.equal(setChatProfileSelection(s,m,'inherit'),true);assert.deepEqual(m,{});
    assert.equal(setSlothChatProfileChoice(s,m,{kind:'profile',key:'a'}),true);
    assert.equal(setSlothChatProfileChoice(s,m,null),true);assert.deepEqual(m,{});
    setGlobalSlothProfileChoice(s,{kind:'connection',id:'native'});assert.equal(s.defaultProfile,1);
    assert.deepEqual(s.moduleSettings.slothMaintenanceProfile,{kind:'connection',id:'work'});
});
test('UI changes and close-time writes use the same sharing path, not new observers',()=>{
    const src=readFileSync(new URL('./index.js',import.meta.url),'utf8');
    for(const key of ['slothAutoEnabled','autoSummaryEnabled','autoSummaryInterval','slothAutoRollbackEnabled','autoRollbackEnabled','slothMemoryReminders','slothMemoryReminderInterval','slothHideAfter','autoHideMode','slothHideRecent','unhiddenEntriesCount','slothMaxResponseTokens','maxTokens']){
        assert.ok(src.includes("updateSharedMemorySetting(settings,'"+key+"'"),key);
    }
    const start=src.indexOf('function syncSharedMemorySettingControls('),end=src.indexOf('/** Setup event listeners',start);
    assert.ok(start>=0&&end>start);assert.doesNotMatch(src.slice(start,end),/addEventListener|MutationObserver|setInterval|dispatchEvent/);
});

test('real shared edit path updates hidden workspace controls and child dialog in both directions',()=>{
    const src=readFileSync(new URL('./index.js',import.meta.url),'utf8');
    const start=src.indexOf('function syncSharedMemorySettingControls('),end=src.indexOf('/** Setup event listeners',start);
    const makeRoot=ids=>{
        const controls=new Map(ids.map(id=>[id,{value:'stale',checked:false,hidden:true}]));
        return {controls,querySelector:id=>controls.get(id)};
    };
    const root=makeRoot(['#stmb-sloth-auto-enabled','#stmb-sloth-auto-mode','#stmb-sloth-auto-interval','#stmb-auto-summary-enabled','#stmb-auto-summary-trigger-mode','#stmb-auto-summary-interval','#stmb-auto-summary-token-threshold','#stmb-auto-hide-mode','#stmb-sloth-hide-after','#stmb-sloth-hide-recent','#stmb-unhidden-entries-count','#stmb-max-tokens','#stmb-sloth-max-response-tokens']);
    const child=makeRoot(['#stmb-auto-summary-enabled','#stmb-auto-summary-trigger-mode','#stmb-auto-summary-interval','#stmb-auto-summary-token-threshold','#stmb-auto-hide-mode','#stmb-unhidden-entries-count','#stmb-max-tokens']);
    const settings={moduleSettings:original()};
    let cancelled=0;
    const edit=vm.runInNewContext(src.slice(start,end)+'\nupdateSharedMemorySetting;',{
        setSharedMemorySetting,isSharedAutomaticSetting,getSlothAutomaticSettings,normalizeReminderInterval,getSlothMaxResponseTokens,normalizeSlothVisibleTail,
        getAutoHideMode:p=>p.autoHideMode,DEFAULT_MAX_TOKENS:10000,
        currentPopupInstance:{dlg:root},cancelScheduledSlothAuto:()=>cancelled++,activeSlothAutomaticOperation:null,invalidateSlothAutomaticProgress:()=>{},syncSlothAutomaticStatus:()=>{},
    });
    edit(settings,'slothAutoEnabled',true,root);
    assert.equal(root.controls.get('#stmb-auto-summary-enabled').checked,true);
    assert.equal(root.controls.get('#stmb-auto-summary-token-threshold').value,'50000');
    edit(settings,'autoSummaryEnabled',false,child);
    assert.equal(root.controls.get('#stmb-sloth-auto-enabled').checked,false);
    assert.equal(child.controls.get('#stmb-auto-summary-enabled').checked,false);
    assert.equal(cancelled,1);
    edit(settings,'autoSummaryTriggerMode','messages',child);
    edit(settings,'autoSummaryInterval',345,child);
    assert.equal(root.controls.get('#stmb-sloth-auto-interval').value,'345');
    edit(settings,'slothHideAfter',false,root);
    assert.equal(root.controls.get('#stmb-auto-hide-mode').value,'none');
    edit(settings,'unhiddenEntriesCount',101,child);
    assert.equal(root.controls.get('#stmb-sloth-hide-recent').value,'101');
    edit(settings,'maxTokens',12345,child);
    assert.equal(root.controls.get('#stmb-sloth-max-response-tokens').value,'12345');
    assert.equal(child.controls.get('#stmb-max-tokens').value,'12345');
    // An old hidden Original control must now match the store and cannot undo
    // the change during its existing close-time persistence pass.
    edit(settings,'slothMaxResponseTokens',22222,root);
    assert.equal(Number(root.controls.get('#stmb-max-tokens').value),settings.moduleSettings.maxTokens);
});
