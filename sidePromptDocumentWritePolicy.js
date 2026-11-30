// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
const snapshot=doc=>doc===null?null:JSON.stringify(doc);

/** Same-page serialization and optimistic verification of the full shared file.
 * withLock may provide same-origin Web Locks. Never claims cross-device CAS.
 * Never compensates an unverified write by overwriting a newer remote version. */
export function createSidePromptDocumentWriter({read,write,withLock=task=>task(),conflict=()=>new Error('Side Prompt library changed.'),unverified=()=>new Error('Side Prompt save not verified.')}){
    let tail=Promise.resolve();
    return (doc,expected)=>{
        if(expected===undefined)return Promise.reject(conflict());
        const candidate=structuredClone(doc);
        const run=tail.catch(()=>{}).then(()=>withLock(async()=>{
            if(snapshot(await read())!==expected)throw conflict();
            await write(candidate);
            const stored=await read();
            if(snapshot(stored)!==snapshot(candidate))throw unverified();
            return structuredClone(stored);
        }));
        tail=run.catch(()=>{});
        return run;
    };
}
export function stageBuiltInSidePromptWriting(original,builtins){
    const doc=structuredClone(original);
    let count=0;
    for(const [key,builtin] of Object.entries(builtins)){
        const current=doc.prompts[key];
        if(current?.settings?.slothSharedPresetId)throw new Error('A user-owned prompt conflicts with a built-in ID.');
        doc.prompts[key]=current?{...current,name:builtin.name,prompt:builtin.prompt,
            responseFormat:builtin.responseFormat,updatedAt:builtin.updatedAt}:{...structuredClone(builtin),enabled:false};
        count++;
    }
    return {doc,count};
}
