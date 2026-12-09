import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SLOTH_RECALL_CHOICES,readSlothWorkshopScenes,recentSlothWorkshopScenes,renderWorkshopRecallField,renderWorkshopRecallBook,createWorkshopRecallDraft,wireWorkshopBackupPicker,wireWorkshopRecallPicker} from './slothWorkshopUi.js';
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
    const keys=['Example','Books','Safety','Details','ScopeDetails','Analyze','ChooseBackup','RestoreLimit','ReviewRestore','NoBackup','Proposed','ApplySelected','Partial','HistoryError','UndoPending','UndoInvalid','NoneToUndo','LegacyBackup','UndoConfirm','New','Remove','Removed','Position','InsertStart','InsertEnd','InsertAfter','TimeSkipHelp','NumberingHelp'];
    for(const locale of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const loc=JSON.parse(read('./locales/'+locale+'.json'));
        for(const key of keys)assert.ok(loc['STMemoryBooks_SlothRetcon'+key],locale+': '+key);
        assert.ok(loc.STMemoryBooks_SlothWorkshopRecallLocked);
    }
    const ko=JSON.parse(read('./locales/ko-kr.json'));
    assert.match(ko.STMemoryBooks_SlothRetconExample,/한 번도 함께 여행한 적 없는/);assert.match(ko.STMemoryBooks_SlothRetconExample,/5년간/);assert.match(ko.STMemoryBooks_SlothRetconExample,/생일/);
    assert.equal(ko.STMemoryBooks_SlothRetconInstruction,'기억을 어떻게 조작할까요?');
    assert.match(runtime,/data-retcon-instruction placeholder=/);
    assert.match(runtime,/class="stmb-retcon-instruction-label"/);
    assert.match(runtime,/const examplePlaceholder=exampleText\.replace/);
    assert.doesNotMatch(runtime,/data-retcon-examples/);
    assert.match(style,/\.stmb-retcon-instruction-label \{ font-weight:700; \}/);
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

