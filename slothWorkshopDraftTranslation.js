// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Translation is an explicit, read-only preview. Group related fields;
// reuse exact source/locale pairs only inside the current Workshop operation.
import {workshopEditableBlocks,makeWorkshopEditBaseline,planWorkshopReverseEdit,applyWorkshopReverseEdit,mountWorkshopInlineEditor} from './slothWorkshopEditor.js';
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

export function validateSlothWorkshopTranslations(raw,count,allowPartial=false){
    const results=new Map();
    for(const item of Array.isArray(raw?.translations)?raw.translations:[]){
        const id=item?.id;
        if(!Number.isSafeInteger(id)||id<1||id>count)continue;
        const text=typeof item.text==='string'&&item.text.trim()?item.text:null;
        results.set(id,results.has(id)&&results.get(id)!==text?null:text);
    }
    const values=Array.from({length:count},(_,index)=>results.get(index+1)??null);
    if(!values.some(Boolean)||(!allowPartial&&values.includes(null)))
        throw Object.assign(new Error('Invalid Workshop translation mapping.'),{code:'STMB_SLOTH_TRANSLATION_INVALID'});
    return values;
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

export async function resolveSlothWorkshopTranslations(sources,{locale,cache,request,signal,page}){
    signal?.throwIfAborted();
    const values=new Map(),missing=[];
    for(const source of new Set(sources)){
        const cached=page?.get(source)??cache.get(locale,source);
        if(cached!==undefined)values.set(source,cached);
        else if(!source.trim()||isClearlyInWorkshopTarget(source,locale)){values.set(source,source);cache.set(locale,source,source);}
        else missing.push(source);
    }
    if(missing.length){
        const remember=(parts,translated)=>{
            signal?.throwIfAborted();
            if(!Array.isArray(translated)||translated.length!==parts.length)return;
            parts.forEach((source,i)=>{
                if(typeof translated[i]!=='string'||!translated[i].trim())return;
                if(values.has(source))return;
                values.set(source,translated[i]);
                cache.set(locale,source,translated[i]);
            });
        };
        try{
            const result=await request(missing,signal,remember);
            signal?.throwIfAborted();
            if(!Array.isArray(result)||result.length!==missing.length)
                throw Object.assign(new Error('Invalid Workshop translation.'),{code:'STMB_SLOTH_TRANSLATION_INVALID'});
            remember(missing,result);
        }catch(error){
            if(!page||signal?.aborted||!values.size&&!page.size)throw error;
        }
        if(!page&&missing.some(source=>!values.has(source)))
            throw Object.assign(new Error('Invalid Workshop translation.'),{code:'STMB_SLOTH_TRANSLATION_INVALID'});
    }
    return sources.map(source=>values.get(source));
}

export function createSlothWorkshopTranslationSession({labels,request,proposal=false,reverseRequest,renderMarkdown,onError,onStart,onPreview,onReverseStart,signal,locale='en',cache,verifyOrigin=()=>{},onStoredAvailability}){
    const ownsCache=!cache;
    cache??=createSlothWorkshopTranslationCache();
    const controller=new AbortController(),mounted=new WeakSet(),groups=new Set();
    let reverseBusy=false,applying=false,storedLookup=null,showStored=true;
    const refreshStored=()=>{
        let available=false;
        for(const state of groups){
            if(!state.group.isConnected)continue;
            available=state.refreshStored?.()||available;
        }
        onStoredAvailability?.(available);
    };
    const abort=()=>controller.abort();
    if(signal?.aborted)abort();
    else signal?.addEventListener('abort',abort,{once:true});

    const isSelected=group=>{
        const row=group.closest?.('.stmb-retcon-card,.stmb-sloth-side-draft');
        const checkbox=row?.querySelector('[data-retcon-select],.stmb-sloth-side-save');
        return !checkbox||checkbox.checked;
    };
    const dirty=(onlyGroup=null,selectedOnly=true)=>[...groups].flatMap(state=>{
        if(!state.group.isConnected||onlyGroup&&state.group!==onlyGroup||selectedOnly&&!isSelected(state.group))return [];
        return state.fields.filter(field=>field.canEdit&&field.baseline&&field.translation&&
            field.translation.value!==field.baseline.text).map(field=>({state,field}));
    });
    async function flush({group=null,selectedOnly=true}={}){
        if(reverseBusy)throw new Error('Edited translation is already being applied.');
        const changed=dirty(group,selectedOnly);
        if(!changed.length)return;
        controller.signal.throwIfAborted();verifyOrigin();
        const plans=changed.map(({state,field})=>{
            if(field.source.value!==field.baseline.source)throw new Error('The original draft changed during translation.');
            return {state,field,edited:field.translation.value,plan:planWorkshopReverseEdit(field.baseline,field.translation.value,source=>isClearlyInWorkshopTarget(source,locale))};
        });
        const tasks=plans.flatMap(item=>item.plan.requests.map(({index,...task})=>task));
        reverseBusy=true;
        const locks=[];
        for(const state of groups){
            if(!state.group.isConnected)continue;
            const previous=state.button.disabled;
            state.button.disabled=true;locks.push(()=>{state.button.disabled=previous;});
            const discard=state.discard;
            if(discard){discard.disabled=true;locks.push(()=>{discard.disabled=false;});}
            for(const field of state.fields.filter(field=>field.canEdit)){
                if(field.editor){field.editor.setBusy(true);locks.push(()=>field.editor.setBusy(false));}
                else{
                    const original=field.source.readOnly,translated=field.translation?.readOnly;
                    field.source.readOnly=true;if(field.translation)field.translation.readOnly=true;
                    locks.push(()=>{field.source.readOnly=original;if(field.translation)field.translation.readOnly=translated;});
                }
            }
        }
        let finish;
        try{
            let replies=[];
            if(tasks.length){
                finish=onReverseStart?.()??onStart?.();
                replies=await reverseRequest(tasks,controller.signal);
            }
            controller.signal.throwIfAborted();verifyOrigin();
            if(!Array.isArray(replies)||replies.length!==tasks.length)throw new Error('Incomplete edited translation.');
            let offset=0;
            const staged=plans.map(item=>{
                if(!item.state.group.isConnected||item.field.source.value!==item.plan.baseline.source||
                    item.field.translation.value!==item.edited)throw new Error('The draft changed during edited translation.');
                const count=item.plan.requests.length;
                const result=replies.slice(offset,offset+count);
                const baseline=applyWorkshopReverseEdit(item.plan,item.field.source.tagName==='INPUT'?
                    result.map(value=>typeof value==='string'?value.replace(/[\r\n]+/gu,' '):value):result);
                offset+=count;
                return {...item,baseline};
            });
            // Update all local drafts only after every changed paragraph has
            // succeeded. Saving the actual lorebooks remains the caller's job.
            applying=true;
            try{
                for(const {state,field,baseline} of staged){
                    field.source.value=baseline.source;
                    field.baseline=baseline;
                    baseline.originals.forEach((source,i)=>cache.set(locale,source,baseline.translations[i]));
                    const EventClass=field.source.ownerDocument?.defaultView?.Event??globalThis.Event;
                    field.source.dispatchEvent(new EventClass('input',{bubbles:true}));
                    field.editor?.refresh();state.refreshDiscard?.();
                }
            }finally{applying=false;}
        }finally{
            finish?.();reverseBusy=false;
            for(const unlock of locks)unlock();
        }
    }

    // The proposal preview never writes into editable originals or reverse translates.
    let translated=false,pendingPage=false,page=null,partial=false;
    function preview(field){
        const original=field.read(),value=page?.get(original);
        if(field.displayOnly){field.displayTranslation=value??null;return;}
        if(value==null){field.translation?.remove();field.translation=null;return;}
        if(!field.translation){
            const node=field.source.ownerDocument.createElement(field.source.tagName);
            node.className='text_pole stmb-workshop-translated-text';
            node.readOnly=true;
            node.setAttribute('aria-label',labels.translate);
            if(field.editor)node.classList.add('stmb-workshop-edit-input');
            else if(field.source.rows)node.rows=field.source.rows;
            field.source.after(node);field.translation=node;
        }
        field.translation.value=value;
    }
    async function togglePage(extraSources){
        if(pendingPage||controller.signal.aborted)return translated;
        if(translated){
            translated=false;
            for(const state of groups)if(state.group.isConnected)state.view(false);
            return false;
        }
        pendingPage=true;
        try{
            verifyOrigin();
            const originals=new Map(),sources=new Set(extraSources?.()??[]);
            for(const state of groups)if(state.group.isConnected)for(const field of state.fields){
                const original=field.read()??'';
                if(field.editable)originals.set(field,original);
                if(original.trim())sources.add(original);
            }
            const next=new Map(),missing=[];
            for(const source of sources){
                if(!source?.trim())continue;
                const saved=storedLookup?.(source);
                if(saved)next.set(source,saved);
                else missing.push(source);
            }
            const values=await resolveSlothWorkshopTranslations(missing,{locale,cache,request,signal:controller.signal,page:page??next});
            controller.signal.throwIfAborted();verifyOrigin();
            for(const [field,original] of originals)if(!field.source.isConnected||field.read()!==original)return false;
            partial=false;
            missing.forEach((source,i)=>{
                if(values[i]===undefined)partial=true;
                else next.set(source,values[i]);
            });
            page=next;
            for(const state of groups)if(state.group.isConnected){
                for(const field of state.fields)preview(field);
                state.view(true);
            }
            return translated=true;
        }finally{pendingPage=false;}
    }
    function mount(root){
        for(const state of groups)if(!state.group.isConnected)groups.delete(state);
        const matches=[...(root?.matches?.(GROUP)?[root]:[]),...(root?.querySelectorAll(GROUP)||[])];
        let addedStored=false;
        for(const group of matches){
            if(mounted.has(group))continue;
            const sources=[...group.querySelectorAll(FIELD)].filter(source=>source.closest(GROUP)===group);
            if(!sources.length)continue;
            mounted.add(group);
            const doc=group.ownerDocument;
            const fields=sources.map(source=>{
                const editable=source.tagName==='TEXTAREA'||source.tagName==='INPUT';
                const canEdit=!proposal&&!!reverseRequest&&editable&&source.hasAttribute?.('data-stmb-workshop-editable');
                const displayOnly=!!renderMarkdown&&!editable;
                const markdown=displayOnly&&(source.tagName==='PRE'||source.matches?.('.stmb-workshop-full-text'));
                const lazyBody=typeof source.stmbWorkshopBody==='string';
                const raw=lazyBody?source.stmbWorkshopBody:source.textContent;
                // Workshop read-only text keeps the same element, layout and
                // theme classes on both sides of a language toggle. Markdown
                // uses a block container, never a host-styled input/pre box.
                if(markdown&&source.tagName==='PRE'){
                    const view=doc.createElement('div');
                    for(const {name,value} of source.attributes)view.setAttribute(name,value);
                    if(!lazyBody)view.textContent=raw;
                    source.replaceWith(view);source=view;
                }
                const field={source,editable,canEdit,markdown,displayOnly,displayTranslation:null,storedTranslation:null,
                    read:()=>editable?source.value:displayOnly?raw:source.textContent,
                    translation:null,baseline:null,editor:null};
                if(displayOnly){
                    let value=raw,rendered,alternate;
                    const detail=markdown?source.closest('details'):null;
                    const render=()=>{
                        if(detail&&!detail.open)return;
                        if(value===rendered)return;
                        // Keep just the other side of an opened, read-only body
                        // while this dialog lives. Reuse its sanitized nodes.
                        if(markdown&&lazyBody&&rendered!==undefined){
                            const previous={value:rendered,nodes:[...source.childNodes]};
                            if(alternate?.value===value)source.replaceChildren(...alternate.nodes);
                            else renderMarkdown(source,value);
                            alternate=previous;
                        }else if(markdown)renderMarkdown(source,value);
                        else source.textContent=value;
                        rendered=value;
                    };
                    field.showDisplay=show=>{
                        value=field.storedTranslation?(showStored?field.storedTranslation:raw):(show?field.displayTranslation??raw:raw);
                        render();
                    };
                    if(markdown)source.classList.add('stmb-workshop-markdown');
                    if(detail)detail.addEventListener('toggle',render);
                    render();
                }
                return field;
            });
            const button=doc.createElement('button');
            button.type='button';button.className='menu_button whitespacenowrap stmb-sloth-side-translate stmb-workshop-translate-button';
            const caption=group.querySelector(':scope > .checkbox_label,:scope > h3,:scope > h4,:scope > strong');
            const header=group.querySelector(':scope > .stmb-workshop-item-header,:scope > .stmb-workshop-heading');
            const summary=group.tagName==='DETAILS'?group.querySelector(':scope > summary'):null;
            const toolbar=group.querySelector(':scope > .stmb-retcon-detail-body > [data-stmb-workshop-translation-toolbar]');
            const reviewHeader=summary?.querySelector?.('.stmb-collection-summary-inner');
            if(proposal)button.hidden=true;
            else if(reviewHeader)reviewHeader.append(button);
            else if(toolbar)toolbar.append(button);
            else if(header)header.append(button);
            else if(caption){
                const heading=doc.createElement('div');heading.className='stmb-workshop-translation-heading';
                caption.before(heading);heading.append(caption,button);
            }else if(summary)summary.after(button);
            else group.prepend(button);

            let showing=false,pending=false;
            const state={group,button,fields};
            groups.add(state);
            let discard=null;
            if(fields.some(field=>field.canEdit)){
                discard=doc.createElement('button');discard.type='button';
                discard.className='menu_button stmb-workshop-discard-edit';discard.hidden=true;
                discard.textContent=labels.discard;
                button.after(discard);
                discard.addEventListener('click',()=>{
                    if(reverseBusy)return;
                    for(const {field} of dirty(group,false)){
                        field.translation.value=field.baseline.text;field.editor?.refresh();
                    }
                    state.refreshDiscard();
                });
            }
            state.discard=discard;
            state.refreshDiscard=()=>{if(discard)discard.hidden=!showing||!dirty(group,false).length;};
            for(const field of fields)if((field.canEdit||proposal&&field.source.hasAttribute('data-stmb-workshop-editable'))&&field.source.tagName==='TEXTAREA'&&renderMarkdown){
                field.editor=mountWorkshopInlineEditor(field,{labels,renderMarkdown,getShowing:()=>showing});
            }
            const view=show=>{
                showing=show;
                for(const field of fields){
                    if(field.displayOnly)field.showDisplay(show);
                    else if(field.editor)field.editor.refresh();
                    else{
                        field.source.hidden=show&&!!field.translation;
                        if(field.translation)field.translation.hidden=!show;
                    }
                }
                button.textContent=show?labels.original:labels.translate;
                button.setAttribute('aria-pressed',String(show));
                state.refreshDiscard();
            };
            state.view=view;
            state.refreshStored=()=>{
                for(const field of fields)if(field.displayOnly){
                    if(field.lookup!==storedLookup){
                        field.lookup=storedLookup;
                        field.storedTranslation=storedLookup?.(field.read())||null;
                    }
                    field.showDisplay(showing);
                }
                button.hidden=fields.every(field=>!!field.storedTranslation);
                return fields.some(field=>!!field.storedTranslation);
            };
            if(proposal&&translated)for(const field of fields)preview(field);
            view(proposal&&translated);
            for(const field of fields)if(field.editable)field.source.addEventListener('input',()=>{
                if(applying)return;
                field.baseline=null;
                // If an already-native-language field is edited in a
                // translated group, don't discard edits to its other fields.
                if(field.canEdit&&showing&&!field.translation){field.editor?.refresh();return;}
                view(false);
            });
            if(proposal){
                continue;
            }
            button.addEventListener('click',async event=>{
                if(reviewHeader){event?.preventDefault();event?.stopPropagation();}
                if(pending||reverseBusy||controller.signal.aborted||!group.isConnected)return;
                if(showing){
                    try{await flush({group,selectedOnly:false});view(false);}
                    catch(error){if(!controller.signal.aborted&&group.isConnected)onError?.(error,'reverse');}
                    return;
                }
                const originals=fields.map(f=>f.read()??'');
                if(!originals.some(s=>s.trim()))return;
                pending=true;button.disabled=true;button.setAttribute('aria-busy','true');
                try{
                    verifyOrigin();
                    // Editable drafts are translated as mapped paragraphs.
                    // Read-only references keep the established whole-field
                    // translation path and cache.
                    const jobs=fields.map((field,i)=>field.storedTranslation?{stored:true,parts:[]}:field.canEdit&&field.baseline?.source===originals[i]?
                        {cached:field.baseline,parts:[]}:
                        {parts:field.canEdit?workshopEditableBlocks(originals[i]):[originals[i]]});
                    const values=await resolveSlothWorkshopTranslations(jobs.flatMap(job=>job.parts),{locale,cache,signal:controller.signal,
                        request:async(...args)=>{
                            const finish=onStart?.();
                            try{return await request(...args);}finally{finish?.();}
                        }});
                    if(controller.signal.aborted||!group.isConnected||fields.some((f,i)=>!f.source.isConnected||f.read()!==originals[i]))return;
                    verifyOrigin();
                    let offset=0;
                    for(let i=0;i<fields.length;i++){
                        const field=fields[i],job=jobs[i];
                        if(job.stored)continue;
                        let translated=values.slice(offset,offset+job.parts.length);offset+=job.parts.length;
                        if(field.canEdit&&field.source.tagName==='INPUT')translated=translated.map(value=>value.replace(/[\r\n]+/gu,' '));
                        if(field.canEdit)field.baseline=job.cached??makeWorkshopEditBaseline(originals[i],translated);
                        const value=field.canEdit?field.baseline.text:translated[0];
                        if(field.displayOnly){
                            field.displayTranslation=value===originals[i]?null:value;
                            continue;
                        }
                        if(value===originals[i]){
                            if(field.translation){field.translation.remove();field.translation=null;}
                            continue;
                        }
                        if(!field.translation){
                            const inline=!field.editable&&['SPAN','STRONG','H3','H4'].includes(field.source.tagName);
                            const node=doc.createElement(field.editable?(field.source.tagName==='INPUT'?'input':'textarea'):inline?'span':'pre');
                            node.className=(inline?'stmb-workshop-translated-inline':'text_pole')+' stmb-workshop-translated-text';
                            if(field.editable){node.readOnly=!field.canEdit;node.rows=field.source.rows||4;}
                            if(field.editor)node.classList.add('stmb-workshop-edit-input');
                            if(field.canEdit)node.addEventListener('input',state.refreshDiscard);
                            node.setAttribute('aria-label',labels.translate);
                            field.source.after(node);field.translation=node;
                        }
                        if(field.editable)field.translation.value=value;
                        else field.translation.textContent=value;
                    }
                    view(true);
                    if(fields.some(field=>field.translation||field.displayTranslation!==null))onPreview?.(fields.some(field=>field.canEdit&&field.translation));
                }catch(error){if(!controller.signal.aborted&&group.isConnected)onError?.(error);}
                finally{pending=false;button.disabled=false;button.setAttribute('aria-busy','false');}
            });
            if(storedLookup)addedStored=state.refreshStored()||addedStored;
        }
        if(addedStored)onStoredAvailability?.(true);
    }
    return {mount,flush,togglePage,get partial(){return partial;},setStoredLookup(lookup){storedLookup=lookup;if(!proposal)refreshStored();},setShowStored(show){showStored=show;refreshStored();},hasDirty:()=>dirty().length>0,get reverseBusy(){return reverseBusy;},abort,
        dispose(){abort();page=null;groups.clear();if(ownsCache)cache.clear();signal?.removeEventListener('abort',abort);}};
}
