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
// Replans can revisit exactly the same source ranges. Only reuse successful
// counts for a known, unchanged tokenizer; never retain joined prompt strings.
function createSourceWindowCounter(countSourceTokens,getSourceTokenContext){
    const retained=new Map();
    let context;
    const readContext=()=>{
        try{return getSourceTokenContext?.()??null;}catch{return null;}
    };
    return async (rows,a,b,signal)=>{
        const current=readContext();
        if(current!==context){retained.clear();context=current;}
        const range=rows.slice(a,b);
        const parts=range.map(m=>String(m.mes??''));
        const key=current===null?null:JSON.stringify(range.map(m=>m.id));
        const prior=key===null?null:retained.get(key);
        signal?.throwIfAborted();
        if(prior&&prior.parts.length===parts.length&&prior.parts.every((part,i)=>part===parts[i]))
            return prior.value;
        const text=parts.join('\n');
        let measured;
        try{measured=await countSourceTokens?.(text);}catch{}
        signal?.throwIfAborted();
        if(Number.isFinite(measured)&&measured>0){
            if(key!==null&&readContext()===current){
                if(retained.size>=128&&!retained.has(key))retained.delete(retained.keys().next().value);
                retained.set(key,{parts,value:measured});
            }
            return measured;
        }
        return estimateSourceTokens(text);
    };
}
// Plan only when collection starts or carried source/capacity changes the remainder.
async function planSourceWindows(messages,start,carry,limit,countWindow,signal) {
    const rows=[...carry,...messages.slice(start)], length=rows.length;
    if(length<=carry.length)return [];
    const cap=Math.min(limit,SLOTH_SOURCE_WINDOW_MESSAGES);
    const firstCap=Math.min(SLOTH_SOURCE_WINDOW_MESSAGES,cap+carry.length);
    const firstMin=carry.length+1;
    if(firstMin>firstCap)return [];
    const cache=new Map();
    const count=async (a,b)=>{
        const key=a+':'+b;
        if(cache.has(key))return cache.get(key);
        const value=await countWindow(rows,a,b,signal);
        cache.set(key,value);
        return value;
    };
    const fits=async(a,b)=>b-a===1||await count(a,b)<=SLOTH_SOURCE_WINDOW_TOKENS;
    // Find a largest intact prefix/suffix with the existing raw-source ceiling.
    // Oversized single messages retain the existing indivisible-message behavior.
    const fit=async(anchor,max,reverse=false)=>{
        if(!max)return 0;
        const valid=take=>reverse?fits(anchor-take,anchor):fits(anchor,anchor+take);
        if(await valid(max))return max;
        let low=1,high=max-1;
        while(low<high){
            const mid=Math.ceil((low+high)/2);
            if(await valid(mid))low=mid;else high=mid-1;
        }
        return low;
    };
    const toTakes=windows=>windows.map(([a,b],i)=>b-a-(i===0?carry.length:0));
    // Message-balanced fast path. This uses one count per normal window and
    // never tokenizes the entire multi-window transcript in one request.
    const minimum=1+Math.ceil(Math.max(0,length-firstCap)/cap);
    let feasible=[],at=0,valid=true;
    for(let left=minimum;left>0;left--){
        const min=Math.max(at===0?firstMin:1,length-at-(left-1)*cap);
        const max=Math.min(at===0?firstCap:cap,length-at-(left-1));
        const take=Math.max(min,Math.min(max,Math.ceil((length-at)/left)));
        const end=at+take;
        if(take<min||take>max||!await fits(at,end)){valid=false;break;}
        feasible.push([at,end]);at=end;
    }
    // If tokens require more windows, largest feasible prefixes establish
    // the request count and a safe fallback partition before balancing.
    if(!valid){
        feasible=[];at=0;
        while(at<length){
            const take=await fit(at,Math.min(at===0?firstCap:cap,length-at));
            if(at===0&&take<firstMin)return [];
            feasible.push([at,at+take]);at+=take;
        }
    }
    if(feasible.length<=1)return toTakes(feasible);
    const tokens=[];
    for(const [a,b] of feasible)tokens.push(await count(a,b));
    const loads=feasible.map(([a,b],i)=>Math.max((b-a)/SLOTH_SOURCE_WINDOW_MESSAGES,tokens[i]/SLOTH_SOURCE_WINDOW_TOKENS));
    const average=loads.reduce((a,b)=>a+b,0)/loads.length;
    if(Math.max(...loads)-Math.min(...loads)<=Math.max(1/SLOTH_SOURCE_WINDOW_MESSAGES,average*.1)+1e-9)
        return toTakes(feasible);
    // Reverse greedy bounds tell us how early a cut may be moved while still
    // leaving enough capacity for the remaining number of windows.
    const suffixStarts=[length];
    for(let n=1;n<feasible.length;n++){
        const end=suffixStarts[n-1];
        suffixStarts.push(end-await fit(end,Math.min(cap,end),true));
    }
    let remainingTokens=tokens.reduce((a,b)=>a+b,0);
    const balanced=[];at=0;
    for(let left=feasible.length;left>0;left--){
        if(left===1){
            if(length-at>cap||!await fits(at,length))return toTakes(feasible);
            balanced.push([at,length]);break;
        }
        const max=await fit(at,Math.min(at===0?firstCap:cap,length-at-left+1));
        const low=Math.max(at+(at===0?firstMin:1),suffixStarts[left-1]),high=at+max;
        if(low>high)return toTakes(feasible);
        const pressure=async end=>{
            const t=await count(at,end);
            return {
                here:Math.max((end-at)/SLOTH_SOURCE_WINDOW_MESSAGES,t/SLOTH_SOURCE_WINDOW_TOKENS),
                later:Math.max((length-end)/(left-1)/SLOTH_SOURCE_WINDOW_MESSAGES,
                    Math.max(0,remainingTokens-t)/(left-1)/SLOTH_SOURCE_WINDOW_TOKENS),
                t,
            };
        };
        let lo=low,hi=high;
        while(lo<hi){
            const mid=Math.floor((lo+hi)/2),p=await pressure(mid);
            if(p.here<p.later)lo=mid+1;else hi=mid;
        }
        let cut=lo,p=await pressure(cut);
        if(cut>low){
            const prev=await pressure(cut-1);
            if(Math.max(prev.here,prev.later)+1e-9<Math.max(p.here,p.later)){cut--;p=prev;}
        }
        if(!await fits(at,cut))return toTakes(feasible);
        balanced.push([at,cut]);at=cut;remainingTokens=Math.max(0,remainingTokens-p.t);
    }
    return toTakes(balanced);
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
    // ST's non-streaming ChatCompletionService forwards the provider message
    // but drops status and error.code. Require explicit overflow wording here.
    if(status===null)return knownCode||/context[_ -](?:length|window)[_ -]exceeded|max(?:imum)? context length (?:is |of )?\d+ tokens|too many input tokens|input_too_long/iu.test(detail.join(' '));
    return knownCode||(/context[_ -]length[_ -]exceeded|maximum context length|context window (?:limit|exceeded|is too small)|prompt (?:is )?too long|input (?:token count |length )?exceeds[^.]*limit|too many input tokens|(?:input|prompt) tokens[^.]*exceed[^.]*context/iu.test(detail.join(' ')));
}
export const slothCapacityRejected=(error,phase)=>error?.slothCollectionPhase===phase&&
    error.code==='STMB_SLOTH_INPUT_BUDGET';
