// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Workshop-only presentation. No server or AI dependencies.
import {isCompletedSceneEntry, sceneNumberFromTitle} from './nexusSceneRotation.js';
import {SPLIT_ARCHIVE} from './nexusSceneSplitArchives.js';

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
export function renderWorkshopRecallField(kind,label,allowed,t,html,{iconOnly=false,currentMode=null}={}){
    const options=allChoices.filter(([mode])=>allowed.includes(mode));
    const keep=t(preserve[1],preserve[2]);
    const field='stmb-workshop-recall-'+kind;
    const modeIcon=mode=>{
        const choice=allChoices.find(row=>row[0]===mode)||preserve;
        const name=t(choice[1],choice[2]);
        return '<span class="stmb-sloth-recall-icon" data-mode="'+html(choice[0])+'" title="'+html(name)+'" aria-label="'+html(name)+'"><i class="'+html(choice[3])+'" aria-hidden="true"></i></span>';
    };
    if(!options.length)return '<div class="stmb-workshop-recall-row"><span>'+html(label)+'</span><div class="stmb-workshop-current-mode">'+modeIcon(currentMode)+' <i class="fa-solid fa-lock" aria-hidden="true"></i></div></div>';
    if(iconOnly)return '<div class="stmb-workshop-recall-row stmb-workshop-icon-row"><span id="'+html(field)+'-label" class="stmb-sloth-recall-label">'+html(label)+'</span>'+
        '<div class="stmb-workshop-recall-value">'+(currentMode?'<span class="stmb-workshop-current-mode">'+modeIcon(currentMode)+' <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>':'')+
        '<select hidden aria-labelledby="'+html(field)+'-label" data-recall-kind="'+html(kind)+'">'+options.map(([value,source,key])=>'<option value="'+html(value)+'">'+html(t(source,key))+'</option>').join('')+
        '</select><details name="stmb-workshop-recall" class="stmb-workshop-recall-picker stmb-workshop-icon-picker"><summary title="'+html(keep)+'" aria-label="'+html(label+' · '+keep)+'">'+modeIcon('preserve')+
        '<span data-workshop-recall-label class="stmb-workshop-sr-only">'+html(keep)+'</span></summary><div class="stmb-workshop-recall-options" role="group" aria-labelledby="'+html(field)+'-label">'+
        options.map(([value,source,key])=>'<button type="button" data-workshop-recall-choice="'+html(value)+'" data-mode="'+html(value)+'" aria-pressed="'+String(value==='preserve')+'" aria-label="'+html(t(source,key))+'" title="'+html(t(source,key))+'">'+modeIcon(value)+'</button>').join('')+
        '</div></details></div></div>';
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

export function wireWorkshopRecallPicker(root, setAvailable){
    const fields=[...root.querySelectorAll('[data-recall-kind]')];
    const refresh=()=>setAvailable(fields.some(select=>select.value!=='preserve'));
    root.addEventListener('click',event=>{
        const option=event.target.closest?.('[data-workshop-recall-choice]');
        if(!option||!root.contains(option))return;
        const control=option.closest('.stmb-workshop-recall-value');
        const select=control.querySelector('[data-recall-kind]');
        const value=option.dataset.workshopRecallChoice;
        if(!Array.from(select.options).some(item=>item.value===value))return;
        select.value=value;
        const details=control.querySelector('details'),summary=details.querySelector('summary');
        summary.querySelector('.stmb-sloth-recall-icon').dataset.mode=value;
        summary.querySelector('.stmb-sloth-recall-icon i').className=option.querySelector('.stmb-sloth-recall-icon i').className;
        summary.querySelector('[data-workshop-recall-label]').textContent=select.selectedOptions[0].textContent;
        if(details.classList.contains('stmb-workshop-icon-picker')){
            const label=select.selectedOptions[0].textContent;
            summary.title=label;summary.setAttribute('aria-label',label);
            const glyph=summary.querySelector('.stmb-sloth-recall-icon');
            glyph.title=label;glyph.setAttribute('aria-label',label);
        }
        for(const item of details.querySelectorAll('[data-workshop-recall-choice]'))
            item.setAttribute('aria-pressed',String(item===option));
        details.open=false;
        summary.focus({preventScroll:true});
        refresh();
    });
    refresh();
    return {hasChanges:()=>fields.some(select=>select.value!=='preserve')};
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
