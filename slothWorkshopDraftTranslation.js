// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Popup-local translation preview for Workshop originals and editable drafts.
// A caller marks the exact source element. No save reads the translated node.
export function createSlothWorkshopTranslationSession({labels,request,onError,signal}){
    const controller=new AbortController(),mounted=new WeakSet();
    const abort=()=>controller.abort();
    if(signal?.aborted)abort();
    else signal?.addEventListener('abort',abort,{once:true});
    function mount(root){
        for(const source of root?.querySelectorAll('[data-stmb-workshop-translate]')||[]){
            if(mounted.has(source))continue;
            mounted.add(source);
            const doc=source.ownerDocument,editable=source.tagName==='TEXTAREA'||source.tagName==='INPUT';
            const read=()=>editable?source.value:source.textContent;
            const button=doc.createElement('button');
            button.type='button';button.className='menu_button whitespacenowrap stmb-sloth-side-translate stmb-workshop-translate-button';
            source.before(button);
            let translation=null,cachedSource=null,cachedText='',showing=false,pending=false;
            const view=show=>{
                showing=show;source.hidden=show;
                if(translation)translation.hidden=!show;
                button.textContent=show?labels.original:labels.translate;
                button.setAttribute('aria-pressed',String(show));
            };
            view(false);
            if(editable)source.addEventListener('input',()=>{
                if(read()!==cachedSource){cachedSource=null;cachedText='';view(false);}
            });
            button.addEventListener('click',async()=>{
                if(pending||controller.signal.aborted||!source.isConnected)return;
                if(showing){view(false);return;}
                const text=read();
                if(!text?.trim())return;
                pending=true;button.disabled=true;button.setAttribute('aria-busy','true');
                try{
                    const value=cachedSource===text?cachedText:await request(text,controller.signal);
                    if(controller.signal.aborted||!source.isConnected||read()!==text)return;
                    if(typeof value!=='string'||!value.trim())throw Error('Empty draft translation.');
                    if(!translation){
                        translation=doc.createElement(editable?'textarea':'pre');
                        translation.className='text_pole stmb-workshop-translated-text';
                        if(editable){translation.readOnly=true;translation.rows=source.rows||4;}
                        translation.setAttribute('aria-label',labels.translate);
                        source.after(translation);
                    }
                    if(editable)translation.value=value;
                    else translation.textContent=value;
                    cachedSource=text;cachedText=value;view(true);
                }catch(error){if(!controller.signal.aborted&&source.isConnected)onError?.(error);}
                finally{pending=false;button.disabled=false;button.setAttribute('aria-busy','false');}
            });
        }
    }
    return {mount,dispose(){abort();signal?.removeEventListener('abort',abort);}};
}
