// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { isCompletedSceneEntry } from './nexusSceneRotation.js';
import { slothBookSourceEntries } from './slothWorkshopCoverage.js';
import { getSlothSourceConflict } from './slothSourceIntegrity.js';

const EMPTY_RANGES=Object.freeze([]);
const validRange=(pair,length)=>Array.isArray(pair)&&pair.length===2&&
    pair.every(Number.isSafeInteger)&&pair[0]>=0&&pair[1]>=pair[0]&&pair[1]<length;

// Read the exact same coverage contract for the collector and boundary.
export function readSlothBookCoverage(memoryBook, chatIds) {
    const ids=new Set((chatIds||[]).map(value=>String(value||'')).filter(Boolean));
    const ranges=[];
    for(const [,entry] of slothBookSourceEntries(memoryBook)){
        if(!ids.has(String(entry?.STMB_chatId||'')))continue;
        const legacy=entry.stmemorybooks===true&&(isCompletedSceneEntry(entry)||entry.STMB_slothRetconRemoved===true||entry.STMB_slothWorkshopReplaced===true)&&
            Number.isSafeInteger(entry.STMB_start)&&Number.isSafeInteger(entry.STMB_end)?
            [[entry.STMB_start,entry.STMB_end]]:[];
        const coverage=Object.hasOwn(entry,'STMB_collectedRanges')?entry.STMB_collectedRanges:
            entry.STMB_sourceRanges??legacy;
        if(Array.isArray(coverage))for(const pair of coverage)ranges.push(pair);
    }
    return ranges;
}

export function mergeSlothCoverageRanges({chatLength,chatKey,roles,receipt,reviewedRanges=[],bookRanges=[]}){
    const matching=!!receipt&&receipt.chatKey===chatKey&&receipt.books?.nexus===roles?.nexus&&
        receipt.books?.memory===roles?.memory;
    const saved=matching&&Array.isArray(receipt.savedRanges)?receipt.savedRanges:[];
    const ranges=[...saved,...reviewedRanges,...bookRanges].filter(pair=>validRange(pair,chatLength))
        .sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const merged=[];
    for(const pair of ranges){
        const last=merged.at(-1);
        if(last&&pair[0]<=last[1]+1)last[1]=Math.max(last[1],pair[1]);
        else merged.push([...pair]);
    }
    return merged;
}

// Completed coverage and unresolved source are independent: the same turn can
// support both. Keep the receipt truthful, but reconsider a shared open turn
// until a later accepted completed Scene resolves it.
export function slothReceiptOpenRanges(receipt,chatLength){
    return mergeSlothCoverageRanges({chatLength,bookRanges:Array.isArray(receipt?.openRanges)?receipt.openRanges:[]});
}
export function nextSlothReceiptOpenRanges(prior,completed,open,chatLength){
    const before=slothReceiptOpenRanges(prior,chatLength);
    const accepted=mergeSlothCoverageRanges({chatLength,bookRanges:completed});
    const remaining=[];
    for(const [start,end] of before){
        let cursor=start;
        for(const [a,b] of accepted){
            if(b<cursor)continue;
            if(a>end)break;
            if(a>cursor)remaining.push([cursor,Math.min(end,a-1)]);
            cursor=Math.max(cursor,b+1);
            if(cursor>end)break;
        }
        if(cursor<=end)remaining.push([cursor,end]);
    }
    return mergeSlothCoverageRanges({chatLength,bookRanges:[...remaining,...open]});
}

// Display only. A stale receipt is history, never permission to collect or
// hide. Keep the original numbers even if the last turn has been deleted.
export function slothConflictRanges({chatKey,roles,markers,chat,bookRanges=[]}){
    const conflict=getSlothSourceConflict(markers,chatKey);
    if(!conflict||conflict.books?.nexus!==roles.nexus||conflict.books?.memory!==roles.memory)return null;
    const reviewed=markers.slothLegacyCoverage?.[JSON.stringify([roles.nexus,roles.memory])];
    const reviewedRanges=reviewed?.chatKey===chatKey&&Array.isArray(reviewed.ranges)?reviewed.ranges:EMPTY_RANGES;
    const ranges=mergeSlothCoverageRanges({chatLength:Number.MAX_SAFE_INTEGER,chatKey,roles,receipt:markers.slothCollection,reviewedRanges,bookRanges});
    const confirmed=[],review=[];
    const from=Math.min(conflict.from,chat.length);
    for(const [a,b] of ranges){
        if(a<from)confirmed.push([a,Math.min(b,from-1)]);
        if(b>=from)review.push([Math.max(a,from),b]);
    }
    return {confirmed,review,from:conflict.from};
}

