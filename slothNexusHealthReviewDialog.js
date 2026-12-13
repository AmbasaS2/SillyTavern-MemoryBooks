// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Memory Workshop: changed paragraphs first; complete before/after on demand.
import {Popup,POPUP_TYPE,POPUP_RESULT} from '../../../popup.js';
import {escapeHtml} from '../../../utils.js';
import {translate} from '../../../i18n.js';
import {markStmbPopup} from './utils.js';
import {stageSlothHealthReviewChange,stageSlothHealthReviewBatch,validateSlothHealthBodyEdits} from './slothNexusHealthReview.js';
import {slothDisplayAnchorTitle} from './nexusCollectionPolicy.js';

export const healthReviewLabel=(key,fallback)=>translate(fallback,'STMemoryBooks_SlothHealthReview'+key);
const tr=healthReviewLabel;
const html=v=>escapeHtml(String(v??''));
const kindLabel=kind=>({duplicate:tr('Duplicate','Duplicate memory'),conflict:tr('Conflict','Conflicting memories'),
    validity:tr('Validity','Needs review'),core_to_lt:tr('Move','Move memory')})[kind];
const countLabel=(key,fallback,count)=>tr(key,fallback).replace('{{count}}',String(count));
// Display labels only. Preserve the original title and UID for staging and saving.
function displayTitle(title){
    const value=String(title??'');
    if(value==='Core Memory')return tr('CoreName','Core Memory');
    return slothDisplayAnchorTitle(value,tr('LTName','Anchor'));
}
function renderChange(change,index){
    const mode=change.disabled?translate('Do not inject','STMemoryBooks_SlothRecallDisabled'):change.constant?tr('Constant','Always-on'):change.vectorized?tr('Vector','Vector'):tr('Keyword','Keyword');
    const before=change.before==null?'<p class="stmb-workshop-muted">'+html(tr('NewEntry','New memory'))+'</p>':
        '<details class="stmb-workshop-before"><summary><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> '+html(tr('Before','Before'))+'</summary><div class="stmb-workshop-full-text" data-stmb-workshop-translate data-before-index="'+index+'"></div></details>';
    const after=change.disabled?'<div class="stmb-workshop-full-text" data-stmb-workshop-translate>'+html(change.after)+'</div>':
        '<textarea class="text_pole" data-stmb-workshop-translate data-stmb-workshop-editable data-health-edit-index="'+index+'" rows="10">'+html(change.after)+'</textarea>';
    return '<section class="stmb-workshop-full-entry" data-stmb-workshop-translation-group><h4><span data-stmb-workshop-translate>'+html(displayTitle(change.title))+'</span> <small>'+html(mode)+'</small></h4>'+
        before+'<section class="stmb-workshop-after"><h4>'+html(translate('Revised memory','STMemoryBooks_Workshop_RevisedMemory'))+'</h4>'+after+'</section>'+
        (change.keywords.length?'<small class="stmb-workshop-muted">'+html(tr('Keywords','Keywords'))+': '+'<span data-stmb-workshop-translate>'+html(change.keywords.join(', '))+'</span></small>':'')+'</section>';
}
export async function showSlothHealthReviewFindings({review,catalog,original,moduleSettings,showPopup}){
    const rows=review.findings,selected=new Set(),titles=new Map(catalog.entries.map(entry=>[entry.uid,entry.title]));
    const titleOf=uid=>displayTitle(titles.get(uid)||tr('LTName','Anchor'));
    let approved=null,prepared=null,confirmed=false;
    const previews=[];
    const eligible=rows.map(finding=>{
        if(!finding.change)return false;
        try{previews.push(...stageSlothHealthReviewChange(original,finding,{moduleSettings}).changes);return true;}
        catch{return false;}
    });
    const count=eligible.filter(Boolean).length;
    const summary=tr('Summary','Reviewed {{count}} · Excluded {{excluded}} · Found {{findings}} · Invalid {{rejected}}')
        .replace('{{count}}',String(catalog.entries.length)).replace('{{excluded}}',String(catalog.excluded))
        .replace('{{findings}}',String(rows.length)).replace('{{rejected}}',String(review.rejected));
    function rowHtml(finding,i){
        const change=eligible[i]?finding.change:null;
        const title=change?.type==='dedupe'?tr('DedupeAction','Remove duplicate'):kindLabel(finding.kind);
        const direction=change?.type==='move'?'<div class="stmb-workshop-route"><span data-stmb-workshop-translate>'+html(titleOf(change.sourceUid))+'</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i><span data-stmb-workshop-translate>'+html(change.targetUid!==undefined?titleOf(change.targetUid):displayTitle(change.newTitle))+'</span></div>':
            change?.type==='dedupe'?'<div class="stmb-workshop-muted">'+html(titleOf(change.uid))+' · '+html(tr('DedupeOne','Remove one identical paragraph'))+'</div>':'';
        const details='<details class="stmb-workshop-evidence"><summary>'+html(tr('Reason','Details'))+'</summary><p data-stmb-workshop-translate>'+html(finding.reason)+'</p>'+
            finding.refs.map(ref=>'<div class="stmb-workshop-reference"><small data-stmb-workshop-translate>'+html(titleOf(ref.uid))+'</small><div class="stmb-workshop-quote" data-stmb-workshop-translate>'+html(ref.quote)+'</div></div>').join('')+'</details>';
        return '<article class="stmb-workshop-item'+(change?'':' stmb-workshop-advice')+'" data-stmb-workshop-translation-group>'+
            '<div class="stmb-workshop-item-header">'+(change?'<input type="checkbox" data-health-review-include="'+i+'" aria-label="'+html(title)+'">':'<i class="fa-solid fa-circle-info" aria-hidden="true"></i>')+
            '<strong>'+html(title)+'</strong>'+(!change?'<small class="stmb-workshop-muted">'+html(tr('Advice','Review only'))+'</small>':'')+'</div>'+
            (change?'<div class="stmb-workshop-quote" data-stmb-workshop-translate>'+html(change.paragraph??finding.reason)+'</div>'+direction:
                '<p class="stmb-workshop-muted">'+html(finding.changeUnavailable||finding.change?tr('Unavailable','Manual review required.'):tr('AdviceDetail','Review the content manually.'))+'</p>')+
            details+'</article>';
    }
    const popup=markStmbPopup(new Popup('<div class="stmb-sloth-review stmb-workshop-dialog stmb-health-review">'+
        '<header class="stmb-workshop-heading"><i class="fa-solid fa-wrench" aria-hidden="true"></i><h3>'+html(tr('Title','AI memory review and cleanup'))+'</h3>'+
        '</header><p>'+html(summary)+'</p>'+
        '<details class="stmb-workshop-more"><summary>'+html(tr('Reason','Details'))+'</summary><p>'+html(tr('Help','Review suggested changes to Nexus memories. Only selected changes are saved. Memories moved from Core to Anchor may not appear in every conversation turn. Other chats sharing the book may be affected. AI suggestions can be wrong.'))+'</p></details>'+
        '<div class="stmb-workshop-metrics"><div><span>'+html(tr('Available','Changes'))+'</span><strong>'+count+'</strong></div><div><span>'+html(tr('ReviewOnly','Review only'))+'</span><strong>'+(rows.length-count)+'</strong></div></div>'+
        (rows.length?'<div class="stmb-workshop-list">'+rows.map(rowHtml).join('')+'</div><p role="alert" class="stmb-sloth-warning" data-health-error hidden></p><div data-health-review-plan></div>':
        '<section class="stmb-workshop-empty-result"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><strong>'+html(tr('NoFindings','No suggested changes.'))+'</strong><p>'+html(translate('No changes were saved.','STMemoryBooks_Workshop_NoChanges'))+'</p></section>')+'</div>',
        rows.length?POPUP_TYPE.CONFIRM:POPUP_TYPE.TEXT,'',{wide:false,large:false,allowVerticalScrolling:true,
            okButton:tr('Apply','Apply selected changes'),cancelButton:tr('Close','Close'),
            onClosing:({result})=>{
                if(result!==POPUP_RESULT.AFFIRMATIVE||!rows.length)return true;
                if(!approved)return false;
                try{
                    const edits=[...popup.dlg.querySelectorAll('[data-health-edit-index]')].flatMap(field=>{
                        const index=Number(field.dataset.healthEditIndex),change=approved.changes[index];
                        return field.value===change?.after?[]:[{index,before:change?.after,content:field.value}];
                    });
                    approved={...approved,bodyEdits:validateSlothHealthBodyEdits(approved.changes,edits)};
                    return true;
                }catch(error){
                    console.warn('Workshop health body edit could not be staged',error);
                    const warning=root.querySelector('[data-health-error]');
                    warning.textContent=translate('Check the edited memory text and linked records. Nothing was saved.','STMemoryBooks_Workshop_EditInvalid');
                    warning.hidden=false;warning.scrollIntoView({block:'nearest'});
                    return false;
                }
            }}));
    popup.dlg.classList.add('stmb-health-review-popup');
    const root=popup.dlg.querySelector('.stmb-health-review');
    const plan=root.querySelector('[data-health-review-plan]'),button=popup.dlg.querySelector('.popup-button-ok');
    if(!plan){await showPopup(popup);return null;}
    popup.stmbProposalSources=()=>previews.flatMap(c=>[displayTitle(c.title),c.before,c.after,c.keywords.join(', ')]);
    function enabled(){
        button?.toggleAttribute('disabled',!approved);
        button?.setAttribute('aria-disabled',String(!approved));
        if(button)button.textContent=selected.size?countLabel('ApplyCount','Apply {{count}} changes',selected.size):tr('Apply','Apply selected changes');
    }
    function updatePlan(){
        const previous=prepared?.changes??[];
        const oldSections=[...plan.querySelectorAll('.stmb-workshop-full-entry')];
        const wasOpen=!!plan.querySelector('.stmb-workshop-preview')?.open;
        approved=null;prepared=null;confirmed=false;
        if(!selected.size){plan.replaceChildren();enabled();return true;}
        try{
            const findings=[...selected].sort((a,b)=>a-b).map(i=>rows[i]);
            const {changes}=stageSlothHealthReviewBatch(original,findings,{moduleSettings});
            prepared={findings,changes};
            const moves=findings.some(f=>f.kind==='core_to_lt');
            // Keep a single complete, exact preview, collapsed until requested.
            plan.innerHTML='<details class="stmb-workshop-preview"><summary>'+html(tr('FullPreview','View complete before/after'))+'</summary>'+
                changes.map(renderChange).join('')+'</details>'+
                (moves?'<label class="checkbox_label stmb-workshop-confirm"><input type="checkbox" data-health-core-ack><span>'+
                    html(tr('CoreAck','I understand moved memories may not be recalled on every turn.'))+'</span></label>':'');
            // Preserve the editor and local translation for any unchanged
            // proposal when a different checkbox is changed.
            for(const field of plan.querySelectorAll('[data-before-index]'))field.stmbWorkshopBody=changes[Number(field.dataset.beforeIndex)].before;
            const newSections=[...plan.querySelectorAll('.stmb-workshop-full-entry')];
            changes.forEach((change,index)=>{
                const prior=previous.findIndex(old=>old.uid===change.uid&&old.title===change.title&&old.before===change.before&&old.after===change.after&&old.disabled===change.disabled);
                if(prior<0||!oldSections[prior])return;
                const section=oldSections[prior],field=section.querySelector('[data-health-edit-index]');
                if(field)field.dataset.healthEditIndex=String(index);
                newSections[index].replaceWith(section);
            });
            if(wasOpen)plan.querySelector('.stmb-workshop-preview').open=true;
            if(!moves)approved=prepared;
            popup.stmbWorkshopTranslationMount?.(plan);
            const ack=plan.querySelector('[data-health-core-ack]');
            ack?.addEventListener('change',()=>{confirmed=ack.checked;approved=confirmed?prepared:null;enabled();});
            enabled();return true;
        }catch{
            plan.textContent=tr('PlanConflict','The selected changes conflict. Remove a conflicting selection.');
            enabled();return false;
        }
    }
    root.addEventListener('change',event=>{
        const check=event.target;
        if(!check.matches?.('input[data-health-review-include]'))return;
        const i=Number(check.dataset.healthReviewInclude);
        if(!Number.isSafeInteger(i)||!eligible[i]){check.checked=false;return;}
        root.querySelector('[data-health-error]').hidden=true;
        if(check.checked){
            selected.add(i);
            if(!updatePlan()){
                selected.delete(i);check.checked=false;updatePlan();
                const warning=root.querySelector('[data-health-error]');
                warning.textContent=tr('PlanConflict','The selected changes conflict. Remove a conflicting selection.');
                warning.hidden=false;warning.scrollIntoView({block:'nearest'});
            }
        }else{selected.delete(i);updatePlan();}
    });
    enabled();
    return await showPopup(popup)===POPUP_RESULT.AFFIRMATIVE?approved:null;
}
