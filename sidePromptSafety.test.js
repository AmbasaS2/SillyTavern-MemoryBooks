import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { approvedSidePromptPreview, captureTrackerSource, matchesTrackerSource } from './sidePromptSafety.js';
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
    assert.match(tracker,/withFreshSidePromptLorebook\(lore.name, fresh => \{\s*assertSource\(\);/);
    assert.doesNotMatch(code,/proceeding without preview/);
    assert.match(tracker,/includeHiddenMessages:/);
});
test('new guards have Korean UI strings and ordinary rename selection does not arm a timer', () => {
    const ko = JSON.parse(readFileSync(new URL('./locales/ko-kr.json',import.meta.url),'utf8'));
    for (const key of ['STMemoryBooks_SidePromptPreviewNotApproved','STMemoryBooks_TrackerSourceChanged']) assert.match(ko[key],/[가-힣]/);
    const code = readFileSync(new URL('./index.js',import.meta.url),'utf8');
    assert.match(code,/clearTimeout\(slothRenameCheckTimer\);\s*if\(!hasPendingSlothLorebookRenames\(\)\)return;/);
});
