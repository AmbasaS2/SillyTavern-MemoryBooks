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
        const currentName=t(currentChoice[1],currentChoice[2]);
        return '<div class="stmb-workshop-recall-row stmb-workshop-icon-row"><div class="stmb-workshop-recall-value">'+
            '<select hidden aria-labelledby="'+html(field)+'-label" data-recall-kind="'+html(kind)+'" data-current-mode="'+html(initial)+'">'+options.map(([value,source,key])=>'<option value="'+html(value)+'">'+html(t(source,key))+'</option>').join('')+
            '</select><details name="stmb-workshop-recall" class="stmb-workshop-recall-picker stmb-workshop-icon-picker"><summary aria-label="'+html(label+' · '+currentName)+'">'+
            '<span id="'+html(field)+'-label" class="stmb-sloth-recall-label">'+html(label)+'</span><span class="stmb-workshop-mode-control">'+
            (currentMode?'<span data-workshop-current-preview hidden>'+modeIcon(currentMode)+' <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>':'')+
            '<span data-workshop-target-icon>'+modeIcon(initial)+'</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>'+
            '<span data-workshop-recall-label class="stmb-workshop-sr-only">'+html(keep)+'</span></span></summary><div class="stmb-workshop-recall-options" role="group" aria-labelledby="'+html(field)+'-label">'+
            options.map(([value,source,key])=>'<button type="button" data-workshop-recall-choice="'+html(value)+'" data-mode="'+html(value)+'" aria-pressed="'+String(value==='preserve')+'" aria-label="'+html(t(source,key))+'" title="'+html(t(source,key))+'">'+modeIcon(value)+'</button>').join('')+
            '</div></details>'+
            (needsKeywords?'<label class="stmb-workshop-keywords" hidden><span>'+html(t('Enter keywords to enable keyword recall','STMemoryBooks_Workshop_RecallKeywordsInput'))+'</span><input type="text" class="text_pole" maxlength="800" data-workshop-recall-keywords="'+html(kind)+'" placeholder="'+html(t('Separate keywords with commas','STMemoryBooks_Workshop_RecallKeywordsHint'))+'"></label>':'')+
            '</div></div>';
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

export function wireWorkshopRecallPicker(root, setAvailable){
    const fields=[...root.querySelectorAll('[data-recall-kind]')];
    const inputs=new Map([...root.querySelectorAll('[data-workshop-recall-keywords]')].map(input=>[input.dataset.workshopRecallKeywords,input]));
    const valid=()=>fields.every(select=>select.value!=='keyword'||!inputs.has(select.dataset.recallKind)||normalizeSlothSideKeywords(inputs.get(select.dataset.recallKind).value).length>0);
    const changed=()=>fields.some(select=>select.value!=='preserve');
    const refresh=()=>setAvailable(changed()&&valid());
    if(inputs.size)root.addEventListener('input',event=>{if(event.target.matches?.('[data-workshop-recall-keywords]'))refresh();});
    root.addEventListener('click',event=>{
        const option=event.target.closest?.('[data-workshop-recall-choice]');
        if(!option||!root.contains(option))return;
        const control=option.closest('.stmb-workshop-recall-value');
        const select=control.querySelector('[data-recall-kind]');
        const value=option.dataset.workshopRecallChoice;
        if(!Array.from(select.options).some(item=>item.value===value))return;
        select.value=value;
        const details=control.querySelector('details'),summary=details.querySelector('summary');
        const target=summary.querySelector('[data-workshop-target-icon] .stmb-sloth-recall-icon')||summary.querySelector('.stmb-sloth-recall-icon');
        const displayed=value==='preserve'?(select.dataset.currentMode||'preserve'):value;
        const chosen=allChoices.find(row=>row[0]===displayed);
        target.dataset.mode=displayed;
        target.querySelector('i').className=chosen[3];
        summary.querySelector('[data-workshop-recall-label]').textContent=select.selectedOptions[0].textContent;
        if(details.classList.contains('stmb-workshop-icon-picker')){
            const label=value==='preserve'&&select.dataset.currentMode!=='preserve'
                ?(details.querySelector('[data-workshop-recall-choice="'+displayed+'"]')?.title||select.selectedOptions[0].textContent)
                :select.selectedOptions[0].textContent;
            const preview=summary.querySelector('[data-workshop-current-preview]');
            if(preview)preview.hidden=value==='preserve'||value===select.dataset.currentMode;
            summary.title=label;summary.setAttribute('aria-label',summary.querySelector('.stmb-sloth-recall-label').textContent+' · '+label);
            target.title=label;target.setAttribute('aria-label',label);
            const input=inputs.get(select.dataset.recallKind);
            if(input){input.closest('label').hidden=value!=='keyword';if(value==='keyword')input.focus({preventScroll:true});}
        }
        for(const item of details.querySelectorAll('[data-workshop-recall-choice]'))
            item.setAttribute('aria-pressed',String(item===option));
        details.open=false;
        if(!(value==='keyword'&&inputs.has(select.dataset.recallKind)))summary.focus({preventScroll:true});
        refresh();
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
