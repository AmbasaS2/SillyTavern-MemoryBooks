// SPDX-License-Identifier: AGPL-3.0-only
import {objectEnd,parseCollectionJson} from './slothSingleRecovery.js';

function fail(code){
    throw Object.assign(new Error('Invalid Workshop response.'),{code:'STMB_SLOTH_'+code});
}

// Only strip framing outside the data. Never pick a nested object, a partial
// candidate list or one of several answers. Preserve quoted markup verbatim.
export function parseWorkshopObject(raw){
    let input=raw.trim();
    const thinking=/^<(think|analysis|reasoning)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>/i;
    while(thinking.test(input))input=input.replace(thinking,'').trimStart();
    const start=input.indexOf('{');
    const framing=s=>s.replace(/\[(?!(?:true|false|null)\])\/?\p{L}[\p{L} _-]*\]/gu,'');
    const prefix=framing(input.slice(0,start<0?undefined:start));
    if(start<0||/[}\[\]]|<\/?(?:think|analysis|reasoning)\b/i.test(prefix)){
        if(input.startsWith('[')){
            let value;
            try{value=JSON.parse(input);}catch{ /* non-JSON framing */ }
            if(Array.isArray(value))return fail('WORKSHOP_SCHEMA');
        }
        return fail('WORKSHOP_EXTRACTION');
    }
    const end=objectEnd(input,start);
    if(end<0){
        const body=input.slice(start).trimEnd();
        try{JSON.parse(body);}catch(e){
            if(/unexpected end|unterminated/i.test(e.message)||e.message.includes('position '+body.length+' '))
                return fail('WORKSHOP_INCOMPLETE');
        }
        return fail('MALFORMED_JSON');
    }
    if(/[{}\[\]]|<\/(?:think|analysis|reasoning)\s*>/i.test(framing(input.slice(end))))return fail('WORKSHOP_EXTRACTION');
    try{return parseCollectionJson(input.slice(start,end));}
    catch{return fail('MALFORMED_JSON');}
}
