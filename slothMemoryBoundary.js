// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

const validRange=(pair,length)=>Array.isArray(pair)&&pair.length===2&&
    pair.every(Number.isSafeInteger)&&pair[0]>=0&&pair[1]>=pair[0]&&pair[1]<length;

// A boundary is only evidence of a contiguous collected prefix, never a
// highest-ID checkpoint or a manually chosen future collection start.
export function resolveSlothMemoryBoundary({chatLength,chatKey,roles,receipt,reviewedRanges=[]}){
    if(!Number.isSafeInteger(chatLength)||chatLength<=0||!chatKey||!roles?.nexus||
        !roles?.memory||roles.nexus===roles.memory)return null;
    const matching=receipt?.chatKey===chatKey&&receipt.books?.nexus===roles.nexus&&
        receipt.books?.memory===roles.memory;
    const saved=matching&&Array.isArray(receipt.savedRanges)?receipt.savedRanges:[];
    const ranges=[...saved,...(Array.isArray(reviewedRanges)?reviewedRanges:[])]
        .filter(pair=>validRange(pair,chatLength)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    if(!ranges.length)return null;
    let next=0;
    for(const [start,end] of ranges){
        if(start>next)break;
        if(end>=next)next=end+1;
    }
    return {id:Math.min(next,chatLength-1),after:next===chatLength};
}

// Fingerprint reviewed legacy ranges once per receipt/loaded chat, not once
// per reply. The existing message-change events invalidate affected ranges.
export function createSlothBoundaryResolver(fingerprint){
    let cache=null;
    return {
        invalidate(messageId){
            if(!cache)return false;
            if(Number.isSafeInteger(messageId)&&!cache.ranges.some(([start,end])=>messageId>=start&&messageId<=end))return false;
            cache=null;
            return true;
        },
        resolve({chat,chatKey,roles,markers}){
            const reviewed=markers?.slothLegacyCoverage?.[JSON.stringify([roles?.nexus,roles?.memory])];
            let reviewedRanges=[];
            if(reviewed?.chatKey===chatKey&&reviewed.version===1&&Array.isArray(reviewed.ranges)){
                if(cache?.record!==reviewed||cache?.chat!==chat||cache?.chatKey!==chatKey){
                    const ranges=reviewed.ranges.filter(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isSafeInteger)&&pair[0]>=0&&pair[1]>=pair[0]);
                    let valid=false;
                    try{
                        valid=ranges.length>0&&ranges.length===reviewed.ranges.length&&
                            ranges.every(pair=>validRange(pair,chat.length))&&
                            fingerprint(chat,ranges)===reviewed.fingerprint;
                    }catch{/* Changed or unavailable reviewed text is not coverage. */}
                    cache={record:reviewed,chat,chatKey,ranges,valid};
                }
                if(cache.valid)reviewedRanges=cache.ranges;
            }else cache=null;
            return resolveSlothMemoryBoundary({chatLength:chat.length,chatKey,roles,receipt:markers?.slothCollection,reviewedRanges});
        },
    };
}
