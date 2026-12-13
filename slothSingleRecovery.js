// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Single-request collection only: preserve complete original rows; never invent
// source IDs, missing narrative, or completed outcomes to satisfy a validator.
import {findSlothSourceQuote} from './slothSourceQuote.js';

const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' ? value.trim() : '';
const int = value => (typeof value === 'number' || (typeof value === 'string' && /^\d+$/u.test(value.trim()))) &&
    Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value) : null;

export function collectionRanges(ids) {
    const ranges=[];
    for (const id of [...new Set(ids)].sort((a,b)=>a-b)) {
        const last=ranges.at(-1);
        if (last && id===last[1]+1) last[1]=id;
        else ranges.push([id,id]);
    }
    return ranges;
}

// Do not repair characters inside a narrative string. A missing closing
// string/object is NOT manufactured; recover only wholly received JSON rows.
function stripTrailingCommas(input) {
    let result='',quoted=false,escaped=false;
    const trailing=/\s*[\]}]/uy;
    for (let i=0;i<input.length;i++) {
        const c=input[i];
        if (quoted) {
            result+=c;
            if (escaped) escaped=false;
            else if (c==='\\') escaped=true;
            else if (c==='"') quoted=false;
        } else if (c==='"') { quoted=true; result+=c; }
        else if (c===',') {
            trailing.lastIndex=i+1;
            if (!trailing.test(input)) result+=c;
        } else result+=c;
    }
    return result;
}

function parseCollectionJson(input) {
    try { return JSON.parse(input); }
    catch { return JSON.parse(stripTrailingCommas(input)); }
}

