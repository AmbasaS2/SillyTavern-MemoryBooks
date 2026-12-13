import {slothDisplayAnchorTitle} from './nexusCollectionPolicy.js';
// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {buildSlothHealthCatalog,buildSlothHealthReviewPrompt,validateSlothHealthReview,buildWholeSlothHealthReviewPrompt,validateWholeSlothHealthReview,stageSlothHealthReviewChange,stageSlothHealthReviewBatch} from './slothNexusHealthReview.js';

const para='Mara attended the autumn lantern festival.';
const rule='Mara retains the right to decide where to stay.';
const lt='The harbor festival was held near the old quay.';
const mk=()=>({entries:{
    1:{uid:1,comment:'Core Memory',constant:true,content:rule+'\n\n'+para},
    2:{uid:2,comment:'LT - Festivals',constant:false,vectorized:true,selective:true,key:['festival'],content:lt},
    3:{uid:3,comment:'Current Continuity',constant:true,content:'## Knowledge Boundaries\nOnly Mara knows the code.'},
    4:{uid:4,comment:'PanelAssets',position:7,content:'PROTECTED_SECRET'},
    5:{uid:5,comment:'LT - Archived',disable:true,content:'DISABLED_SECRET'},
    6:{uid:6,comment:'LT - Wrapper',content:'=== BEGIN ORIGINAL History ===\nARCHIVE_SECRET\n=== END ORIGINAL History ==='},
}});
const move=()=>({kind:'core_to_lt',reason:'The festival is durable episodic information, not a live rule.',refs:[{uid:1,quote:para},{uid:2,quote:lt}],change:{type:'move',sourceUid:1,paragraph:para,targetUid:2}});
test('on-demand catalog includes only eligible Nexus data and leaves input untouched',()=>{
    const book=mk(),before=JSON.stringify(book),c=buildSlothHealthCatalog(book);
    assert.deepEqual(c.entries.map(e=>e.uid),[1,2,3]);assert.equal(c.excluded,3);
    const p=buildSlothHealthReviewPrompt(c,'Korean');
    assert.match(p,/user-facing explanations in concise, natural Korean/);assert.match(buildSlothHealthReviewPrompt(c,'ko'),/natural ko/);assert.match(p,/Only Mara knows the code/);
    assert.doesNotMatch(p,/PROTECTED_SECRET|DISABLED_SECRET|ARCHIVE_SECRET/);
    assert.equal(JSON.stringify(book),before);
    assert.throws(()=>buildSlothHealthCatalog({entries:{...book.entries,other:{...book.entries[1]}}}),/duplicate UIDs/);
});
test('grounded suggestions survive independently; fabricated citations and unsupported operations do not',()=>{
    const catalog=buildSlothHealthCatalog(mk());
    const good=move(),bad={kind:'validity',reason:'Verify current status.',refs:[{uid:1,quote:'invented'}]};
    const advice={kind:'conflict',reason:'Check the claims; do not infer which is true.',refs:[{uid:1,quote:rule},{uid:3,quote:'Only Mara knows the code.'}],change:{type:'delete',uid:1}};
    const report=validateSlothHealthReview(catalog,{findings:[good,bad,advice,good]});
    assert.equal(report.findings.length,2);assert.equal(report.rejected,2);
    assert.equal(report.findings[1].change,null);assert.equal(report.findings[1].changeUnavailable,true);
    assert.throws(()=>stageSlothHealthReviewChange(mk(),report.findings[1]),/advice only/);
});
test('verbatim Core transfer preserves all unrelated bytes, target UID and recall configuration',()=>{
    const book=mk(),before=JSON.stringify(book);
    const {staged,changes}=stageSlothHealthReviewChange(book,move());
    assert.equal(JSON.stringify(book),before);
    assert.equal(staged.entries[1].content,rule);
    assert.equal(staged.entries[2].content,lt+'\n\n'+para);
    assert.deepEqual({...staged.entries[2],content:lt},book.entries[2]);
    assert.deepEqual(staged.entries[3],book.entries[3]);
    assert.deepEqual(changes.map(c=>c.uid),[2,1]);
    assert.equal(changes[1].before,rule+'\n\n'+para);
});
test('new LT transfer uses configured recall mode; no forced activation or empty Core',()=>{
    const book=mk(),finding=move();
    finding.refs=[finding.refs[0]];
    finding.change={type:'move',sourceUid:1,paragraph:para,newTitle:'LT - Lantern memories',keywords:['lantern festival']};
    const {staged,changes}=stageSlothHealthReviewChange(book,finding,{moduleSettings:{nexusRecallModes:{lt:'keyword'}}});
    const created=Object.values(staged.entries).find(e=>e.comment==='LT - Lantern memories');
    assert.equal(created.content,para);assert.equal(created.constant,false);
    assert.equal(created.vectorized,false);assert.deepEqual(created.key,['lantern festival']);
    assert.equal(changes[0].before,null);assert.equal(staged.entries[1].content,rule);
    assert.throws(()=>stageSlothHealthReviewChange(book,finding,{moduleSettings:{nexusRecallModes:{lt:'constant'}}}),/recall mode/);
    book.entries[1].content=para;
    assert.throws(()=>stageSlothHealthReviewChange(book,finding),/advice only/);
});
test('exact same-entry duplicate removes one copy, while semantic or cross-entry duplicate is advice',()=>{
    const book=mk();book.entries[2].content=lt+'\n\n'+lt+'\n\nOther detail.';
    const dup={kind:'duplicate',reason:'Literal repeated paragraph.',refs:[{uid:2,quote:lt}],change:{type:'dedupe',uid:2,paragraph:lt}};
    assert.equal(stageSlothHealthReviewChange(book,dup).staged.entries[2].content,lt+'\n\nOther detail.');
    book.entries[1].content=rule+'\n\n'+lt;
    const cross={...dup,refs:[{uid:1,quote:lt},{uid:2,quote:lt}],change:{type:'dedupe',uid:1,paragraph:lt}};
    const report=validateSlothHealthReview(buildSlothHealthCatalog(book),{findings:[cross]});
    assert.equal(report.findings[0].change,null);
    book.entries[2].content='## First\n\n'+lt+'\n\n'+lt;
    assert.throws(()=>stageSlothHealthReviewChange(book,dup),/advice only/);
});
test('protected, stale, ambiguous, constant or unquoted LT targets cannot be staged',()=>{
    const book=mk(),finding=move();
    book.entries[2].constant=true;
    assert.throws(()=>stageSlothHealthReviewChange(book,finding),/advice only/);
    book.entries[2].constant=false;book.entries[1].content=rule+'\n\n'+para+'\n\n'+para;
    assert.throws(()=>stageSlothHealthReviewChange(book,finding),/advice only/);
    book.entries[1].content=rule+'\n\nChanged paragraph.';
    assert.throws(()=>stageSlothHealthReviewChange(book,finding),/citation/);
    assert.throws(()=>validateSlothHealthReview(buildSlothHealthCatalog(book),{findings:Array(25).fill(finding)}),/oversized/);
});

