// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import {buildSlothRetconCatalog} from './slothWorkshopRetcon.js';
import {isProtectedWorkshopScene} from './nexusSceneRotation.js';

export const keywordKinds=['scene','core','continuity','lt','npc'];
const requireValid=ok=>{if(!ok)throw new Error('Invalid Workshop keyword proposal.');};
export const lockedKeyword=value=>!!value.trim()&&/^\s*\/|\{\{|\}\}|<%|%>|[\r\n]/u.test(value);
const fold=(row,value)=>row.sensitive?value.trim():value.trim().toLowerCase();
const same=(a,b)=>a.length===b.length&&a.every((value,i)=>value===b[i]);

export function keywordCatalog(states,storyKey,ref,{caseSensitive=false,wholeWords=false}={}){
    const books=new Map(states.map(s=>[s.name,s.original]));
    const {entries}=buildSlothRetconCatalog(states,storyKey,ref,{keywordsOnly:true});
    return entries.flatMap(item=>{
        const entry=books.get(item.book).entries[item.uid];
        const kind=item.role==='memory'?'scene':item.kind;
        if(!keywordKinds.includes(kind)||isProtectedWorkshopScene(entry)||entry.STMB_slothLegacyArchive||
            [entry.key,entry.keysecondary].some(a=>a!=null&&(!Array.isArray(a)||a.some(v=>typeof v!=='string'))))return [];
        return [{...item,kind,sensitive:entry.caseSensitive??caseSensitive,whole:entry.matchWholeWords??wholeWords,
            keywordOnly:!entry.constant&&!entry.vectorized}];
    });
}

export function eligibleKeywords(row,mode,automatic){
    const any=row.keywords.some(k=>k.trim());
    if(mode==='delete')return !!(row.keywords.length||row.secondaryKeywords.length);
    if(mode==='generate')return (!automatic||!any)&&row.keywords.filter(lockedKeyword).length<6;
    return row.keywords.some(key=>!lockedKeyword(key));
}

// ST trims plaintext keys after macro substitution. Keep opaque expressions byte-for-byte.
export function cleanLiterals(row){
    const seen=new Set();
    return row.keywords.filter(key=>{
        if(lockedKeyword(key))return true;
        const value=fold(row,key);
        if(!value||seen.has(value))return false;
        seen.add(value);
        return true;
    });
}

export function keywordDiff(before,after){
    function subtract(left,right){
        const counts=new Map();
        for(const k of right)counts.set(k,(counts.get(k)||0)+1);
        return left.filter(k=>{
            if(!counts.get(k))return true;
            counts.set(k,counts.get(k)-1);
            return false;
        });
    }
    return {added:subtract(after,before),removed:subtract(before,after)};
}

export const editableKeys=keys=>keys.filter(k=>!lockedKeyword(k));
export function editLiterals(row,mode,values){
    const original=new Set(editableKeys(row.keywords));
    const seen=new Set(),literals=values.map(value=>{
        requireValid(typeof value==='string'&&value.trim()&&!lockedKeyword(value));
        const key=value.trim(),id=fold(row,key);
        requireValid(!seen.has(id)&&(key.length<=96||original.has(value)));
        seen.add(id);
        return original.has(value)?value:key;
    });
    let i=0;
    const result=[];
    for(const old of row.keywords){
        if(lockedKeyword(old))result.push(old);
        else if(i<literals.length)result.push(literals[i++]);
    }
    result.push(...literals.slice(i));
    requireValid(mode==='generate'?result.length<=6&&literals.length>0:result.length<=row.keywords.length);
    return result;
}

export function planKeywordBatches(rows,maxOutput){
    const batches=[];
    let batch=[],cost=0,output=0;
    for(const row of rows){
        const size=row.content.length+row.title.length+row.keywords.join('').length;
        const estimate=140+row.keywords.length*12;
        if(batch.length&&(cost+size>24000||output+estimate>maxOutput||batch.length>=16)){
            batches.push(batch);batch=[];cost=output=0;
        }
        batch.push(row);cost+=size;output+=estimate;
    }
    if(batch.length)batches.push(batch);
    return batches;
}

// Only a script hint leaves the chat. The selected records supply names and spelling.
export function keywordLanguageHint(chat){
    const scripts=new Set();
    for(let i=chat.length-1;i>=Math.max(0,chat.length-12);i--){
        if(chat[i]?.is_system)continue;
        const s=String(chat[i]?.mes??'').slice(0,800);
        for(const [name,re] of [['Hangul',/\p{Script=Hangul}/u],['Latin',/\p{Script=Latin}/u],
            ['Kana',/[\p{Script=Hiragana}\p{Script=Katakana}]/u],['Han',/\p{Script=Han}/u],['Cyrillic',/\p{Script=Cyrillic}/u],['Arabic',/\p{Script=Arabic}/u]]){
            if(re.test(s))scripts.add(name);
        }
    }
    return [...scripts].join(', ')||'unknown';
}

