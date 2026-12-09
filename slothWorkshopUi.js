// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Workshop-only presentation. No server or AI dependencies.
import {isCompletedSceneEntry, sceneNumberFromTitle} from './nexusSceneRotation.js';
import {SPLIT_ARCHIVE} from './nexusSceneSplitArchives.js';
import {normalizeSlothSideKeywords} from './slothSidePrompts.js';

/** Count completed Scenes without the originals retained for recovery. */
export function readSlothWorkshopScenes(book){
    if(!book?.entries)return null;
    let total=0;
    const alwaysOn=[];
    for(const entry of Object.values(book.entries)){
        if(!entry || entry[SPLIT_ARCHIVE] || entry.STMB_slothSceneMergedInto || !isCompletedSceneEntry(entry))continue;
        total++;
        if(entry.constant===true && !entry.disable)alwaysOn.push(entry);
    }
    return {total,alwaysOn};
}

export function recentSlothWorkshopScenes(scenes){
    return [...scenes.alwaysOn].sort((a,b)=>sceneNumberFromTitle(b.comment)-sceneNumberFromTitle(a.comment)).slice(0,3);
}

export const SLOTH_RECALL_CHOICES = [
    ['constant','Always on','STMemoryBooks_SlothRecallConstant','fa-solid fa-circle'],
    ['keyword','Keywords','STMemoryBooks_SlothRecallKeywords','fa-solid fa-circle'],
    ['vector','Vector','STMemoryBooks_NexusRecallVector','fa-solid fa-link'],
    ['disabled','No injection','STMemoryBooks_SlothRecallDisabled','fa-solid fa-ban'],
];
const preserve=['preserve','Keep unchanged','STMemoryBooks_SlothWorkshopKeep','fa-solid fa-minus'];
const allChoices=[preserve,...SLOTH_RECALL_CHOICES];

/** Native disclosure, compact icons and labels, and a form-local select.
 * Opening the Workshop must never run the settings-page persistence handler.
 */
