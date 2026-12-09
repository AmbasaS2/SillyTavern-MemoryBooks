// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import { slothSourceRanges } from './nexusCollectionPolicy.js';

const preflightBlocked = error => error?.code === 'STMB_SLOTH_INPUT_BUDGET' && error?.slothCollectionPhase === 'Single collection';
const fitsNothing = ({budget}={}) => budget && budget.output + budget.reserve >= (budget.limit ?? (62000 + budget.reserve));
function smaller(count,error) {
    const b=error?.budget;
    const fraction=b?.input>0 ? (b.limit ? b.limit-b.output-b.reserve : 62000-b.output)/b.input : 0.5;
    return Math.max(1,Math.min(count-1,Math.floor(count*Math.min(.8,Math.max(.1,fraction*.85)))));
}
const coveredIds = scenes => {
    const covered = new Set();
    for (const scene of scenes) for (const [a,b] of scene.collectedRanges ?? scene.segments)
        for (const id of scene.messageIds) if (id>=a && id<=b) covered.add(id);
    return covered;
};

/**
 * Only a pre-dispatch capacity rejection permits splitting, never a paid-response failure.
 * Each successful window stages its own Nexus changes against the preceding in-memory draft.
 * No caller-visible writes occur here; the ordinary approval/commit still owns all persistence.
 */
export async function collectWithAdaptiveSource({messages,initial,partialSource,run,advance,initialState,signal,
    verifyOrigin=()=>{},onBatch=()=>{}}) {
    const check=()=>{signal?.throwIfAborted();verifyOrigin();};
    check();
    let rejection;
    try {
        return await run(messages,initialState,{initial,partialSource,splitContinuation:false});
    } catch (error) {
        if (!preflightBlocked(error)||messages.length<2||fitsNothing(error)) throw error;
        rejection=error;
    }
    check();
    let cursor=0,take=smaller(messages.length,rejection),state=initialState,carry=[],rounds=0;
    const scenes=[],changesByUid=new Map();
    let inputTokens=0,inputTokensExact=true,reviewFailed=false,skippedScenes=0,skippedNexusEdits=0,sceneProposed=0,nexusProposed=0;
    const sourceIds=messages.map(m=>m.id);
    while(cursor<messages.length) {
        check();
        take=Math.min(take,messages.length-cursor);
        const fresh=messages.slice(cursor,cursor+take),window=[...carry,...fresh];
        const last=cursor+take===messages.length;
        onBatch({start:window[0].id,end:window.at(-1).id,done:cursor,total:messages.length});
        let result;
        try {
            result=await run(window,state,{initial:initial&&rounds===0,partialSource:partialSource||!last,
                splitContinuation:rounds>0});
        } catch(error) {
            if (!preflightBlocked(error)||take===1||fitsNothing(error)) throw error;
            take=smaller(take,error);
            continue;
        }
        check();
        // Carry forward explicitly open incidents, plus earlier open source not yet covered.
        // Ordinary omitted source remains pending and is never falsely marked collected.
        const covered=coveredIds(result.scenes);
        const open=new Set((result.plan?.deferred??[]).flatMap(event=>event.messageIds??[]));
        const priorCarry=new Set(carry.map(m=>m.id));
        const nextCarry=window.filter(m=>open.has(m.id)||(priorCarry.has(m.id)&&!covered.has(m.id)));
        const staged=advance(state,result);
        state=staged.state;
        for(const change of staged.changes) {
            const previous=changesByUid.get(change.uid);
            changesByUid.set(change.uid,previous?{...change,action:previous.action,before:previous.before}:change);
        }
        scenes.push(...result.scenes);
        carry=nextCarry;
        inputTokens=inputTokens===null||!Number.isFinite(result.inputTokens)?null:inputTokens+result.inputTokens;
        inputTokensExact&&=result.inputTokensExact===true;
        reviewFailed||=result.reviewFailed===true;
        skippedScenes+=result.skippedScenes??0;
        skippedNexusEdits+=result.skippedNexusEdits??0;
        sceneProposed+=result.collectionProposals?.scenes??result.scenes.length;
        nexusProposed+=result.collectionProposals?.nexusEdits??result.edits.length;
        cursor+=take;rounds++;
    }
    check();
    // A carried open message is not consumed until a later completed incident covers it.
    const covered=coveredIds(scenes);
    for(const m of carry)covered.delete(m.id);
    for(const scene of scenes)scene.collectedRanges=slothSourceRanges(scene.messageIds.filter(id=>
        covered.has(id)&&(scene.collectedRanges??scene.segments).some(([a,b])=>a<=id&&id<=b)));
    scenes.sort((a,b)=>a.end-b.end||a.start-b.start);
    const changes=[...changesByUid.values()].filter(c=>c.action==='create'||c.before!==c.after);
    return {scenes,edits:changes,preparedNexus:{staged:state.nexus,changes},pendingRanges:slothSourceRanges(sourceIds.filter(id=>!covered.has(id))),
        skippedScenes,skippedNexusEdits,reviewFailed,inputTokens,inputTokensExact:inputTokens!==null&&inputTokensExact,
        collectionProposals:{scenes:sceneProposed,nexusEdits:nexusProposed},splitBatches:rounds};
}
