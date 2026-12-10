// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import { slothSourceRanges } from './nexusCollectionPolicy.js';

// Bound source independently of the provider's context limit to protect recall quality.
export const SLOTH_SOURCE_WINDOW_MESSAGES=50;
export const SLOTH_SOURCE_WINDOW_TOKENS=60000;

// A token estimate only if the host tokenizer is unavailable. No byte ceiling.
function estimateSourceTokens(text) {
    let count=0;
    for(const char of text)count+=char.codePointAt(0)<128?.35:1.2;
    return Math.ceil(count);
}
async function boundedSourceTake(messages,start,maxTake,carry,countSourceTokens,signal) {
    if(!maxTake)return 0;
    const count=async take=>{
        const text=[...carry,...messages.slice(start,start+take)].map(m=>String(m.mes??'')).join('\n');
        let measured;
        try{measured=await countSourceTokens?.(text);}catch{}
        signal?.throwIfAborted();
        return Number.isFinite(measured)&&measured>0?measured:estimateSourceTokens(text);
    };
    // Count once for the normal window. Only search smaller message prefixes
    // if the candidate exceeds the raw-source budget.
    if(await count(maxTake)<=SLOTH_SOURCE_WINDOW_TOKENS)return maxTake;
    let low=0,high=maxTake-1;
    while(low<high){
        const mid=Math.ceil((low+high)/2);
        if(await count(mid)<=SLOTH_SOURCE_WINDOW_TOKENS)low=mid;
        else high=mid-1;
    }
    // A single indivisible message can only go intact; the existing actual
    // context preflight still applies. Never discard its tail or duplicate IDs.
    return low||(carry.length?0:1);
}
export function isSlothProviderContextRejection(error){
    // Only explicit rejection, never paid truncation, auth, rate limit or 5xx.
    let provider=false,status=null,knownCode=false,detail=[];
    for(let part=error,depth=0;part&&depth<6;part=part.cause,depth++){
        provider||=part.code==='STMB_PROVIDER_REQUEST_FAILED';
        if(Number.isInteger(part.status))status=part.status;
        if(/^(?:context_length_exceeded|context_window_exceeded|input_too_long|max_context_length_exceeded)$/iu.test(String(part.code||'')))knownCode=true;
        if(typeof part.providerBody==='string'){
            detail.push(part.providerBody);
            try{
                const data=JSON.parse(part.providerBody);
                if(/^(?:context_length_exceeded|context_window_exceeded|input_too_long|max_context_length_exceeded)$/iu.test(String(data?.error?.code??data?.code??'')))knownCode=true;
            }catch{}
        }
        detail.push(String(part.message||''));
    }
    if(!provider||status!==null&&![400,413,422].includes(status))return false;
    return knownCode||([400,413,422].includes(status)&&/context[_ -]length[_ -]exceeded|maximum context length|context window (?:limit|exceeded|is too small)|prompt (?:is )?too long|input (?:token count |length )?exceeds[^.]*limit|too many input tokens|(?:input|prompt) tokens[^.]*exceed[^.]*context/iu.test(detail.join(' ')));
}
export const slothCapacityRejected=(error,phase)=>error?.slothCollectionPhase===phase&&
    (error.code==='STMB_SLOTH_INPUT_BUDGET'||error.code==='STMB_SLOTH_PROVIDER_CONTEXT');
const preflightBlocked = error => slothCapacityRejected(error,'Single collection');
const fitsNothing = ({code,budget}={}) => code==='STMB_SLOTH_INPUT_BUDGET'&&budget && budget.output + budget.reserve >= (budget.limit ?? (62000 + budget.reserve));
function smaller(count,error) {
    const b=error?.budget;
    const fraction=error?.code==='STMB_SLOTH_PROVIDER_CONTEXT'?0.5:b?.input>0 ? (b.limit ? b.limit-b.output-b.reserve : 62000-b.output)/b.input : 0.5;
    return Math.max(1,Math.min(count-1,Math.floor(count*Math.min(.8,Math.max(.1,fraction*.85)))));
}
const coveredIds = scenes => {
    const covered = new Set();
    for (const scene of scenes) for (const [a,b] of scene.collectedRanges ?? scene.segments)
        for (const id of scene.messageIds) if (id>=a && id<=b) covered.add(id);
    return covered;
};

/**
 * Long source is partitioned before dispatch. A local capacity block or explicit
 * provider context rejection permits smaller windows; never replay paid responses.
 * Each successful window stages its own Nexus changes against the preceding in-memory draft.
 * No caller-visible writes occur here; the ordinary approval/commit still owns all persistence.
 */