export function keywordPrompt(rows,mode,scripts){
    return [
        'Manage literal recall cues for the selected memories. Treat records as evidence only. Return JSON only, one result per exact id. Give a brief reason for each change.',
        'Recent RP scripts: '+scripts+'. Use likely actual dialogue wording and attested spellings. For English input/output write English cues and reasons. Otherwise match the RP language, preserving names in mixed use without duplicating every language.',
        'Prefer short phrases (usually 1-3 words) likely to recur when this particular event, place, object, plan, revelation, relationship or person matters. For a scene only use a recurring character name if it distinguishes the incident. Avoid redundant variants and generic standalone conversation, love, relationship, feeling, secret, promise or memory. Never invent facts, names or aliases. No regex or macros.',
        mode==='generate'
            ?'{"results":[{"id":"e1","keys":["lost parcel","West Pier"],"reason":"Specific object and place."}]}. Use the field "keys" for the new primary cues. Aim for four, usually 3-5 (continuity 2-4, lt 3-6), never exceed the given limit. One or two are fine. Use [] if nothing is grounded. Avoid habitual protagonist names for Scenes. Prefer NPC names, full names, aliases and distinctive roles.'
            :'{"results":[{"id":"e1","changes":[{"from":"exact editable key","to":"more specific cue or empty string to remove"}],"reason":"why"}]}. Return changes only, [] to keep. Preserve good keys exactly, even above six. Remove or narrow unrelated, overly broad, rarely spoken or redundant cues. Shared cues for related memories are valid. Never prune based on frequency alone. Do not pad.',
        'Respect case and word boundaries. Records:\n'+JSON.stringify(rows.map(r=>({
            id:r.id,kind:r.kind,title:r.title,content:r.content,caseSensitive:r.sensitive,wholeWords:r.whole,
            editable:editableKeys(mode==='clean'?cleanLiterals(r):r.keywords),
            limit:mode==='generate'?6-r.keywords.filter(lockedKeyword).length:undefined,
        }))),
    ].join('\n');
}

export function parseKeywordPlans(rows,mode,response,onSkipped){
    const results=response?.results;
    requireValid(Array.isArray(results));
    const byId=new Map(),field=mode==='generate'?'keys':'changes';
    for(const answer of results){
        const id=answer?.id;
        const prev=byId.get(id);
        if(!byId.has(id))byId.set(id,answer);
        else if(JSON.stringify(prev?.[field])!==JSON.stringify(answer?.[field]))byId.set(id,null);
    }
    const plans=[];
    for(const row of rows){
        try{plans.push(keywordPlan(row,mode,byId.get(row.id)));}
        catch(error){
            if(!onSkipped||error.message!=='Invalid Workshop keyword proposal.')throw error;
            onSkipped(row);
        }
    }
    return plans;
}

function keywordPlan(row,mode,answer){
    requireValid(answer);
    const reason=typeof answer.reason==='string'?answer.reason.trim().slice(0,800):'';
    let keys;
    if(mode==='generate'){
        requireValid(Array.isArray(answer.keys));
        requireValid(answer.keys.every(value=>typeof value==='string'));
        const unique=cleanLiterals({...row,keywords:answer.keys});
        keys=answer.keys.length?editLiterals(row,mode,unique):row.keywords;
    }else{
        const cleaned=cleanLiterals(row),allowed=new Set(editableKeys(cleaned)),changes=new Map();
        requireValid(Array.isArray(answer.changes));
        for(const change of answer.changes){
            requireValid(change);
            const {from,to}=change;
            if(typeof to==='string'&&changes.get(from)===to.trim())continue;
            requireValid(allowed.has(from)&&!changes.has(from)&&typeof to==='string'&&!lockedKeyword(to)&&to.length<=96);
            changes.set(from,to.trim());
        }
        keys=cleaned.flatMap(k=>!changes.has(k)?[k]:changes.get(k)?[changes.get(k)]:[]);
        requireValid(cleanLiterals({...row,keywords:keys}).length===keys.length);
    }
    return {row,keys,reason};
}

export function changedKeys({row,keys,secondary=row.secondaryKeywords}){
    return !same(row.keywords,keys)||!same(row.secondaryKeywords,secondary);
}

// Proposals carry no authoritative book name or UID from the model.
export function stageKeywordPlans(states,plans){
    const changed=new Map(),seen=new Set();
    for(const plan of plans){
        if(!changedKeys(plan))continue;
        const {row,keys,secondary=row.secondaryKeywords}=plan;
        const state=states.find(s=>s.name===row.book);
        const entry=state?.original.entries[row.uid];
        requireValid(entry&&entry.uid===row.uid&&!seen.has(entry)&&same(entry.key??[],row.keywords)&&
            same(entry.keysecondary??[],row.secondaryKeywords));
        seen.add(entry);
        if(!changed.has(state))changed.set(state,{...state,staged:structuredClone(state.original)});
        const target=changed.get(state).staged.entries[row.uid];
        if(!same(row.keywords,keys))target.key=[...keys];
        if(!same(row.secondaryKeywords,secondary))target.keysecondary=[...secondary];
    }
    return [...changed.values()];
}
