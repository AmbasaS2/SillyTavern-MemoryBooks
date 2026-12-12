// SPDX-License-Identifier: AGPL-3.0-only
// Shared user choices are mirrored only when explicitly edited. Legacy
// differences are not silently migrated (especially automatic AI and undo).
import { SLOTH_AUTOMATIC_DEFAULTS } from './slothAutomaticCollection.js';

const pairs=Object.freeze({
    slothAutoEnabled:'autoSummaryEnabled',
    slothAutoMode:'autoSummaryTriggerMode',
    slothAutoMessages:'autoSummaryInterval',
    slothAutoTokens:'autoSummaryTokenThreshold',
    slothAutoRollbackEnabled:'autoRollbackEnabled',
    slothMemoryReminders:'manualMemoryReminders',
    slothMemoryReminderInterval:'manualMemoryReminderInterval',
    slothHideRecent:'unhiddenEntriesCount',
    slothMaxResponseTokens:'maxTokens',
});
const other=Object.freeze({...pairs,...Object.fromEntries(Object.entries(pairs).map(([a,b])=>[b,a]))});
const automatic=new Set(['slothAutoEnabled','autoSummaryEnabled','slothAutoMode','autoSummaryTriggerMode','slothAutoMessages','autoSummaryInterval','slothAutoTokens','autoSummaryTokenThreshold']);
export function setSharedMemorySetting(params,key,value){
    const affected=new Set([key]);
    const set=(name,v)=>{params[name]=v;affected.add(name);};
    set(key,value);
    if(key==='slothHideAfter'){
        set('autoHideMode',value?(params.autoHideMode==='last'?'last':'all'):'none');
    }else if(key==='autoHideMode'){
        set('slothHideAfter',value==='all'||value==='last');
    }else if(other[key]){
        // Original 0 inherits the host output limit, while Sloth requires an
        // explicit positive budget for collection planning. Do not invent a cap.
        if(key!=='maxTokens'||value>0)set(other[key],value);
    }
    if(key==='slothHideAfter'||key==='autoHideMode'){
        delete params.autoHideAllMessages;delete params.autoHideLastMemory;
    }
    // Changing the trigger unit also shares the threshold for that unit.
    // Enabling collection adopts the originating mode's entire trigger setup.
    const sloth=key.startsWith('sloth');
    if(key==='slothAutoMode'||key==='autoSummaryTriggerMode'||((key==='slothAutoEnabled'||key==='autoSummaryEnabled')&&value===true)){
        const mode=sloth?(params.slothAutoMode==='messages'?'messages':'tokens'):(params.autoSummaryTriggerMode==='tokens'?'tokens':'messages');
        set('slothAutoMode',mode);set('autoSummaryTriggerMode',mode);
        const copy=(a,b,fallback,max)=>{
            const n=Number(params[sloth?a:b]);
            const v=Number.isSafeInteger(n)&&n>=1?Math.min(n,max):fallback;
            set(a,v);set(b,v);
        };
        if(mode==='messages'||key.endsWith('Enabled'))copy('slothAutoMessages','autoSummaryInterval',50,9999);
        if(mode==='tokens'||key.endsWith('Enabled'))copy('slothAutoTokens','autoSummaryTokenThreshold',sloth?SLOTH_AUTOMATIC_DEFAULTS.slothAutoTokens:4000,1000000);
    }
    return affected;
}
export function isSharedAutomaticSetting(key){return automatic.has(key);}
