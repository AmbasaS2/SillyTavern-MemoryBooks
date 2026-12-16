// SPDX-License-Identifier: AGPL-3.0-only
// Retired Workshop source metadata belongs to the book, not an injectable
// entry. Keep exact origin and range fields; never invent a new source span.
export const WORKSHOP_COVERAGE_KEY='stmbWorkshopCoverage';
const own=(o,k)=>Object.hasOwn(o,k);
const fields=['STMB_start','STMB_end','STMB_sourceRanges','STMB_collectedRanges','STMB_discontiguous',
    'STMB_slothInvalidSource','STMB_slothSourceRebase','stmemorybooks','STMB_chatId','STMB_slothWorkshopReplaced'];
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value);
const validPair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)&&p[0]>=0&&p[0]<=p[1];
export function workshopCoverageRecords(book){
    const ledger=book?.extensions?.[WORKSHOP_COVERAGE_KEY];
    if(ledger==null)return [];
    if(ledger.version!==1||!Array.isArray(ledger.records)||ledger.records.some(r=>!plain(r)||
        typeof r.STMB_chatId!=='string'||!r.STMB_chatId||!Number.isSafeInteger(r.uid)||r.uid<0))
        throw Error('Invalid Workshop coverage records.');
    return ledger.records;
}
// Keys are a distinct namespace and append-only indices, independent of reused
// World Info UIDs. Source-integrity proofs can address both kinds of record.
export function slothBookSourceEntries(book){
    return [...Object.entries(book?.entries||{}),...workshopCoverageRecords(book).map((r,i)=>['workshop-coverage:'+i,r])];
}
export function retainWorkshopSource(book,entry){
    // No source identity/ranges means the record never contributed coverage.
    if(entry.STMB_chatId==null||entry.STMB_chatId==='')return;
    if(!['STMB_start','STMB_end','STMB_sourceRanges','STMB_collectedRanges','STMB_slothInvalidSource'].some(k=>own(entry,k)))return;
    // Preserve existing legacy bounds as bounds, not verified ranges.
    for(const k of ['STMB_sourceRanges','STMB_collectedRanges']){
        if(own(entry,k)&&(!Array.isArray(entry[k])||entry[k].some(r=>!validPair(r))))
            throw Error('Invalid original source ranges. Repair them before removing this archive.');
    }
    if(!Number.isSafeInteger(entry.uid)||entry.uid<0)throw Error('Invalid original source UID.');
    const record={uid:entry.uid,...Object.fromEntries(fields.filter(k=>own(entry,k)).map(k=>[k,structuredClone(entry[k])]))};
    record.STMB_chatId=String(entry.STMB_chatId);
    record.STMB_slothWorkshopReplaced=true;
    const existing=workshopCoverageRecords(book);
    if(book.extensions!=null&&!plain(book.extensions))throw Error('Invalid lorebook extensions.');
    book.extensions={...book.extensions,[WORKSHOP_COVERAGE_KEY]:{version:1,records:[...existing,record]}};
}
