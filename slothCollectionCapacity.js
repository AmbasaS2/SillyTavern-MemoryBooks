// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// A preflight estimate, not provider usage or a guarantee of admission.
const positive=value=>{
    if(typeof value!=='number'&&typeof value!=='string')return null;
    const n=Number(value);
    return Number.isSafeInteger(n)&&n>0?n:null;
};
export const isSlothGemma31=model=>/^(?:google\/)?gemma-4-31b-it$/iu.test(String(model||''));
// Model card: https://huggingface.co/google/gemma-4-31B-it
// 256K is the architecture maximum; a provider may advertise a smaller one.
const knownMaximum=model=>isSlothGemma31(model)?256000:null;
export function resolveSlothCapacity({model,catalog=[],catalogMatches=false,configuredLimit}={}){
    const ceilings=[];
    const known=knownMaximum(model);
    if(known)ceilings.push(known);
    if(catalogMatches&&Array.isArray(catalog)){
        for(const row of catalog){
            if(!model||row?.id!==model)continue;
            const property=Array.isArray(row.properties)?row.properties.find(p=>p?.property_id==='context_window'):null;
            for(const value of [row.context_length,row.max_model_len,row.context_window,row.max_context_length,row.info?.contextLength,property?.value]){
                const n=positive(value);if(n)ceilings.push(n);
            }
        }
    }
    if(ceilings.length)return {limit:Math.min(...ceilings),source:'model'};
    const configured=positive(configuredLimit);
    return {limit:configured,source:configured?'configured':'unknown'};
}
export function assessSlothCapacity({prompt,inputTokens,outputTokens,limit,matched=true}){
    const measured=positive(inputTokens);
    const input=measured??Math.max(1,new TextEncoder().encode(String(prompt||'')).length);
    const requested=positive(outputTokens);
    const output=requested??10000;
    const capacity=positive(limit);
    // Estimates and planning headroom cannot establish a context overflow.
    // Only a known input + requested output may stop dispatch.
    const blocked=!!capacity&&matched&&measured!==null&&measured+(requested??0)>capacity;
    const reserve=blocked?0:capacity?Math.max(2048,Math.ceil(capacity*.1)):2048;
    return {input,output,reserve,total:input+output+reserve,limit:capacity,blocked,
        estimated:measured===null?'bytes':matched?'tokenizer':'fallback'};
}
