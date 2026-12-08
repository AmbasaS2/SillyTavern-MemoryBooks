// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Deletion is different from an unlinked or temporarily unreadable book.
// Keep only identity/epoch evidence for unloaded chats, never memory contents.
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const book = value => typeof value === 'string' && value && value !== ':little-things:' ? value : '';
const pair = roles => [book(roles?.nexus), book(roles?.memory)].filter(Boolean);
const own = (object, key) => record(object) && Object.hasOwn(object, key) ? object[key] : undefined;
const put = (object, key, value) => Object.defineProperty(object, key, {value, enumerable:true, configurable:true, writable:true});
const characterScope = avatar => JSON.stringify(['character',avatar]);
const chatScope = key => JSON.stringify(['chat',key]);
const epoch = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
function tuple(key) {
    try { const parsed=JSON.parse(key); return Array.isArray(parsed)&&parsed.every(v=>typeof v==='string'&&v) ? parsed : []; }
    catch { return []; }
}
function validOverride(key,roles) {
    return roles?.version===1&&typeof roles.avatar==='string'&&roles.avatar&&key.startsWith('character:'+roles.avatar+':');
}
export function slothManagedDeletionNames(settings) {
    const names=new Set(), protectedNames=new Set();
    const add = name => { if(book(name)) names.add(name); };
    for(const roles of Object.values(settings?.nexusCharacterRoles||{})) pair(roles).forEach(add);
    for(const [key,roles] of Object.entries(settings?.nexusChatRoleOverrides||{})){
        if(!validOverride(key,roles))continue;
        pair(roles).forEach(roles.branchPending===true?name=>protectedNames.add(name):add);
    }
    for(const list of Object.values(settings?.nexusChatScopedWorlds||{})) if(Array.isArray(list))list.forEach(add);
    const params=settings?.moduleSettings;
    for(const field of ['slothSideBooks','slothSideChatBooks','slothSideEntries']){
        for(const [key,value] of Object.entries(params?.[field]||{})){
            const parts=tuple(key);
            if(parts.length!==(field==='slothSideBooks'?2:3))continue;
            const owner=parts.length===3?own(settings?.nexusChatRoleOverrides,'character:'+parts[0]+':'+parts[1]):null;
            const name=field==='slothSideEntries'?value?.book:value;
            if(owner?.branchPending===true){if(book(name))protectedNames.add(name);}
            else add(name);
        }
    }
    return [...names].filter(name=>!protectedNames.has(name));
}

// Only call with an authoritative, verified absence list (not load failures).
// Return a small settings patch; never modify other roles or any book file.
export function planSlothBookDeletion(settings, absentNames) {
    const managed=new Set(slothManagedDeletionNames(settings));
    const absent=new Set(absentNames.filter(name=>managed.has(name)));
    if(!absent.size)return null;
    const previous=record(settings.slothDeletionLedger)?settings.slothDeletionLedger:{};
    const serial=epoch(previous.serial)+1;
    if(!Number.isSafeInteger(serial))throw new Error('Invalid deleted lorebook generation.');
    const ledger={serial,books:{...previous.books},stories:{...previous.stories},sides:{...previous.sides}};
    const roles={...settings.nexusCharacterRoles}, overrides={...settings.nexusChatRoleOverrides};
    const scoped={...settings.nexusChatScopedWorlds};
    const params=settings.moduleSettings||{};
    const sideBooks={...params.slothSideBooks},sideChatBooks={...params.slothSideChatBooks},sideEntries={...params.slothSideEntries};
    const markStory=(scope,before,after)=>{
        const old=own(ledger.stories,scope)||{};
        put(ledger.stories,scope,{serial,
            full:!after.nexus&&!after.memory?serial:epoch(old.full),
            memory:absent.has(before.memory)?serial:epoch(old.memory)});
    };
    const clearRoles=before=>({...before,nexus:absent.has(before?.nexus)?'':before?.nexus||'',
        memory:absent.has(before?.memory)?'':before?.memory||''});
    for(const name of absent)put(ledger.books,name,serial);
    for(const [avatar,before] of Object.entries(roles)){
        if(!pair(before).some(name=>absent.has(name)))continue;
        const after=clearRoles(before);
        markStory(characterScope(avatar),before,after);
        if(after.nexus||after.memory)put(roles,avatar,after);
        else delete roles[avatar];
    }
    for(const [key,before] of Object.entries(overrides)){
        if(!validOverride(key,before)||before.branchPending===true||!pair(before).some(name=>absent.has(name)))continue;
        const after=clearRoles(before);
        markStory(chatScope(key),before,after);
        // Keep explicit chat isolation even when both roles vanish.
        // The first setup path may rebuild this exact empty override.
        after.slothDeletedPair=true;
        if(!after.nexus&&!after.memory){
            if(['verified-tip','empty','independent'].includes(before.branchSource)||
                pair(before).some(name=>/^Sloth (?:Nexus|Memory) Branch [a-f0-9]{16}$/u.test(name)))after.branchSource='empty';
        }
        put(overrides,key,after);
    }
    for(const [avatar,names] of Object.entries(scoped)){
        if(!Array.isArray(names)||!names.some(name=>absent.has(name)))continue;
        const next=names.filter(name=>!absent.has(name));
        if(next.length)put(scoped,avatar,next);else delete scoped[avatar];
    }
    for(const [store,entry] of [[sideBooks,false],[sideChatBooks,false],[sideEntries,true]]){
        for(const [key,value] of Object.entries(store)){
            const parts=tuple(key);
            if(parts.length!==(store===sideBooks?2:3)||!absent.has(entry?value?.book:value))continue;
            const owner=parts.length===3?own(overrides,'character:'+parts[0]+':'+parts[1]):null;
            if(owner?.branchPending===true)continue;
            // A stale entry selector does not imply its current destination was deleted.
            if(!entry)put(ledger.sides,key,serial);
            delete store[key];
        }
    }
    return {absent:[...absent],patch:{nexusCharacterRoles:roles,nexusChatRoleOverrides:overrides,
        nexusChatScopedWorlds:scoped,slothDeletionLedger:ledger,
        moduleSettings:{...params,slothSideBooks:sideBooks,slothSideChatBooks:sideChatBooks,slothSideEntries:sideEntries}}};
}

