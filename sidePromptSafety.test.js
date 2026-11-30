import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { approvedSidePromptPreview, captureTrackerSource, matchesTrackerSource,planOriginalTrackerRange,makeQueuedTrackerSource,matchesStoredTrackerSource,trackerTargetProof } from './sidePromptSafety.js';
test('preview requires an affirmative edit with actual string content', () => {
    assert.equal(approvedSidePromptPreview({action:'edit',memoryData:{content:'approved'}}),true);
    for (const result of [undefined,null,{}, {action:'retry'}, {action:'cancel'}, {action:'edit'}, {action:'edit',memoryData:{}}]) {
        assert.equal(approvedSidePromptPreview(result),false);
    }
});
test('tracker snapshots allow appended turns, reject chat switches, edits, swipes, hides and deletions', () => {
    const metadata = {};
    const source = [{name:'A',mes:'one',is_system:false,swipe_id:0},{name:'B',mes:'two',is_system:false}];
    const snapshot = captureTrackerSource('chat-a',metadata,source,0,1);
    assert.equal(matchesTrackerSource(snapshot,'chat-a',metadata,[...source,{mes:'new'}]),true);
    assert.equal(matchesTrackerSource(snapshot,'chat-b',metadata,source),false);
    assert.equal(matchesTrackerSource(snapshot,'chat-a',{},source),false);
    for (const changed of [[{...source[0],mes:'edit'},source[1]],[{...source[0],swipe_id:1},source[1]],[{...source[0],is_system:true},source[1]],source.slice(0,1)]) {
        assert.equal(matchesTrackerSource(snapshot,'chat-a',metadata,changed),false);
    }
    assert.equal(matchesTrackerSource(captureTrackerSource('chat-a',metadata,source,0,2),'chat-a',metadata,source),false);
});
test('tracker validates again inside the lorebook write lane and preview errors never bypass approval', () => {
    const code = readFileSync(new URL('./sidePrompts.js',import.meta.url),'utf8');
    const tracker = code.slice(code.indexOf('export async function evaluateTrackers()'),code.indexOf('async function resolveAfterMemoryItems'));
    assert.match(tracker,/const trackerChatKey = getStmbChatKey\(\);[\s\S]*await resolveSetItemsForRun/);
    assert.match(tracker,/withFreshSidePromptLorebook\(lore.name, async fresh => \{\s*assertSource\(\);/);
    assert.doesNotMatch(code,/proceeding without preview/);
    assert.match(tracker,/includeHiddenMessages:/);
});
test('new guards have Korean UI strings and ordinary rename selection does not arm a timer', () => {
    const ko = JSON.parse(readFileSync(new URL('./locales/ko-kr.json',import.meta.url),'utf8'));
    for (const key of ['STMemoryBooks_SidePromptPreviewNotApproved','STMemoryBooks_TrackerSourceChanged']) assert.match(ko[key],/[가-힣]/);
    const code = readFileSync(new URL('./index.js',import.meta.url),'utf8');
    assert.match(code,/if\(!hasPendingSlothLorebookRenames\(\)\)\{\s*clearTimeout\(slothRenameCheckTimer\);slothRenameCheckTimer=null;return;/);
    assert.match(code,/if\(slothRenameCheckTimer!==null\|\|slothRenameCheckRunning\)return;/);
});

test('tracker bounds the oldest unchecked source, including large hidden gaps',()=>{
    const source=Array.from({length:501},(_,i)=>({mes:String(i),is_system:i<50}));
    assert.deepEqual(planOriginalTrackerRange(source,0,500),{start:50,end:249});
    assert.deepEqual(planOriginalTrackerRange(source,0,500,true),{start:0,end:199});
    assert.deepEqual(planOriginalTrackerRange(source,250,500),{start:250,end:449});
    assert.equal(planOriginalTrackerRange(source,0,49),null);
});
test('queued source proof supports saved original chats without retaining chat metadata or raw messages',()=>{
    const metadata={integrity:'A',private:'never queued'},messages=[{name:'A',mes:'one',is_system:false,swipe_id:0}];
    const hash=value=>'hash:'+value;
    const raw=captureTrackerSource('chat-a',metadata,messages,0,0);
    const queued=makeQueuedTrackerSource(raw,'stream',{uid:9,content:'before'},hash);
    assert.equal(queued.metadata,undefined);
    assert.equal(matchesStoredTrackerSource(queued,'chat-a',{integrity:'A'},[{name:'A',mes:'one'}],hash),true);
    assert.equal(matchesStoredTrackerSource(queued,'chat-a',{integrity:'B'},messages,hash),false);
    assert.equal(matchesStoredTrackerSource(queued,'chat-b',metadata,messages,hash),false);
    assert.equal(matchesStoredTrackerSource(queued,'chat-a',metadata,[{...messages[0],mes:'changed'}],hash),false);
    assert.equal(queued.priorProof,trackerTargetProof({content:'before',uid:9},hash));
    assert.notEqual(queued.priorProof,trackerTargetProof({uid:9,content:'newer'},hash));
});
test('single and batch queued approvals fail closed; interval jobs verify saved source and prior record inside the lane',()=>{
    const code=readFileSync(new URL('./sidePrompts.js',import.meta.url),'utf8');
    const single=code.slice(code.indexOf('async function executeQueuedSidePromptJob('),code.indexOf('async function executeQueuedSidePromptBatchJob('));
    assert.match(single,/requireAcceptedSidePromptApproval\(approval\)/);
    assert.match(single,/approvedSidePromptPreview\(result\)/);
    assert.match(single,/withStmbWriteLane[\s\S]*await verifySource\(\)[\s\S]*verifyTrackerTarget\(fresh/);
    const batch=code.slice(code.indexOf('async function executeQueuedSidePromptBatchJob('),code.indexOf('let sidePromptJobExecutorRegistered'));
    assert.match(batch,/requireAcceptedSidePromptApproval\(approval\)/);
    const jobs=readFileSync(new URL('./stmbJobs.js',import.meta.url),'utf8');
    assert.match(jobs,/hasActiveStmbTrackerJob\(job.chatKey,job.payload.trackerSource.streamKey\)\)return null/);
});