export function renderWorkshopRecallField(kind,label,allowed,t,html,{iconOnly=false,currentMode=null,currentModes=null,needsKeywords=false,lockedReason=null}={}){
    const options=allChoices.filter(([mode])=>allowed.includes(mode));
    const keep=t(preserve[1],preserve[2]);
    const field='stmb-workshop-recall-'+kind;
    const modeIcon=(mode,labelOverride)=>{
        const choice=allChoices.find(row=>row[0]===mode)||preserve;
        const name=labelOverride??t(choice[1],choice[2]);
        return '<span class="stmb-sloth-recall-icon" data-mode="'+html(choice[0])+'" title="'+html(name)+'" aria-label="'+html(name)+'"><i class="'+html(choice[3])+'" aria-hidden="true"></i></span>';
    };
    if(!options.length)return '<div class="stmb-workshop-recall-row stmb-workshop-locked-row"><span id="'+html(field)+'-label">'+html(label)+'</span><div class="stmb-workshop-current-mode">'+modeIcon(currentMode)+' <i class="fa-solid fa-lock" title="'+html(lockedReason||t('Protected entry','STMemoryBooks_Workshop_RecallProtected'))+'" aria-label="'+html(lockedReason||t('Protected entry','STMemoryBooks_Workshop_RecallProtected'))+'"></i></div></div>';
    if(iconOnly){
        // Aggregate displays are separate from the draft's preserve sentinel.
        // Selecting an already-uniform role must still be an explicit change.
        const aggregate=Array.isArray(currentModes);
        const initial=aggregate?'preserve':currentMode||'preserve',currentChoice=allChoices.find(row=>row[0]===initial)||preserve;
        const actual=aggregate?SLOTH_RECALL_CHOICES.filter(row=>currentModes.includes(row[0])):[];
        const emptyName=aggregate&&!actual.length?t('No entries found','STMemoryBooks_Profile_AlsoIncludeNoEntries'):'';
        const currentName=aggregate?(actual.length?actual.map(row=>t(row[1],row[2])).join(' · '):emptyName):t(currentChoice[1],currentChoice[2]);
        const currentPreview=aggregate?'<span data-workshop-current-preview title="'+html(currentName)+'" aria-label="'+html(currentName)+'">'+
            (actual.length?actual.map(row=>modeIcon(row[0])).join(''):modeIcon('preserve',emptyName))+'</span>':'';
        const individual=kind.startsWith('entry-');
        return '<div class="stmb-workshop-recall-row stmb-workshop-icon-row">'+
            (individual?'<input type="checkbox" class="stmb-workshop-recall-check" data-workshop-recall-check="'+html(kind)+'" aria-label="'+html(label)+'">':'')+
            '<span id="'+html(field)+'-label" class="stmb-sloth-recall-label">'+html(label)+'</span>'+
            '<div class="stmb-workshop-recall-value">'+
            '<select hidden aria-labelledby="'+html(field)+'-label" data-recall-kind="'+html(kind)+'" data-current-mode="'+html(initial)+'">'+options.map(([value,source,key])=>'<option value="'+html(value)+'">'+html(t(source,key))+'</option>').join('')+
            '</select><details name="stmb-workshop-recall" class="stmb-workshop-recall-picker stmb-workshop-icon-picker"><summary aria-label="'+html(label+' · '+currentName)+'">'+
            '<span class="stmb-workshop-mode-control">'+
            currentPreview+'<span data-workshop-target-icon'+(aggregate?' hidden':'')+'>'+modeIcon(initial)+'</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>'+
            '<span data-workshop-recall-label class="stmb-workshop-sr-only">'+html(aggregate?currentName:keep)+'</span></span></summary><div class="stmb-workshop-recall-options" role="group" aria-labelledby="'+html(field)+'-label">'+
            options.filter(([value])=>value!=='preserve').map(([value,source,key])=>'<button type="button" data-workshop-recall-choice="'+html(value)+'" data-mode="'+html(value)+'" aria-pressed="'+String(value===initial)+'" aria-label="'+html(t(source,key))+'" title="'+html(t(source,key))+'">'+modeIcon(value)+'</button>').join('')+
            '</div></details></div>'+
            (needsKeywords?'<label class="stmb-workshop-keywords" hidden><span>'+html(t('Enter keywords to enable keyword recall','STMemoryBooks_Workshop_RecallKeywordsInput'))+'</span><input type="text" class="text_pole" maxlength="800" data-workshop-recall-keywords="'+html(kind)+'" placeholder="'+html(t('Separate keywords with commas','STMemoryBooks_Workshop_RecallKeywordsHint'))+'"></label>':'')+
            '</div>';
    }
    return '<div class="stmb-workshop-recall-row"><span id="'+html(field)+'-label" class="stmb-sloth-recall-label">'+html(label)+'</span>'+
        '<div class="stmb-workshop-recall-value"><select hidden aria-labelledby="'+html(field)+'-label" data-recall-kind="'+html(kind)+'">'+
        options.map(([value,source,key])=>'<option value="'+html(value)+'">'+html(t(source,key))+'</option>').join('')+
        '</select><details name="stmb-workshop-recall" class="stmb-workshop-recall-picker">'+
        '<summary aria-labelledby="'+html(field)+'-label '+html(field)+'-mode"><span class="stmb-sloth-recall-icon" data-mode="preserve"><i class="fa-solid fa-minus" aria-hidden="true"></i></span>'+
        '<span id="'+html(field)+'-mode" data-workshop-recall-label>'+html(keep)+'</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary>'+
        '<div class="stmb-workshop-recall-options" role="group" aria-labelledby="'+html(field)+'-label">'+options.map(([value,source,key,icon])=>
            '<button type="button" data-workshop-recall-choice="'+html(value)+'" data-mode="'+html(value)+'" aria-pressed="'+String(value==='preserve')+'">'+
            '<span class="stmb-sloth-recall-icon" data-mode="'+html(value)+'"><i class="'+html(icon)+'" aria-hidden="true"></i></span><span>'+html(t(source,key))+'</span></button>').join('')+
        '</div></details></div></div>';
}

/** Separate each connected book visually while retaining native disclosure
 * and the existing global selection / form-local controls. */
export function renderWorkshopRecallBook({role,name,count,body,open=false,bulk=false,paged=false},html){
    const [label,icon]=({memory:['Memory','fa-book-open'],nexus:['Nexus','fa-brain'],npc:['NPC','fa-user']})[role]??['Lorebook','fa-book'];
    const heading='<span class="stmb-workshop-recall-book-icon"><i class="fa-solid '+icon+'" aria-hidden="true"></i></span>'+
        '<span class="stmb-workshop-recall-book-name"><strong>'+html(label)+'</strong><small>'+html(name)+'</small></span>'+
        (count==null?'':'<span class="stmb-workshop-recall-book-count">'+html(String(count))+'</span>');
    const fields='<div class="stmb-workshop-recall-fields">'+body+'</div>';
    if(bulk)return '<section class="stmb-workshop-book-picker stmb-workshop-recall-book stmb-workshop-bulk-book">'+
        '<header class="stmb-workshop-recall-book-heading">'+heading+'</header>'+fields+'</section>';
    return '<details class="stmb-workshop-book-picker stmb-workshop-recall-book" data-workshop-recall-book="'+html(role)+'"'+(open?' open':'')+'>'+
        '<summary>'+heading+'<i class="fa-solid fa-chevron-down stmb-workshop-recall-book-chevron" aria-hidden="true"></i></summary>'+
        fields+(paged?'<div class="stmb-workshop-recall-page" data-recall-page hidden><span data-recall-page-count></span><div class="stmb-workshop-recall-page-actions">'+
            '<button type="button" class="menu_button" data-recall-more></button><button type="button" class="menu_button" data-recall-show-all></button></div></div>':'')+'</details>';
}