export async function collectWithAdaptiveSource({messages,initial,partialSource,run,advance,initialState,signal,
    verifyOrigin=()=>{},onBatch=()=>{},countSourceTokens}) {
    const check=()=>{signal?.throwIfAborted();verifyOrigin();};
    check();
    let rejection;
    let firstTake=messages.length<=SLOTH_SOURCE_WINDOW_MESSAGES
        ? await boundedSourceTake(messages,0,messages.length,[],countSourceTokens,signal)
        : null;
    if(firstTake===messages.length){
        try {
            check();
            return await run(messages,initialState,{initial,partialSource,splitContinuation:false});
        } catch (error) {
            if (!preflightBlocked(error)||messages.length<2||fitsNothing(error)) throw error;
            rejection=error;
            firstTake=null;
        }
    }
    check();
    let cursor=0,limit=rejection?smaller(messages.length,rejection):SLOTH_SOURCE_WINDOW_MESSAGES,state=initialState,carry=[],rounds=0;
    const scenes=[],changesByUid=new Map(),unclassified=new Set(),parkedOpen=new Set();
    let inputTokens=0,inputTokensExact=true,reviewFailed=false,skippedScenes=0,skippedNexusEdits=0,sceneProposed=0,nexusProposed=0;
    const sourceIds=messages.map(m=>m.id);
    while(cursor<messages.length) {
        check();
        // Carried open messages count towards the same per-request ceiling.
        // If they fill it, retain them as pending rather than forcing completion.
        if(carry.length>=SLOTH_SOURCE_WINDOW_MESSAGES){
            for(const m of carry)parkedOpen.add(m.id);
            carry=[];
        }
        const maxTake=Math.min(limit,messages.length-cursor,SLOTH_SOURCE_WINDOW_MESSAGES-carry.length);
        const take=firstTake??await boundedSourceTake(messages,cursor,maxTake,carry,countSourceTokens,signal);
        firstTake=null;
        if(!take&&carry.length){
            // The carried incident does not fit with even one new message.
            // Leave it pending rather than forcing completion or losing source.
            for(const m of carry)parkedOpen.add(m.id);
            carry=[];
            limit=SLOTH_SOURCE_WINDOW_MESSAGES;
            continue;
        }
        const fresh=messages.slice(cursor,cursor+take),window=[...carry,...fresh];
        const last=cursor+take===messages.length;
        check();
        onBatch({start:window[0].id,end:window.at(-1).id,done:cursor,total:messages.length});
        let result;
        try {
            result=await run(window,state,{initial:initial&&rounds===0,partialSource:partialSource||!last,
                splitContinuation:rounds>0});
        } catch(error) {
            if (!preflightBlocked(error)||fitsNothing(error)) throw error;
            if(take>1){limit=smaller(take,error);continue;}
            if(carry.length){
                // A long unresolved incident no longer fits; leave it pending.
                for(const m of carry)parkedOpen.add(m.id);
                carry=[];
                limit=SLOTH_SOURCE_WINDOW_MESSAGES;
                continue;
            }
            throw error;
        }
        check();
        // Carry forward explicitly open incidents, plus earlier open source not yet covered.
        // Ordinary omitted source remains pending and is never falsely marked collected.
        const covered=coveredIds(result.scenes);
        const open=new Set((result.plan?.deferred??[]).flatMap(event=>event.messageIds??[]));
        const assigned=new Set([...covered,...open,...result.scenes.flatMap(scene=>scene.messageIds??[])]);
        for(const m of window){
            if(assigned.has(m.id))unclassified.delete(m.id);
            else unclassified.add(m.id);
        }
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
    for(const id of parkedOpen)covered.delete(id);
    for(const scene of scenes)scene.collectedRanges=slothSourceRanges(scene.messageIds.filter(id=>
        covered.has(id)&&(scene.collectedRanges??scene.segments).some(([a,b])=>a<=id&&id<=b)));
    scenes.sort((a,b)=>a.end-b.end||a.start-b.start);
    const changes=[...changesByUid.values()].filter(c=>c.action==='create'||c.before!==c.after);
    return {scenes,edits:changes,preparedNexus:{staged:state.nexus,changes},pendingRanges:slothSourceRanges(sourceIds.filter(id=>!covered.has(id))),
        unclassifiedRanges:slothSourceRanges(sourceIds.filter(id=>unclassified.has(id)&&!covered.has(id)&&!parkedOpen.has(id))),
        skippedScenes,skippedNexusEdits,reviewFailed,inputTokens,inputTokensExact:inputTokens!==null&&inputTokensExact,
        collectionProposals:{scenes:sceneProposed,nexusEdits:nexusProposed},splitBatches:rounds};
}

export async function reviewSlothDraftGroups(scenes,messages,ask,check=()=>{}){
    const review=async group=>{
        check();
        const ids=new Set(group.flatMap(scene=>scene.messageIds));
        const source=messages.filter(message=>ids.has(message.id));
        try{
            const response=await ask(group,source);
            check();
            const allowed=new Set(group.map(scene=>scene.id));
            if(!Array.isArray(response?.repairs)||response.repairs.some(row=>!allowed.has(row?.id)))throw Error('Summary review returned invalid repairs.');
            return response;
        }catch(error){
            check();
            if(!slothCapacityRejected(error,'Summary review')||group.length<2)throw error;
            const mid=Math.ceil(group.length/2);
            const left=await review(group.slice(0,mid));
            const right=await review(group.slice(mid));
            return {repairs:[...left.repairs,...right.repairs]};
        }
    };
    return review(scenes);
}
