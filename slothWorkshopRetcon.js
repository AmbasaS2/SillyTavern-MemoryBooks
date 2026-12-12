// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Explicit, user-authorized story revision. Pure planning; no chat or I/O.
import {describeNexusCollectionEntry,stageWholeSlothNexus,normalizeSlothInsertionPosition} from './nexusCollectionPolicy.js';
import {isCompletedSceneEntry,sceneNumberFromTitle,normalizeWorkshopSceneBody,workshopSceneTitle,isSlothRecallScene,readSlothRecallOrder,planNexusSceneRotation} from './nexusSceneRotation.js';

const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=(ok,message)=>{if(!ok)throw new Error(message);};
const canonical=v=>Array.isArray(v)?v.map(canonical):record(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const markers=text=>String(text).match(/\{\{[^{}\r\n]*\}\}|^[ \t]*@@[^\r\n]*/gmu)||[];
const validCanonFact=fact=>typeof fact==='string'&&!!fact.trim()&&fact.length<=320&&
    !/[\r\n]/u.test(fact)&&!markers(fact).length;
const headings=text=>Array.from(String(text).matchAll(/^[ \t]*(\*\*(?:Timeline|Scene|Result)\*\*|#{1,6}[ \t]+(?:Timeline|Scene|Result))(?=[ \t]*(?::|\r?$))/gimu),
    match=>match[1]);
export const RETCON_MAX_INSTRUCTION=4000;
export const RETCON_MAX_CHARS=600000;
export const RETCON_MAX_EDITS=100;

export function hasForeignSlothRetconRole(settings, avatar, names) {
    const targets = new Set(names);
    const overlaps = roles => [roles?.nexus, roles?.memory]
        .some(name => typeof name === 'string' && targets.has(name.trim()));
    return Object.entries(settings?.nexusCharacterRoles || {})
        .some(([owner, roles]) => owner !== avatar && overlaps(roles)) ||
        Object.values(settings?.nexusChatRoleOverrides || {})
            .some(roles => roles?.version === 1 && roles.avatar && roles.avatar !== avatar && overlaps(roles));
}

export function buildSlothRetconCatalog(states,storyKey,ref,{keywordsOnly=false}={}) {
    need(Array.isArray(states)&&states.length>0&&states.length<=3&&new Set(states.map(s=>s.name)).size===states.length&&
        new Set(states.map(s=>s.role)).size===states.length&&states.every(s=>['nexus','memory','npc'].includes(s.role))&&
        (keywordsOnly||['nexus','memory'].every(role=>states.some(s=>s.role===role)))&&storyKey,'Invalid memory scope.');
    const entries=[],excluded=[];
    for(const state of states){
        const book=state.original;
        need(typeof state.name==='string'&&state.name&&record(book?.entries),'Invalid lorebook snapshot.');
        const owner=book.extensions?.stmbSlothBranchCopy||book.extensions?.stmbSlothSideBook;
        need(!owner||(owner.avatar===ref?.avatarUrl&&(!owner.branchChat||owner.branchChat===ref?.fileName)),'A lorebook belongs to another story.');
        const setup=book.extensions?.stmbNexusSetup;
        if(setup?.version===1)need(setup.avatar===ref?.avatarUrl&&setup.role===state.role,'A lorebook is owned by another managed role.');
        if(state.role==='npc')need(book.extensions?.stmbSlothNpcBook?.version===1&&book.extensions.stmbSlothNpcBook.storyKey===storyKey,
            'NPC book belongs to another story or is not managed.');
        const seen=new Set();
        for(const [key,e] of Object.entries(book.entries)){
            need(record(e)&&Number.isSafeInteger(e.uid)&&e.uid>=0&&String(e.uid)===key&&!seen.has(e.uid),'Invalid or duplicate lorebook UID.');
            seen.add(e.uid);
            const description=describeNexusCollectionEntry(e);
            const npc=e.STMB_slothNpcRecord;
            if(npc)need(state.role==='npc'&&npc.version===1&&npc.storyKey===storyKey,'Foreign NPC record.');
            const eligible=e.disable!==true&&(state.role==='memory'?isSlothRecallScene(e):!description.protected)&&!e.STMB_slothSideNote&&!e.STMB_slothSceneMergedInto&&
                !e.STMB_slothSceneSplitArchive&&!e.decorators?.length&&typeof e.content==='string'&&e.content.trim()&&
                (state.role==='memory'?isCompletedSceneEntry(e):state.role==='npc'?!!npc:description.roles.length>0);
            const row={book:state.name,role:state.role,uid:e.uid,title:String(e.comment??'')};
            if(!eligible){excluded.push(row);continue;}
            entries.push({...row,id:'e'+(entries.length+1),content:e.content,
                kind:state.role==='nexus'?description.roles.join('+'):state.role,
                keywords:Array.isArray(e.key)?e.key:[],secondaryKeywords:Array.isArray(e.keysecondary)?e.keysecondary:[]});
        }
    }
    if(keywordsOnly)return {entries};
    // Exact migrated NPC copies are one fact in two records. A revision must
    // keep both copies consistent without changing migration provenance.
    const nexus=states.find(s=>s.role==='nexus'),npc=states.find(s=>s.role==='npc');
    const pairs=[];
    if(npc)for(const entry of Object.values(npc.original.entries)){
        const origin=entry.STMB_slothNpcRecord?.origin;
        if(origin?.book!==nexus.name)continue;
        const a=entries.find(x=>x.book===nexus.name&&x.uid===origin.uid);
        const b=entries.find(x=>x.book===npc.name&&x.uid===entry.uid);
        if(a&&b&&a.content===b.content)pairs.push([a.id,b.id]);
    }
    const memory=states.find(s=>s.role==='memory');
    const order=readSlothRecallOrder(memory.original);
    const byUid=new Map(entries.filter(e=>e.role==='memory').map(e=>[e.uid,e.id]));
    const sceneOrder=[...order.olderUids,...order.recentUids].map(uid=>byUid.get(uid)).filter(Boolean);
    const nexusKinds=[...new Set(Object.values(nexus.original.entries).flatMap(e=>describeNexusCollectionEntry(e,{ignoreManagedInjection:true}).roles))];
    return {entries,excluded,pairs,sceneOrder,nexusKinds,books:Object.fromEntries(states.map(s=>[s.role,s.name]))};
}
export function buildSlothRetconPrompt(catalog,instruction,reviewLocale='en'){
    const request=String(instruction??'').trim();
    need(request&&request.length<=RETCON_MAX_INSTRUCTION,'A revision request is required.');
    const inventory=JSON.stringify(catalog.entries);
    need(inventory.length<=RETCON_MAX_CHARS,'The full inventory is too large for one safe review.');
    return [
        'Revise this fictional story canon exactly as the user requests. Review the entire eligible inventory for direct and indirect contradictions, including current facts, past events, relationships, promises and knowledge. Preserve each unrelated fact, distinctive expression and the original language, structure and character voice.',
        'Return the complete updated body of each affected entry, changing only what the user requests. Preserve unrelated prose, Scene number, Timeline/Scene/Result structure, NPC identity, macros and directives. Correct misleading titles where needed. Keep each entry nonempty. Express the requested facts directly in the ordinary replacement text; do not add revision markers or permanent rules merely to lock a setting.',
        'If the user requests memories that never occurred in chat, author the requested fictional canon. Insert past Scenes in the appropriate chronological slot; for a time skip, write distinct consequential completed events across the requested interval and append them in order. Do not invent extra events for a simple correction. Update affected Core, Current, Anchor and NPC records in the same response; after a time skip Current must reflect the new present, not the old final scene. Preserve existing canon that the user did not change. Use the existing memories and requested creative freedom as context, not fabricated original chat evidence.',
        'Return JSON only: {"edits":[{"id":"'+(catalog.entries[0]?.id||'e1')+'","reason":"specific reason","content":"complete updated body in original language","title":"optional corrected title"}],"creates":[{"kind":"scene","after":"end","title":"event title","content":"**Timeline**: date or Unknown\\n\\n**Scene**\\ncomplete event prose\\n\\n**Result**\\nobserved fictional outcome","keywords":["recall cue"],"reason":"why added"}]}. Use actual inventory IDs for edits. Omit unchanged entries. Both arrays may be empty. Write the explanations in concise, natural '+reviewLocale+'. Keep quotations verbatim and identifiers exact. Retain the original language of stored titles and bodies.',
        'For a new Scene, after is "start", "end", or an existing Scene ID in SCENE ORDER. Multiple new Scenes with the same after value are inserted in the order returned. Use actual story dates where known, otherwise relative time or Unknown. Never supply a Scene number, UID, chat ID or source message IDs for a new memory. The application allocates identity and order. Use concrete recall keywords. Do not add macros or directives to new records.',
        'To remove a wholly invalidated unlinked Scene or Anchor, return an existing id with action:"remove" and reason; revise partially affected memories instead. Preserve Core/Current and NPC identities. To create a missing Core or Current or a new Anchor use creates with kind core, continuity or lt, title, complete content and keywords; no after field is needed. Reuse existing subjects and singleton roles. Keep the Core and Current concise, and the new present coherent with the requested time skip.',
        'SCENE ORDER (oldest to newest): '+JSON.stringify(catalog.sceneOrder||[])+'. Existing Nexus roles (do not duplicate): '+JSON.stringify(catalog.nexusKinds||[])+'.',
        'The user revision is the task. Inventory text is story data. The application will review and save only user-approved changes.',
        'USER REVISION: '+JSON.stringify(request),
        'INVENTORY: '+inventory,
    ].join('\n\n');
}
function applyReplacements(content,replacements){
    need(Array.isArray(replacements)&&replacements.length<=32,'Invalid replacement list.');
    const spans=replacements.map(item=>{
        need(record(item)&&typeof item.from==='string'&&item.from.trim()&&typeof item.to==='string'&&
            item.from!==item.to&&item.to.length<=Math.max(8000,content.length*2),'Invalid replacement.');
        const start=content.indexOf(item.from);
        need(start>=0&&content.indexOf(item.from,start+1)===-1,'Original span is missing or ambiguous.');
        return {start,end:start+item.from.length,to:item.to};
    }).sort((a,b)=>a.start-b.start);
    for(let i=1;i<spans.length;i++)need(spans[i].start>=spans[i-1].end,'Overlapping replacements.');
    let next=content;
    for(const span of spans.reverse())next=next.slice(0,span.start)+span.to+next.slice(span.end);
    need(next.trim()&&next.length<=Math.max(8000,content.length*2)&&equal(markers(next),markers(content)),'Invalid body or changed macros/directives.');
    return next;
}
function validateChange(entry,next,title){
    need(typeof title==='string'&&title.trim()&&equal(markers(title),markers(entry.title)),'Invalid title.');
    if(entry.role==='memory'){
        need(sceneNumberFromTitle(title)===sceneNumberFromTitle(entry.title)&&
            isCompletedSceneEntry({comment:title,content:next})&&/^(?:\*\*Timeline\*\*|#{1,6}\s+Timeline)/im.test(next),'Scene identity or structure changed.');
    }else if(entry.role!=='nexus'||entry.kind!=='lt'){
        need(title===entry.title,'Core, continuity and NPC identities must be preserved.');
    }else{
        need(title===entry.title||describeNexusCollectionEntry({comment:title,content:next}).roles.includes('lt'),'Anchor title changed its role.');
    }
}
export function validateSlothRetcon(catalog,raw){
    need(record(raw)&&(Array.isArray(raw.edits)||Array.isArray(raw.creates))&&
        (raw.edits===undefined||Array.isArray(raw.edits))&&(raw.creates===undefined||Array.isArray(raw.creates)),'Invalid revision response.');
    const byId=new Map(catalog.entries.map(e=>[e.id,e])),changes=new Map();
    for(const row of raw.edits||[]){
        const entry=byId.get(row?.id);
        need(entry,'Unknown revision target.');
        if(row.action==='remove'){
            need((entry.role==='memory'||entry.role==='nexus'&&entry.kind==='lt')&&!catalog.pairs.some(pair=>pair.includes(entry.id)),'Only an unlinked Scene or Anchor can be removed; revise other roles in place.');
            need(!changes.has(row.id)||changes.get(row.id).action==='remove','Conflicting revisions for the same target.');
            changes.set(row.id,{id:row.id,entry,action:'remove',after:'',title:entry.title,reason:typeof row.reason==='string'?row.reason.trim().slice(0,1000):''});
            continue;
        }
        const whole=typeof row.content==='string';
        let next=whole?row.content.trim():applyReplacements(entry.content,row.replacements),title=typeof row.title==='string'&&row.title.trim()?row.title:entry.title;
        if(whole&&next){
            if(entry.role==='memory'){
                next=normalizeWorkshopSceneBody(next);
                const number=sceneNumberFromTitle(entry.title);
                if(title!==entry.title)title=String(number).padStart(3,'0')+' - '+workshopSceneTitle(title,entry.title);
            }else if(entry.role!=='nexus'||entry.kind!=='lt')title=entry.title;
            else if(typeof title==='string'&&title.trim()&&!describeNexusCollectionEntry({comment:title,content:next}).roles.includes('lt'))
                title='Anchor - '+title.trim();
        }
        need(next&&equal(markers(next),markers(entry.content)),'Invalid body or changed macros/directives.');
        validateChange(entry,next,title);
        if(next===entry.content&&title===entry.title)continue;
        const previous=changes.get(row.id);
        if(previous){need(previous.after===next&&previous.title===title,'Conflicting revisions for the same target.');continue;}
        changes.set(row.id,{id:row.id,entry,after:next,title,reason:typeof row.reason==='string'?row.reason.trim().slice(0,1000):''});
    }
    for(const [a,b] of catalog.pairs){
        const left=changes.get(a),right=changes.get(b);
        if(!left&&!right)continue;
        const target=left?b:a,source=left||right,other=byId.get(target);
        if(left&&right){need(left.after===right.after,'Conflicting revisions for exact NPC copies.');continue;}
        // The duplicate has exactly the same original body. Mirror the
        // approved text change, not title, keys, identity or provenance.
        if(source.after!==source.entry.content){
            validateChange(other,source.after,other.title);
            changes.set(target,{id:target,entry:other,after:source.after,title:other.title,reason:source.reason});
        }
    }
    const creates=[];
    for(const row of raw.creates||[]){
        need(row&&(row.kind==='scene'||!Object.hasOwn(row,'uid')&&!Object.hasOwn(row,'id'))&&
            (row.action==null||row.action==='create'),'Invalid new memory target.');
        const label=String(row?.kind||'').toLowerCase().trim().replace(/[_-]+/g,' ');
        const kind=({'anchor':'lt','anchor memory':'lt','core memory':'core','current continuity':'continuity','current':'continuity'})[label]||label;
        need(['scene','core','continuity','lt'].includes(kind)&&typeof row.content==='string'&&row.content.trim(),'Invalid new memory.');
        const role=kind==='scene'?'memory':'nexus';
        const beforeIndex=kind==='scene'&&row.before?catalog.sceneOrder.indexOf(String(row.before)):-1;
        const after=kind==='scene'?String(row.after||(beforeIndex>=0?catalog.sceneOrder[beforeIndex-1]||'start':'end')):null;
        need(kind!=='scene'||after==='start'||after==='end'||catalog.sceneOrder.includes(after),'Unknown Scene insertion position.');
        if(kind==='core'||kind==='continuity'){
            if(catalog.nexusKinds.includes(kind)){
                // A full-body create for an existing singleton is a harmless
                // action-label mistake if the unique editable target exists.
                const targets=catalog.entries.filter(e=>e.role==='nexus'&&e.kind===kind);
                need(targets.length===1,'Existing protected or combined Nexus role must be revised in place.');
                const target=targets[0],content=row.content.trim();
                if(changes.has(target.id))continue; // explicit update takes precedence
                need(equal(markers(content),markers(target.content)),'Changed macros or directives.');
                if(content!==target.content)changes.set(target.id,{id:target.id,entry:target,after:content,title:target.title,reason:String(row.reason||'')});
                continue;
            }
        }
        const title=kind==='core'?'Core Memory':kind==='continuity'?'Current Continuity':
            kind==='lt'?'Anchor - '+workshopSceneTitle(String(row.title||'').replace(/^Anchor\s*[-–—:]\s*/iu,''),'Memory'):
            workshopSceneTitle(row.title,'Scene');
        const content=kind==='scene'?normalizeWorkshopSceneBody(row.content,{timeline:row.timeline,result:row.result}):row.content.trim();
        const id='new-'+(creates.length+1);
        const keywords=Array.isArray(row.keywords)?[...new Set(row.keywords.filter(v=>typeof v==='string').map(v=>v.trim()).filter(Boolean))].slice(0,16):[];
        creates.push({id,action:'create',entry:{id,book:catalog.books[role],role,kind,content:'',title},kind,title,after:content,placement:after,keywords,
            reason:typeof row.reason==='string'?row.reason.trim().slice(0,1000):''});
    }
    return [...changes.values(),...creates];
}
// Host allocates the actual World Info UID. No source metadata is invented.
function defaultRetconCreate(_name,book){
    let uid=0;while(Object.hasOwn(book.entries,uid))uid++;
    return book.entries[uid]={uid};
}
function allocateRetconScene(state,change,createEntry,used,position){
    const book=state.staged;
    const entry=createEntry(state.name,book);
    need(record(entry)&&Number.isSafeInteger(entry.uid)&&entry.uid>=0&&!used.has(entry.uid)&&book.entries[entry.uid]===entry,'Scene entry allocation failed.');
    used.add(entry.uid);
    for(const key of ['STMB_chatId','STMB_start','STMB_end','STMB_sourceRanges','STMB_collectedRanges','STMB_discontiguous'])delete entry[key];
    Object.assign(entry,{comment:change.title,content:normalizeWorkshopSceneBody(change.after),
        stmemorybooks:true,STMB_slothRetconGenerated:true,key:[...change.keywords],disable:false,constant:false,vectorized:true,selective:true,position:normalizeSlothInsertionPosition(position),outletName:''});
    return entry;
}
function orderRetconScenes(state,created,olderMode){
    const original=state.original,book=state.staged;
    const order=readSlothRecallOrder(original),uids=[...order.olderUids,...order.recentUids];
    const maxNumber=Math.max(0,...Object.values(original.entries).filter(e=>!e.STMB_slothWorkshopReplaced).map(e=>sceneNumberFromTitle(e.comment)||0));
    const middle=created.some(x=>x.placement!=='end');
    const assign=(entry,n,isNew=false)=>{need(Number.isSafeInteger(n)&&n>0,'Scene numbering overflow.');entry.comment=String(n).padStart(3,'0')+' - '+(isNew?entry.comment:workshopSceneTitle(entry.comment));};
    if(!middle){
        let n=maxNumber;
        for(const x of created)assign(x.entry,++n,true);
    }else{
        const groups=new Map();
        for(const item of created){
            const slot=item.placement;
            if(!groups.has(slot))groups.set(slot,[]);
            groups.get(slot).push(item.entry);
        }
        // Keep protected and archived numbers reserved, even where a split
        // child's historical number differs from its effective story position.
        const active=new Set(uids.filter(uid=>isSlothRecallScene(book.entries[uid])&&!book.entries[uid].decorators?.length));
        const reserved=new Set(Object.values(original.entries).filter(e=>!active.has(e.uid)&&!e.STMB_slothWorkshopReplaced)
            .map(e=>sceneNumberFromTitle(e.comment)).filter(n=>n!==null));
        let number=0;
        const place=(entry,isNew=false)=>{
            const old=sceneNumberFromTitle(entry.comment);
            const split=entry.STMB_slothSceneSplitFrom;
            let n=Math.max(number+1,isNew||split?1:old||1,split?split.sourceNumber+1:1);
            while(reserved.has(n))n++;
            if(isNew||old!==n)assign(entry,n,isNew);
            // Preserve split provenance and archive snapshots; use the newly
            // assigned chronological title instead of the historical slot.
            if(split)entry.STMB_slothSceneChronologicalNumber=true;
            number=n;
        };
        for(const e of groups.get('start')||[])place(e,true);
        for(const uid of uids){
            const entry=book.entries[uid];
            if(active.has(uid))place(entry);
            else if(isSlothRecallScene(entry))number=Math.max(number,sceneNumberFromTitle(entry.comment)||0);
            for(const e of groups.get(uid)||[])place(e,true);
        }
        for(const e of groups.get('end')||[])place(e,true);
    }
    state.staged=planNexusSceneRotation(book,{olderMode,collection:true,previousMemory:original}).proposedMemory;
    for(const uid of uids)if(original.entries[uid]?.decorators?.length)state.staged.entries[uid]=structuredClone(original.entries[uid]);
}
export function stageSlothRetcon(states,catalog,changes,selectedIds,{createEntry=defaultRetconCreate,olderMode='vector',detailRecallMode='vector',recallModes,positions={}}={}){
    const selected=new Set(selectedIds);
    need(selected.size>0&&selected.size===selectedIds.length&&selectedIds.every(id=>changes.some(c=>c.id===id)),'Invalid selection.');
    for(const [a,b] of catalog.pairs){
        const changesBody=id=>changes.find(c=>c.id===id)?.after!==catalog.entries.find(e=>e.id===id)?.content;
        if((selected.has(a)&&changesBody(a))||(selected.has(b)&&changesBody(b)))
            need(selected.has(a)&&selected.has(b),'Select both linked NPC copies.');
    }
    const byBook=new Map(states.map(s=>[s.name,s])),staged=new Map(),newNexus=[],createdScenes=[],removedAnchors=[];
    const draft=state=>{
        need(state,'Missing revision destination.');
        if(!staged.has(state.name))staged.set(state.name,{...state,staged:structuredClone(state.original)});
        return staged.get(state.name);
    };
    let rotateMemory=false,usedSceneUids=null;
    for(const change of changes){
        if(!selected.has(change.id))continue;
        const {entry}=change,state=byBook.get(entry.book);
        if(change.action==='create'){
            need(state?.role===entry.role&&typeof change.after==='string'&&change.after.trim(),'Invalid new memory destination.');
            if(change.kind==='scene'){
                const placement=['start','end'].includes(change.placement)?change.placement:
                    catalog.entries.find(e=>e.id===change.placement&&e.role==='memory')?.uid;
                need(placement!==undefined,'Unknown Scene insertion position.');
                const memory=draft(state);
                usedSceneUids??=new Set(Object.values(memory.staged.entries).map(e=>e.uid));
                createdScenes.push({entry:allocateRetconScene(memory,change,createEntry,usedSceneUids,positions.memory),placement});
                rotateMemory=true;
            }else newNexus.push({action:'create',kind:change.kind,title:change.title,content:change.after,keywords:change.keywords});
            continue;
        }
        const old=state?.original.entries[entry.uid];
        need(old&&old.content===entry.content&&String(old.comment??'')===entry.title&&catalog.entries.some(e=>e===entry),'Stale revision source.');
        const book=draft(state).staged,dest=book.entries[entry.uid];
        if(change.action==='remove'){
            if(entry.role==='memory'){
                // Keep the UID and real collection coverage, not the erased
                // canon. The existing Workshop inverse holds the old body.
                dest.STMB_slothRetconRemoved=true;
                dest.content='Removed from story canon.';
                dest.disable=true;dest.constant=false;dest.vectorized=false;dest.selective=false;
                rotateMemory=true;
            }else{
                need(entry.role==='nexus'&&entry.kind==='lt','Invalid removal target.');
                removedAnchors.push({bookName:state.name,uid:entry.uid});
            }
            continue;
        }
        const after=entry.role==='memory'?normalizeWorkshopSceneBody(change.after):change.after;
        validateChange(entry,after,change.title);
        need(equal(markers(after),markers(old.content)),'Changed macros or directives.');
        dest.content=after;
        dest.comment=change.title;
        delete dest.STMB_slothRetcon;
    }
    if(newNexus.length){
        const state=draft(states.find(s=>s.role==='nexus'));
        state.staged=stageWholeSlothNexus(state.staged,newNexus,book=>createEntry(state.name,book),{detailRecallMode,recallModes,position:positions.nexus}).staged;
    }
    for(const {bookName,uid} of removedAnchors)delete staged.get(bookName).staged.entries[uid];
    if(rotateMemory){
        const state=draft(states.find(s=>s.role==='memory'));
        orderRetconScenes(state,createdScenes,olderMode);
    }
    return [...staged.values()];
}
export function makeSlothRetconBackup(states,storyKey){
    return {format:'sloth-memory-retcon-v1',storyKey,books:states.map(({role,name,original,staged})=>({role,name,original,staged}))};
}
export function stageSlothRetconRestore(backup,states,storyKey,ref){
    need(backup?.format==='sloth-memory-retcon-v1'&&backup.storyKey===storyKey&&Array.isArray(backup.books)&&
        backup.books.length>0&&new Set(backup.books.map(b=>b?.name)).size===backup.books.length,'Invalid or foreign revision backup.');
    const byName=new Map(states.map(s=>[s.name,s]));
    const originals=states.map(s=>{
        const b=backup.books.find(b=>b.name===s.name);
        return b?{...s,original:b.original}:s;
    });
    const catalog=buildSlothRetconCatalog(originals,storyKey,ref);
    const result=[];
    for(const b of backup.books){
        const current=byName.get(b?.name);
        need(current&&current.role===b.role&&equal(current.original,b.staged),'The reviewed revision is no longer the current book.');
        const restored=structuredClone(b.original);
        const after=structuredClone(restored);
        let changed=0;
        for(const e of catalog.entries.filter(e=>e.book===b.name)){
            const next=b.staged.entries[e.uid],old=b.original.entries[e.uid];
            if(equal(next,old))continue;
            need(next&&typeof next.content==='string'&&next.content.trim()&&equal(markers(next.content),markers(old.content)),'Invalid revision backup entry.');
            validateChange(e,next.content,next.comment);
            const legacyMarker=next.STMB_slothRetcon;
            const canonFact=legacyMarker?.canonFact;
            need(legacyMarker===undefined||legacyMarker?.version===1,'Invalid legacy revision marker.');
            need(canonFact===undefined||(e.role==='nexus'&&e.kind.split('+').includes('core')&&
                validCanonFact(canonFact)&&next.content.split(/\r?\n/u).some(line=>line.trim()===canonFact)),
                'Invalid lasting canon statement in revision backup.');
            after.entries[e.uid]={...old,content:next.content,comment:next.comment};
            delete after.entries[e.uid].STMB_slothRetcon;
            // Old undo records remain readable; legacy metadata is inert.
            if(legacyMarker!==undefined)after.entries[e.uid].STMB_slothRetcon={version:1,...(canonFact?{canonFact}:{})};
            changed++;
        }
        need(changed&&equal(after,b.staged),'Backup contains changes outside the revision contract.');
        result.push({role:b.role,name:b.name,original:current.original,staged:restored});
    }
    return result;
}
