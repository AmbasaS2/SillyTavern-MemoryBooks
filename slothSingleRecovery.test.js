import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSingleSlothCollectionDraft,normalizeSingleSlothPlan,finalizeSingleSlothScenes,sameSlothDraftBinding,canReplaySlothPartial,joinSlothRecoveryScenes,buildSlothPendingDraft} from './slothSingleRecovery.js';

const event=(segments,title='Letter')=>({title,complete:true,segments,scene:'She read the letter.',result:'The letter was read.',timeline:'Unknown'});
const open=segments=>({complete:false,segments,reason:'Awaiting an answer.'});
const plan=(raw,ids=[0,1,2,3,4,5])=>normalizeSingleSlothPlan(raw,ids);
const finalize=p=>finalizeSingleSlothScenes(p,new Map(p.events.map(e=>[e.id,{...e,content:'body '+e.title}])));

test('completed and unfinished overlap preserves all completed scenes and keeps shared source pending',()=>{
    const p=plan({events:[event([[0,1]]),event([[2,4]],'Visit'),open([[4,5]])]});
    const out=finalize(p);
    assert.equal(out.scenes.length,2);
    assert.deepEqual(out.scenes[1].segments,[[2,4]]);
    assert.deepEqual(out.scenes[1].collectedRanges,[[2,3]]);
    assert.deepEqual(out.pendingRanges,[[4,5]]);
});
test('legacy deferred overlap, repeated segments and sparse source ranges are normalized without inventing IDs',()=>{
    const p=plan({events:[event([[0,4],[2,4]])],deferred:[{segments:[4,5]}]},[0,2,4,5]);
    const out=finalize(p);
    assert.deepEqual(out.scenes[0].segments,[[0,0],[2,2],[4,4]]);
    assert.deepEqual(out.scenes[0].collectedRanges,[[0,0],[2,2]]);
    assert.deepEqual(out.pendingRanges,[[4,5]]);
});
test('malformed event cannot invalidate independent valid scenes; its known source remains pending',()=>{
    const p=plan({events:[event([[0,1]]),event([[2,99]],'Bad'),event([[4,5]],'Independent')]});
    const out=finalize(p);
    assert.equal(out.scenes.length,2);
    assert.equal(out.skippedScenes,1);
    assert.deepEqual(out.pendingRanges,[[2,5]]);
    assert.deepEqual(out.scenes[1].collectedRanges,[]);
});
test('unknown deferred range prevents progress and Hide without discarding complete prose',()=>{
    const p=plan({events:[event([0,2]),open('unknown')]});
    const out=finalize(p);
    assert.equal(out.scenes.length,1);
    assert.deepEqual(out.scenes[0].collectedRanges,[]);
    assert.deepEqual(out.pendingRanges,[[0,5]]);
});
test('failed Scene drafting protects its shared source; independent memory still saves',()=>{
    const p=plan({events:[event([0,2]),event([2,4],'Incomplete prose')],deferred:[{segments:[5,5]}]});
    const out=finalizeSingleSlothScenes(p,new Map([['event-1',{...p.events[0],content:'Saved body'}]]));
    assert.equal(out.skippedScenes,1);
    assert.deepEqual(out.scenes[0].collectedRanges,[[0,1]]);
    assert.deepEqual(out.pendingRanges,[[2,5]]);
});
test('complete object extraction and trailing comma repair never change quoted prose',()=>{
    const raw='Here is the JSON: {"events":[{"title":"comma,} stays","complete":true,"segments":[[0,1]],"result":"Done",},], "edits":[],} end.';
    const parsed=parseSingleSlothCollectionDraft(raw);
    assert.equal(parsed.events[0].title,'comma,} stays');
    assert.equal(parsed.events.length,1);
});
test('truncated events keep complete rows but never consume uncertain input',()=>{
    const raw='{"events":['+JSON.stringify(event([0,1]))+',{"title":"not finished';
    const recovered=parseSingleSlothCollectionDraft(raw);
    assert.equal(recovered.events.length,1);
    assert.equal(recovered.recoveryUncertain,true);
    const out=finalize(plan(recovered));
    assert.equal(out.scenes.length,1);
    assert.deepEqual(out.scenes[0].collectedRanges,[]);
    assert.throws(()=>parseSingleSlothCollectionDraft('{"events":[{"title":"unfinished'),/no complete/);
});
test('closed events and deferred arrays survive a truncated Nexus tail',()=>{
    const raw='{"events":['+JSON.stringify(event([0,2]))+'],"deferred":[{"segments":[3,5]}],"edits":[{"kind":"npc","action":"create"';
    const parsed=parseSingleSlothCollectionDraft(raw);
    assert.equal(parsed.recoveredIncompleteEdits,true);
    assert.equal(parsed.recoveryUncertain,false);
    assert.deepEqual(finalize(plan(parsed)).scenes[0].collectedRanges,[[0,2]]);
});
test('duplicate complete rows are written once without blocking unrelated events',()=>{
    const e=event([0,2]);const p=plan({events:[e,e,event([3,5],'Another')]});
    const out=finalize(p);
    assert.equal(out.scenes.length,2);
    assert.deepEqual(out.pendingRanges,[]);
});

