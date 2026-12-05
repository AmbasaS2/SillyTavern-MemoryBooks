// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Translation is an explicit, read-only preview. Group related fields;
// reuse exact source/locale pairs only inside the current Workshop operation.
const GROUP='[data-stmb-workshop-translation-group]';
const FIELD='[data-stmb-workshop-translate]';
const encoder=new TextEncoder();

export function createSlothWorkshopTranslationCache(){
    const entries=new Map();let size=0;
    const key=(locale,source)=>String(locale)+'\0'+source;
    return {
        get(locale,source){return entries.get(key(locale,source))?.value;},
        set(locale,source,value){
            const id=key(locale,source),cost=id.length+value.length;
            if(cost>1000000)return;
            const old=entries.get(id);
            if(old){size-=old.cost;entries.delete(id);}
            while(entries.size>=256||size+cost>1000000){
                const first=entries.keys().next().value;
                size-=entries.get(first).cost;entries.delete(first);
            }
            entries.set(id,{value,cost});size+=cost;
        },
        clear(){entries.clear();size=0;},
    };
}

// Only skip a whole string where the script provides strong evidence. Latin
// script alone cannot establish English, French, Spanish, etc. For mixed or
// ambiguous text, the translation instruction preserves target-language spans.
export function isClearlyInWorkshopTarget(source,locale){
    const language=String(locale||'').toLowerCase().split(/[-_]/u)[0];
    const letters=source.match(/\p{L}/gu)||[];
    if(!letters.length)return true;
    if(language==='ko')return letters.every(c=>/\p{Script=Hangul}/u.test(c));
    if(language==='ja')return letters.some(c=>/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c))&&
        letters.every(c=>/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c));
    return false;
}

export function validateSlothWorkshopTranslations(raw,count){
    if(!raw||!Array.isArray(raw.translations)||raw.translations.length!==count)
        throw Object.assign(new Error('Incomplete Workshop translation.'),{code:'STMB_SLOTH_TRANSLATION_INVALID'});
    const results=new Map();
    for(const item of raw.translations){
        if(!Number.isSafeInteger(item?.id)||item.id<1||item.id>count||results.has(item.id)||
            typeof item.text!=='string'||!item.text.trim())
            throw Object.assign(new Error('Invalid Workshop translation mapping.'),{code:'STMB_SLOTH_TRANSLATION_INVALID'});
        results.set(item.id,item.text);
    }
    return Array.from({length:count},(_,index)=>results.get(index+1));
}
export function estimateWorkshopTranslationOutput(sources){
    // Deliberately approximate; leave space for language expansion and JSON
    // overhead. The existing resolved provider capacity is checked separately.
    const bytes=sources.reduce((n,s)=>n+encoder.encode(s).length,0);
    return Math.ceil(bytes/3*1.5)+sources.length*24+64;
}

const budgetCodes=new Set(['STMB_SLOTH_INPUT_BUDGET','STMB_SLOTH_TRANSLATION_OUTPUT_BUDGET']);
// Split only when a preflight refused to send; never retry a paid malformed,
// truncated, rejected or cancelled provider response.
export async function requestSlothWorkshopTranslationParts(sources,request,signal,onTranslated=()=>{}){
    signal?.throwIfAborted();
    try{
        const result=await request(sources);
        signal?.throwIfAborted();
        onTranslated(sources,result);
        return result;
    }catch(error){
        if(!budgetCodes.has(error?.code)||sources.length<=1||signal?.aborted)throw error;
        const middle=Math.ceil(sources.length/2);
        const left=await requestSlothWorkshopTranslationParts(sources.slice(0,middle),request,signal,onTranslated);
        const right=await requestSlothWorkshopTranslationParts(sources.slice(middle),request,signal,onTranslated);
        return [...left,...right];
    }
}

export async function resolveSlothWorkshopTranslations(sources,{locale,cache,request,signal}){
    signal?.throwIfAborted();
    const values=new Map(),missing=[];
    for(const source of new Set(sources)){
        const cached=cache.get(locale,source);
        if(cached!==undefined)values.set(source,cached);
        else if(!source.trim()||isClearlyInWorkshopTarget(source,locale))values.set(source,source);
        else missing.push(source);
    }
    if(missing.length){
        const remember=(parts,translated)=>{
            signal?.throwIfAborted();
            if(!Array.isArray(translated)||translated.length!==parts.length||translated.some(v=>typeof v!=='string'||!v.trim()))return;
            parts.forEach((source,i)=>cache.set(locale,source,translated[i]));
        };
        const result=await request(missing,signal,remember);
        signal?.throwIfAborted();
        if(!Array.isArray(result)||result.length!==missing.length||result.some(v=>typeof v!=='string'||!v.trim()))
            throw Object.assign(new Error('Invalid Workshop translation.'),{code:'STMB_SLOTH_TRANSLATION_INVALID'});
        missing.forEach((source,i)=>{values.set(source,result[i]);cache.set(locale,source,result[i]);});
    }
    return sources.map(source=>values.get(source));
}