const preflightBlocked = error => slothCapacityRejected(error,'Single collection');
const fitsNothing = ({code,budget}={}) => code==='STMB_SLOTH_INPUT_BUDGET'&&budget?.limit && budget.output >= budget.limit;
function smaller(count,error) {
    const b=error?.budget;
    const fraction=b?.input>0&&b.limit ? (b.limit-b.output-b.reserve)/b.input : 0.5;
    return Math.max(1,Math.min(count-1,Math.floor(count*Math.min(.8,Math.max(.1,fraction*.85)))));
}
const coveredIds = scenes => {
    const covered = new Set();
    for (const scene of scenes) for (const [a,b] of scene.collectedRanges ?? scene.segments)
        for (const id of scene.messageIds) if (id>=a && id<=b) covered.add(id);
    return covered;
};

/**
 * Only a local preflight block permits smaller windows. A provider rejection
 * has already crossed the dispatch boundary and must reach the user.
 * Each successful window stages its own Nexus changes against the preceding in-memory draft.
 * No caller-visible writes occur here; the ordinary approval/commit still owns all persistence.
 */
export async function collectWithAdaptiveSource({messages,initial,partialSource,run,advance,initialState,signal,
    verifyOrigin=()=>{},onBatch=()=>{},countSourceTokens,getSourceTokenContext}) {
    const check=()=>{signal?.throwIfAborted();verifyOrigin();};
    check();
    let rejection;
    const countWindow=createSourceWindowCounter(countSourceTokens,getSourceTokenContext);
    let plan=await planSourceWindows(messages,0,[],SLOTH_SOURCE_WINDOW_MESSAGES,countWindow,signal);
    if(!messages.length||(plan.length===1&&plan[0]===messages.length)){
        try {
            check();
            return await run(messages,initialState,{initial,partialSource,splitContinuation:false});
        } catch (error) {
            if (!preflightBlocked(error)||messages.length<2||fitsNothing(error)) throw error;
            rejection=error;
            plan=[];
        }
    }
    check();
    let cursor=0,limit=rejection?smaller(messages.length,rejection):SLOTH_SOURCE_WINDOW_MESSAGES,state=initialState,carry=[],rounds=0;
    const scenes=[],held=[],changesByUid=new Map(),unclassified=new Set(),parkedOpen=new Set();
    let inputTokens=0,inputTokensExact=true,reviewFailed=false,skippedScenes=0,skippedNexusEdits=0,sceneProposed=0,nexusProposed=0;
    const sourceIds=messages.map(m=>m.id);
    while(cursor<messages.length) {
        check();
        // Carried open messages count towards the same per-request ceiling.
        // If they fill it, retain them as pending rather than forcing completion.
        if(carry.length>=SLOTH_SOURCE_WINDOW_MESSAGES){
            for(const m of carry)parkedOpen.add(m.id);
            carry=[];
            plan=[];
        }
        if(!plan.length)plan=await planSourceWindows(messages,cursor,carry,limit,countWindow,signal);
        const take=plan[0]??0;
        if(!take&&carry.length){
            // The carried incident does not fit with even one new message.
            // Leave it pending rather than forcing completion or losing source.
            for(const m of carry)parkedOpen.add(m.id);
            carry=[];
            plan=[];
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
            if(take>1){limit=smaller(take,error);plan=[];continue;}
            if(carry.length){
                // A long unresolved incident no longer fits; leave it pending.
                for(const m of carry)parkedOpen.add(m.id);
                carry=[];
                plan=[];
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
        if(staged.held)held.push(...staged.held);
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
        plan.shift();
        if(carry.length)plan=[];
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
    return {scenes,edits:changes,preparedNexus:{staged:state.nexus,changes,held},pendingRanges:slothSourceRanges(sourceIds.filter(id=>!covered.has(id))),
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