test('an incident explicitly classified both complete and open is not fabricated as finished',()=>{
    const p=plan({events:[event([0,1]),event([2,5],'Conflict'),open([2,5])]});
    const out=finalize(p);
    assert.equal(out.scenes.length,1);
    assert.deepEqual(out.scenes[0].collectedRanges,[[0,1]]);
    assert.deepEqual(out.pendingRanges,[[2,5]]);
    assert.equal(out.skippedScenes,1);
});
test('a saved raw response can only be replayed for identical source and books',()=>{
    const binding={chatKey:'chat-a',roles:{nexus:'N',memory:'M'},source:[1,2],fingerprint:'original',books:['a','b']};
    const record={version:1,binding,raw:'{"events":[]}'};
    assert.equal(sameSlothDraftBinding(record,structuredClone(binding)),true);
    assert.equal(sameSlothDraftBinding(record,{...binding,chatKey:'chat-b'}),false);
    assert.equal(sameSlothDraftBinding(record,{...binding,books:['a','changed']}),false);
    assert.equal(sameSlothDraftBinding(record,{...binding,fingerprint:'changed'}),false);
});

test('a balanced but invalid row does not discard subsequent complete event prose',()=>{
    const raw='{"events":['+JSON.stringify(event([0,1]))+',{"title":bad},'+JSON.stringify(event([4,5],'Later'))+'],"edits":[]}';
    const recovered=parseSingleSlothCollectionDraft(raw);
    assert.equal(recovered.events.length,2);
    assert.equal(recovered.recoveryUncertain,true);
    assert.equal(finalize(plan(recovered)).scenes.length,2);
    assert.deepEqual(finalize(plan(recovered)).pendingRanges,[[0,5]]);
});

test('singletons and nested explicit message IDs remain exact, without bridging gaps',()=>{
    const p=plan({events:[event([[0],[2,4,5]],'Sparse'),{...event(null,'Nested'),segments:undefined,messageIds:[[1],[3]]}]});
    assert.deepEqual(p.events.find(e=>e.title==='Sparse').messageIds,[0,2,4,5]);
    assert.deepEqual(p.events.find(e=>e.title==='Nested').messageIds,[1,3]);
    assert.equal(p.invalidScenes,0);
});
test('unique verbatim closure inside an event repairs its wrong message ID',()=>{
    const p=normalizeSingleSlothPlan({events:[{...event([0,2]),closure:{messageId:2,quote:'The exact answer.'}}]},
        [0,1,2],{originalMessages:[{id:0,mes:'Question'},{id:1,mes:'The exact answer.'},{id:2,mes:'Reaction'}]});
    assert.equal(p.events[0].closure.messageId,1);
});

