// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import { cloneLorebookForBranch } from './branchLorebooks.js';
const names=roles=>[roles?.nexus,roles?.memory].filter(Boolean);
const file=value=>String(value||'').trim().replace(/\.jsonl$/i,'');
export function getSlothBranchParent(ref){
    if(ref?.type!=='character'||!ref.fileName)return '';
    const child=file(ref.fileName),parent=file(ref.mainChat);
    if(parent&&ref.slothUseLinkedParent===parent&&!ref.slothBranchPrepared)return '';
    if(parent&&parent!==child)return parent;
    return '';
}
export const isSlothBranchRef=ref=>!!getSlothBranchParent(ref);
export const canUseSlothLinkedBooks=ref=>isSlothBranchRef(ref)&&!ref.slothBranchPrepared;
export function slothBranchForbiddenBooks(settings,ref,key){
    return new Set([...Object.values(settings?.nexusCharacterRoles||{}).flatMap(names),
        ...Object.entries(settings?.nexusChatRoleOverrides||{}).filter(([k])=>k!==key).flatMap(([,v])=>names(v))]);
}
export function slothBranchPairBlocked(settings,ref,key,pair){
    if(!isSlothBranchRef(ref))return false;
    const raw=settings?.nexusChatRoleOverrides?.[key];
    const forbidden=slothBranchForbiddenBooks(settings,ref,key);
    return !raw||raw.branchPending===true||!pair?.nexus||!pair?.memory||pair.nexus===pair.memory||
        names(pair).some(name=>forbidden.has(name));
}
export function slothBranchSideStorageKey(ref,id){return JSON.stringify([ref.avatarUrl,ref.fileName,id]);}
export function makeSlothBranchBookGuard(settings,key){
    const own=settings?.nexusChatRoleOverrides?.[key];
    const owned=new Set(names(own)),foreign=new Set();
    for(const [binding,book] of Object.entries(settings?.moduleSettings?.slothSideChatBooks||{})){
        let owner='';
        try{const [avatar,chat]=JSON.parse(binding);owner='character:'+avatar+':'+chat;}catch{}
        (owner===key?owned:foreign).add(book);
    }
    return book=>!!book&&book!==':little-things:'&&(foreign.has(book)||
        /^Sloth (?:Nexus|Memory|Side) Branch [a-f0-9]{16}$/u.test(book)&&!owned.has(book));
}
export function isReservedSlothBranchBook(settings,key,book){
    return makeSlothBranchBookGuard(settings,key)(book);
}
export function slothBranchSideDestinationAllowed(settings,ref,key,book){
    if(isReservedSlothBranchBook(settings,key,book))return false;
    if(!isSlothBranchRef(ref))return true;
    const raw=settings?.nexusChatRoleOverrides?.[key];
    if(slothBranchPairBlocked(settings,ref,key,raw))return false;
    if(book===raw.nexus)return true;
    return Object.entries(settings?.moduleSettings?.slothSideChatBooks||{}).some(([k,v])=>{
        try{const t=JSON.parse(k);return t[0]===ref.avatarUrl&&t[1]===ref.fileName&&v===book;}catch{return false;}
    })&&!slothBranchForbiddenBooks(settings,ref,key).has(book)&&book!==raw.memory;
}
function visibleIdentity(message){
    const text=message?.mes??'';
    // SillyTavern fills in the first swipe when opening older messages.
    const swipes=Array.isArray(message?.swipes)&&message.swipes.length?message.swipes:[text];
    return [message?.name??'',text,!!message?.is_user,!!message?.is_system,
        message?.send_date??null,message?.swipe_id??0,swipes];
}
export function assertSlothBranchTip(parent,child){
    if(!Array.isArray(parent)||!Array.isArray(child)||parent.length!==child.length||
        parent.some((m,i)=>JSON.stringify(visibleIdentity(m))!==JSON.stringify(visibleIdentity(child[i]))))
        throw new Error('The branch is not an exact saved tip of its parent. Start with independent empty books instead.');
    return true;
}
const rangeValid=(r,length)=>Array.isArray(r)&&r.length===2&&r.every(Number.isSafeInteger)&&r[0]>=0&&r[0]<=r[1]&&r[1]<length;
const story=(ref,roles)=>JSON.stringify([ref.avatarUrl,roles.nexus,roles.memory]);
const historyKey=ref=>JSON.stringify(['character',ref.avatarUrl,ref.fileName]);
export function isParentSlothSideEntry(entry,parent,roles){
    if(!entry?.STMB_slothSideNote)return false;
    const h=entry.STMB_sidePromptHistory;
    return h?.storyKey?h.storyKey===story(parent,roles):h?.chatKey===historyKey(parent);
}
export function stageSlothBranchBook(book,{parent,child,parentRoles,childRoles,mappings,sourceName,kind,chatLength}){
    if(!book?.entries||typeof book.entries!=='object')throw new Error('Invalid branch source book.');
    const source=structuredClone(book);
    for(const [id,entry] of Object.entries(source.entries)){
        const side=isParentSlothSideEntry(entry,parent,parentRoles);
        if((kind==='side'||entry?.STMB_slothSideNote)&&!side){delete source.entries[id];continue;}
        if(entry?.STMB_chatId===parent.fileName){
            for(const r of [...(entry.STMB_sourceRanges||[]),...(entry.STMB_collectedRanges||[])])
                if(!rangeValid(r,chatLength))throw new Error('The parent contains memory ranges beyond the branch.');
            if(Number.isSafeInteger(entry.STMB_end)&&entry.STMB_end>=chatLength)
                throw new Error('The parent contains a memory beyond the branch.');
        }
    }
    const copy=cloneLorebookForBranch(source,{parentChatId:parent.fileName,branchChatId:child.fileName,copyNameBySource:mappings});
    for(const entry of Object.values(copy.entries)){
        if(!entry?.STMB_slothSideNote)continue;
        for(const field of ['STMB_sidePromptHistory','STMB_slothPreviousSideHistory']){
            const h=entry[field];if(!h)continue;
            if(h.storyKey===story(parent,parentRoles)||(!h.storyKey&&h.chatKey===historyKey(child)))h.storyKey=story(child,childRoles);
        }
        // A branch never receives the parent's rollback/regeneration handle.
        delete entry.STMB_sidePromptRegeneration;
    }
    copy.extensions={...(kind==='side'?{}:copy.extensions||{}),
        stmbSlothBranchCopy:{version:1,avatar:child.avatarUrl,branchChat:child.fileName,sourceName,kind}};
    delete copy.extensions.stmbNexusSetup;
    if(kind==='side'&&book.extensions?.stmbSlothSideBook?.avatar===parent.avatarUrl)
        copy.extensions.stmbSlothSideBook={version:1,avatar:child.avatarUrl,branchChat:child.fileName};
    return copy;
}
export function stageSlothBranchMarkers(current,parentMarkers,{parentKey,childKey,parentRoles,childRoles,chatLength,copy}){
    const next={...current};
    // A fresh branch must never discard a receipt actually created by this child.
    if(current?.slothCollection?.chatKey===childKey&&current?.slothBranchSetup?.chatKey!==childKey)
        throw new Error('This branch already has collection history. Resolve its bindings without resetting history.');
    for(const field of ['slothCollection','slothAutomatic','slothUndoPending','slothSourceConflict','slothCollectionDraft',
        'slothLegacyCoverage','slothManualBoundary','slothTrackerCheckpoints','highestMemoryProcessed','sceneStart','sceneEnd'])
        delete next[field];
    if(copy){
        const receipt=parentMarkers?.slothCollection;
        if(receipt){
            if(receipt.chatKey!==parentKey||receipt.books?.nexus!==parentRoles.nexus||receipt.books?.memory!==parentRoles.memory||
                !Array.isArray(receipt.savedRanges)||receipt.savedRanges.some(r=>!rangeValid(r,chatLength))||
                (receipt.sourceThrough!==undefined&&(!Number.isSafeInteger(receipt.sourceThrough)||receipt.sourceThrough>=chatLength)))
                throw new Error('The parent collection receipt cannot be verified.');
            next.slothCollection={...structuredClone(receipt),chatKey:childKey,books:childRoles};delete next.slothCollection.undoTransactionId;
        }
        const legacy=parentMarkers?.slothLegacyCoverage?.[JSON.stringify([parentRoles.nexus,parentRoles.memory])];
        if(legacy?.chatKey===parentKey&&Array.isArray(legacy.ranges)&&legacy.ranges.every(r=>rangeValid(r,chatLength)))
            next.slothLegacyCoverage={[JSON.stringify([childRoles.nexus,childRoles.memory])]:{...structuredClone(legacy),chatKey:childKey}};
        // Attempted-but-unsaved tracker state and undo handles are not portable.
    }
    next.slothBranchSetup={version:1,chatKey:childKey,books:childRoles,source:copy?'verified-tip':'empty'};
    return next;
}
export function sameSlothBranchSideOwner(book,ref){
    const marker=book?.extensions?.stmbSlothSideBook;
    return marker?.version===1&&marker.avatar===ref.avatarUrl&&
        (marker.branchChat||'')===(isSlothBranchRef(ref)?ref.fileName:'');
}