/** Form-local selections only. No book writes or global listeners. */
export function renderWorkshopRecallBulk(t,html){
    const label=t('Select all editable entries','STMemoryBooks_Workshop_RecallSelectAll');
    return '<div class="stmb-workshop-recall-bulk"><label><input type="checkbox" data-recall-all aria-label="'+html(label)+'"><span>'+html(t('All','STMemoryBooks_Workshop_RecallAll'))+'</span></label>'+
        '<span data-recall-count data-count-label="'+html(t('{{count}} selected','STMemoryBooks_Workshop_Selected'))+'"></span>'+
        '<div class="stmb-workshop-recall-bulk-icons">'+SLOTH_RECALL_CHOICES.map(([mode,source,key,icon])=>'<button type="button" data-recall-bulk-mode="'+mode+'" disabled class="stmb-sloth-recall-icon" data-mode="'+mode+'" title="'+html(t(source,key))+'" aria-label="'+html(t(source,key))+'"><i class="'+icon+'" aria-hidden="true"></i></button>').join('')+
        '</div></div>';
}

/** All draft choices live in one operation-local map. A row need not exist
 * in the DOM to be selected or changed by the all-entries controls. */
export function createWorkshopRecallDraft(rows=[]){
    const entries=new Map(rows.filter(row=>row.allowed.length).map(row=>[row.kind,{
        ...row,value:'preserve',keywords:'',checked:false,
    }]));
    const selected=()=>[...entries.values()].filter(row=>row.checked);
    const change=(row,mode,{toggle=false,force=false}={})=>{
        if(!row?.allowed.includes(mode))return false;
        row.value=!force&&(mode===row.currentMode||toggle&&row.currentMode==='preserve'&&mode===row.value)?'preserve':mode;
        return true;
    };
    const missing=()=>[...entries.values()].filter(row=>row.value==='keyword'&&row.needsKeywords&&!normalizeSlothSideKeywords(row.keywords).length);
    return {entries,selected,change,missing,
        all(checked){for(const row of entries.values())row.checked=checked;},
        hasChanges:()=>[...entries.values()].some(row=>row.value!=='preserve')&&!missing().length};
}