test('a cited closure accepts typographic quotes and whitespace, retaining the exact source text',()=>{
    const original='Mina said, “I’ll keep it.”\n\nThe gate shut.';
    const row={...event([0,1]),closure:{messageId:1,quote:'"I\'ll keep it." The gate shut.'}};
    const messages=[{id:0,mes:'The air grew cold.'},{id:1,mes:original}];
    const accepted=normalizeSingleSlothPlan({events:[row]},[0,1],{originalMessages:messages});
    assert.deepEqual(accepted.events[0].closure,{messageId:1,quote:'“I’ll keep it.”\n\nThe gate shut.'});
    for(const quote of ['"I won\'t keep it." The gate shut.','"I\'ll keep it." The gate opened.']) {
        const rejected=normalizeSingleSlothPlan({events:[{...row,closure:{messageId:1,quote}}]},[0,1],{originalMessages:messages});
        assert.equal(rejected.events.length,0);
        assert.equal(rejected.issues.length,1);
    }
});
test('a model-added quotation wrapper can be removed without editing the cited original',()=>{
    const exact='The gate is closed.';
    const raw={events:[{...event([0,1]),closure:{messageId:1,quote:'“'+exact+'”'}}]};
    const originals=[{id:0,mes:'Mara pointed at the latch.'},{id:1,mes:'Ellis reported: '+exact}];
    const p=normalizeSingleSlothPlan(raw,[0,1],{originalMessages:originals});
    assert.deepEqual(p.events[0].closure,{messageId:1,quote:exact});
    assert.equal(raw.events[0].closure.quote,'“'+exact+'”');
});
test('wrapper repair never guesses a speaker, a changed word, a short phrase or an ambiguous occurrence',()=>{
    const exact='The gate is closed.';
    const raw={events:[{...event([0,1]),closure:{messageId:1,quote:'“'+exact+'”'}}]};
    for(const [id,quote,ending] of [[0,'“'+exact+'”',exact],[2,'“'+exact+'”',exact],
        [1,'“The gate is open.”',exact],[1,'“closed”',exact],[1,'“'+exact+'”',exact+' '+exact],
        [1,'“'+exact+'»',exact]]){
        raw.events[0].closure={messageId:id,quote};
        const p=normalizeSingleSlothPlan(raw,[0,1,2],{originalMessages:[
            {id:0,mes:'Previous speaker proposes closing it.'},{id:1,mes:ending},{id:2,mes:'Unrelated reaction.'}]});
        assert.equal(p.events.length,0);
        assert.equal(p.issues.length,1);
        assert.deepEqual(finalize(p).pendingRanges,[[0,2]]);
    }
});
test('replaying a wrapper repair keeps the prior Scene frozen and later source pending',()=>{
    const saved={...event([0,0],'Earlier'),id:'event-1',segments:[[0,0]],messageIds:[0],
        closure:{messageId:0,quote:'They found the key.'},content:'Previous saved Scene.'};
    const corrected={...event([1,1],'Later'),closure:{messageId:1,quote:'“They opened the gate.”'}};
    const draft={events:[corrected,open([2,2])],edits:[]};
    const messages=['They found the key.','They opened the gate.','They had yet to search inside.']
        .map((mes,id)=>({id,mes}));
    const p=normalizeSingleSlothPlan(joinSlothRecoveryScenes(draft,[saved]),[0,1,2],{originalMessages:messages});
    const out=finalizeSingleSlothScenes(p,new Map([[saved.id,saved],['event-2',{...p.events[1],content:'New Scene.'}]]));
    assert.deepEqual(out.scenes.map(s=>s.content),['Previous saved Scene.','New Scene.']);
    assert.deepEqual(out.pendingRanges,[[2,2]]);
    assert.equal(draft.events[0].closure.quote,'“They opened the gate.”');
});
test('partial replay requires the postcommit books and original source, not the reduced pending scope',()=>{
    const record={version:1,raw:'{"events":[],"edits":[]}',binding:{chatKey:'A',roles:{nexus:'N',memory:'M'},fingerprint:[30,'src']},
        partial:{version:1,sourceIds:[0,1,2,3],chunkIds:[0,1,2],books:[[10,'n'],[20,'m']],lockedScenes:[],committedEdits:[]}};
    const binding={chatKey:'A',roles:{memory:'M',nexus:'N'},fingerprint:[30,'src'],books:[[10,'n'],[20,'m']]};
    assert.equal(canReplaySlothPartial(record,binding),true);
    assert.equal(canReplaySlothPartial(record,{...binding,books:[[10,'changed'],[20,'m']]}),false);
    assert.equal(canReplaySlothPartial(record,{...binding,fingerprint:[30,'edited']}),false);
    assert.equal(canReplaySlothPartial(record,{...binding,chatKey:'AU'}),false);
});
test('pending editor excludes committed Scene rows and reconstructs source accounting with frozen rows',()=>{
    const raw={events:[event([0,1]),event([2,3],'Broken'),open([4,5])],edits:[{uid:1},{uid:99}]};
    const first=plan(raw);
    const saved={...first.events[0],content:'**Timeline**: Unknown\n\n**Scene**\nSaved.\n\n**Result**\nDone.'};
    const pending=buildSlothPendingDraft(raw,[saved],0,[raw.edits[1]]);
    assert.deepEqual(pending.events,raw.events.slice(1));
    assert.deepEqual(pending.edits,[{uid:99}]);
    const rejoined=joinSlothRecoveryScenes(pending,[saved]);
    assert.equal(plan(rejoined).events.length,2);
    assert.deepEqual(plan(rejoined).events[0].messageIds,[0,1]);
});