test('one approval can combine independent exact moves without losing other Core paragraphs',()=>{
    const book=mk(),second='Mara bought a ceramic bowl at the market.';
    book.entries[1].content+='\n\n'+second;
    const first=move(),other={kind:'core_to_lt',reason:'Historical purchase.',refs:[{uid:1,quote:second}],
        change:{type:'move',sourceUid:1,paragraph:second,newTitle:'LT - Market purchase',keywords:['ceramic bowl']}};
    const result=stageSlothHealthReviewBatch(book,[first,other]);
    assert.equal(result.staged.entries[1].content,rule);
    assert.equal(result.staged.entries[2].content,lt+'\n\n'+para);
    assert.equal(Object.values(result.staged.entries).find(e=>e.comment==='LT - Market purchase').content,second);
    assert.equal(result.changes.filter(c=>c.uid===1).length,1);
    assert.equal(result.changes.find(c=>c.uid===1).before,book.entries[1].content);
    assert.throws(()=>stageSlothHealthReviewBatch(book,[first,first]),/Repeated selected/);
    const conflicting={...other,refs:[{uid:1,quote:para}],change:{...other.change,paragraph:para}};
    const before=JSON.stringify(book);
    assert.throws(()=>stageSlothHealthReviewBatch(book,[first,conflicting]),/citation/);
    assert.equal(JSON.stringify(book),before);
});

