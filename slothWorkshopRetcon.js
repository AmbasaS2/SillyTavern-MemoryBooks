// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Explicit, user-authorized story revision. Pure planning; no chat or I/O.
import {describeNexusCollectionEntry} from './nexusCollectionPolicy.js';
import {isCompletedSceneEntry,sceneNumberFromTitle,normalizeWorkshopSceneBody,workshopSceneTitle} from './nexusSceneRotation.js';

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

export function buildSlothRetconCatalog(states,storyKey,ref) {
    need(Array.isArray(states)&&states.length>=2&&states.length<=3&&new Set(states.map(s=>s.name)).size===states.length&&
        states.filter(s=>s.role==='nexus').length===1&&states.filter(s=>s.role==='memory').length===1&&
        states.filter(s=>s.role==='npc').length<=1&&storyKey,'Invalid memory scope.');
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
            const eligible=e.disable!==true&&!description.protected&&!e.STMB_slothSideNote&&!e.STMB_slothSceneMergedInto&&
                !e.STMB_slothSceneSplitArchive&&!e.decorators?.length&&typeof e.content==='string'&&e.content.trim()&&
                (state.role==='memory'?isCompletedSceneEntry(e):state.role==='npc'?!!npc:description.roles.length>0);
            const row={book:state.name,role:state.role,uid:e.uid,title:String(e.comment??'')};
            if(!eligible){excluded.push(row);continue;}
            entries.push({...row,id:'e'+(entries.length+1),content:e.content,
                kind:state.role==='nexus'?description.roles.join('+'):state.role,
                keywords:Array.isArray(e.key)?e.key:[],secondaryKeywords:Array.isArray(e.keysecondary)?e.keysecondary:[]});
        }
    }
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
    return {entries,excluded,pairs};
}
export function buildSlothRetconPrompt(catalog,instruction){
    const request=String(instruction??'').trim();
    need(request&&request.length<=RETCON_MAX_INSTRUCTION&&catalog.entries.length,'A revision and eligible memories are required.');
    const inventory=JSON.stringify(catalog.entries);
    need(inventory.length<=RETCON_MAX_CHARS,'The full inventory is too large for one safe review.');
    return [
        'Revise this fictional story canon exactly as the user requests. Review the entire eligible inventory for direct and indirect contradictions, including current facts, past events, relationships, promises and knowledge. Preserve each unrelated fact, distinctive expression and the original language, structure and character voice.',
        'Return the complete updated body of each affected entry, changing only what the user requests. Preserve unrelated prose, Scene number, Timeline/Scene/Result structure, NPC identity, macros and directives. Correct misleading titles where needed. Keep each entry nonempty. Express the requested facts directly in the ordinary replacement text; do not add revision markers or permanent rules merely to lock a setting.',
        'Return JSON only: {"edits":[{"id":"'+catalog.entries[0].id+'","reason":"specific reason","content":"complete updated body in original language","title":"optional corrected title"}]}. Use actual inventory IDs; the example does not require changing that entry. Omit unchanged entries. Include every affected eligible entry. Write reasons in English.',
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
    need(record(raw)&&Array.isArray(raw.edits),'Invalid revision response.');
    const byId=new Map(catalog.entries.map(e=>[e.id,e])),changes=new Map();
    for(const row of raw.edits){
        const entry=byId.get(row?.id);
        need(entry,'Unknown revision target.');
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
    return [...changes.values()];
}
export function stageSlothRetcon(states,catalog,changes,selectedIds){
    const selected=new Set(selectedIds);
    need(selected.size>0&&selected.size===selectedIds.length&&selectedIds.every(id=>changes.some(c=>c.id===id)),'Invalid selection.');
    for(const [a,b] of catalog.pairs){
        const changesBody=id=>changes.find(c=>c.id===id)?.after!==catalog.entries.find(e=>e.id===id)?.content;
        if((selected.has(a)&&changesBody(a))||(selected.has(b)&&changesBody(b)))
            need(selected.has(a)&&selected.has(b),'Select both linked NPC copies.');
    }
    const byBook=new Map(states.map(s=>[s.name,s])),staged=new Map();
    for(const change of changes){
        if(!selected.has(change.id))continue;
        const {entry}=change,state=byBook.get(entry.book);
        const old=state?.original.entries[entry.uid];
        need(old&&old.content===entry.content&&String(old.comment??'')===entry.title&&catalog.entries.some(e=>e===entry),'Stale revision source.');
        validateChange(entry,change.after,change.title);
        need(equal(markers(change.after),markers(old.content)),'Changed macros or directives.');
        if(!staged.has(state.name))staged.set(state.name,{...state,staged:structuredClone(state.original)});
        const dest=staged.get(state.name).staged.entries[entry.uid];
        dest.content=change.after;
        dest.comment=change.title;
        // The revised text is ordinary memory. Keep its existing source ranges.
        delete dest.STMB_slothRetcon;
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