test('a contradictory explicit closure holds just that Scene and keeps the original paid text for review',()=>{
    const good={...event([0,1],'Independent'),closure:{messageId:1,quote:'The door was closed.'}};
    const bad={...event([2,3],'Missing ending'),closure:{messageId:3,quote:'They accepted the terms.'}};
    const raw={events:[good,bad,open([5,5])],edits:[]};
    const ids=[0,1,2,3,4,5];
    const messages=['She took the key.','The door was closed.','A proposal.','They discussed it.','They accepted the terms.','A new unanswered question.'].map((mes,id)=>({id,mes}));
    const p=normalizeSingleSlothPlan(raw,ids,{originalMessages:messages});
    const out=finalize(p);
    assert.equal(out.scenes.length,1);
    assert.equal(out.skippedScenes,1);
    assert.deepEqual(out.scenes[0].collectedRanges,[[0,1]]);
    assert.deepEqual(out.pendingRanges,[[2,5]]);
    const pending=JSON.parse(JSON.stringify(buildSlothPendingDraft(raw,out.scenes,0,[],p.issues)));
    assert.deepEqual(pending.events,[bad,raw.events[2]]);
    assert.match(pending.recoveryIssues[0].reason,/Closure quote/);
    pending.events[0].segments=[2,4];
    pending.events[0].closure.messageId=4;
    const corrected=normalizeSingleSlothPlan(joinSlothRecoveryScenes(pending,out.scenes),ids,{originalMessages:messages});
    assert.equal(corrected.events.length,2);
    assert.equal(corrected.invalidScenes,0);
    assert.deepEqual(finalize(corrected).pendingRanges,[[5,5]]);
    assert.equal(raw.events[1].closure.messageId,3,'original response remains unchanged');
});
test('a missing closure remains compatible with previously received prose; a false explicit one does not',()=>{
    const originals=[{id:0,mes:'The gate was closed.'}];
    const raw={events:[event([0,0])],edits:[]};
    assert.equal(normalizeSingleSlothPlan(raw,[0],{originalMessages:originals}).events.length,1);
    raw.events[0].closure={messageId:0,quote:'Invented words'};
    assert.equal(normalizeSingleSlothPlan(raw,[0],{originalMessages:originals}).events.length,0);
});

test('ordinary collection accepts usable prose despite optional closure mismatch and missing complete flag',()=>{
    const originalMessages=[{id:0,mes:'The letter arrived.'},{id:1,mes:'She read it.'},{id:2,mes:'He asked another question.'},{id:3,mes:'She has not answered.'}];
    const raw={events:[
        {title:'Letter',segments:[[0,1]],scene:'She read the letter.',result:'The letter was read.',closure:{messageId:0,quote:'An invented phrase.'}},
        {title:'Question',complete:false,segments:[[2,3]],scene:'He asked.',result:'No answer yet.'},
    ],edits:[]};
    const plan=normalizeSingleSlothPlan(raw,[0,1,2,3],{originalMessages,relaxedQuality:true});
    assert.equal(plan.events.length,1);
    assert.equal(plan.events[0].title,'Letter');
    assert.equal(plan.events[0].closure,undefined);
    assert.equal(plan.invalidScenes,0);
    const out=finalizeSingleSlothScenes(plan,new Map([[plan.events[0].id,{...plan.events[0],content:'Saved prose'}]]));
    assert.deepEqual(out.scenes[0].collectedRanges,[[0,1]]);
    assert.deepEqual(out.pendingRanges,[[2,3]]);
});
test('relaxed quality does not authorize out-of-range or unverified source IDs',()=>{
    const originalMessages=[{id:0,mes:'First.'},{id:1,mes:'Second.'}];
    const raw={events:[{title:'Invalid',complete:true,segments:[[0,99]],scene:'Story.',result:'Ended.'}],edits:[]};
    const plan=normalizeSingleSlothPlan(raw,[0,1],{originalMessages,relaxedQuality:true});
    assert.equal(plan.events.length,0);
    assert.equal(plan.invalidScenes,1);
    assert.deepEqual(finalizeSingleSlothScenes(plan,new Map()).pendingRanges,[[0,1]]);
});