export function deletedRoleOverride(settings,ref,key) {
    const override=own(settings?.nexusChatRoleOverrides,key);
    return ref?.type==='character'&&key==='character:'+ref.avatarUrl+':'+ref.fileName&&
        validOverride(key,override)&&override.avatar===ref.avatarUrl&&override.branchPending!==true&&
        override.slothDeletedPair===true&&pair(override).length<2 ? override : null;
}

export function deletedPairOverride(settings,ref,key) {
    const override=deletedRoleOverride(settings,ref,key);
    return override&&!pair(override).length?override:null;
}

// Lazy reset for each affected loaded chat, including chats reopened after the
// same names have been reused. No rewriting every chat file in the background.
export function planSlothChatDeletionReset(settings,ref,key,markers,{independent=false,npcChatScope=false}={}) {
    const ledger=settings?.slothDeletionLedger;
    if(ref?.type!=='character'||!ref.avatarUrl||!ref.fileName||
        key!=='character:'+ref.avatarUrl+':'+ref.fileName||!record(ledger)||!record(markers))return null;
    const seen=epoch(markers.slothDeletionEpoch), latest=epoch(ledger.serial);
    if(latest<=seen)return null;
    const deleted=name=>epoch(own(ledger.books,name))>seen;
    const pairDeleted=roles=>pair(roles).some(deleted);
    const override=own(settings.nexusChatRoleOverrides,key);
    const explicit=validOverride(key,override)&&override.avatar===ref.avatarUrl;
    const current=explicit?override:own(settings.nexusCharacterRoles,ref.avatarUrl);
    const scope=own(ledger.stories,explicit?chatScope(key):characterScope(ref.avatarUrl));
    const scopeAffected=epoch(scope?.serial)>seen;
    const receipt=markers.slothCollection;
    const hasReceipt=!!(receipt?.books?.nexus&&receipt?.books?.memory);
    const staleFields=['slothCollection','slothAutomatic','slothSourceConflict','slothBranchSetup']
        .filter(field=>pairDeleted(markers[field]?.books));
    const resetReceipt=pairDeleted(receipt?.books)||!hasReceipt&&(scopeAffected||staleFields.length>0);
    const storyAffected=staleFields.length>0||scopeAffected&&resetReceipt;
    const next={...markers};
    for(const field of staleFields)delete next[field];
    if(storyAffected){
        // A missing member of the pair invalidates its old receipt/undo.
        // Surviving Memory entries themselves remain valid range evidence.
        if(resetReceipt){
            delete next.slothCollectionDraft;
            delete next.slothUndoPending;
            delete next.slothCollection;
            delete next.slothAutomatic;
            delete next.slothSourceConflict;
            if(epoch(scope?.full)>seen||epoch(scope?.memory)>seen||deleted(receipt?.books?.memory))
                delete next.slothManualBoundary;
        }
    }
    let legacyChanged=false;
    if(record(markers.slothLegacyCoverage)){
        const legacy={...markers.slothLegacyCoverage};
        for(const rangeKey of Object.keys(legacy)){
            const names=tuple(rangeKey);
            if(names.length===2&&names.some(deleted)){delete legacy[rangeKey];legacyChanged=true;}
        }
        if(legacyChanged){
            if(Object.keys(legacy).length)next.slothLegacyCoverage=legacy;
            else delete next.slothLegacyCoverage;
        }
    }
    let trackerChanged=false,sideAffected=false;
    const tracker={...markers.slothTrackerCheckpoints};
    for(const [binding,serial] of Object.entries(ledger.sides||{})){
        if(epoch(serial)<=seen)continue;
        const parts=tuple(binding);
        if(parts[0]!==ref.avatarUrl||![2,3].includes(parts.length))continue;
        const preset=parts.at(-1);
        if(parts.length===3&&parts[1]!==ref.fileName)continue;
        if(parts.length===2&&(independent||(npcChatScope&&preset==='sloth-npc-records')||
            own(settings.moduleSettings?.slothSideChatBooks,JSON.stringify([ref.avatarUrl,ref.fileName,preset]))))continue;
        sideAffected=true;
        if(Object.hasOwn(tracker,preset)){delete tracker[preset];trackerChanged=true;}
    }
    for(const [preset,checkpoint] of Object.entries(tracker)){
        if(deleted(checkpoint?.pendingSave?.book)){delete tracker[preset];trackerChanged=true;}
    }
    if(trackerChanged){
        if(Object.keys(tracker).length)next.slothTrackerCheckpoints=tracker;
        else delete next.slothTrackerCheckpoints;
    }
    if(!scopeAffected&&!storyAffected&&!legacyChanged&&!sideAffected&&!trackerChanged&&!pairDeleted(current))return null;
    next.slothDeletionEpoch=latest;
    return {markers:next,storyAffected:resetReceipt,retireUndo:resetReceipt};
}
