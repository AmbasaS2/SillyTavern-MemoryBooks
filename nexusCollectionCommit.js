// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Safe best-effort World Info commit. Not a server-side atomic transaction.

const snapshot = value => JSON.stringify(value);
const isEqual = (a,b) => snapshot(a) === snapshot(b);

export async function commitSlothBooks(states,{loadFresh,save,withLocks,verifyOrigin,resetCache,verifyBeforeWrite}) {
    if(!Array.isArray(states) || states.length!==2 ||
        states[0].name===states[1].name ||
        states.some(s=>!s.name||!s.original?.entries||!s.staged?.entries)) {
        throw new Error('Two distinct, complete World Info snapshots are required.');
    }
    return commitVerifiedWorldInfoBooks(states,{loadFresh,save,withLocks,verifyOrigin,resetCache,verifyBeforeWrite},{label:'Two-book save'});
}

// Shared with Original rollback; callers retain their own staging, origin checks,
// and comparison rules. Acquire all book lanes in canonical order once.
export async function commitVerifiedWorldInfoBooks(states,{loadFresh,save,withLocks,verifyOrigin,resetCache,verifyBeforeWrite,verifyForward},{equals=isEqual,label='World Info save'}={}) {
    if(!Array.isArray(states) || !states.length ||
        new Set(states.map(s=>s.name)).size!==states.length ||
        states.some(s=>!s.name||!s.original?.entries||!s.staged?.entries)) {
        throw new Error('Distinct, complete World Info snapshots are required.');
    }
    if([loadFresh,save,withLocks,verifyOrigin,equals].some(fn=>typeof fn!=='function')) {
        throw new Error('Missing safe World Info transaction dependency.');
    }
    const ordered=[...states].sort((a,b)=>a.name.localeCompare(b.name));
    return await withLocks(ordered.map(s=>s.name),async()=>{
        verifyOrigin();
        // Preflight every book before writing, checking the first write target
        // last so its fresh snapshot can also serve as its immediate write guard.
        for(const state of [...ordered].reverse()){
            const fresh=await loadFresh(state.name);
            if(!equals(fresh,state.original)){
                throw new Error('World Info conflict in '+state.name+' before commit. No changes saved.');
            }
            verifyBeforeWrite?.(state.name,state.original);
        }
        const attempted=[];
        try {
            for(const [index,state] of ordered.entries()){
                // Later writes or an async forward guard introduce a new gap;
                // recheck those targets. The first preflight read immediately
                // preceding its write is sufficient otherwise (not server CAS).
                // Async guard is forward-only, never compensation.
                if(verifyForward)await verifyForward();
                if((index>0||verifyForward) && !equals(await loadFresh(state.name),state.original)){
                    throw new Error('World Info conflict in '+state.name+' during commit.');
                }
                verifyOrigin();
                verifyBeforeWrite?.(state.name,state.original);
                // A rejected request might still have persisted before throwing.
                attempted.push(state);
                await save(state.name,state.staged);
                const readBack=await loadFresh(state.name);
                if(!equals(readBack,state.staged)){
                    throw new Error('Read-back mismatch after writing '+state.name);
                }
            }
            // Earlier read-backs predate later saves. Verify each earlier book
            // again before allowing a caller to advance its chat checkpoint.
            for(const state of ordered.slice(0,-1)){
                if(!equals(await loadFresh(state.name),state.staged)){
                    throw new Error('World Info conflict in '+state.name+' after writing all books.');
                }
            }
            if(verifyForward)await verifyForward();
            verifyOrigin();
            return {success:true,saved:attempted.map(s=>s.name)};
        }catch(error){
            const recoveryFailures=[];
            for(const state of attempted.reverse()){
                try{
                    const now=await loadFresh(state.name);
                    if(equals(now,state.original)){
                        // ST saveWorldInfo mutates its client-side cache before HTTP.
                        if(verifyBeforeWrite) verifyBeforeWrite(state.name,state.staged,state.original);
                        if(typeof resetCache==='function') await resetCache(state.name,state.original);
                        continue; // Nothing persisted.
                    }
                    if(!equals(now,state.staged)){
                        recoveryFailures.push(state.name+': changed by another writer; unsafe to overwrite.');
                        continue;
                    }
                    verifyBeforeWrite?.(state.name,state.staged);
                    await save(state.name,state.original);
                    const restored=await loadFresh(state.name);
                    if(!equals(restored,state.original)){
                        recoveryFailures.push(state.name+': rollback verification failed.');
                    }
                }catch(e){
                    recoveryFailures.push(state.name+': '+(e?.message||String(e)));
                }
            }
            if(recoveryFailures.length){
                const issue=new Error(label+' failed. Partial data may remain in the affected lorebooks. '+recoveryFailures.join('; '));
                issue.partialRecovery=true;issue.cause=error;
                throw issue;
            }
            const restored=new Error(label+' failed; prior changes were rolled back or no writes occurred. '+(error?.message||String(error)),{cause:error});
            restored.partialRecovery=false;
            throw restored;
        }
    });
}