test('repair common collection format variants without fabricating content or IDs',()=>{
    const draft=parseSingleSlothCollectionDraft(JSON.stringify({Events:{Title:'Letter',Completed:'yes',range:'0-1',Content:'**Timeline**: Unknown\n\n**Scene**\nShe read the letter.\n\n**Result**\nIt was read.',keyword:'letter'},Edits:{type:'Anchor',operation:'append',uid:'2',content:'A new fact.'}}));
    assert.equal(draft.events.length,1);
    assert.equal(draft.events[0].complete,true);
    assert.equal(draft.events[0].scene,'She read the letter.');
    assert.equal(draft.events[0].result,'It was read.');
    assert.deepEqual(draft.events[0].keywords,['letter']);
    assert.equal(draft.edits[0].kind,'lt');
    assert.equal(draft.edits[0].text,'A new fact.');
    const plan=normalizeSingleSlothPlan(draft,[0,1],{relaxedQuality:true});
    assert.deepEqual(plan.events[0].messageIds,[0,1]);
});
test('explicit human approval preserves supplied prose with a missing result, never promotes an explicit open incident',()=>{
    const raw=JSON.stringify({events:[
        {title:'Known scene',complete:true,segments:[[0,0]],body:'She read the letter.'},
        {title:'Open scene',complete:false,segments:[[1,1]],body:'She waited.'}
    ],edits:[]});
    const regular=normalizeSingleSlothPlan(parseSingleSlothCollectionDraft(raw),[0,1],{relaxedQuality:true});
    assert.equal(regular.events.length,0);
    const approved=normalizeSingleSlothPlan(parseSingleSlothCollectionDraft(raw,'Single collection',{manualApproval:true}),[0,1],{relaxedQuality:true});
    assert.equal(approved.events.length,1);
    assert.equal(approved.events[0].result,'No separate result supplied.');
    assert.deepEqual(approved.events[0].messageIds,[0]);
    assert.deepEqual(approved.deferred[0].messageIds,[1]);
});

test('v6 ignores optional closure metadata while preserving invalid source range holds and their titles',()=>{
    const raw={events:[
        {title:'Valid',complete:true,segments:[[0,1]],scene:'She read it.',result:'It was read.',closure:{messageId:999,quote:'Wrong'}},
        {title:'Wrong range',complete:true,segments:[[2,99]],scene:'Another event.',result:'It ended.'}
    ]};
    const plan=normalizeSingleSlothPlan(raw,[0,1,2],{relaxedQuality:true,checkClosure:false});
    assert.equal(plan.events.length,1);
    assert.equal(plan.events[0].closure,undefined);
    assert.equal(plan.issues[0].title,'Wrong range');
    assert.deepEqual(plan.events[0].messageIds,[0,1]);
});

import {parseCompleteSlothObject,parseWholeSlothCollection,prepareWholeSlothScenes} from './slothSingleRecovery.js';

test('an explicit deferred-only response is valid and never hides unfinished messages',()=>{
    const parsed=parseWholeSlothCollection('{"deferred":[{"segments":[[0,1]],"title":"Unfinished"}]}');
    const result=prepareWholeSlothScenes(parsed,[0,1]);
    assert.equal(result.scenes.length,0);
    assert.deepEqual(result.pendingRanges,[[0,1]]);
});

