// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseWorkshopSelection,workshopSelectionOverlaps,selectAllWorkshopRows,collectWorkshopDrafts,stageWorkshopBatch} from './slothWorkshopBatch.js';
import {stageStoredSceneEdit} from './nexusWorkshopSceneEdit.js';
import {readSlothRecallOrder,sceneNumberFromTitle} from './nexusSceneRotation.js';
import {readSlothBookCoverage} from './slothMemoryBoundary.js';

test('number/range entry is one-based, sorted, deduplicated, and rejects invalid input',()=>{
    assert.deepEqual(parseWorkshopSelection('1-3, 2, 5~6，10',10),[0,1,2,4,5,9]);
    assert.deepEqual(parseWorkshopSelection('10\n1–2',10),[0,1,9]);
    assert.deepEqual(parseWorkshopSelection('',10),[]);
    for(const invalid of ['0','11','3-1','1-1000000000000','1,,2','1.2','2x','1-','-2','1 2'])
        assert.throws(()=>parseWorkshopSelection(invalid,10),invalid);
});
test('conflicting candidate groups cannot be selected together; select all is deterministic',()=>{
    const groups=[[1,2],[2,3],[3,4],[5,6],[1,7]];
    const keys=row=>row;
    assert.equal(workshopSelectionOverlaps(groups,[0,1],keys),true);
    assert.equal(workshopSelectionOverlaps(groups,[0,2,3],keys),false);
    assert.deepEqual(selectAllWorkshopRows(groups,keys),[0,2,3]);
    assert.deepEqual(selectAllWorkshopRows(groups,keys,2),[0,2]);
    assert.throws(()=>workshopSelectionOverlaps(groups,[5],keys));
});
test('one request per chosen item, sequential generation, failed and skipped items stay explicit',async()=>{
    const calls=[],progress=[];
    let inFlight=0;
    const results=await collectWorkshopDrafts([1,2,3,4],{
        generate:async row=>{
            calls.push(row);assert.equal(++inFlight,1);
            try{
                await Promise.resolve();
                if(row===2)throw Error('provider failure');
                return row===3?null:{content:String(row)};
            }finally{inFlight--;}
        },
        onProgress:(i,total)=>progress.push([i,total]),
    });
    assert.deepEqual(calls,[1,2,3,4]);
    assert.deepEqual(progress,[[0,4],[1,4],[2,4],[3,4]]);
    assert.deepEqual(results.map(r=>[!!r.draft,!!r.error,r.skipped]),[[true,false,false],[false,true,false],[false,false,true],[true,false,false]]);
});
test('cancel or stale origin stops the whole batch rather than treating it as another skipped item',async()=>{
    const controller=new AbortController(),calls=[];
    await assert.rejects(collectWorkshopDrafts([1,2],{signal:controller.signal,generate:async row=>{
        calls.push(row);controller.abort();throw Error('aborted request');
    }}),{name:'AbortError'});
    assert.deepEqual(calls,[1]);
    let valid=true;
    await assert.rejects(collectWorkshopDrafts([1,2],{
        verify(){if(!valid)throw Error('origin changed');},
        async generate(){valid=false;return 'draft';},
    }),/origin changed/);
});
const body=text=>'**Timeline**: yesterday\n\n**Scene**\n'+text+'\n\n**Result**\nCompleted.';
const fixture=()=>({entries:Object.fromEntries(Array.from({length:6},(_,uid)=>[uid,{
    uid,comment:String(uid+1).padStart(3,'0')+' - Event '+uid,content:body('First incident concluded. Second incident concluded.'),
    stmemorybooks:true,constant:false,vectorized:true,selective:true,disable:false,key:['event'],
    STMB_chatId:'chat',STMB_sourceRanges:[[uid*10,uid*10+9]],STMB_collectedRanges:[[uid*10,uid*10+9]],
}]))});
const createEntry=book=>{const uid=Math.max(-1,...Object.keys(book.entries).map(Number))+1;return book.entries[uid]={uid};};
const part=title=>({title,content:body('Completed event'),keywords:[title]});
const numbers=book=>{const order=readSlothRecallOrder(book);return [...order.olderUids,...order.recentUids].map(uid=>sceneNumberFromTitle(book.entries[uid].comment));};
const apply=(book,item)=>stageStoredSceneEdit(book,{sourceUids:item.uids,parts:item.parts,split:item.split,createEntry}).proposedMemory;
test('approved disjoint merge groups stage together without losing source coverage, originals or numbering',()=>{
    const original=fixture(),snapshot=structuredClone(original);
    const approved=[{uids:[0,1],parts:[part('One')]},{uids:[3,4],parts:[part('Two')]}];
    const staged=stageWorkshopBatch(original,approved,item=>item.uids,apply);
    assert.deepEqual(original,snapshot);
    assert.deepEqual(numbers(staged),[1,2,3,4]);
    assert.deepEqual(readSlothBookCoverage(staged,['chat']),readSlothBookCoverage(original,['chat']));
    for(const uid of [0,1,3,4]){
        assert.equal(staged.entries[uid].content,original.entries[uid].content);
        assert.equal(staged.entries[uid].disable,true);
    }
    assert.equal(staged.entries[2].disable,false);assert.equal(staged.entries[5].disable,false);
    assert.throws(()=>stageWorkshopBatch(original,[...approved,{uids:[1,5],parts:[part('Overlap')]}],item=>item.uids,apply),/overlapping/);
    assert.deepEqual(original,snapshot);
});
test('two approved splits stage together and unselected records remain active; failed stage does not mutate original',()=>{
    const original=fixture(),snapshot=structuredClone(original);
    const approved=[{uids:[0],parts:[part('A'),part('B')],split:true},{uids:[2],parts:[part('C'),part('D')],split:true}];
    const staged=stageWorkshopBatch(original,approved,item=>item.uids,apply);
    assert.deepEqual(numbers(staged),[1,2,3,4,5,6,7,8]);
    assert.deepEqual(readSlothBookCoverage(staged,['chat']),readSlothBookCoverage(original,['chat']));
    assert.equal(staged.entries[0].disable,true);assert.equal(staged.entries[2].disable,true);
    for(const uid of [1,3,4,5])assert.equal(staged.entries[uid].disable,false);
    assert.throws(()=>stageWorkshopBatch(original,[...approved,{uids:[999],parts:[part('Bad'),part('Bad2')],split:true}],item=>item.uids,apply));
    assert.deepEqual(original,snapshot);
});
test('all three runtime entry points share batch review before exactly one verified commit',()=>{
    const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    for(const [start,end] of [
        ['export async function runSlothSceneCompression(','const workshopText='],
        ['export async function runNexusSceneMerge(','async function chooseWorkshopSplitCandidates('],
        ['export async function runNexusSceneSplit(','import { slothToastr as toastr }'],
    ]){
        const block=runtime.slice(runtime.indexOf(start),runtime.indexOf(end,runtime.indexOf(start)+1));
        assert.match(block,/runWorkshopDraftBatch/);
        assert.match(block,/await reviewWorkshopBatch/);
        assert.ok(block.indexOf('await reviewWorkshopBatch')<block.indexOf('await commitWorkshopBooks'));
        assert.equal([...block.matchAll(/await commitWorkshopBooks\(/g)].length,1);
    }
    for(const lang of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const data=JSON.parse(readFileSync(new URL('./locales/'+lang+'.json',import.meta.url),'utf8'));
        for(const key of new Set([...runtime.matchAll(/workshopText\('(Batch\w+)'/g)].map(m=>m[1])))
            assert.ok(data['STMemoryBooks_Workshop_'+key]?.trim(),lang+':'+key);
    }
});