const source=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
const ai=readFileSync(new URL('./nexusCollectionAI.js',import.meta.url),'utf8');
const readSlice=(src,a,b)=>{const start=src.indexOf(a),end=src.indexOf(b,start+1);assert.ok(start>=0&&end>start);return src.slice(start,end);};
function host({consent=true,approve=true,pending=false,latePending=false,stale=false,changeRole=false}={}){
    let book=mk(),busy=false,requests=0,reads=0,recoveryReads=0,writes=0,previews=0;
    const original=JSON.stringify(book),ref={type:'character',avatarUrl:'a.png',fileName:'chat-a'};
    const run=vm.runInNewContext(readSlice(source,'export async function runSlothNexusHealthReview(','async function settleSlothAutoAttempt(').replace('export async','async')+'\nrunSlothNexusHealthReview',{
        collectorBusy:busy,structuredClone,stringify:JSON.stringify,canonicalSlothWriteSnapshot:v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x),html:String,t:s=>s,healthReviewLabel:(_k,s)=>s,
        extension_settings:{STMemoryBooks:{moduleSettings:{},profiles:[{}]}},getCurrentStmbChatRef:()=>ref,
        getNexusRoleResolutionForChatRef:kind=>({name:kind}),getMemoryBooksMode:()=> 'sloth',getStmbChatKey:()=> 'a',
        assertSlothBookRoles:()=>{if(changeRole&&requests)throw Error('roles changed');},assertSideRenameReady:()=>{},
        collectionProfile:()=>({}),renderWorkshopAI:()=>'',workshopText:(_k,v)=>v,workshopDetails:v=>'<details>'+v+'</details>',getNexusRecallModes:()=>({lt:'vector'}),Popup:function(){},markStmbPopup:p=>p,
        POPUP_TYPE:{CONFIRM:1},POPUP_RESULT:{AFFIRMATIVE:1},showCollectionPopup:async()=>consent?1:0,
        refreshSlothPaidDraft:async()=>{recoveryReads++;return pending||latePending&&recoveryReads>1?{}:null;},
        loadServerWorld:async()=>{reads++;return structuredClone(book);},assertReviewedCache:()=>{},
        buildSlothHealthCatalog,stageSlothHealthReviewBatch,
        workshopRequest:async(options,task)=>{options.verifyOrigin();return task();},
        runWorkshopModelTask:async(options,task)=>{await options.onBackground?.();options.verifyOrigin();return task();},
        suggestSlothNexusHealthReview:async({catalog})=>{
            requests++;
            if(stale)book.entries[1].content+=' External edit.';
            return validateWholeSlothHealthReview(catalog,{findings:[{...move(),refs:[{uid:1},{uid:2}],change:{type:"rewrite",
                edits:[{uid:1,content:rule},{uid:2,content:lt+"\n\n"+para}],disableUids:[]}}]});
        },
        showSlothHealthReviewFindings:async({review,original,moduleSettings})=>{
            previews++;if(!approve)return null;
            const findings=review.findings;
            return {findings,changes:stageSlothHealthReviewBatch(original,findings,{moduleSettings}).changes};
        },
        createWorldInfoEntry:(_name,b)=>{let n=0;while(Object.hasOwn(b.entries,n))n++;return b.entries[n]={uid:n};},
        commitWorkshopBooks:async(_ref,_roles,kind,states,opts)=>{
            assert.equal(kind,'cleanup');assert.equal(states.length,1);const state=states[0];
            opts.verifyOrigin();assert.deepEqual(state.original,book);book=structuredClone(state.staged);writes++;
        },
        saveWorldInfo:()=>{},worldInfoCache:new Map(),withStmbWriteLane:async(_key,task)=>task(),reloadEditor:()=>{},
        toastr:{success(){},info(){}},console,
    });
    return {run,stats:()=>({requests,reads,recoveryReads,writes,previews}),book:()=>book,original};
}
test('health runtime never generates before consent and never writes before explicit review approval',async()=>{
    let h=host({consent:false});assert.equal((await h.run()).saved,false);assert.equal(h.stats().requests,0);assert.equal(h.stats().reads,0);
    h=host({approve:false});assert.equal((await h.run()).saved,false);assert.equal(h.stats().requests,1);assert.equal(h.stats().writes,0);
    assert.equal(JSON.stringify(h.book()),h.original);
});
test('health runtime ignores retired response files, refuses stale roles or snapshot and applies one approved transaction',async()=>{
    let h=host({pending:true});assert.equal((await h.run()).saved,true);assert.equal(h.stats().recoveryReads,0);
    h=host({latePending:true});assert.equal((await h.run()).saved,true);assert.equal(h.stats().recoveryReads,0);
    h=host({stale:true});await assert.rejects(h.run(),/Nexus changed/);assert.equal(h.stats().previews,0);assert.equal(h.stats().writes,0);
    h=host({changeRole:true});await assert.rejects(h.run(),/roles changed/);assert.equal(h.stats().writes,0);
    h=host();assert.equal((await h.run()).saved,true);assert.equal(h.stats().requests,1);assert.equal(h.stats().writes,1);
    assert.equal(h.book().entries[1].content,rule);
});
test('health analysis uses exactly one guarded request; opening the original health panel is still read-only',async()=>{
    const start=ai.indexOf('export async function suggestSlothNexusHealthReview(');assert.ok(start>=0);
    // Isolate this function instead of assuming it is the last export in the module.
    const next=ai.indexOf('\nexport async function ',start+1);
    const segment=ai.slice(start,next<0?undefined:next).replace('export async','async');
    let calls=0;
    const analyze=vm.runInNewContext(segment+'\nsuggestSlothNexusHealthReview',{
        buildWholeSlothHealthReviewPrompt,validateWholeSlothHealthReview,workshopReviewLocale:()=> '한국어',
        requester:(_p,_s,_sig,singleAttempt,_usage,verifyOrigin)=>{
            assert.equal(singleAttempt,true);
            return async(prompt,phase)=>{calls++;verifyOrigin();assert.match(prompt,/natural 한국어/);assert.equal(phase,'Nexus health review');assert.doesNotMatch(prompt,/PROTECTED_SECRET/);return {findings:[{...move(),refs:[{uid:1},{uid:2}],change:{type:"rewrite",edits:[{uid:1,content:rule},{uid:2,content:lt+"\n\n"+para}],disableUids:[]}}]};};
        }
    });
    const result=await analyze({catalog:buildSlothHealthCatalog(mk()),verifyOrigin:()=>{}});
    assert.equal(calls,1);assert.equal(result.findings.length,1);
    assert.match(ai,/const workshop=[^\n]*'Nexus health review'[^;]*\.includes\(phase\)/);
    assert.match(ai,/const beforeRequest=\(workshop\|\|[^;]*preflightSingleSlothCollection\(/);
    const ordinary=readSlice(source,'export async function showSlothNexusHealth(','export async function applySlothNexusRecallSettings(');
    assert.doesNotMatch(ordinary,/suggestSlothNexusHealthReview|commitSlothNexusMigration|requestCompletion/);
    const dialog=readFileSync(new URL('./slothNexusHealthReviewDialog.js',import.meta.url),'utf8');
    assert.match(dialog,/if\(!approved\)return false/);assert.match(dialog,/stageSlothHealthReviewBatch/);
    assert.doesNotMatch(dialog,/requestCompletion|saveWorldInfo|MutationObserver|setInterval|requestAnimationFrame/);
});

test('numbered paragraph references resolve original labels without model copying',()=>{
    const book=mk(),labeled='[Past visit] '+para;
    book.entries[1].content=rule+'\n\n'+labeled;
    const finding={kind:'core_to_lt',reason:'The past visit is historical.',refs:[{uid:1,paragraphId:2},{uid:2,paragraphId:1}],
        change:{type:'move',sourceUid:1,paragraphId:2,targetUid:2}};
    const catalog=buildSlothHealthCatalog(book);
    const prompt=buildSlothHealthReviewPrompt(catalog);
    assert.match(prompt,/"paragraphId":2/);
    assert.equal(prompt.split(labeled).length,2);
    const review=validateSlothHealthReview(catalog,{findings:[finding]});
    assert.equal(review.findings.length,1);
    assert.equal(review.findings[0].change.paragraph,labeled);
    assert.equal(review.findings[0].refs[0].quote,labeled);
    const {staged}=stageSlothHealthReviewBatch(book,review.findings);
    assert.equal(staged.entries[1].content,rule);
    assert.equal(staged.entries[2].content,lt+'\n\n'+labeled);
    assert.equal(validateSlothHealthReview(catalog,{findings:[{...finding,refs:[{uid:1,paragraphId:999}]}]}).rejected,1);
    assert.equal(validateSlothHealthReview(catalog,{findings:[{...finding,change:{...finding.change,paragraphId:999}}]}).findings[0].change,null);
    assert.equal(validateSlothHealthReview(catalog,{findings:[{...finding,refs:[{uid:1,paragraphId:2,quote:para}]}]}).rejected,1);
});
test('numbered exact duplicates remain eligible; Core operational rules stay advice only',()=>{
    const book=mk(),secret='Only Mara knows the hidden code.';
    book.entries[1].content=rule+'\n\n'+secret+'\n\n'+para;
    book.entries[2].content=lt+'\n\n'+lt+'\n\nOther detail.';
    const findings=[
        {kind:'core_to_lt',reason:'Unsafe suggestion to move a secret.',refs:[{uid:1,paragraphId:2},{uid:2,paragraphId:1}],
            change:{type:'move',sourceUid:1,paragraphId:2,targetUid:2}},
        {kind:'duplicate',reason:'An exact duplicate.',refs:[{uid:2,paragraphId:1},{uid:2,paragraphId:2}],
            change:{type:'dedupe',uid:2,paragraphId:2}},
    ];
    const report=validateSlothHealthReview(buildSlothHealthCatalog(book),{findings});
    assert.equal(report.findings.length,2);
    assert.equal(report.findings[0].change,null);
    assert.equal(report.findings[0].changeUnavailable,true);
    assert.throws(()=>stageSlothHealthReviewChange(book,report.findings[0]),/advice only/);
    assert.equal(stageSlothHealthReviewChange(book,report.findings[1]).staged.entries[2].content,lt+'\n\nOther detail.');
});
test('health preview displays complete change text only in combined approval and requires Core acknowledgement',()=>{
    const dialog=readFileSync(new URL('./slothNexusHealthReviewDialog.js',import.meta.url),'utf8');
    assert.equal((dialog.match(/changes\.map\(renderChange\)/g)||[]).length,1);
    assert.match(dialog,/data-health-core-ack/);
    assert.match(dialog,/tr\('CoreAck','I understand moved memories may not be recalled on every turn\.'\)/);
    const ko=JSON.parse(readFileSync(new URL('./locales/ko-kr.json',import.meta.url),'utf8'));
    assert.equal(ko.STMemoryBooks_SlothHealthReviewCoreAck,'앵커로 옮긴 기억이 일부 대화에서 주입되지 않을 수 있음을 확인했습니다.');
    assert.match(dialog,/if\(!moves\)approved=prepared/);
    assert.match(dialog,/approved=confirmed\?prepared:null/);
    assert.match(dialog,/class="stmb-workshop-preview"><summary>/);
    assert.doesNotMatch(dialog,/<pre>/);
    assert.match(dialog,/confirmed=false/);
    assert.match(dialog,/change\.paragraph/);
});

 test('workshop displays both historical and new Anchor names without changing persisted titles',()=>{
    const dialog=readFileSync(new URL('./slothNexusHealthReviewDialog.js',import.meta.url),'utf8');
    const start=dialog.indexOf('function displayTitle('),end=dialog.indexOf('function renderChange(',start);
    const display=vm.runInNewContext(dialog.slice(start,end)+'\ndisplayTitle',{tr:(_key,fallback)=>fallback,slothDisplayAnchorTitle});
    assert.equal(display('LT - Lamp repairs'),'Anchor - Lamp repairs');
    assert.equal(display('LT 02 | Lamp repairs'),'Anchor 02 | Lamp repairs');
    assert.equal(display('Anchor - Lamp repairs'),'Anchor - Lamp repairs');
    assert.equal(display('Core Memory'),'Core Memory');
    assert.equal(display('SALT - Food'),'SALT - Food');
    assert.equal(display('LT notes'),'LT notes');
    assert.match(dialog,/displayTitle\(change\.title\)/);
 });

test('Memory Workshop supports new Anchor titles without rewriting legacy names',()=>{
    const book=mk();
    const finding=move();
    finding.refs=[finding.refs[0]];
    finding.change={type:'move',sourceUid:1,paragraph:para,newTitle:'Anchor - Lantern memories',keywords:['lantern']};
    const result=stageSlothHealthReviewChange(book,finding,{moduleSettings:{nexusRecallModes:{lt:'keyword'}}});
    const created=Object.values(result.staged.entries).find(e=>e.comment==='Anchor - Lantern memories');
    assert.equal(created.content,para);
    assert.equal(created.STMB_slothNexusKind,'lt');
    assert.equal(result.staged.entries[2].comment,'LT - Festivals');
    const prompt=buildSlothHealthReviewPrompt(buildSlothHealthCatalog(book));
    assert.match(prompt,/"newTitle":"Anchor - distinct topic"/);
});

test('whole-body Workshop cleanup accepts actual numeric-string targets and derives refs from the selected edits',()=>{
    const book=mk(),catalog=buildSlothHealthCatalog(book);
    const raw={findings:[{kind:'duplicate',reason:'Semantic duplicate.',refs:[{uid:999}],change:{type:'rewrite',edits:[
        {uid:'2',content:'The revised festival memory.'},
        {action:'create',kind:'anchor',title:'Other topic',content:'New memory.'}
    ],disableUids:[]}}]};
    const review=validateWholeSlothHealthReview(catalog,raw);
    assert.deepEqual(review.findings[0].refs.map(r=>r.uid),[2]);
    const {staged}=stageSlothHealthReviewChange(book,review.findings[0]);
    assert.equal(staged.entries[2].content,'The revised festival memory.');
    assert.equal(staged.entries[0].content,'New memory.');
    assert.deepEqual(staged.entries[4],book.entries[4]);
    raw.findings[0].change.edits[0].uid=999;
    assert.throws(()=>validateWholeSlothHealthReview(catalog,raw),/UID/);
});

test('identical Nexus rewrites coalesce within and across findings; actual conflicts still fail',()=>{
    const book=mk(),catalog=buildSlothHealthCatalog(book);
    const first={kind:'duplicate',reason:'same',refs:[],change:{type:'rewrite',edits:[{uid:2,content:'Revised festival.'},{uid:'2',content:'Revised festival. '}],disableUids:[]}};
    const second={kind:'validity',reason:'other',refs:[],change:{type:'rewrite',edits:[{uid:2,content:'Revised festival.'},{uid:3,content:'Only Mara knows the new code.'}],disableUids:[]}};
    const report=validateWholeSlothHealthReview(catalog,{findings:[first,second]});
    assert.equal(report.findings[0].change.edits.length,1);
    const out=stageSlothHealthReviewBatch(book,report.findings);
    assert.equal(out.staged.entries[2].content,'Revised festival.');
    assert.equal(out.staged.entries[3].content,'Only Mara knows the new code.');
    assert.equal(out.changes.filter(c=>c.uid===2).length,1);
    const conflict=structuredClone(second);conflict.change.edits[0].content='Different content.';
    assert.throws(()=>stageSlothHealthReviewBatch(book,[first,conflict]),/conflicting content/);
    const mixed=structuredClone(first);mixed.change.edits[1].content='Different content.';
    assert.throws(()=>validateWholeSlothHealthReview(catalog,{findings:[mixed]}),/Conflicting revisions/);
});

test('Workshop revisions must target an entry and only unaddressed explicit creations may add an Anchor',()=>{
    const book=mk(),before=structuredClone(book),catalog=buildSlothHealthCatalog(book);
    const review=edits=>validateWholeSlothHealthReview(catalog,{findings:[{kind:'duplicate',reason:'Overlap.',change:{type:'rewrite',edits}}]}).findings;
    const newRow={kind:'lt',title:'Other subject',content:'New subject detail.'};
    for(const invalid of [{},{action:'update'},{action:'create',uid:2},{action:'create',id:'e2'},{action:'edit',uid:2},{uid:''},{uid:999}]){
        assert.throws(()=>review([{uid:2,content:'Valid change.'},{...newRow,...invalid}]));
    }
    const add={...newRow,action:'create'};
    assert.throws(()=>stageSlothHealthReviewBatch(book,review([{uid:2,content:'Valid change.'},add,add])),/duplicate/i);
    assert.deepEqual(book,before);
});