// The visible divider always starts at 0 and represents real evidence.
// An explicit command checkpoint can query from a verified manual start.
export function resolveSlothMemoryBoundary({chatLength,chatKey,roles,receipt,reviewedRanges=[],bookRanges=[],startAt=0}){
    if(!Number.isSafeInteger(chatLength)||chatLength<=0||!Number.isSafeInteger(startAt)||startAt<0||startAt>chatLength||!chatKey||!roles?.nexus||
        !roles?.memory||roles.nexus===roles.memory)return null;
    const ranges=mergeSlothCoverageRanges({chatLength,chatKey,roles,receipt,
        reviewedRanges:Array.isArray(reviewedRanges)?reviewedRanges:[],bookRanges});
    return boundaryFromCoverage(ranges,chatLength,startAt);
}

function boundaryFromCoverage(ranges,chatLength,startAt){
    if(!ranges.length||!Number.isSafeInteger(startAt)||startAt<0||startAt>chatLength||chatLength<=0)return null;
    let next=startAt;
    for(const [start,end] of ranges){
        if(start>next)break;
        if(end>=next)next=end+1;
    }
    return {id:Math.min(next,chatLength-1),after:next===chatLength};
}

// Fingerprint reviewed legacy ranges once per receipt/loaded chat, not once
// per reply. The existing message-change events invalidate affected ranges.
export function createSlothBoundaryResolver(fingerprint){
    let cache=null,bookCache=null,mergedCache=null;
    const resolver = {
        invalidateBook(name){
            if(!bookCache||bookCache.name!==name)return false;
            bookCache=null;mergedCache=null;
            return true;
        },
        invalidate(messageId){
            if(!cache)return false;
            if(Number.isSafeInteger(messageId)&&!cache.ranges.some(([start,end])=>messageId>=start&&messageId<=end))return false;
            cache=null;mergedCache=null;
            return true;
        },
        coverage({chat,chatKey,roles,markers,memoryBook=null,chatIds=[]}){
            if(!chatKey||!roles?.nexus||!roles?.memory||roles.nexus===roles.memory||getSlothSourceConflict(markers,chatKey))return null;
            let bookRanges=EMPTY_RANGES;
            if(memoryBook){
                const identity=JSON.stringify([chatKey,roles.memory,chatIds]);
                if(bookCache?.book!==memoryBook||bookCache.identity!==identity){
                    bookCache={book:memoryBook,identity,name:roles.memory,ranges:readSlothBookCoverage(memoryBook,chatIds)};
                }
                bookRanges=bookCache.ranges;
            }else bookCache=null;
            const reviewed=markers?.slothLegacyCoverage?.[JSON.stringify([roles?.nexus,roles?.memory])];
            let reviewedRanges=EMPTY_RANGES;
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
            const receipt=markers?.slothCollection;
            const roleKey=JSON.stringify([chatKey,roles.nexus,roles.memory]);
            if(!mergedCache||mergedCache.roleKey!==roleKey||mergedCache.receipt!==receipt||
                mergedCache.reviewedRanges!==reviewedRanges||mergedCache.bookRanges!==bookRanges||mergedCache.length!==chat.length){
                mergedCache={roleKey,receipt,reviewedRanges,bookRanges,length:chat.length,
                    ranges:mergeSlothCoverageRanges({chatLength:chat.length,chatKey,roles,receipt,reviewedRanges,bookRanges})};
            }
            return mergedCache.ranges;
        },
        resolve(args){
            const ranges=resolver.coverage(args);
            return ranges?boundaryFromCoverage(ranges,args.chat.length,args.startAt??0):null;
        },
    };
    return resolver;
}

// Use the same eligibility predicate and covered ranges for the count and its
// endpoints. No source copies, tokenizer, network call, or DOM read are needed.
export function summarizeSlothUncollectedMessages(messages, ranges, start = 0) {
    let count = 0, first = null, last = null, index = 0;
    for(let id=Math.max(0,start);id<messages.length;id++){
        while(index<ranges.length&&ranges[index][1]<id)index++;
        const range=ranges[index];
        if(range&&id>=range[0]){id=range[1];continue;}
        const entry=messages[id];
        if (entry && !entry.is_system && typeof entry.mes === 'string' && entry.mes.trim()) {
            count++;
            first ??= id;
            last = id;
        }
    }
    return {count,first,last};
}

export function countSlothUncollectedMessages(messages,ranges,start=0){
    return summarizeSlothUncollectedMessages(messages,ranges,start).count;
}

