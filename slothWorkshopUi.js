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
export function renderWorkshopRecallField(kind,label,allowed,t,html,{iconOnly=false,currentMode=null,needsKeywords=false,lockedReason=null}={}){
    const options=allChoices.filter(([mode])=>allowed.includes(mode));
    const keep=t(preserve[1],preserve[2]);
    const field='stmb-workshop-recall-'+kind;
    const modeIcon=mode=>{
        const choice=allChoices.find(row=>row[0]===mode)||preserve;
        const name=t(choice[1],choice[2]);
        return '<span class="stmb-sloth-recall-icon" data-mode="'+html(choice[0])+'" title="'+html(name)+'" aria-label="'+html(name)+'"><i class="'+html(choice[3])+'" aria-hidden="true"></i></span>';
    };
    if(!options.length)return '<div class="stmb-workshop-recall-row stmb-workshop-locked-row"><span>'+html(label)+'</span><div class="stmb-workshop-current-mode">'+modeIcon(currentMode)+' <i class="fa-solid fa-lock" title="'+html(lockedReason||t('Protected entry','STMemoryBooks_Workshop_RecallProtected'))+'" aria-label="'+html(lockedReason||t('Protected entry','STMemoryBooks_Workshop_RecallProtected'))+'"></i></div></div>';
    if(iconOnly){
        const initial=currentMode||'preserve',currentChoice=allChoices.find(row=>row[0]===initial)||preserve;
        const currentName=t(currentChoice[1],currentChoice[2]),individual=kind.startsWith('entry-');
        return '<div class="stmb-workshop-recall-row stmb-workshop-icon-row">'+
            (individual?'<input type="checkbox" class="stmb-workshop-recall-check" data-workshop-recall-check="'+html(kind)+'" aria-label="'+html(label)+'">':'')+
            '<span id="'+html(field)+'-label" class="stmb-sloth-recall-label">'+html(label)+'</span>'+
            '<div class="stmb-workshop-recall-value">'+
            '<select hidden aria-labelledby="'+html(field)+'-label" data-recall-kind="'+html(kind)+'" data-current-mode="'+html(initial)+'">'+options.map(([value,source,key])=>'<option value="'+html(value)+'">'+html(t(source,key))+'</option>').join('')+
            '</select><details name="stmb-workshop-recall" class="stmb-workshop-recall-picker stmb-workshop-icon-picker"><summary aria-label="'+html(label+' · '+currentName)+'">'+
            '<span class="stmb-workshop-mode-control">'+
            '<span data-workshop-target-icon>'+modeIcon(initial)+'</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>'+
            '<span data-workshop-recall-label class="stmb-workshop-sr-only">'+html(keep)+'</span></span></summary><div class="stmb-workshop-recall-options" role="group" aria-labelledby="'+html(field)+'-label">'+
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
export function renderWorkshopRecallBook({role,name,count,body,open=false},html){
    const [label,icon]=({memory:['Memory','fa-book-open'],nexus:['Nexus','fa-brain'],npc:['NPC','fa-user']})[role]??['Lorebook','fa-book'];
    return '<details class="stmb-workshop-book-picker stmb-workshop-recall-book" data-workshop-recall-book="'+html(role)+'"'+(open?' open':'')+'>'+
        '<summary><span class="stmb-workshop-recall-book-icon"><i class="fa-solid '+icon+'" aria-hidden="true"></i></span>'+
        '<span class="stmb-workshop-recall-book-name"><strong>'+html(label)+'</strong><small>'+html(name)+'</small></span>'+
        '<span class="stmb-workshop-recall-book-count">'+html(String(count))+'</span><i class="fa-solid fa-chevron-down stmb-workshop-recall-book-chevron" aria-hidden="true"></i></summary>'+
        '<div class="stmb-workshop-recall-fields">'+body+'</div></details>';
}

/** Form-local selections only. No book writes or global listeners. */
export function renderWorkshopRecallBulk(t,html){
    const label=t('Select all editable entries','STMemoryBooks_Workshop_RecallSelectAll');
    return '<div class="stmb-workshop-recall-bulk"><label><input type="checkbox" data-recall-all aria-label="'+html(label)+'"><span>'+html(t('All','STMemoryBooks_Workshop_RecallAll'))+'</span></label>'+
        '<span data-recall-count data-count-label="'+html(t('{{count}} selected','STMemoryBooks_Workshop_Selected'))+'"></span>'+
        '<div class="stmb-workshop-recall-bulk-icons">'+SLOTH_RECALL_CHOICES.map(([mode,source,key,icon])=>'<button type="button" data-recall-bulk-mode="'+mode+'" disabled class="stmb-sloth-recall-icon" data-mode="'+mode+'" title="'+html(t(source,key))+'" aria-label="'+html(t(source,key))+'"><i class="'+icon+'" aria-hidden="true"></i></button>').join('')+
        '</div></div>';
}

export function wireWorkshopRecallPicker(root, setAvailable){
    const fields=[...root.querySelectorAll('[data-recall-kind]')];
    const fieldMap=new Map(fields.map(select=>[select.dataset.recallKind,select]));
    const inputs=new Map([...root.querySelectorAll('[data-workshop-recall-keywords]')].map(input=>[input.dataset.workshopRecallKeywords,input]));
    const checks=[...root.querySelectorAll('[data-workshop-recall-check]')];
    const all=root.querySelector('[data-recall-all]'),count=root.querySelector('[data-recall-count]');
    const bulk=[...root.querySelectorAll('[data-recall-bulk-mode]')];
    const supports=(select,mode)=>Array.from(select.options).some(item=>item.value===mode);
    const selected=()=>checks.filter(check=>check.checked).map(check=>fieldMap.get(check.dataset.workshopRecallCheck)).filter(Boolean);
    const valid=()=>fields.every(select=>select.value!=='keyword'||!inputs.has(select.dataset.recallKind)||normalizeSlothSideKeywords(inputs.get(select.dataset.recallKind).value).length>0);
    const changed=()=>fields.some(select=>select.value!=='preserve');
    const refresh=()=>{
        setAvailable(changed()&&valid());
        const picks=selected();
        if(all){all.checked=checks.length>0&&picks.length===checks.length;all.indeterminate=picks.length>0&&picks.length<checks.length;all.disabled=!checks.length;}
        if(count)count.textContent=count.dataset.countLabel.replace('{{count}}',String(picks.length));
        for(const button of bulk)button.disabled=!picks.length||!picks.every(select=>supports(select,button.dataset.recallBulkMode));
    };
    function apply(select,mode,{toggle=false,focus=false}={}){
        if(!select||!supports(select,mode))return;
        const control=select.closest('.stmb-workshop-recall-value'),details=control.querySelector('details'),summary=details.querySelector('summary');
        const initial=select.dataset.currentMode||'preserve';
        const compact=details.classList.contains('stmb-workshop-icon-picker');
        // Explicitly selecting the original icon removes an individual draft.
        // A role-wide draft can be removed by pressing its selected mode again.
        const value=compact&&(mode===initial||toggle&&initial==='preserve'&&mode===select.value)?'preserve':mode;
        select.value=value;
        const displayed=value==='preserve'?initial:value;
        const chosen=allChoices.find(row=>row[0]===displayed)||preserve;
        const target=summary.querySelector('[data-workshop-target-icon] .stmb-sloth-recall-icon')||summary.querySelector('.stmb-sloth-recall-icon');
        target.dataset.mode=displayed;target.querySelector('i').className=chosen[3];
        const choice=[...details.querySelectorAll('[data-workshop-recall-choice]')].find(item=>item.dataset.workshopRecallChoice===displayed);
        const label=choice?.title||select.selectedOptions[0].textContent;
        summary.querySelector('[data-workshop-recall-label]').textContent=label;
        if(compact){
            const title=root.querySelector('#'+CSS.escape(select.getAttribute('aria-labelledby')))?.textContent||'';
            summary.title=label;summary.setAttribute('aria-label',title+' · '+label);
            target.title=label;target.setAttribute('aria-label',label);
            control.closest('.stmb-workshop-icon-row').classList.toggle('stmb-workshop-recall-changed',value!=='preserve');
        }
        const input=inputs.get(select.dataset.recallKind);
        if(input){input.closest('label').hidden=value!=='keyword';}
        for(const item of details.querySelectorAll('[data-workshop-recall-choice]'))
            item.setAttribute('aria-pressed',String(item.dataset.workshopRecallChoice===displayed));
        details.open=false;
        if(focus){if(value==='keyword'&&input)input.focus({preventScroll:true});else summary.focus({preventScroll:true});}
    }
    if(inputs.size)root.addEventListener('input',event=>{if(event.target.matches?.('[data-workshop-recall-keywords]'))refresh();});
    if(checks.length)root.addEventListener('change',event=>{
        if(event.target===all){for(const check of checks)check.checked=all.checked;refresh();}
        else if(event.target.matches?.('[data-workshop-recall-check]'))refresh();
    });
    root.addEventListener('click',event=>{
        const bulkButton=event.target.closest?.('[data-recall-bulk-mode]');
        if(bulkButton&&root.contains(bulkButton)){
            const picks=selected(),mode=bulkButton.dataset.recallBulkMode;
            if(bulkButton.disabled||!picks.length||!picks.every(select=>supports(select,mode)))return;
            for(const select of picks)apply(select,mode);
            refresh();return;
        }
        const option=event.target.closest?.('[data-workshop-recall-choice]');
        if(!option||!root.contains(option))return;
        const select=option.closest('.stmb-workshop-recall-value').querySelector('[data-recall-kind]');
        apply(select,option.dataset.workshopRecallChoice,{toggle:true,focus:true});refresh();
    });
    refresh();
    return {hasChanges:()=>changed()&&valid()};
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
