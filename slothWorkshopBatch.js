// SPDX-License-Identifier: AGPL-3.0-only
// Stable list indices; source UIDs are never inferred from an edited title.
export function parseWorkshopSelection(text,count){
    if(!Number.isSafeInteger(count)||count<0)throw Error('Invalid list size.');
    const value=String(text).trim();
    if(!value)return [];
    const indices=new Set();
    for(const segment of value.split(/[,，\n]/u)){
        const match=segment.trim().match(/^(\d+)(?:\s*[-~–]\s*(\d+))?$/u);
        if(!match)throw Error('Invalid selection range.');
        const first=Number(match[1]),last=Number(match[2]??match[1]);
        if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<1||last<first||last>count)
            throw Error('Selection out of bounds.');
        for(let number=first;number<=last;number++)indices.add(number-1);
    }
    return [...indices].sort((a,b)=>a-b);
}
export function workshopSelectionOverlaps(rows,indices,keys){
    const used=new Set();
    for(const i of indices){
        if(!Number.isSafeInteger(i)||i<0||i>=rows.length)throw Error('Invalid selection index.');
        for(const key of keys(rows[i])){
            if(used.has(key))return true;
            used.add(key);
        }
    }
    return false;
}
export function selectAllWorkshopRows(rows,keys,limit=rows.length){
    const chosen=[],used=new Set();
    for(let i=0;i<rows.length&&chosen.length<limit;i++){
        const next=keys(rows[i]);
        if(next.some(key=>used.has(key)))continue;
        chosen.push(i);next.forEach(key=>used.add(key));
    }
    return chosen;
}
// One bounded existing model request per item, no retries or parallel paid calls.
// A provider failure is explicit; abort or stale origin always stops the whole run.
export async function collectWorkshopDrafts(rows,{generate,verify=()=>{},signal,onProgress=()=>{}}){
    const results=[];
    for(let i=0;i<rows.length;i++){
        signal?.throwIfAborted();verify();onProgress(i,rows.length);
        let draft,error;
        try{draft=await generate(rows[i]);}catch(cause){if(cause?.code==='STMB_WORKSHOP_CANCELLED')throw cause;error=cause;}
        signal?.throwIfAborted();verify();
        results.push({row:rows[i],draft,error,skipped:!error&&(!draft||Array.isArray(draft)&&!draft.length)});
    }
    return results;
}
// Stage only approved drafts against a single snapshot; commit remains the
// existing guarded Workshop transaction, not a series of partial writes.
export function stageWorkshopBatch(original,approved,keys,apply){
    if(!approved.length||workshopSelectionOverlaps(approved,approved.map((_,i)=>i),keys))
        throw Error('Empty or overlapping Workshop changes.');
    let staged=structuredClone(original);
    for(const item of approved)staged=apply(staged,item);
    return staged;
}