export function wireWorkshopRecallPicker(root,setAvailable,{groups=[],renderRow,t,html}={}){
    const rows=groups.flatMap(group=>group.rows),draft=createWorkshopRecallDraft(rows);
    const fields=new Map(),inputs=new Map(),checks=new Map();
    const bulkFields=new Map(),all=root.querySelector('[data-recall-all]'),count=root.querySelector('[data-recall-count]');
    const bulk=[...root.querySelectorAll('[data-recall-bulk-mode]')];
    const missingStatus=root.querySelector('[data-recall-missing-keywords]');
    const register=scope=>{
        for(const select of scope.querySelectorAll('[data-recall-kind]')){
            const kind=select.dataset.recallKind;fields.set(kind,select);
            if(!draft.entries.has(kind)&&!kind.startsWith('entry-')){
                bulkFields.set(kind,{kind,currentMode:select.dataset.currentMode||'preserve',
                    allowed:Array.from(select.options).map(item=>item.value),value:select.value,keywords:'',needsKeywords:false});
            }
        }
        for(const input of scope.querySelectorAll('[data-workshop-recall-keywords]'))inputs.set(input.dataset.workshopRecallKeywords,input);
        for(const check of scope.querySelectorAll('[data-workshop-recall-check]'))checks.set(check.dataset.workshopRecallCheck,check);
    };
    register(root);
    // Backwards-compatible initial DOM form path; the paged picker instead
    // receives the complete lightweight row catalog above.
    if(!groups.length)for(const [kind,select] of fields){
        if(!checks.has(kind))continue;
        draft.entries.set(kind,{kind,currentMode:select.dataset.currentMode||'preserve',
            allowed:Array.from(select.options).map(item=>item.value),value:select.value,checked:checks.get(kind).checked,
            keywords:inputs.get(kind)?.value||'',needsKeywords:inputs.has(kind)});
    }
    const rowFor=kind=>draft.entries.get(kind)||bulkFields.get(kind);
    const changed=()=>draft.hasChanges()||[...bulkFields.values()].some(row=>row.value!=='preserve')&&!draft.missing().length;
    function paint(row,{focus=false}={}){
        const select=fields.get(row.kind);if(!select)return;
        select.value=row.value;
        const control=select.closest('.stmb-workshop-recall-value'),details=control.querySelector('details'),summary=details.querySelector('summary');
        const displayed=row.value==='preserve'?row.currentMode:row.value;
        const chosen=allChoices.find(item=>item[0]===displayed)||preserve;
        const target=summary.querySelector('[data-workshop-target-icon] .stmb-sloth-recall-icon')||summary.querySelector('.stmb-sloth-recall-icon');
        target.dataset.mode=displayed;target.querySelector('i').className=chosen[3];
        const choice=[...details.querySelectorAll('[data-workshop-recall-choice]')].find(item=>item.dataset.workshopRecallChoice===displayed);
        const currentPreview=summary.querySelector('[data-workshop-current-preview]');
        const showCurrent=!!currentPreview&&row.value==='preserve';
        if(currentPreview){
            currentPreview.hidden=!showCurrent;
            summary.querySelector('[data-workshop-target-icon]').hidden=showCurrent;
        }
        const label=showCurrent?currentPreview.getAttribute('aria-label'):choice?.title||select.selectedOptions[0].textContent;
        summary.querySelector('[data-workshop-recall-label]').textContent=label;
        if(details.classList.contains('stmb-workshop-icon-picker')){
            const title=root.querySelector('#'+CSS.escape(select.getAttribute('aria-labelledby')))?.textContent||'';
            summary.title=label;summary.setAttribute('aria-label',title+' · '+label);
            target.title=label;target.setAttribute('aria-label',label);
            control.closest('.stmb-workshop-icon-row').classList.toggle('stmb-workshop-recall-changed',row.value!=='preserve');
        }
        const input=inputs.get(row.kind);
        if(input){input.value=row.keywords;input.closest('label').hidden=row.value!=='keyword';}
        const check=checks.get(row.kind);if(check)check.checked=row.checked;
        for(const item of details.querySelectorAll('[data-workshop-recall-choice]'))
            item.setAttribute('aria-pressed',String(item.dataset.workshopRecallChoice===displayed));
        details.open=false;
        if(focus){if(row.value==='keyword'&&input)input.focus({preventScroll:true});else summary.focus({preventScroll:true});}
    }
    function refresh(){
        const missing=draft.missing(),picks=draft.selected(),total=draft.entries.size;
        setAvailable(changed()&&!missing.length);
        if(all){all.checked=total>0&&picks.length===total;all.indeterminate=picks.length>0&&picks.length<total;all.disabled=!total;}
        if(count)count.textContent=count.dataset.countLabel.replace('{{count}}',String(picks.length));
        if(missingStatus){
            missingStatus.hidden=!missing.length;
            missingStatus.textContent=missing.length?t('Enter keywords for {{count}} selected memories before reviewing.','STMemoryBooks_Workshop_RecallMissingKeywords').replace('{{count}}',String(missing.length)):'';
        }
        for(const button of bulk)button.disabled=!picks.length||!picks.every(row=>row.allowed.includes(button.dataset.recallBulkMode));
    }
    function apply(row,mode,{toggle=false,focus=false,force=false}={}){
        if(!draft.change(row,mode,{toggle,force}))return;
        paint(row,{focus});
    }
    const pages=new Map();
    let titleLookup=null,showStoredTitles=true;
    const paintTitles=()=>{
        let available=false;
        for(const row of rows){
            const translated=titleLookup?.(row.title);
            available||=!!translated;
            const label=root.querySelector('#stmb-workshop-recall-'+row.kind+'-label');
            if(!label)continue;
            const text=showStoredTitles&&translated?translated:row.title;
            label.textContent=text;
            checks.get(row.kind)?.setAttribute('aria-label',text);
            const summary=fields.get(row.kind)?.closest('.stmb-workshop-recall-value')?.querySelector('summary');
            if(summary)summary.setAttribute('aria-label',text+' '+(summary.title||''));
        }
        return available;
    };
    function appendRows(page,limit){
        const next=page.group.rows.slice(page.shown,Math.min(page.group.rows.length,page.shown+limit));
        if(next.length){
            const frag=document.createElement('template');
            frag.innerHTML=next.map(renderRow).join('');
            register(frag.content);
            page.fields.append(frag.content);
            page.shown+=next.length;
            if(titleLookup)paintTitles();
            for(const row of next){const state=draft.entries.get(row.kind);if(state)paint(state);}
        }
        const remaining=page.group.rows.length-page.shown;
        page.footer.hidden=page.group.rows.length<=5;
        page.footer.querySelector('[data-recall-page-count]').textContent=t('{{shown}} / {{total}} shown','STMemoryBooks_Workshop_RecallPageCount').replace('{{shown}}',String(page.shown)).replace('{{total}}',String(page.group.rows.length));
        const more=page.footer.querySelector('[data-recall-more]'),showAll=page.footer.querySelector('[data-recall-show-all]');
        more.hidden=showAll.hidden=!remaining;
        more.textContent=t('Show more (+{{count}})','STMemoryBooks_Workshop_RecallMore').replace('{{count}}',String(Math.min(5,remaining)));
        showAll.textContent=t('Show all','STMemoryBooks_Workshop_RecallShowAll');
    }
    for(const group of groups){
        const box=root.querySelector('[data-workshop-recall-book="'+group.role+'"]');
        const page={group,fields:box.querySelector('.stmb-workshop-recall-fields'),footer:box.querySelector('[data-recall-page]'),shown:0};
        pages.set(box,page);appendRows(page,5);
    }
    root.addEventListener('input',event=>{
        const kind=event.target.dataset?.workshopRecallKeywords,row=draft.entries.get(kind);
        if(row){row.keywords=event.target.value;refresh();}
    });
    root.addEventListener('change',event=>{
        if(event.target===all){draft.all(all.checked);for(const [kind,check] of checks)check.checked=draft.entries.get(kind).checked;refresh();}
        else if(event.target.matches?.('[data-workshop-recall-check]')){
            const row=draft.entries.get(event.target.dataset.workshopRecallCheck);if(row)row.checked=event.target.checked;refresh();
        }
    });
    root.addEventListener('click',event=>{
        const more=event.target.closest?.('[data-recall-more],[data-recall-show-all]');
        if(more){
            const page=pages.get(more.closest('[data-workshop-recall-book]'));
            if(page){appendRows(page,more.hasAttribute('data-recall-show-all')?page.group.rows.length:5);refresh();}return;
        }
        const bulkButton=event.target.closest?.('[data-recall-bulk-mode]');
        if(bulkButton&&root.contains(bulkButton)){
            const picks=draft.selected(),mode=bulkButton.dataset.recallBulkMode;
            if(bulkButton.disabled||!picks.length||!picks.every(row=>row.allowed.includes(mode)))return;
            for(const row of picks)apply(row,mode,{force:true});
            refresh();return;
        }
        const option=event.target.closest?.('[data-workshop-recall-choice]');
        if(!option||!root.contains(option))return;
        const select=option.closest('.stmb-workshop-recall-value').querySelector('[data-recall-kind]');
        apply(rowFor(select.dataset.recallKind),option.dataset.workshopRecallChoice,{toggle:true,focus:true});refresh();
    });
    refresh();
    return {setTitleLookup(lookup){titleLookup=lookup;return paintTitles();},setShowStoredTitles(show){showStoredTitles=show;paintTitles();},hasChanges:()=>changed()&&!draft.missing().length,
        values:()=>Object.fromEntries([...bulkFields.values(),...draft.entries.values()].map(row=>[row.kind,row.value])),
        keywords:()=>new Map([...draft.entries.values()].map(row=>[row.kind,row.keywords]))};
}

/** Host themes sometimes hide file inputs. Only a visible button opens the
 * chooser. The actual File remains the sole source for the restore workflow.
 */
export function wireWorkshopBackupPicker(root,setAvailable,emptyLabel){
    const input=root.querySelector('[data-retcon-backup]');
    const button=root.querySelector('[data-retcon-backup-pick]');
    const status=root.querySelector('[data-retcon-backup-status]');
    const refresh=()=>{
        const file=input.files?.[0];
        status.textContent=file?.name||emptyLabel;
        setAvailable(!!file);
    };
    button.addEventListener('click',()=>input.click());
    input.addEventListener('change',refresh);
    refresh();
    return input;
}
