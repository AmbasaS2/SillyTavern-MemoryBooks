import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SLOTH_RECALL_CHOICES,readSlothWorkshopScenes,recentSlothWorkshopScenes,renderWorkshopRecallField,wireWorkshopBackupPicker,wireWorkshopRecallPicker} from './slothWorkshopUi.js';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
test('Workshop counts saved Scenes and actual always-on flags without counting archived originals',()=>{
    const scene=(number,fields={})=>({comment:'Scene '+number,content:'**Scene**\nA memory.\n**Result**\nIt ended.',...fields});
    const entries={
        1:scene(1,{constant:true,STMB_slothSceneMergedInto:{}}),
        2:scene(2,{constant:true,STMB_slothSceneSplitArchive:{}}),
        3:scene(3,{constant:true}),
        4:scene(4,{constant:true,disable:true}),
        5:scene(5,{constant:true}),
        6:scene(6,{vectorized:true}),
        7:scene(7,{constant:true,content:'Open event.'}),
    };
    const scenes=readSlothWorkshopScenes({entries});
    assert.equal(scenes.total,4);
    assert.deepEqual(recentSlothWorkshopScenes(scenes),[entries[5],entries[3]]);
    assert.deepEqual(readSlothWorkshopScenes({entries:{}}),{total:0,alwaysOn:[]});
    assert.equal(readSlothWorkshopScenes(null),null);
});

test('Workshop recall offers the shared icon choices and only the allowed modes',()=>{
    const field=renderWorkshopRecallField('older','Older Scenes',['preserve','vector','keyword'],s=>s,s=>s);
    assert.deepEqual([...field.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]),['preserve','keyword','vector']);
    assert.match(field,/fa-solid fa-minus/);assert.match(field,/fa-solid fa-link/);
    assert.doesNotMatch(field,/data-mode="constant"|data-mode="disabled"/);
    assert.deepEqual(SLOTH_RECALL_CHOICES.map(x=>x[0]),['constant','keyword','vector','disabled']);
});
test('backup chooser is explicit; file selection only enables review and never performs I/O',()=>{
    const events={},file={files:[],addEventListener:(k,f)=>events[k]=f,click(){this.opened=true;}};
    const button={addEventListener:(k,f)=>events[k]=f},status={textContent:''},states=[];
    const root={querySelector:s=>({'[data-retcon-backup]':file,'[data-retcon-backup-pick]':button,'[data-retcon-backup-status]':status})[s]};
    assert.equal(wireWorkshopBackupPicker(root,v=>states.push(v),'Empty'),file);
    assert.equal(status.textContent,'Empty');assert.deepEqual(states,[false]);
    events.click();assert.equal(file.opened,true);assert.deepEqual(states,[false]);
    file.files=[{name:'<backup>.json'}];events.change();
    assert.equal(status.textContent,'<backup>.json');assert.deepEqual(states,[false,true]);
    file.files=[];events.change();assert.deepEqual(states,[false,true,false]);
});
test('retcon example is a placeholder, UI controls stay local and all locales contain their labels',()=>{
    const runtime=read('./nexusCollectorRuntime.js'),helper=read('./slothWorkshopUi.js'),style=read('./style.css');
    const keys=['Example','Books','Safety','Details','ScopeDetails','Analyze','ChooseBackup','RestoreLimit','ReviewRestore','NoBackup','Proposed','ApplySelected','Partial','HistoryError','UndoPending','UndoInvalid','NoneToUndo','LegacyBackup','UndoConfirm'];
    for(const locale of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const loc=JSON.parse(read('./locales/'+locale+'.json'));
        for(const key of keys)assert.ok(loc['STMemoryBooks_SlothRetcon'+key],locale+': '+key);
        assert.ok(loc.STMemoryBooks_SlothWorkshopRecallLocked);
    }
    const ko=JSON.parse(read('./locales/ko-kr.json'));
    assert.equal(ko.STMemoryBooks_SlothRetconExample,'예시) 단둘이 한번도 여행한 적 없는 걸로 조작할래!');
    assert.equal(ko.STMemoryBooks_SlothRetconInstruction,'기억을 어떻게 조작할까요?');
    assert.match(runtime,/data-retcon-instruction placeholder=/);
    assert.match(runtime,/if\(await showCollectionPopup\(popup\)!==POPUP_RESULT.AFFIRMATIVE\|\|!picker.hasChanges\(\)\)return \{saved:false\}/);
    assert.match(style,/width: min\(var\(--stmb-dialog-width,540px\),calc\(100vw - 24px\)\) !important/);
    assert.doesNotMatch(helper,/MutationObserver|ResizeObserver|setInterval|setTimeout|fetch\(|saveWorldInfo|requestAnimationFrame/);
});

test('retcon applies checked records directly, with native disclosure and no forced or optional backup download',()=>{
    const runtime=read('./nexusCollectorRuntime.js');
    const body=runtime.slice(runtime.indexOf('export async function runSlothRetcon(options'),runtime.indexOf('async function restoreLegacySlothRetcon'));
    assert.match(body,/data-retcon-all/);assert.match(body,/stmb-retcon-details/);
    assert.match(body,/data-stmb-workshop-translation-toolbar/);assert.match(body,/data-retcon-partial hidden/);
    assert.match(body,/commitSlothRetconWithUndo\(states,staged,storyKey,ref,commit,verifyOrigin\)/);
    assert.doesNotMatch(body,/downloadSloth|createObjectURL|BackupHelp|CUSTOM1|showCollectionPopup\(final/);
});