export function createSlothWorkshopTranslationSession({labels,request,onError,onStart,onPreview,signal,locale='en',cache,verifyOrigin=()=>{}}){
    const ownsCache=!cache;
    cache??=createSlothWorkshopTranslationCache();
    const controller=new AbortController(),mounted=new WeakSet();
    const abort=()=>controller.abort();
    if(signal?.aborted)abort();
    else signal?.addEventListener('abort',abort,{once:true});

    function mount(root){
        const groups=[...(root?.matches?.(GROUP)?[root]:[]),...(root?.querySelectorAll(GROUP)||[])];
        for(const group of groups){
            if(mounted.has(group))continue;
            const sources=[...group.querySelectorAll(FIELD)].filter(source=>source.closest(GROUP)===group);
            if(!sources.length)continue;
            mounted.add(group);
            const doc=group.ownerDocument;
            const fields=sources.map(source=>({
                source,editable:source.tagName==='TEXTAREA'||source.tagName==='INPUT',
                read:()=>source.tagName==='TEXTAREA'||source.tagName==='INPUT'?source.value:source.textContent,
                translation:null,
            }));
            const button=doc.createElement('button');
            button.type='button';button.className='menu_button whitespacenowrap stmb-sloth-side-translate stmb-workshop-translate-button';
            const caption=group.querySelector(':scope > .checkbox_label,:scope > h3,:scope > h4,:scope > strong');
            const header=group.querySelector(':scope > .stmb-workshop-item-header');
            const summary=group.tagName==='DETAILS'?group.querySelector(':scope > summary'):null;
            const toolbar=group.querySelector(':scope > .stmb-retcon-detail-body > [data-stmb-workshop-translation-toolbar]');
            if(toolbar)toolbar.append(button);
            else if(header)header.append(button);
            else if(caption){
                const heading=doc.createElement('div');heading.className='stmb-workshop-translation-heading';
                caption.before(heading);heading.append(caption,button);
            }else if(summary)summary.after(button);
            else group.prepend(button);

            let showing=false,pending=false;
            const view=show=>{
                showing=show;
                for(const field of fields){
                    field.source.hidden=show&&!!field.translation;
                    if(field.translation)field.translation.hidden=!show;
                }
                button.textContent=show?labels.original:labels.translate;
                button.setAttribute('aria-pressed',String(show));
            };
            view(false);
            for(const field of fields)if(field.editable)field.source.addEventListener('input',()=>view(false));
            button.addEventListener('click',async()=>{
                if(pending||controller.signal.aborted||!group.isConnected)return;
                if(showing){view(false);return;}
                const originals=fields.map(f=>f.read()??'');
                if(!originals.some(s=>s.trim()))return;
                pending=true;button.disabled=true;button.setAttribute('aria-busy','true');
                try{
                    verifyOrigin();
                    const values=await resolveSlothWorkshopTranslations(originals,{locale,cache,signal:controller.signal,
                        request:async(...args)=>{
                            const finish=onStart?.();
                            try{return await request(...args);}finally{finish?.();}
                        }});
                    if(controller.signal.aborted||!group.isConnected||fields.some((f,i)=>!f.source.isConnected||f.read()!==originals[i]))return;
                    verifyOrigin();
                    for(let i=0;i<fields.length;i++){
                        const field=fields[i],value=values[i];
                        if(value===originals[i]){
                            if(field.translation){field.translation.remove();field.translation=null;}
                            continue;
                        }
                        if(!field.translation){
                            const inline=!field.editable&&['SPAN','STRONG','H3','H4'].includes(field.source.tagName);
                            const node=doc.createElement(field.editable?(field.source.tagName==='INPUT'?'input':'textarea'):inline?'span':'pre');
                            node.className=(inline?'stmb-workshop-translated-inline':'text_pole')+' stmb-workshop-translated-text';
                            if(field.editable){node.readOnly=true;node.rows=field.source.rows||4;}
                            node.setAttribute('aria-label',labels.translate);
                            field.source.after(node);field.translation=node;
                        }
                        if(field.editable)field.translation.value=value;
                        else field.translation.textContent=value;
                    }
                    view(true);
                    if(fields.some(field=>field.translation))onPreview?.();
                }catch(error){if(!controller.signal.aborted&&group.isConnected)onError?.(error);}
                finally{pending=false;button.disabled=false;button.setAttribute('aria-busy','false');}
            });
        }
    }
    return {mount,dispose(){abort();if(ownsCache)cache.clear();signal?.removeEventListener('abort',abort);}};
}