function objectEnd(input,start) {
    const stack=[];
    let quoted=false,escaped=false;
    for (let i=start;i<input.length;i++) {
        const c=input[i];
        if (quoted) {
            if (escaped) escaped=false;
            else if (c==='\\') escaped=true;
            else if (c==='"') quoted=false;
            continue;
        }
        if (c==='"') quoted=true;
        else if (c==='{' || c==='[') stack.push(c);
        else if (c==='}' || c===']') {
            if (stack.pop()!==(c==='}'?'{':'[')) return -1;
            if (!stack.length) return i+1;
        }
    }
    return -1;
}
export {objectEnd,parseCollectionJson};
function readRows(input,start) {
    const rows=[];
    let i=start,invalid=0;
    for (;;) {
        while (/\s/u.test(input[i]??'')) i++;
        if (input[i]===']') return {rows,end:i+1,invalid};
        if (input[i]!=='{') return {rows,end:-1,invalid};
        const end=objectEnd(input,i);
        if (end<0) return {rows,end:-1,invalid};
        try { rows.push(parseCollectionJson(input.slice(i,end))); }
        catch { invalid++; }
        i=end;
        while (/\s/u.test(input[i]??'')) i++;
        if (input[i]===']') return {rows,end:i+1,invalid};
        if (input[i]!==',') return {rows,end:-1,invalid};
        i++;
    }
}
// Normalize only recognizable field/format differences. Never invent a
// message ID, a target UID, a narrative fact or a completed outcome.
export function normalizeSlothCollectionFormat(raw,{manualApproval=false}={}) {
    if(!record(raw))return raw;
    const aliases=(row,fields)=>{
        const next={...row};
        for(const [name,alternatives] of Object.entries(fields)){
            if(next[name]!=null)continue;
            const matches=Object.keys(row).filter(key=>[name,...alternatives].includes(key.toLowerCase())&&row[key]!=null);
            if(matches.length===1||matches.length>1&&matches.every(key=>JSON.stringify(row[key])===JSON.stringify(row[matches[0]])))
                next[name]=row[matches[0]];
        }
        return next;
    };
    const prose=value=>Array.isArray(value)&&value.length&&value.every(item=>typeof item==='string')?value.join('\n'):value;
    const list=value=>record(value)?[value]:value;
    const fields={title:[],complete:['completed','is_complete'],reason:[],segments:['range','source_ranges'],messageIds:['messageids','message_ids'],timeline:['date'],scene:['summary','body','content'],result:['outcome'],keywords:['keyword']};
    const normalizeScene=row=>{
        if(!record(row))return row;
        let next=aliases(row,fields);
        for(const key of ['scene','result','timeline'])if(next[key]!==undefined)next[key]=prose(next[key]);
        // A model sometimes sends the entire formatted entry as content.
        // Split recognized headings without changing the text in each section.
        if(typeof next.scene==='string'){
            const sections=next.scene.trim().match(/^(?:(?:\*\*Timeline\*\*|#{1,6}\s*Timeline|Timeline)\s*:\s*([^\r\n]+)\r?\n\s*)?(?:\*\*Scene\*\*|#{1,6}\s*Scene|Scene:)\s*\r?\n([\s\S]+?)\r?\n\s*(?:\*\*Result\*\*|#{1,6}\s*Result|Result:)\s*(?:\r?\n)?([\s\S]+)$/i);
            if(sections&&(!text(next.result)||text(next.result)===text(sections[3]))){
                next={...next,scene:sections[2].trim(),result:text(next.result)||sections[3].trim()};
                if(!text(next.timeline)&&sections[1])next.timeline=sections[1].trim();
            }
        }
        if(typeof next.complete==='string'){
            const flag=next.complete.trim().toLowerCase();
            if(['true','yes','complete','completed','1'].includes(flag))next.complete=true;
            if(['false','no','open','incomplete','unfinished','0'].includes(flag))next.complete=false;
        }else if(next.complete===1||next.complete===0)next.complete=next.complete===1;
        if(typeof next.keywords==='string')next.keywords=[next.keywords];
        // An explicit human decision may retain usable prose even without a
        // separately supplied result; label the omission instead of inventing it.
        if(manualApproval&&next.complete!==false&&(next.complete===true||next.complete==null)){
            if(!text(next.scene)&&text(next.result))next.scene=next.result;
            if(text(next.scene)&&!text(next.result)){
                if(!text(next.title))next.title=next.scene.trim().split(/\r?\n/)[0].slice(0,180);
                next.result='No separate result supplied.';
            }
        }
        return next;
    };
    const normalizeEdit=row=>{
        if(!record(row))return row;
        const next=aliases(row,{kind:['type'],action:['operation'],uid:[],title:[],content:[],text:[],find:['old_text','oldtext'],section:[],keywords:['keyword'],evidence:[]});
        if(typeof next.kind==='string'){
            const key=next.kind.trim().toLowerCase();
            next.kind=({'anchor':'lt','core memory':'core','current continuity':'continuity'})[key]??key;
        }
        if(typeof next.action==='string')next.action=next.action.trim().toLowerCase().replace(/[ -]+/g,'_');
        if(next.action==='create'&&next.content==null&&typeof next.text==='string')next.content=next.text;
        if(next.action!=='create'&&next.text==null&&typeof next.content==='string')next.text=next.content;
        for(const key of ['content','text','find'])if(next[key]!==undefined)next[key]=prose(next[key]);
        if(typeof next.keywords==='string')next.keywords=[next.keywords];
        if(record(next.evidence))next.evidence=[next.evidence];
        return next;
    };
    const next=aliases(raw,{events:[],edits:[],deferred:[]});
    for(const [name,normalize] of [['events',normalizeScene],['edits',normalizeEdit],['deferred',normalizeScene]]){
        if(next[name]===undefined)continue;
        const rows=list(next[name]);
        if(Array.isArray(rows))next[name]=rows.map(normalize);
    }
    return next;
}

// Prose labels and numeric citations (even unfinished ones) are not
// response containers. Keep a possible JSON wrapper intact, including
// arrays with scalar prefixes such as [12, {"events": ...}].
function proseBracket(input,start){
    if(input[start]!=='[')return false;
    const arrayPayload=/\s*(?:(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)\s*,\s*)*["[{]/uy;
    arrayPayload.lastIndex=start+1;
    return !arrayPayload.test(input);
}

// Skip outer reasoning only. A tag inside a JSON string is user data.
function collectionAnswer(raw){
    const input=String(raw??'').trim();
    const token=/<(think|analysis|reasoning)\b[^>]*>|[{\[]/gi;
    let start=0,out='',match;
    while((match=token.exec(input))){
        if(match[1]){
            const close='</'+match[1]+'>';
            const closing=new RegExp(close,'ig');
            closing.lastIndex=token.lastIndex;
            const end=closing.exec(input)?.index??-1;
            if(end<0)return '';
            out+=input.slice(start,match.index);
            start=token.lastIndex=end+close.length;
        }else{
            if(proseBracket(input,match.index))continue;
            const end=objectEnd(input,match.index);
            if(end<0)break;
            token.lastIndex=end;
        }
    }
    return (out+input.slice(start)).trim();
}

export function parseCompleteSlothObject(raw){
    if(record(raw))return raw;
    const input=collectionAnswer(raw);
    let answer=null;
    const invalid=()=>{throw Object.assign(new Error("The AI response was incomplete or unreadable."),{code:"STMB_SLOTH_MALFORMED_JSON"});};
    const open=/[{\[]/g;
    for(let m;(m=open.exec(input));){
        if(proseBracket(input,m.index))continue;
        const end=objectEnd(input,m.index);
        if(end<0)return invalid();
        const part=input.slice(m.index,end);
        open.lastIndex=end;
        let parsed;
        try{parsed=parseCollectionJson(part);}catch{
            if(!/^\{[\p{L}\s_-]+\}$/u.test(part))return invalid();
            continue;
        }
        if(answer||!record(parsed))return invalid();
        answer=parsed;
    }
    return answer??invalid();
}

/** Live collection: read one complete response. */
export function parseWholeSlothCollection(raw) {
    const value=parseCompleteSlothObject(raw);
    const events=value.events??value.scenes??value.Events??value.Scenes;
    const edits=value.edits??value.nexusEdits??value.nexus_edits??value.Edits;
    const deferred=value.deferred??value.Deferred??[];
    const list=v=>record(v)?[v]:v;
    if(events==null&&edits==null&&value.deferred==null&&value.Deferred==null)throw Object.assign(new Error('The AI response contains no collection fields.'),{code:'STMB_SLOTH_MALFORMED_JSON'});
    const result=normalizeSlothCollectionFormat({...value,events:list(events??[]),edits:list(edits??[]),deferred:list(deferred)});
    if(!Array.isArray(result.events)||!Array.isArray(result.edits)||!Array.isArray(result.deferred))
        throw Object.assign(new Error('The AI response was incomplete or unreadable.'),{code:'STMB_SLOTH_MALFORMED_JSON'});
    return result;
}

/** The model chooses incident boundaries and completion; the code checks actual IDs. */
export function prepareWholeSlothScenes(raw,sourceIds) {
    if(!record(raw)||!Array.isArray(raw.events)||!Array.isArray(raw.deferred??[])||
        !sourceIds.length||sourceIds.some((id,i)=>!Number.isSafeInteger(id)||id<0||(i&&id<=sourceIds[i-1])))
        throw new Error('Invalid original collection source.');
    const allowed=new Set(sourceIds),events=[],deferred=[],scenes=[];
    const add=(row,index,open)=>{
        if(!record(row))throw new Error('The AI response was incomplete or unreadable.');
        const range=sourceFor(row,sourceIds,allowed);
        if(range.invalid)throw Object.assign(new Error('Scene source range is invalid.'),{code:'STMB_SLOTH_SOURCE_RANGE'});
        const item={id:'event-'+(index+1),title:text(row.title)||text(row.result),reason:text(row.reason),
            result:text(row.result),segments:collectionRanges(range.ids),messageIds:range.ids,start:range.ids[0],end:range.ids.at(-1)};
        if(open||row.complete===false){deferred.push({...item,explicitOpen:true});return;}
        const body=text(row.scene)||text(row.result);
        if(!body)throw Object.assign(new Error('Scene body or outcome is missing or invalid.'),{code:'STMB_SLOTH_SCENE_BODY'});
        // The AI has already declared this a completed memory. Preserve its
        // supplied prose even if it did not split out a separate Result.
        const result=text(row.result)||'No separate result supplied.';
        const title=(item.title||body.split(/\r?\n/u)[0]||'Scene').slice(0,180),date=text(row.timeline).replace(/\s*\r?\n\s*/gu,' ')||'Unknown';
        const keywords=[...new Set((Array.isArray(row.keywords)?row.keywords:[]).filter(k=>typeof k==='string').map(k=>k.trim()).filter(Boolean))].slice(0,16);
        const event={...item,title,result:result.replace(/\s*\r?\n\s*/gu,' ')};
        events.push(event);
        scenes.push({...event,content:'**Timeline**: '+date+'\n\n**Scene**\n'+body+'\n\n**Result**\n'+event.result,keywords});
    };
    raw.events.forEach((row,i)=>add(row,i,false));
    (raw.deferred??[]).forEach((row,i)=>add(row,raw.events.length+i,true));
    events.sort((a,b)=>a.end-b.end);scenes.sort((a,b)=>a.end-b.end);
    // Completed memories own their collected source. An overlapping open row
    // does not undo completed coverage; only its uncovered source stays pending.
    for(const scene of scenes)scene.collectedRanges=collectionRanges(scene.messageIds);
    const covered=new Set(scenes.flatMap(s=>s.messageIds));
    const remaining=deferred.flatMap(row=>{
        const messageIds=row.messageIds.filter(id=>!covered.has(id));
        return messageIds.length?[{...row,messageIds,segments:collectionRanges(messageIds),
            start:messageIds[0],end:messageIds.at(-1)}]:[];
    });
    const assigned=new Set([...events,...remaining].flatMap(event=>event.messageIds));
    return {plan:{events,deferred:remaining,sourceIds,start:sourceIds[0],end:sourceIds.at(-1),fullyCollected:sourceIds.every(id=>covered.has(id))},
        scenes,skippedScenes:0,pendingRanges:collectionRanges(sourceIds.filter(id=>!covered.has(id))),
        unclassifiedRanges:collectionRanges(sourceIds.filter(id=>!assigned.has(id)))};
}

export function parseSingleSlothCollectionDraft(raw,phase='Single collection',options={}) {
    const input=collectionAnswer(raw);
    // The first recognized top-level object, including fenced/prose wrappers.
    const match=/\{\s*"(?:events|deferred|edits)"\s*:/u.exec(input);
    const start=match?.index??input.indexOf('{');
    if (start>=0) {
        const end=objectEnd(input,start);
        if (end>start) {
            try {
                const parsed=normalizeSlothCollectionFormat(parseCollectionJson(input.slice(start,end)),options);
                if (record(parsed) && (Array.isArray(parsed.events)||Array.isArray(parsed.edits))) return parsed;
            } catch { /* keep complete original rows below */ }
        }
        const recovered={events:[],deferred:[],edits:[]};
        const seen=new Set(),closed=new Set(),invalid=new Set();
        let i=start+1;
        for (;;) {
            while (/\s/u.test(input[i]??'')) i++;
            const key=/^"(events|deferred|edits)"\s*:\s*\[/u.exec(input.slice(i));
            if (!key || seen.has(key[1])) break;
            const name=key[1];seen.add(name);
            const part=readRows(input,i+key[0].length);
            recovered[name]=part.rows;
            if (part.invalid) invalid.add(name);
            if (part.end<0) break;
            closed.add(name);
            i=part.end;
            while (/\s/u.test(input[i]??'')) i++;
            if (input[i]!==',') break;
            i++;
        }
        if (recovered.events.length||recovered.deferred.length||recovered.edits.length) {
            // An unreceived event or deferred tail might own any of the input.
            // Save usable prose but do not consume/hide uncertain source IDs.
            recovered.recoveryUncertain=!closed.has('events') || (seen.has('deferred')&&!closed.has('deferred')) ||
                (!closed.has('deferred')&&!seen.has('edits')) || invalid.has('events') || invalid.has('deferred');
            recovered.recoveredIncompleteEdits=!closed.has('edits')||invalid.has('edits');
            return normalizeSlothCollectionFormat(recovered,options);
        }
    }
    throw Object.assign(new Error(phase+': no complete collection rows could be recovered. The response is available for review.'),{
        code:'STMB_SLOTH_MALFORMED_JSON',rawResponse:String(raw??''),
    });
}

function readRange(value) {
    if (typeof value==='string') {
        const match=/^\s*#?(\d+)(?:\s*[-–—:]\s*#?(\d+))?\s*$/u.exec(value);
        if (match) return [int(match[1]),int(match[2]??match[1])];
    }
    if (Array.isArray(value)&&value.length===1&&int(value[0])!==null) return [int(value[0]),int(value[0])];
    if (Array.isArray(value)&&value.length===2) return value.map(int);
    if (record(value)) return [int(value.start),int(value.end)];
    const id=int(value);
    return id===null?null:[id,id];
}
function startIndexFor(ids,min) {
    let lo=0, hi=ids.length;
    while (lo<hi) {
        const mid=lo+Math.floor((hi-lo)/2);
        if (ids[mid]<min) lo=mid+1;
        else hi=mid;
    }
    return lo;
}

function sourceFor(row,sourceIds,allowed) {
    const known=new Set();
    let invalid=false,unknown=false;
    const explicit=row?.messageIds;
    if (Array.isArray(explicit)&&row?.segments===undefined&&row?.ranges===undefined) {
        for (const item of explicit.flat(Infinity)) {
            const id=int(item);
            if (id===null) { invalid=true;unknown=true; }
            else if (!allowed.has(id)) invalid=true;
            else known.add(id);
        }
    } else {
        const raw=row?.segments??row?.ranges??(row?.start!==undefined&&row?.end!==undefined?{start:row.start,end:row.end}:null);
        const pairs=typeof raw==='string'&&raw.includes(',') ? raw.split(',') :
            Array.isArray(raw) && !(raw.length===2&&raw.every(v=>int(v)!==null))?raw:[raw];
        const visit=value=>{
            const pair=readRange(value);
            // Explicit nested lists longer than a pair contain individual IDs,
            // not an invented inclusive range from their first to last ID.
            if (Array.isArray(value)&&(!pair||pair.includes(null))&&value.length) {
                if(value.length===2&&!value.some(Array.isArray)&&!value.some(record)&&
                    !value.some(v=>typeof v==='string'&&/[-–—:]/u.test(v))) {
                    invalid=true;unknown=true;
                }
                for(const part of value) visit(part);
                return;
            }
            if (!pair||pair[0]===null||pair[1]===null||pair[0]>pair[1]) { invalid=true;unknown=true;return; }
            const [a,b]=pair;
            if (a<sourceIds[0]||b>sourceIds.at(-1)) invalid=true;
            // Actual input IDs only: gaps from earlier saved memories are not
            // fictitious new messages, even for a single broad range.
            const start=startIndexFor(sourceIds,a);
            if (start===sourceIds.length||sourceIds[start]>b) invalid=true;
            for (let i=start;i<sourceIds.length&&sourceIds[i]<=b;i++) known.add(sourceIds[i]);
        };
        for(const value of pairs) visit(value);
    }
    const ids=[...known].sort((a,b)=>a-b);
    return {ids,invalid:invalid||!ids.length,unknown:unknown||!ids.length};
}

function unwrapClosureQuote(quote, original) {
    if (typeof original!=='string') return '';
    const pairs={'"':'"','“':'”','‘':'’','「':'」','『':'』'};
    const closer=pairs[quote[0]];
    if (!closer||!quote.endsWith(closer)) return '';
    const inner=quote.slice(1,-1).trim();
    if (inner.length<8||Object.hasOwn(pairs,inner[0])||Object.values(pairs).includes(inner.at(-1))) return '';
    const start=original.indexOf(inner);
    return start>=0&&start===original.lastIndexOf(inner)?inner:'';
}

export function normalizeSingleSlothPlan(raw,sourceIds,{originalMessages=[],relaxedQuality=false,checkClosure=true}={}) {
    if (!record(raw)||!Array.isArray(sourceIds)||!sourceIds.length||
        sourceIds.some((id,i)=>!Number.isSafeInteger(id)||id<0||(i&&id<=sourceIds[i-1]))) {
        throw new Error('Invalid original collection source.');
    }
    const originals=checkClosure?new Map(originalMessages.map(m=>[m.id,m.mes])):null;
    const allowed=new Set(sourceIds);
    const events=[],deferred=[];
    let uncertain=raw.recoveryUncertain===true || !Array.isArray(raw.events) ||
        (Object.hasOwn(raw,'deferred')&&!Array.isArray(raw.deferred));
    let invalidScenes=0;
    const issues=[];
    const postpone=(row,range,reason,explicitOpen=false)=>{
        uncertain ||= range.unknown;
        if (range.ids.length) deferred.push({title:text(row?.title),reason,explicitOpen,
            segments:collectionRanges(range.ids),messageIds:range.ids});
    };
    for (const [i,row] of (Array.isArray(raw.events)?raw.events:[]).entries()) {
        const range=sourceFor(row,sourceIds,allowed);
        const complete=row?.complete===true||text(row?.complete).toLowerCase()==='true'||
            (relaxedQuality&&row?.complete==null&&Boolean(text(row?.scene)&&text(row?.result)));
        const explicitlyOpen=row?.complete===false||text(row?.complete).toLowerCase()==='false';
        const result=text(row?.result);
        if (!complete||range.invalid||!result) {
            if (complete||(!checkClosure&&!explicitlyOpen)) {
                invalidScenes++;
                if(relaxedQuality)issues.push({type:'scene',row:i+1,
                    title:text(row?.title),reason:range.invalid?'Scene source range is invalid.':!result?'Scene has no recorded outcome.':'Scene completion is missing or invalid.',
                    segments:collectionRanges(range.ids)});
            }
            postpone(row,range,text(row?.reason)||'Unfinished or unverified incident.',explicitlyOpen);
            continue;
        }
        const title=(text(row.title)||result).slice(0,180);
        const closure=checkClosure?row.closure:null;
        const quote=text(closure?.quote);
        let id=int(closure?.messageId);
        const original=checkClosure&&range.ids.includes(id)?originals.get(id):null;
        let verbatim=quote&&findSlothSourceQuote(original,quote);
        // Repair a wrong ID only for a unique literal occurrence. Typography
        // normalization and extra delimiters apply only to the cited turn.
        if(!verbatim&&quote){
            const matches=range.ids.filter(sourceId=>{
                const message=originals.get(sourceId);
                return typeof message==='string'&&message.includes(quote);
            });
            if(matches.length===1&&(quote.length>=8||quote===originals.get(matches[0]).trim())) {
                id=matches[0];verbatim=quote;
            } else verbatim=unwrapClosureQuote(quote,original);
        }
        // A closure quotation is a writing aid, not a prerequisite for a
        // structurally usable Scene. Omit unmatched quotes in normal collection;
        // explicit open incidents and source-range checks still control coverage.
        if(checkClosure&&!relaxedQuality&&closure!=null&&originals.size&&!verbatim){
            const reason='Closure quote does not match an original message inside this Scene range.';
            issues.push({type:'scene',row:i+1,reason,segments:collectionRanges(range.ids)});
            invalidScenes++;
            postpone(row,range,reason);
            continue;
        }
        events.push({id:'event-'+(i+1),title,reason:text(row.reason),result,segments:collectionRanges(range.ids),
            messageIds:range.ids,start:range.ids[0],end:range.ids.at(-1),
            ...(verbatim?{closure:{messageId:id,quote:verbatim}}:{}),
            ...(row.closingExchange===true?{closingExchange:true}:{})});
    }
    for (const row of Array.isArray(raw.deferred)?raw.deferred:[]) {
        const range=sourceFor(row,sourceIds,allowed);
        // Even a malformed range may contain real pending IDs; retain them.
        postpone(row,range,text(row?.reason)||'Unfinished or unclassified incident.',true);
    }
    // A duplicate classification of the SAME incident as both finished and
    // open is not a completed memory. Do not infer closure from its prose.
    // Distinct scenes may legitimately share only a boundary message.
    const completed=events.filter(event=>{
        const conflicting=deferred.some(open=>open.explicitOpen&&(
            JSON.stringify(open.messageIds)===JSON.stringify(event.messageIds) ||
            (open.title&&open.title.toLowerCase()===event.title.toLowerCase()&&
                event.messageIds.some(id=>open.messageIds.includes(id)))));
        if (!conflicting) return true;
        invalidScenes++;
        if(!checkClosure)issues.push({type:'scene',row:Number(event.id.slice(6)),title:event.title,
            reason:'Conflicting completed and unfinished classification.',segments:event.segments});
        deferred.push({...event,reason:'Conflicting completed and unfinished classification.'});
        return false;
    });
    const assigned=new Set([...completed,...deferred].flatMap(event=>event.messageIds));
    const missing=sourceIds.filter(id=>!assigned.has(id));
    if (missing.length) deferred.push({reason:'Unclassified source.',unclassified:true,segments:collectionRanges(missing),messageIds:missing});
    completed.sort((a,b)=>a.end-b.end);
    return {events:completed,deferred,sourceIds:[...sourceIds],start:sourceIds[0],end:sourceIds.at(-1),
        fullyCollected:!uncertain&&!deferred.length,uncertain,invalidScenes,issues};
}

// Reference ranges describe the evidence a Scene actually read. Collected
// ranges are the subset safe to remove from future collection and Hide.
// Any deferred or failed row wins ONLY for collection progress, not for prose.
export function finalizeSingleSlothScenes(plan,drafts) {
    const pending=new Set(plan.deferred.flatMap(event=>event.messageIds));
    const skipped=plan.events.filter(event=>!drafts.has(event.id));
    for (const event of skipped) for (const id of event.messageIds) pending.add(id);
    if (plan.uncertain) for (const id of plan.sourceIds) pending.add(id);
    const scenes=[],seen=new Set();
    for (const event of plan.events) {
        const draft=drafts.get(event.id);
        if (!draft) continue;
        const key=JSON.stringify([event.title,event.segments,draft.content]);
        if (seen.has(key)) continue;
        seen.add(key);
        scenes.push({...draft,collectedRanges:collectionRanges(event.messageIds.filter(id=>!pending.has(id)))});
    }
    return {scenes,skippedScenes:plan.invalidScenes+skipped.length,pendingRanges:collectionRanges([...pending])};
}

// Draft reuse is deliberately bound to the original chat, source, and both
// lorebook snapshots. Never apply a paid draft to a different branch or book.
export function sameSlothDraftBinding(record,binding) {
    return record?.version===1 && typeof record.raw==='string' &&
        JSON.stringify(record.binding)===JSON.stringify(binding);
}


// A new request uses the original evidence, including hidden collected turns.
 // Drop rows that refer exclusively to verified collected IDs, or repeat the
 // exact saved title and reference IDs. Never modify the frozen saved Scenes.
export function filterSlothLockedRetryRows(raw,sourceIds,lockedScenes) {
    if(!Array.isArray(raw?.events)||!lockedScenes.length)return raw;
    const allowed=new Set(sourceIds),collected=new Set();
    for(const scene of lockedScenes){
        for(const id of scene.messageIds??[]){
            if((scene.collectedRanges??[]).some(([a,b])=>a<=id&&id<=b))collected.add(id);
        }
    }
    const pending=row=>{
        const range=sourceFor(row,sourceIds,allowed);
        if(range.invalid)return true;
        if(range.ids.every(id=>collected.has(id)))return false;
        return !lockedScenes.some(scene=>text(scene.title).toLowerCase()===text(row?.title).toLowerCase()&&
            JSON.stringify(scene.messageIds)===JSON.stringify(range.ids));
    };
    return {...raw,events:raw.events.filter(pending),
        ...(Array.isArray(raw.deferred)?{deferred:raw.deferred.filter(pending)}:{})};
}

// The recovery editor contains only unapplied rows. Previously saved Scenes
// are retained as immutable inputs for range accounting, not regenerated.
export function joinSlothRecoveryScenes(raw,lockedScenes=[]) {
    if (!lockedScenes.length) return raw;
    const rows=lockedScenes.map(scene=>({title:scene.title,complete:true,reason:scene.reason,
        result:scene.result,segments:scene.segments,closure:scene.closure}));
    return {...raw,events:[...rows,...(Array.isArray(raw.events)?raw.events:[])],
        recoveryUncertain:raw.recoveryUncertain===true||!Array.isArray(raw.events)};
}

export function buildSlothPendingDraft(raw,scenes,lockedCount,pendingEdits,issues=[]) {
    const saved=new Set(scenes.map(scene=>Number(scene.id.slice(6))-1));
    return {
        events:(Array.isArray(raw.events)?raw.events:[]).filter((_,i)=>!saved.has(i+lockedCount)),
        deferred:raw.deferred??[],
        edits:pendingEdits??[],
        ...(issues.length?{recoveryIssues:issues.map(({type,row,title,reason,segments})=>({type,row,title,reason,segments}))}:{}),
        ...(raw.recoveryUncertain===true?{recoveryUncertain:true}:{}),
        ...(raw.recoveredIncompleteEdits===true?{recoveredIncompleteEdits:true}:{}),
    };
}

// This receipt is produced only after verified World Info commits. It is
// distinct from an uncommitted draft and cannot authorize a different chat,
// edited original source, or independently modified lorebooks.
export function canReplaySlothPartial(record,{chatKey,roles,books,fingerprint}={}) {
    const saved=record?.partial;
    const original=record?.binding;
    const ids=saved?.sourceIds,chunk=saved?.chunkIds;
    return record?.version===1&&saved?.version===1&&typeof record.raw==='string'&&
        original?.chatKey===chatKey&&original.roles?.nexus===roles?.nexus&&original.roles?.memory===roles?.memory&&
        Array.isArray(ids)&&ids.length>0&&ids.every((id,i)=>Number.isSafeInteger(id)&&id>=0&&(!i||id>ids[i-1]))&&
        Array.isArray(chunk)&&chunk.length>0&&chunk.every((id,i)=>ids.includes(id)&&(!i||id>chunk[i-1]))&&
        Array.isArray(saved.lockedScenes)&&Array.isArray(saved.committedEdits)&&
        JSON.stringify(saved.books)===JSON.stringify(books)&&
        JSON.stringify(original.fingerprint)===JSON.stringify(fingerprint);
}

export function slothEditSignature(edit) {
    return JSON.stringify(['kind','action','uid','find','text','section','title','content','supersession','keywords']
        .map(key=>key==='uid'&&edit?.[key]!=null?String(edit[key]):edit?.[key]??null));
}
