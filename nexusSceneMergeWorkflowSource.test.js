// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = file => readFileSync(new URL(file,import.meta.url),'utf8');

test('Scene merge is an explicit button, not an automatic collector or migration',()=>{
    const index=source('./index.js');
    assert.match(index,/const maintenanceProfile=action==='home-partial'\?null:getSlothProfileConfiguration\(settings,true\)/);
    assert.match(index,/runCancellableSlothButton\([^;]*runNexusSceneMerge/);
    assert.match(source('./templates.js'),/data-stmb-sloth-action="merge"><i[^>]*><\/i><span data-i18n="STMemoryBooks_SlothMergeButton"/);
    const runtime=source('./nexusCollectorRuntime.js');
    assert.match(runtime,/export async function runNexusSceneMerge/);
    assert.match(runtime,/if\(collectorBusy\)/);
    assert.match(runtime,/getNexusRoleResolutionForChatRef\('memory',ref,settings\)/);
    const mergeStart=runtime.indexOf('export async function runNexusSceneMerge');
    const nextExport=runtime.indexOf('\nexport async function ',mergeStart+1);
    const block=runtime.slice(mergeStart,nextExport<0?undefined:nextExport);
    assert.match(block,/suggestSlothSceneMerges/);
    assert.match(block,/chooseSlothMergeCandidate/);
    assert.match(block,/composeSlothMergedScene/);
    assert.match(block,/runWorkshopDraftBatch/);
    assert.match(block,/stageStoredSceneEdit/);
    assert.match(block,/reviewWorkshopBatch/);
    assert.match(block,/commitWorkshopBooks/);
    assert.ok(block.indexOf('chooseWorkshopSearchMode')<block.indexOf('runWorkshopScan'));
    assert.match(block,/chooseWorkshopScenes/);
    assert.match(block,/commitWorkshopBooks\(ref,names,'merge'/);
    assert.doesNotMatch(block,/hideChat|hideMessages|updateCollectedLedger/);
});

test('Scene merge journals the reviewed Memory change without altering Nexus',()=>{
    const runtime=source('./nexusCollectorRuntime.js');
    const journal=runtime.slice(runtime.indexOf('async function persistWorkshopChange'),runtime.indexOf('async function commitSlothRetconWithUndo'));
    assert.ok(journal.indexOf('slothRecoveryStore.replace')<journal.indexOf('await commit()'));
    assert.match(journal,/commitVerifiedWorldInfoBooks/);
    assert.match(journal,/verifyBeforeWrite:assertReviewedCache/);
    const a=runtime.indexOf('export async function runNexusSceneMerge');
    const block=runtime.slice(a,runtime.indexOf('async function chooseWorkshopSplitCandidate',a));
    assert.match(block,/await loadServerWorld\(names\.memory\)/);
    assert.doesNotMatch(block,/await loadServerWorld\(names\.nexus\)/);
    assert.match(block,/name:names\.memory,original,staged:staged\.proposedMemory/);
    assert.ok(block.indexOf('await reviewWorkshopBatch')<block.indexOf('await commitWorkshopBooks'));
    assert.match(block,/if\(!staged\)return \{saved:false/);
    assert.equal([...block.matchAll(/await commitWorkshopBooks\(/g)].length,1);
});
test('Merge new UI keys are localized in all supported non-English locales',()=>{
    const js=source('./nexusCollectorRuntime.js')+source('./index.js')+source('./templates.js');
    const keys=[...new Set([...js.matchAll(/STMemoryBooks_(SlothMerge\w+)/g)].map(m=>m[1]))];
    assert.ok(keys.length>0);
    for(const language of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my',
        'pt-br','ru-ru','zh-cn','zh-tw']){
        const translated=JSON.parse(source('./locales/'+language+'.json'));
        for(const key of keys){
            assert.equal(typeof translated['STMemoryBooks_'+key],'string',
                language+':'+key);
            assert.ok(translated['STMemoryBooks_'+key].trim(),language+':'+key);
        }
    }
});
