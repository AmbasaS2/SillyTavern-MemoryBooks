import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeWorkshopEditBaseline,planWorkshopReverseEdit,applyWorkshopReverseEdit,workshopEditableBlocks,buildWorkshopReverseTranslationPrompt} from './slothWorkshopEditor.js';
import {validateSlothHealthBodyEdits,applySlothHealthBodyEdits} from './slothNexusHealthReview.js';
const original='**Timeline**: 2025/11/13\n\nShe kept the letter.\n\nHe closed the door.  ';
const baseline=()=>makeWorkshopEditBaseline(original,['**날짜**: 2025/11/13','그녀는 편지를 보관했다.','그는 문을 닫았다.']);
test('edit only a translated paragraph; untouched original bytes and separators survive',()=>{
    const base=baseline(),edit=base.text.replace('그녀는 편지를 보관했다.','그녀는 편지를 버렸다.');
    const plan=planWorkshopReverseEdit(base,edit);
    assert.equal(plan.requests.length,1);
    assert.equal(plan.requests[0].original,'She kept the letter.');
    assert.equal(plan.requests[0].edited,'그녀는 편지를 버렸다.');
    const result=applyWorkshopReverseEdit(plan,['She threw the letter away.']);
    assert.equal(result.source,original.replace('She kept the letter.','She threw the letter away.'));
    assert.equal(result.text,edit);
    assert.equal(planWorkshopReverseEdit(result,edit).requests.length,0);
});
test('deletion, movement and copied unchanged paragraphs never need translation',()=>{
    const base=baseline();
    const del=applyWorkshopReverseEdit(planWorkshopReverseEdit(base,base.translations[0]+'\n\n'+base.translations[2]),[]);
    assert.equal(del.source,base.originals[0]+'\n\n'+base.originals[2]);
    const moved=applyWorkshopReverseEdit(planWorkshopReverseEdit(base,base.translations[2]+'\n\n'+base.translations[0]+'\n\n'+base.translations[1]),[]);
    assert.equal(moved.source,base.originals[2]+'\n\n'+base.originals[0]+'\n\n'+base.originals[1]);
    const copied=applyWorkshopReverseEdit(planWorkshopReverseEdit(base,base.text+'\n\n'+base.translations[1]),[]);
    assert.equal(copied.source,original+'\n\n'+base.originals[1]);
});
test('inserted text uses a nearby source-language reference and already-native paragraphs can be edited directly',()=>{
    const base=baseline();
    const plan=planWorkshopReverseEdit(base,base.translations[0]+'\n\n새 문단.\n\n'+base.translations.slice(1).join('\n\n'));
    assert.equal(plan.requests.length,1);assert.equal(plan.requests[0].edited,'새 문단.');
    assert.match(applyWorkshopReverseEdit(plan,['New paragraph.']).source,/New paragraph\.\n\nShe kept/);
    const native=makeWorkshopEditBaseline('원문\n\nEnglish',['원문','영어']);
    const edited=planWorkshopReverseEdit(native,'수정\n\n영어',value=>value==='원문');
    assert.equal(edited.requests.length,0);
    assert.equal(applyWorkshopReverseEdit(edited,[]).source,'수정\n\nEnglish');
});
test('identical translations of different originals cannot silently substitute originals; incomplete response is rejected',()=>{
    const base=makeWorkshopEditBaseline('one\n\ntwo',['같음','같음']);
    assert.throws(()=>planWorkshopReverseEdit(base,'같음'),error=>error.code==='STMB_SLOTH_TRANSLATION_AMBIGUOUS_EDIT');
    const plan=planWorkshopReverseEdit(baseline(),baseline().text.replace('그녀는','그는'));
    assert.throws(()=>applyWorkshopReverseEdit(plan,[]),/Incomplete/);
    assert.equal(baseline().source,original);
    const prompt=buildWorkshopReverseTranslationPrompt(plan.requests.map(({index,...task})=>task));
    assert.match(prompt,/Translate ONLY its edited field/);
    assert.doesNotMatch(prompt,/He closed the door/);
});
test('Nexus reviewed body edit is scoped to the staged active target and preserves all other fields',()=>{
    const result={changes:[{uid:3,after:'Draft',disabled:false},{uid:8,after:'Other',disabled:true}],
        staged:{entries:{3:{uid:3,content:'Draft',constant:true},8:{uid:8,content:'Other',disable:true}}}};
    assert.throws(()=>applySlothHealthBodyEdits(result,[{index:0,before:'Draft',content:'Good'},{index:1,before:'Other',content:'Bad'}]),/Invalid reviewed/);
    assert.equal(result.staged.entries[3].content,'Draft');
    applySlothHealthBodyEdits(result,[{index:0,before:'Draft',content:'Good'}]);
    assert.deepEqual(result.staged.entries[3],{uid:3,content:'Good',constant:true});
    assert.equal(result.staged.entries[8].content,'Other');
});
test('Workshop owner remains optional and only the proposed fields are marked editable',()=>{
    const index=readFileSync(new URL('./index.js',import.meta.url),'utf8');
    const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const ui=readFileSync(new URL('./slothNexusHealthReviewDialog.js',import.meta.url),'utf8');
    assert.match(index,/if\(\(run\.action==='collect'\|\|run\.action==='partial'\)&&currentPopupInstance\?\.dlg===run\.owner/);
    assert.match(index,/'npc-migrate': \(\) => migrateSlothNpcBook\(maintenanceProfile\)/);
    for(const key of ['data-retcon-edit','data-stmb-compression-edit','stmb-sloth-merge-content','stmb-sloth-split-draft-content','stmb-sloth-side-review'])
        assert.match(runtime,new RegExp('data-stmb-workshop-editable[^\\n]*'+key));
    assert.match(ui,/data-stmb-workshop-editable data-health-edit-index/);
    assert.doesNotMatch(runtime,/data-stmb-workshop-editable[^\\n]*<pre/);
});