test('Workshop-only popup typography and native help cover all maintenance flows',()=>{
    const runtime=read('./nexusCollectorRuntime.js'),css=read('./style.css');
    const between=(a,b)=>runtime.slice(runtime.indexOf(a),runtime.indexOf(b,runtime.indexOf(a)+1));
    for(const [a,b] of [
        ['export async function migrateSlothNpcBook(','async function reviewSlothSideDrafts('],
        ['export async function reviewSlothLegacyCoverage(','export async function showSlothNexusHealth('],
        ['export async function showSlothNexusHealth(','export async function applySlothNexusRecallSettings('],
        ['export async function runSlothRetcon(options','async function restoreLegacySlothRetcon('],
        ['async function restoreLegacySlothRetcon(','export async function runSlothRetconRestore('],
        ['export async function runSlothNexusHealthReview(','async function settleSlothAutoAttempt('],
        ['function workshopDialog(','function workshopDetails('],
    ])assert.match(between(a,b),/stmb-workshop-dialog/,a);
    for(const [a,b] of [['export async function runSlothSceneCompression(','const workshopText='],['async function reviewWorkshopBatch(','async function chooseWorkshopScenes('],['export async function runNexusSceneSplit(','import { slothToastr as toastr }']])assert.match(between(a,b),/workshopDialog\(|reviewWorkshopBatch\(/,a);
    assert.match(read('./slothCollectionStatsDialog.js'),/stmb-workshop-dialog/);
    assert.match(read('./slothNexusHealthReviewDialog.js'),/stmb-workshop-dialog/);
    const retcon=between('export async function runSlothRetcon(options','async function restoreLegacySlothRetcon(');
    assert.ok(retcon.indexOf('renderWorkshopAI(profile)')<retcon.indexOf("workshopDetails(tr('Safety'"));
    assert.doesNotMatch(retcon,/fa-circle-info.*tr\('Details'/);
    assert.match(css,/\.stmb-workshop-dialog \{\s*gap:10px; font-size:1em;/);
    assert.match(css,/\.stmb-workshop-dialog :is\(p,small,label,legend,summary,pre,textarea,input,select/);
    assert.match(css,/\.stmb-workshop-dialog \.stmb-workshop-icon-picker \.stmb-workshop-recall-options \{\s*position:static/);
    assert.doesNotMatch(css.slice(css.indexOf('/* Workshop dialogs share')), /animation:|animation-name:|will-change:/);
});


test('recall book callouts separate roles and retain native disclosure and existing form fields',()=>{
    const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
    const body=renderWorkshopRecallField('entry-0','Long <memory> title',['preserve','vector','keyword'],x=>x,escape,{iconOnly:true,currentMode:'vector',needsKeywords:true});
    const memory=renderWorkshopRecallBook({role:'memory',name:'Memory - <long title>',count:1,body},escape);
    const nexus=renderWorkshopRecallBook({role:'nexus',name:'Nexus - Example',count:2,body:'Review content',open:true},escape);
    assert.match(memory,/<details class="stmb-workshop-book-picker stmb-workshop-recall-book" data-workshop-recall-book="memory">/);
    assert.match(memory,/<strong>Memory<\/strong><small>Memory - &lt;long title><\/small>/);
    assert.match(memory,/data-recall-kind="entry-0"/);
    assert.match(memory,/data-workshop-recall-keywords="entry-0"/);
    assert.match(nexus,/data-workshop-recall-book="nexus" open/);
    assert.match(nexus,/<strong>Nexus<\/strong>/);
    const runtime=read('./nexusCollectorRuntime.js');
    assert.match(runtime,/renderWorkshopRecallBook\(\{\.\.\.group,count:group\.rows\.length,body:'',open:true,paged:true\},html\)/);
    assert.match(runtime,/renderWorkshopRecallBook\(\{role:state\.role,name:state\.name,count:entries\.length,body,open:true\},html\)/);
});


test('lazy recall drafts select and change unmounted entries and retain keyword requirements',()=>{
    const rows=Array.from({length:13},(_,i)=>({kind:'entry-'+i,allowed:i===12?[]:['preserve','constant','keyword','vector','disabled'],
        currentMode:'vector',needsKeywords:i===9}));
    const draft=createWorkshopRecallDraft(rows);
    draft.all(true);assert.equal(draft.selected().length,12);
    for(const row of draft.selected())draft.change(row,'keyword');
    assert.equal(draft.entries.get('entry-11').value,'keyword');
    assert.deepEqual(draft.missing().map(row=>row.kind),['entry-9']);
    assert.equal(draft.hasChanges(),false);
    draft.entries.get('entry-9').keywords='specific key';
    assert.equal(draft.hasChanges(),true);
    draft.change(draft.entries.get('entry-11'),'vector');
    assert.equal(draft.entries.get('entry-11').value,'preserve');
    draft.change(draft.entries.get('entry-11'),'vector',{force:true});
    assert.equal(draft.entries.get('entry-11').value,'vector');
    const bulk=renderWorkshopRecallBook({role:'nexus',name:'Nexus',body:'controls',bulk:true},String);
    assert.match(bulk,/<section[^>]*stmb-workshop-bulk-book/);
    assert.doesNotMatch(bulk,/<details/);
    const paged=renderWorkshopRecallBook({role:'memory',name:'Memory',count:13,body:'',open:true,paged:true},String);
    assert.match(paged,/data-recall-more/);assert.match(paged,/data-recall-show-all/);
    assert.doesNotMatch(paged,/data-recall-kind/);
    const code=read('./slothWorkshopUi.js');
    assert.match(code,/appendRows\(page,5\)/);
    assert.match(code,/page\.group\.rows\.slice\(page\.shown/);
    assert.doesNotMatch(code,/MutationObserver|ResizeObserver|setInterval|setTimeout|requestAnimationFrame/);
});


test('bulk recall renders real mode icons independently of the untouched draft sentinel',()=>{
    const allowed=['preserve','constant','keyword','vector','disabled'];
    const row=renderWorkshopRecallField('lt','Anchor',allowed,x=>x,String,{iconOnly:true,currentModes:['disabled','keyword','vector','constant','vector']});
    const summary=row.match(/<span data-workshop-current-preview[^>]*>(.*?)<\/span><span data-workshop-target-icon hidden>/s)?.[1];
    assert.ok(summary);
    assert.deepEqual([...summary.matchAll(/data-mode="([^"]+)"/g)].map(m=>m[1]),['constant','keyword','vector','disabled']);
    assert.match(row,/data-current-mode="preserve"/);
    assert.match(row,/<option value="preserve">Keep unchanged<\/option>/);
    assert.doesNotMatch(row,/data-workshop-recall-choice="[^"]+"[^>]*aria-pressed="true"/);
    const empty=renderWorkshopRecallField('npc','NPC',allowed,x=>x,String,{iconOnly:true,currentModes:[]});
    assert.match(empty,/data-workshop-current-preview title="No entries found"/);
    assert.match(empty,/data-mode="preserve" title="No entries found"/);
    const uniform=renderWorkshopRecallField('core','Core',allowed,x=>x,String,{iconOnly:true,currentModes:['constant']});
    assert.match(uniform,/data-workshop-current-preview title="Always on"/);
    const draft=createWorkshopRecallDraft([]);
    const field={currentMode:'preserve',allowed,value:'preserve'};
    draft.change(field,'constant',{toggle:true});assert.equal(field.value,'constant');
    draft.change(field,'constant',{toggle:true});assert.equal(field.value,'preserve');
    const runtime=read('./nexusCollectorRuntime.js');
    assert.match(runtime,/const bulkModes=workshopBulkRecallModes\(rows\)/);
    assert.match(runtime,/currentModes:bulkModes\[kind\]/);
});