/** One staged operation across existing/new books. Creation has no atomic
 * delete-if-unchanged endpoint; never delete a possibly linked new file.
 * Existing writes are compensated only while the exact staged snapshot matches.
 */
export async function commitPreparedSlothBooks(states,{loadFresh,list,save,withLocks,verifyOrigin,
    verifyBeforeWrite,resetCache,verifyUnbound=async()=>{},link=async()=>{},verifyLinked=verifyOrigin,equals=isEqual}){
    if(!Array.isArray(states)||!states.length||new Set(states.map(s=>s.name.normalize('NFKC').toLowerCase())).size!==states.length||
        states.some(s=>!s.name||!s.original?.entries||!s.staged?.entries))throw Error('Distinct, complete World Info snapshots are required.');
    const ordered=[...states].sort((a,b)=>a.name.localeCompare(b.name));
    const names=async()=>new Set((await list()).map(n=>n.normalize('NFKC').toLowerCase()));
    const exists=(set,state)=>set.has(state.name.normalize('NFKC').toLowerCase());
    const read=async state=>exists(await names(),state)?await loadFresh(state.name):null;
    const expected=state=>state.isNew?null:state.original;
    return withLocks(ordered.map(s=>s.name),async()=>{
        verifyOrigin();
        await verifyUnbound();
        for(const state of ordered){
            if(!equals(await read(state),expected(state)))throw Error('World Info changed before saving: '+state.name);
            if(!state.isNew)verifyBeforeWrite?.(state.name,state.original);
        }
        const attempted=[];
        let linking=false;
        try{
            for(const state of ordered){
                if(!equals(await read(state),expected(state)))throw Error('World Info changed before saving: '+state.name);
                if(!state.isNew)verifyBeforeWrite?.(state.name,state.original);
                verifyOrigin();
                attempted.push(state);
                await save(state.name,state.staged);
                if(!equals(await read(state),state.staged))throw Error('World Info save could not be verified: '+state.name);
            }
            for(const state of ordered)if(!equals(await read(state),state.staged))throw Error('World Info changed during saving: '+state.name);
            verifyOrigin();await verifyUnbound();verifyOrigin();
            linking=true;await link();verifyLinked();
            for(const state of ordered)if(!equals(await read(state),state.staged))throw Error('World Info save could not be verified: '+state.name);
            verifyLinked();
            return {success:true,saved:ordered.map(s=>s.name)};
        }catch(cause){
            const uncertain=[];
            for(const state of attempted.reverse()){
                try{
                    const now=await read(state);
                    if(equals(now,expected(state))){
                        if(!state.isNew)resetCache?.(state.name,state.original);
                        continue;
                    }
                    // A new file can be linked or edited elsewhere. ST has no
                    // atomic delete-if-unchanged operation; retain it on failure.
                    if(state.isNew||!equals(now,state.staged)){uncertain.push(state.name);continue;}
                    verifyBeforeWrite?.(state.name,state.staged);
                    await save(state.name,state.original);
                    if(!equals(await read(state),state.original))uncertain.push(state.name);
                    else resetCache?.(state.name,state.original);
                }catch{uncertain.push(state.name);}
            }
            if(linking&&ordered.some(s=>s.autoLink||s.isNew))uncertain.push('character links');
            const error=new Error(uncertain.length?'The save failed and restoration could not be verified: '+[...new Set(uncertain)].join(', '):
                'The save failed. No changes remain in the affected lorebooks.',{cause});
            error.partialRecovery=!!uncertain.length;
            throw error;
        }
    });
}
