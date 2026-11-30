// SPDX-License-Identifier: AGPL-3.0-only
import { createSidePromptDocumentWriter } from './sidePromptDocumentWritePolicy.js';

// The host uploads complete files, not patches. Keep committed snapshots apart
// from edits, verify only on actual writes, and never initialize after a read error.
export function createSettingsDocumentStore({name,headers,validate,normalize=doc=>doc,create,
    request=(...args)=>fetch(...args),
    withLock=task=>globalThis.navigator?.locks?.request
        ?globalThis.navigator.locks.request('stmb-settings-document:'+name,task):task()}){
    let cache=null,tail=Promise.resolve();
    const bases=new WeakMap();
    const enqueue=task=>{
        const run=tail.catch(()=>{}).then(task);
        tail=run.catch(()=>{});
        return run;
    };
    const failure=(operation,response)=>{
        const error=new Error(name+': '+operation+' failed (HTTP '+response.status+').');
        error.status=response.status;
        return error;
    };
    const read=async()=>{
        const response=await request('/user/files/'+name,{method:'GET',credentials:'include',headers:headers(),cache:'no-store'});
        if(response.status===404)return null;
        if(!response.ok)throw failure('read',response);
        return await response.text();
    };
    const write=async text=>{
        const response=await request('/api/files/upload',{method:'POST',credentials:'include',headers:headers(),
            body:JSON.stringify({name,data:btoa(unescape(encodeURIComponent(text)))})});
        if(!response.ok)throw failure('save',response);
    };
    const checked=doc=>{
        const value=normalize(structuredClone(doc));
        if(!validate(value))throw new Error(name+': invalid document; existing file was preserved.');
        return value;
    };
    // Reuse the Side Prompt writer with raw text so a normalized legacy document
    // still compares against the exact stored bytes. Explicit import can replace
    // even an invalid old document; an ordinary read can never do that.
    const writeVerified=createSidePromptDocumentWriter({read,write,withLock,
        conflict:()=>new Error(name+': document changed; reload before editing.'),
        unverified:()=>new Error(name+': save could not be verified; reload before editing.')});
    const copy=()=>{
        const doc=structuredClone(cache.doc);
        bases.set(doc,cache.raw);
        return doc;
    };
    const publish=(doc,raw)=>{
        cache={doc,raw};
        return copy();
    };
    const persist=async(candidate,expected)=>{
        const raw=JSON.stringify(candidate,null,2);
        try{
            const stored=await writeVerified(raw,expected===null?null:JSON.stringify(expected));
            return publish(candidate,stored);
        }catch(error){
            // A request can fail after persistence. Next read gets server truth;
            // never retry a stale candidate or compensate by overwriting the file.
            cache=null;
            throw error;
        }
    };
    return {
        load:({forceReload=false,readOnly=false,allowMissing=false,settings=null}={})=>enqueue(async()=>{
            if(cache&&!forceReload){
                if(cache.raw!==null)return copy();
                if(allowMissing)return null;
            }
            cache=null;
            const raw=await read();
            if(raw===null){
                if(allowMissing){
                    // A passive lookup must not create a settings file. Remember
                    // the confirmed absence for this session, not a read error.
                    cache={doc:null,raw:null};
                    return null;
                }
                if(readOnly)throw new Error(name+': document not found.');
                return await persist(checked(await create(settings)),null);
            }
            return publish(checked(JSON.parse(raw)),raw);
        }),
        save:(doc,source=doc)=>{
            if(!bases.has(source))return Promise.reject(new Error(name+': missing document baseline.'));
            const expected=bases.get(source),candidate=checked(doc);
            return enqueue(()=>persist(candidate,expected));
        },
        // Only the existing explicitly destructive import actions use replace.
        replace:doc=>{
            const candidate=checked(doc);
            return enqueue(async()=>{
                cache=null;
                return await persist(candidate,await read());
            });
        },
        clear:()=>{cache=null;},
    };
}