test('live collection records complete Scenes while protecting explicitly open source from Hide',()=>{
    const raw={events:[event([[0,3]],'First'),event([[3,4]],'Second'),open([[2,3]])],
        deferred:[{title:'Still open',segments:[[4,5]],reason:'Awaiting an answer.'}]};
    const out=prepareWholeSlothScenes(raw,[0,1,2,3,4,5]);
    assert.equal(out.scenes.length,2);
    assert.deepEqual(out.scenes.map(s=>s.segments),[[[0,3]],[[3,4]]]);
    assert.deepEqual(out.scenes.map(s=>s.collectedRanges),[[[0,3]],[[3,4]]]);
    assert.deepEqual(out.plan.deferred.map(row=>row.segments),[[[2,3]],[[4,5]]]);
    assert.deepEqual(out.pendingRanges,[[5,5]]);
    assert.deepEqual(out.openRanges,[[2,5]]);
    assert.deepEqual(out.unclassifiedRanges,[]);
    assert.equal(out.plan.fullyCollected,false);
    assert.deepEqual(raw.deferred[0].segments,[[4,5]]);
    const complete=prepareWholeSlothScenes({events:[event([[0,5]]),open([[4,5]])]},[0,1,2,3,4,5]);
    assert.equal(complete.plan.fullyCollected,true);
    assert.deepEqual(complete.scenes[0].collectedRanges,[[0,5]]);
    assert.deepEqual(complete.pendingRanges,[]);
    assert.deepEqual(complete.openRanges,[[4,5]]);
    const sparse=prepareWholeSlothScenes({events:[event([[0,2],[5,6]]),open([[1,1],[5,5]])]},[0,1,2,5,6,8]);
    assert.deepEqual(sparse.scenes[0].collectedRanges,[[0,2],[5,6]]);
    assert.deepEqual(sparse.pendingRanges,[[8,8]]);
    assert.deepEqual(sparse.openRanges,[[1,1],[5,5]]);
    assert.deepEqual(sparse.unclassifiedRanges,[[8,8]]);
});

test('collection wrappers preserve literal thought tags and refuse ambiguous bodies',()=>{
    const raw=JSON.stringify({events:[{scene:'a <think>literal</think> b'}],edits:[]});
    assert.equal(parseWholeSlothCollection('<think>{}</think>[Answer]'+raw+'[done]').events[0].scene,'a <think>literal</think> b');
    assert.throws(()=>parseWholeSlothCollection(raw+raw));
    assert.throws(()=>parseWholeSlothCollection('['+raw+']'));
    assert.throws(()=>parseWholeSlothCollection('<think>'+raw));
});

test('collection prose brackets do not hide the answer or expose reasoning',()=>{
    const value={events:[{title:'[12, 18]',scene:'"quoted" [text] \\ <think>literal</think> <analysis>원문</analysis> {x}'}],edits:[]};
    const raw=JSON.stringify(value);
    for(const wrapper of [
        'Messages [12, 18] (range): '+raw+' (see [12, 18])',
        '범위 [12, 18\n'+raw+' [끝',
        '[참고: 범위 확인\n<analysis>{"events":[]}</analysis>\n[answer] '+raw+' [done]',
        'Numbers [1, 2] <reasoning>{"events":[]}</reasoning>\n~~~json\n'+raw+'\n~~~',
    ]){
        assert.deepEqual(parseCompleteSlothObject(wrapper),value);
        assert.equal(parseWholeSlothCollection(wrapper).events[0].scene,value.events[0].scene);
    }
});

test('collection prose handling cannot promote inner objects or resolve conflicting responses',()=>{
    const raw='{"events":[],"edits":[]}';
    for(const body of [
        '['+raw+']','['+raw,'[12, 18, '+raw,'[true,null,-2.5e+1,'+raw+']',
        '["note",'+raw+']','[[12,18],'+raw+']','{"draft":'+raw,
        '{"events":[{"scene":"incomplete"},'+raw,'[12, 18] '+raw+' [done] {"events":[{}]}',
        raw+' [note] {"events":[','[label <think>'+raw,'[12,18]',
    ])assert.throws(()=>parseCompleteSlothObject(body),{code:'STMB_SLOTH_MALFORMED_JSON'});
});
