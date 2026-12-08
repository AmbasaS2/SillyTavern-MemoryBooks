// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { saveSettings } from '../../../../script.js';
import { DOMPurify } from '../../../../lib.js';
import { Popup, POPUP_RESULT, POPUP_TYPE } from '../../../popup.js';
import { translate } from '../../../i18n.js';
import { escapeHtml } from '../../../utils.js';
import { getActiveSlothSummaryPreset, getSlothSummaryPresets, isR07SummaryPreset, SLOTH_BUILTIN_PROMPT_ID, SLOTH_BUILTIN_SUMMARY_PRESETS, isSlothBuiltinSummaryPresetId } from './slothSummaryPrompts.js';
import { getSlothSideDestination, getSlothSidePresets, getSlothSideRecall, listSlothSideDestinationChoices,
    isSlothSideLinked, setSlothSideLinked, normalizeSlothSideRecall, SLOTH_CREATE_SIDE_BOOK, slothSideBookName, SLOTH_DIARY_ID, SLOTH_NPC_DIRECTORY_ID, SLOTH_QUOTES_ID } from './slothSidePrompts.js';
import { getActiveNexusRoleContext } from './nexusCharacterRolesRuntime.js';
import { SLOTH_NPC_RECORDS_ID,hasSlothNpcChatBinding,canBindSlothNpcBook,isSlothNpcBoundBook } from './slothNpcRecords.js';
import { getCurrentStmbChatRef, getStmbChatKey } from './stmbJobs.js';
import { getSlothSideContinuationOptions, resetSlothTrackerCheckpoint, bindExistingSlothNpcBook, reconcileCreatedSlothSideBindings } from './nexusCollectorRuntime.js';
import { markStmbPopup } from './utils.js';
import { saveSlothSharedSideTemplate, removeSlothSharedSideTemplate } from './sidePromptsManager.js';
import { usesSlothBranchBooks,slothBranchSideStorageKey,slothBranchSideDestinationAllowed,isReservedSlothBranchBook } from './slothBranchPolicy.js';
import { getLocalSlothSidePresets } from './slothSidePrompts.js';
import { getSlothTrackerInterval, normalizeSlothTrackerInterval } from './slothSharedSideLibrary.js';
import { SLOTH_RECALL_CHOICES } from './slothWorkshopUi.js';

const t = (source, key) => translate(source, 'STMemoryBooks_' + key);
const html = value => escapeHtml(String(value ?? ''));
const actionButton = (action, icon, label) => `<button type="button" class="menu_button stmb-prompt-icon" data-prompt-action="${action}" title="${html(label)}" aria-label="${html(label)}"><i class="fa-solid ${icon}" aria-hidden="true"></i></button>`;

async function askPresetName(title, initial = '') {
    const prompt = markStmbPopup(new Popup(`<h3>${html(title)}</h3>`, POPUP_TYPE.INPUT, initial,
        {okButton:t('Save','Save'),cancelButton:t('Cancel','Cancel')}));
    const answer = await prompt.show();
    return typeof answer === 'string' ? answer.trim() : null;
}

function writePresetFile(record, format) {
    const data={format,version:1,name:record.name,text:record.text,
        ...(format==='sloth-side-prompt'?{responseFormat:record.responseFormat||'',recallMode:record.recallMode||'disabled'}:{}),
        ...(format==='sloth-summary-prompt'&&isR07SummaryPreset(record)?{writingMode:'r07'}:{})};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;
    link.download=format+'-'+record.name.replace(/[^\p{L}\p{N}_ -]/gu,'_').slice(0,65)+'.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function mountPromptLibrary({target, title, heading=title, records, appliedId, format, save, remove, recall, destination, card}) {
    const isSummary=format==='sloth-summary-prompt';
    const suffix=card?'side-'+card.number:'summary';
    const id=field=>`stmb-${suffix}-prompt-${field}`;
    const icon = (name,glyph,label) => actionButton(name,glyph,label);
    const bookLabel=t('Save to lorebook','SlothSideDestination');
    const unassignedBook=t('Choose a lorebook','SlothUnassigned');
    const automaticBook=()=>t('Create lorebook [{{book}}]','SlothSideAutoBook').replace('{{book}}',()=>destination.automaticName());
    const entryLabel=t('Entry to continue','SlothSideEntryTarget');
    const automaticEntry=t('Find matching entry automatically','SlothSideAutoEntry');
    const copyButton=icon('copy','fa-file-circle-plus',t('Save as new prompt','SlothPromptSaveAs'));
    const editButtons=card?copyButton:icon('save','fa-floppy-disk',t('Save','Save'))+
        icon('rename','fa-pen',t('Rename prompt','SlothPromptRename'))+copyButton;
    target.classList.add('stmb-prompt-library');
    target.innerHTML=DOMPurify.sanitize(`
        <header class="stmb-prompt-heading">${card?`<button type="button" class="menu_button stmb-side-card-toggle" aria-expanded="true" aria-controls="${id('body')}"><i class="fa-solid fa-pen" aria-hidden="true"></i> ${html(t('Edit','Edit'))}</button>`:`<label for="${id('choice')}">${html(heading)}</label>`}<div class="stmb-prompt-tools">
            ${icon('expand','fa-expand',t('View full prompt','SlothPromptExpand'))}
            ${icon('export','fa-file-export',t('Export prompt','SlothPromptExport'))}
            ${icon('import','fa-file-import',t('Import prompt','SlothPromptImport'))}
            ${icon('delete','fa-trash',t('Delete prompt','SlothPromptDelete'))}
        </div></header>
        ${card?`<small class="stmb-side-card-summary"></small><div class="stmb-side-card-body" id="${id('body')}">
          <label class="stmb-side-writing-field" for="${id('name')}">${html(t('Name','Name'))}
            <input type="text" id="${id('name')}" class="text_pole" maxlength="80"></label>`:''}
        <div class="stmb-prompt-selection">
            <select id="${id('choice')}" class="text_pole" aria-label="${html(title)}"></select>
            ${editButtons}
        </div>
        ${card?`<label class="stmb-side-writing-field" for="${id('text')}">${html(t('Writing instructions','SlothSideInstructions'))}`:''}
        <textarea id="${id('text')}" class="text_pole" rows="5" spellcheck="false"${card?'':` aria-label="${html(title)}"`}></textarea>${card?'</label>':''}
        ${isSummary?'':`<details class="stmb-prompt-format"><summary>${html(t('Response format (optional)','SlothSideFormat'))}</summary>
          <textarea id="${id('format')}" class="text_pole" rows="3" aria-label="${html(t('Response format (optional)','SlothSideFormat'))}"></textarea></details>`}
        ${card?`<small class="stmb-prompt-status" id="${id('status')}" role="status" aria-live="polite"></small>
          <div class="stmb-sloth-side-inline-actions">
            <button type="button" class="menu_button" data-prompt-action="cancel">${html(t('Cancel','Cancel'))}</button>
            <button type="button" class="menu_button stmb-sloth-side-inline-confirm" data-prompt-action="save">${html(t('Save','Save'))}</button>
          </div></div>
          <details id="${id('settings')}" class="stmb-side-card-options">
            <summary>${html(t('Save and run settings','SlothSideSlotSettings'))}</summary>
            <div class="stmb-side-card-settings">`:''}
        ${destination?`<div class="stmb-sloth-destination-field">
          <span class="stmb-sloth-help-row"><label for="${id('book')}">${html(bookLabel)}</label>
          <button type="button" class="stmb-sloth-info" id="${id('destination-help-toggle')}" aria-expanded="false" aria-controls="${id('destination-help')}" aria-label="${html(bookLabel)}" hidden><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button></span>
          <select id="${id('book')}" class="text_pole" aria-describedby="${id('destination-help')}"></select></div>`:''}
        ${recall?`<div class="stmb-side-recall-field"><span id="${id('recall-label')}">${html(t('Injection mode','SlothSideInjection'))}</span>
          <select id="${id('recall')}" class="text_pole" hidden aria-labelledby="${id('recall-label')}">
            <option value="disabled">${html(t('Do not inject','SlothRecallDisabled'))}</option>
            <option value="constant">${html(t('Always include','SlothRecallConstant'))}</option>
            <option value="vector">${html(t('Vector','NexusRecallVector'))}</option>
            <option value="keyword">${html(t('Keywords','SlothRecallKeywords'))}</option>
          </select><div class="stmb-side-recall-options" role="group" aria-labelledby="${id('recall-label')}">${SLOTH_RECALL_CHOICES.map(([mode,label,key,icon])=>'<button type="button" class="stmb-sloth-recall-icon" data-side-recall="'+mode+'" data-mode="'+mode+'" aria-pressed="false" title="'+html(translate(label,key))+'" aria-label="'+html(translate(label,key))+'"><i class="'+icon+'" aria-hidden="true"></i></button>').join('')}</div></div>`:''}
        ${card?'</div>':''}
        ${destination?`<button type="button" class="menu_button stmb-sloth-side-target" id="${id('entry')}" hidden></button>
          <small class="stmb-sloth-help" id="${id('destination-help')}" hidden></small>`:''}
        ${card?'</details>':`<small class="stmb-prompt-status" id="${id('status')}" role="status" aria-live="polite"></small>`}
        <input type="file" id="${id('file')}" accept=".json,application/json" hidden>`);
    let setEditorOpen;
    if(card) {
        const heading=target.querySelector('.stmb-prompt-heading');
        const toggle=heading.querySelector('.stmb-side-card-toggle');
        const tools=heading.querySelector('.stmb-prompt-tools');
        const body=target.querySelector('.stmb-side-card-body');
        const selection=target.querySelector('.stmb-prompt-selection');
        heading.prepend(card.checkbox,selection.querySelector('select'));
        heading.append(card.removeSlot);
        tools.append(...selection.children);
        selection.replaceWith(tools);
        body.before(target.querySelector('.stmb-side-card-options'));
        setEditorOpen=(expanded, focus=true)=>{
            if(expanded)card.openEditor();
            body.hidden=!expanded;
            toggle.setAttribute('aria-expanded',String(expanded));
            if(focus)(expanded?body.querySelector('input'):toggle).focus({preventScroll:true});
        };
        toggle.addEventListener('click',()=>setEditorOpen(body.hidden));
        setEditorOpen(card.open,false);
    }
    const find=field=>target.querySelector('#'+id(field));
    const button=action=>target.querySelector(`[data-prompt-action="${action}"]`);
    const select=find('choice'), editor=find('text'), response=find('format'), file=find('file');
    const nameInput=find('name'), summary=target.querySelector('.stmb-side-card-summary');
    const recallSelect=find('recall');
    const recallButtons=[...target.querySelectorAll('[data-side-recall]')];
    const updateRecallButtons=()=>{
        for(const item of recallButtons){
            item.disabled=recallSelect.disabled;
            item.setAttribute('aria-pressed',String(item.dataset.sideRecall===recallSelect.value));
        }
    };
    const bookSelect=find('book'), entryButton=find('entry');
    const empty={id:'',name:t('Choose a prompt','SlothSideChoosePreset'),text:'',responseFormat:''};
    let current=records.find(record=>record.id===appliedId)||(card?empty:records[0]);
    let busy=false;
    let nameValid=true;
    const drafts=new Map();
    const value=()=>({...current,name:nameInput?.value.trim()??current.name,text:editor.value,responseFormat:response?.value||''});
    const readOnly=()=>current.builtin===true;
    const dirty=()=>editor.value!==current.text||(response?.value||'')!==(current.responseFormat||'')||
        Boolean(nameInput&&nameInput.value.trim()!==(current.id?current.name:''));
    const validSideName=name=>!card||(current.id&&current.name===name)||validName(name,current.id);
    const setStatus=(message='')=>{find('status').textContent=message;};
    const refreshSummary=()=>{
        if(!summary)return;
        const tracker=card.tracker(current.id);
        summary.replaceChildren();
        if(!current.id)return;
        const labels=[bookSelect.value?bookSelect.selectedOptions[0]?.textContent:t('Not used','SlothNpcOptionalNone'),
            tracker>0?t('Tracker every {{count}} messages','SlothSideSlotTracker').replace('{{count}}',String(tracker)):''].filter(Boolean);
        const text=document.createElement('span');text.textContent=labels.join(' · ');summary.append(text);
        const mode=SLOTH_RECALL_CHOICES.find(row=>row[0]===recallSelect.value);
        if(mode){
            const glyph=document.createElement('span');glyph.className='stmb-sloth-recall-icon';glyph.dataset.mode=mode[0];
            glyph.title=translate(mode[1],mode[2]);glyph.setAttribute('aria-label',glyph.title);
            const i=document.createElement('i');i.className=mode[3];i.setAttribute('aria-hidden','true');glyph.append(i);summary.append(glyph);
        }
    };
    const sync=(checkName=false)=>{
        if(checkName)nameValid=validSideName(nameInput?.value.trim());
        select.disabled=busy;
        if(nameInput)nameInput.disabled=busy;
        if(recallSelect){recallSelect.disabled=busy||!current.id;updateRecallButtons();}
        if(bookSelect) {
            bookSelect.disabled=busy||!current.id||!destination.enabled;
            entryButton.disabled=bookSelect.disabled;
        }
        button('save').disabled=busy||!editor.value.trim()||!nameValid||!(dirty()||(isSummary&&current.id!==appliedId));
        button('copy').disabled=busy||!editor.value.trim()||Boolean(card&&!current.id);
        if(!card)button('rename').disabled=busy||!current.id||readOnly();
        if(card)button('cancel').disabled=busy;
        button('delete').disabled=busy||readOnly()||!current.id;
        button('export').disabled=busy||!current.id||dirty();
        button('import').disabled=busy;
        button('expand').disabled=busy||!editor.value.trim();
        setStatus(nameInput?.value.trim()&&!nameValid?warning:dirty()?t('Unsaved edits','SlothPromptUnsaved'):
            (isSummary&&current.id===appliedId?t('Currently applied','SlothPromptActive'):''));
    };
    let renderedDestination='';
    const destinationSignature=()=>JSON.stringify([current.id,destination?.get(current.id)]);
    const renderDestination=()=>{
        if(!bookSelect)return;
        renderedDestination=destinationSignature();
        const {book,create,entry}=destination.get(current.id);
        const isNpc=current.id===SLOTH_NPC_RECORDS_ID;
        const books=destination.books(current.id);
        const placeholder=unassignedBook;
        bookSelect.replaceChildren(new Option(placeholder,''),...books.map(item=>{
            const tags=[!item.linked?t('Not linked','SlothSideUnlinkedBook'):'',item.retained?t('Previously selected','SlothSideRetainedBook'):''].filter(Boolean);
            const option=new Option([item.name,...tags].join(' · '),item.name);option.disabled=!!item.retained;return option;
        }),
            ...(!isNpc?[new Option(automaticBook(),SLOTH_CREATE_SIDE_BOOK)]:[]));
        bookSelect.value=create ? SLOTH_CREATE_SIDE_BOOK : book;
        entryButton.hidden=isNpc||!destination.enabled||!book;
        const entryText=document.createElement('span');entryText.textContent=entryLabel+(entry?' · '+entry.title:'');
        const entryIcon=document.createElement('i');entryIcon.className='fa-solid fa-chevron-right';entryIcon.setAttribute('aria-hidden','true');
        entryButton.replaceChildren(entryText,entryIcon);
        const help=find('destination-help');
        const info=find('destination-help-toggle');
        const helpText=!destination.enabled
            ? t('Open a character chat to choose a lorebook.','SlothSideOpenChat')
            : isNpc ? t('Select an existing NPC lorebook and review its person records. To create one from Nexus, use Memory Workshop.','SlothNpcDestinationHelp')
            : create ? t('The first approved save creates and links the Side Prompt lorebook, or reuses this character’s existing dedicated lorebook.','SlothSideAutoBookHelp')
            : book ? t('Existing lorebook links stay as configured.\nChoose an entry to continue an older record.','SlothSideExistingBookHelp')
            : '';
        const filterHelp=destination.linkedOnly()?t('The list follows the linked-books-only setting in Lorebook setup.','SlothSideLinkedFilterHelp'):'';
        const detail=[helpText,filterHelp].filter(Boolean).join(' ');
        if(help.textContent!==detail) {
            help.textContent=detail;
            help.hidden=true;
            info.setAttribute('aria-expanded','false');
        }
        info.hidden=!detail;
        refreshSummary();
    };
    const renderChoices=()=>{
        const choices=card?[empty,...card.choices()]:records;
        select.replaceChildren(...choices.map(record=>new Option(record.name,record.id)));
        select.value=current.id;
    };
    let rendered=false;
    const render=()=>{
        closeName();
        renderChoices();
        const draft=drafts.get(current.id)||current;
        editor.value=draft.text;
        if(nameInput){
            nameInput.value=draft===empty?'':draft.name;
            nameInput.readOnly=readOnly();
        }
        // A new textarea starts at the top; touching scrollTop forces layout.
        // Preserve the existing reset on subsequent preset changes.
        if(rendered)editor.scrollTop=0;
        rendered=true;
        editor.readOnly=readOnly();
        if(response) {
            response.value=draft.responseFormat||'';
            response.readOnly=readOnly();
        }
        if(recallSelect) {
            recallSelect.value=recall.get(current.id);
        }
        renderDestination();
        sync(true);
    };
    const run=async task=>{
        if(busy)return;
        busy=true;
        sync();
        try { await task(); }
        catch(error) {
            console.warn('🦥 STMemoryBooks', 'Memory Books could not update a prompt preset.',error);
            toastr.error(t('Failed to save settings. Please try again.','FailedToSaveSettings'),'STMemoryBooks');
        } finally {busy=false;sync();}
    };
    const validName=(name,id)=>name&&name.length<=80&&!/[\r\n]/u.test(name)&&
        !(card?.names()||records).some(record=>record.id!==id&&record.name.toLocaleLowerCase()===name.toLocaleLowerCase());
    const warning=t('Enter a unique name of up to 80 characters.','SlothPromptNameInvalid');
    const saveRecord=async (draft,activate=true)=>{
        if(!draft.text.trim())return;
        const id=await save(draft,activate);
        const stored={id,name:draft.name,text:draft.text,responseFormat:draft.responseFormat||'',
            ...(isSummary&&isR07SummaryPreset(draft)?{writingMode:'r07'}:{})};
        if(card&&current.id&&id!==current.id) {
            await card.added(stored);
            return;
        }
        const index=records.findIndex(record=>record.id===id);
        if(!records[index]?.builtin) {
            if(index<0) records.push(stored);
            else records[index]=stored;
        }
        if(activate&&isSummary) appliedId=id;
        current=records.find(record=>record.id===id)||stored;
        drafts.delete(id);
        render();
        await card?.changed(current);
    };
    let inlineName;
    const closeName=()=>{inlineName?.remove();inlineName=null;};
    const namePrompt=(title,initial,existingId,apply)=>{
        if(busy)return;
        if(!card) {
            void run(async()=>{
                const name=await askPresetName(title,initial);
                if(name===null)return;
                if(!validName(name,existingId)) {toastr.warning(warning,'STMemoryBooks');return;}
                await apply(name);
            });
            return;
        }
        closeName();
        const region=document.createElement('div');
        region.className='stmb-side-name-editor';
        const label=document.createElement('label');
        label.textContent=title;
        const nameInput=document.createElement('input');
        nameInput.type='text';
        nameInput.className='text_pole';
        nameInput.maxLength=80;
        nameInput.title=warning;
        nameInput.value=initial;
        label.append(nameInput);
        const cancel=document.createElement('button');
        const confirm=document.createElement('button');
        for(const control of [cancel,confirm]){
            control.type='button';control.className='menu_button';
        }
        cancel.textContent=t('Cancel','Cancel');
        cancel.addEventListener('click',closeName);
        confirm.textContent=t('Save','Save');
        const update=()=>{confirm.disabled=busy||!validName(nameInput.value.trim(),existingId);};
        nameInput.addEventListener('input',update);
        confirm.addEventListener('click',()=>void run(async()=>{
            const name=nameInput.value.trim();
            if(!validName(name,existingId))return;
            nameInput.disabled=true;
            confirm.disabled=true;
            try {
                await apply(name);
                if(inlineName===region)closeName();
            } finally {
                nameInput.disabled=false;
                confirm.disabled=false;
            }
        }));
        nameInput.addEventListener('keydown',event=>{
            if(event.key!=='Enter'||event.isComposing)return;
            event.preventDefault();
            confirm.click();
        });
        const actions=document.createElement('div');
        actions.className='stmb-sloth-side-inline-actions';
        actions.append(cancel,confirm);
        region.append(label,actions);
        inlineName=region;
        (editor.closest('.stmb-side-writing-field')||editor).before(region);
        update();
        nameInput.focus();
        if(initial)nameInput.select();
    };
    const saveAs=()=>namePrompt(t('Save as new prompt','SlothPromptSaveAs'),'','',async name=>{
        const draft=value();
        await saveRecord({...draft,id:'',name,recallMode:recall?.get(draft.id),
            ...(isSummary&&isR07SummaryPreset(draft)?{writingMode:'r07'}:{})});
        drafts.delete('');
    });
    if(card)select.addEventListener('focus',renderChoices);
    select.addEventListener('change',()=>{
        if(busy){select.value=current.id;return;}
        closeName();
        const next=(card?.choices()||records).find(record=>record.id===select.value)||empty;
        void run(async()=>{
            if(dirty())drafts.set(current.id,value());
            current=next;
            render();
            await card?.changed(current);
        });
    });
    for(const input of [editor,response])input?.addEventListener('input',()=>sync());
    nameInput?.addEventListener('input',()=>sync(true));
    recallSelect?.addEventListener('change',()=>void run(async()=>{
        try { await recall.set(current.id,recallSelect.value); }
        finally {
            recallSelect.value=recall.get(current.id);
            refreshSummary();
        }
    }));
    for(const item of recallButtons)item.addEventListener('click',()=>{
        if(busy||recallSelect.disabled||recallSelect.value===item.dataset.sideRecall)return;
        recallSelect.value=item.dataset.sideRecall;
        recallSelect.dispatchEvent(new Event('change'));
    });
    bookSelect?.addEventListener('focus',()=>{if(!busy)renderDestination();});
    bookSelect?.addEventListener('change',()=>void run(async()=>{
        try { await destination.setBook(current.id,bookSelect.value); }
        finally { renderDestination(); }
    }));
    entryButton?.addEventListener('click',()=>void run(async()=>{
        const {book,entry}=destination.get(current.id);
        if(!book)return;
        const entries=await destination.listEntries(book,current.id);
        const popup=markStmbPopup(new Popup(
            '<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact stmb-side-entry-picker"><h3>'+html(entryLabel)+'</h3><p>'+html(book)+'</p><select class="text_pole stmb-sloth-side-entry-choice"></select></div>',
            POPUP_TYPE.CONFIRM,'',{allowVerticalScrolling:true,okButton:t('Save','Save'),cancelButton:t('Cancel','Cancel')}));
        const choice=popup.dlg.querySelector('select');
        choice.setAttribute('aria-label',entryLabel);
        choice.replaceChildren(new Option(automaticEntry,''),...entries.map(item=>
            new Option((item.comment||'#'+item.uid)+' · #'+item.uid,String(item.uid))));
        choice.value=entry&&entries.some(item=>item.uid===entry.uid)?String(entry.uid):'';
        if(await popup.show()!==POPUP_RESULT.AFFIRMATIVE)return;
        const picked=entries.find(item=>String(item.uid)===choice.value);
        await destination.setEntry(current.id,book,picked);
        renderDestination();
    }));
    button('save').addEventListener('click',()=>void run(async()=>{
        const draft=value();
        if(!validSideName(draft.name)){sync(true);return;}
        await saveRecord(draft);
        if(card){
            if(!draft.id)drafts.delete('');
            setEditorOpen(false);
        }
    }));
    button('cancel')?.addEventListener('click',()=>{
        drafts.delete(current.id);
        render();
        setEditorOpen(false);
    });
    button('copy').addEventListener('click',saveAs);
    button('rename')?.addEventListener('click',()=>namePrompt(t('Rename prompt','SlothPromptRename'),current.name,current.id,async name=>{
        const previous=value();
        await saveRecord({...current,name},false);
        editor.value=previous.text;
        if(response)response.value=previous.responseFormat;
    }));
    button('delete').addEventListener('click',()=>void run(async()=>{
        if(!current.id||readOnly())return;
        const confirmation=t('Delete “{{name}}”?','DeleteSidePromptConfirm').replace('{{name}}',current.name);
        if(await markStmbPopup(new Popup(html(confirmation),POPUP_TYPE.CONFIRM,'')).show()!==POPUP_RESULT.AFFIRMATIVE)return;
        const id=current.id;
        await remove(id);
        const recordIndex=records.findIndex(record=>record.id===id);
        if(recordIndex>=0)records.splice(recordIndex,1);
        drafts.delete(id);
        if(card) {
            current=empty;
            render();
            await card.changed(current);
            return;
        }
        if(appliedId===id)appliedId=records.find(record=>record.builtin)?.id||'';
        current=records.find(record=>record.id===appliedId)||records[0]||empty;
        render();
    }));
    button('export').addEventListener('click',()=>writePresetFile({...current,recallMode:recall?.get(current.id)},format));
    button('expand').addEventListener('click',()=>void run(async()=>{
        const readOnlyPrompt=readOnly();
        const overlay=markStmbPopup(new Popup(DOMPurify.sanitize(`<div class="stmb-prompt-expanded">
            <h3>${html(current.name)}</h3><textarea rows="5" class="text_pole" spellcheck="false" aria-label="${html(current.name)}"></textarea></div>`),
            readOnlyPrompt?POPUP_TYPE.TEXT:POPUP_TYPE.CONFIRM,'',{
                wide:true,allowVerticalScrolling:true,okButton:readOnlyPrompt?false:t('Apply','Apply'),
                cancelButton:t(readOnlyPrompt?'Close':'Cancel',readOnlyPrompt?'Close':'Cancel'),
            }));
        const expanded=overlay.dlg.querySelector('.stmb-prompt-expanded textarea');
        expanded.value=editor.value;
        expanded.readOnly=readOnlyPrompt;
        const fitEditor=()=>{
            expanded.style.height='';
            const border=expanded.offsetHeight-expanded.clientHeight;
            expanded.style.height=(expanded.scrollHeight+border)+'px';
        };
        expanded.addEventListener('input',fitEditor);
        const result=overlay.show();
        requestAnimationFrame(fitEditor);
        if(await result===POPUP_RESULT.AFFIRMATIVE&&!readOnlyPrompt) editor.value=expanded.value;
    }));
    button('import').addEventListener('click',()=>file.click());
    file.addEventListener('change',()=>void run(async()=>{
        const selected=file.files[0];
        file.value='';
        if(!selected)return;
        let data;
        try {if(selected.size<=300000)data=JSON.parse(await selected.text());} catch { /* Show the common import error below. */ }
        if(data?.format!==format||data.version!==1||typeof data.name!=='string'||!data.name.trim()||
            typeof data.text!=='string'||!data.text.trim()) {
            toastr.warning(t('Choose a compatible prompt JSON file.','SlothPromptInvalidFile'),'STMemoryBooks');
            return;
        }
        const label=data.name.trim().replace(/[\r\n]+/g,' ').slice(0,72);
        let name=label;
        for(let number=2;!validName(name,'');number++)name=`${label} (${number})`;
        if(dirty()) drafts.set(current.id,value());
        await saveRecord({id:'',name,text:data.text,
            ...(isSummary&&data.writingMode==='r07'?{writingMode:'r07'}:{}),
            responseFormat:!isSummary&&typeof data.responseFormat==='string'?data.responseFormat:'',
            recallMode:!isSummary?normalizeSlothSideRecall(data.recallMode):undefined});
    }));
    render();
    return {refreshSummary,refreshDestination:()=>{if(!busy&&bookSelect&&renderedDestination!==destinationSignature())renderDestination();}, closeEditor:()=>setEditorOpen?.(false,false), refreshBuiltins:()=>{
        if(card&&current.builtin&&!dirty()){
            const latest=card.names().find(record=>record.id===current.id);
            if(latest){current=latest;render();return;}
        }
        renderChoices();
    }};
}

const randomId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),value=>value.toString(16)).join('-');

export function mountSlothCollectionPrompts(target,settings) {
    const params=settings.moduleSettings;
    const active=getActiveSlothSummaryPreset(settings);
    const records=[...SLOTH_BUILTIN_SUMMARY_PRESETS.map(record=>({...record,name:t(record.name,record.nameKey)})),
        ...getSlothSummaryPresets(settings).map(preset=>({...preset}))];
    if(active.id==='previous'&&!records.some(preset=>preset.id===active.id)) {
        records.push({...active,name:t('Previous instructions','SlothPromptPrevious')});
    }
    const write=async(presets,selected)=>{
        params.slothSummaryPresets=presets;
        params.slothSummaryPresetId=selected;
        delete params.slothCollectionPrompt;
        await saveSettings();
    };
    mountPromptLibrary({target,title:t('Summary prompts','SlothPromptSettings'),records,appliedId:active.id,format:'sloth-summary-prompt',
        save:async(draft,activate)=>{
            const id=draft.id||randomId();
            const entries=records.filter(record=>!isSlothBuiltinSummaryPresetId(record.id)&&record.id!==id);
            if(!isSlothBuiltinSummaryPresetId(id))entries.push({id,name:draft.name,text:draft.text,
                ...(isR07SummaryPreset(draft)?{writingMode:'r07'}:{})});
            await write(entries,activate?id:getActiveSlothSummaryPreset(settings).id);
            return id;
        },
        remove:async id=>write(records.filter(record=>record.id!==id&&!isSlothBuiltinSummaryPresetId(record.id)),
            getActiveSlothSummaryPreset(settings).id===id?SLOTH_BUILTIN_PROMPT_ID:getActiveSlothSummaryPreset(settings).id),
    });
}

export function mountSlothSidePromptSettings(target,settings) {
    const params=settings.moduleSettings;
    const ref=getCurrentStmbChatRef();
    const chatKey=getStmbChatKey(ref);
    const enabled=ref?.type==='character'&&!!ref.fileName;
    const verifyChat=()=>{
        if(!enabled||getStmbChatKey()!==chatKey)throw new Error('The character chat changed.');
    };
    const getRecords=()=>getSlothSidePresets(settings).filter(record=>record.id!==SLOTH_NPC_RECORDS_ID).map(record=>({...record,
        name:record.id===SLOTH_DIARY_ID?t("Diary (Don't read it)",'SlothDiary'):
            record.id===SLOTH_NPC_DIRECTORY_ID?t(record.name,'SlothNpcDirectory'):
            record.id===SLOTH_NPC_RECORDS_ID?t(record.name,'SlothNpcRecords'):
            record.id===SLOTH_QUOTES_ID?t(record.name,'SlothMemorableQuotes'):record.name}));
    const destination={
        enabled,
        linkedOnly:()=>params.slothLinkedBooksOnly!==false,
        books:id=>{
            const context=getActiveNexusRoleContext(settings);
            const chatScope=usesSlothBranchBooks(settings,ref,chatKey)||hasSlothNpcChatBinding(settings,ref,chatKey);
            const isNpc=id===SLOTH_NPC_RECORDS_ID;
            return listSlothSideDestinationChoices(context.worldNames,context.linkedBooks,{
                linkedOnly:params.slothLinkedBooksOnly!==false||(isNpc&&params.slothAutoLinkCharacterBooks===false),
                current:getSlothSideDestination(settings,id,ref).book,
                allowed:book=>isNpc?canBindSlothNpcBook(settings,ref,book,chatScope)&&!isReservedSlothBranchBook(settings,chatKey,book,usesSlothBranchBooks(settings,ref,chatKey)):
                    !isSlothNpcBoundBook(settings,book)&&slothBranchSideDestinationAllowed(settings,ref,chatKey,book),
            });
        },
        automaticName:()=>slothSideBookName(getActiveNexusRoleContext(settings).character, [], '', t('MemoryBook Side Prompt','SlothSideBookSuffix')),
        get:id=>getSlothSideDestination(settings,id,ref),
        setBook:async(id,book)=>{
            verifyChat();
            if(book&&book!==SLOTH_CREATE_SIDE_BOOK&&!destination.books(id).some(item=>item.name===book&&!item.retained))
                throw new Error('Choose an available Side Prompt lorebook.');
            if(id===SLOTH_NPC_RECORDS_ID)return bindExistingSlothNpcBook(book,ref);
            if(usesSlothBranchBooks(settings,ref)||(id===SLOTH_NPC_RECORDS_ID&&hasSlothNpcChatBinding(settings,ref))){
                if(book&&book!==SLOTH_CREATE_SIDE_BOOK&&!slothBranchSideDestinationAllowed(settings,ref,chatKey,book))throw new Error('Choose a Side Prompt book belonging to this branch.');
                params.slothSideChatBooks={...params.slothSideChatBooks,[slothBranchSideStorageKey(ref,id)]:book};
            }else params.slothSideBooks={...params.slothSideBooks,[JSON.stringify([ref.avatarUrl,id])]:book};
            await saveSettings();
        },
        listEntries:(book,id)=>getSlothSideContinuationOptions(book,id,ref),
        setEntry:async(id,book,entry)=>{
            verifyChat();
            const key=JSON.stringify([ref.avatarUrl,ref.fileName,id]);
            params.slothSideEntries ||= {};
            if(entry)params.slothSideEntries[key]={book,uid:entry.uid,title:entry.comment||'#'+entry.uid};
            else delete params.slothSideEntries[key];
            await saveSettings();
        },
    };
    const recall={
        get:id=>getSlothSideRecall(settings,id),
        set:async(id,mode)=>{
            params.slothSideRecallModes={...params.slothSideRecallModes,[id]:normalizeSlothSideRecall(mode)};
            await saveSettings();
        },
    };
    const save=async draft=>{
        const id=draft.id||'sloth-'+randomId();
        // An existing legacy preset keeps its ID, links and entry identity.
        // Publish before removing the legacy local copy, never on popup open.
        await saveSlothSharedSideTemplate({id,name:draft.name,text:draft.text,responseFormat:draft.responseFormat||''});
        params.slothSidePresets=getLocalSlothSidePresets(settings).filter(record=>record.id!==id);
        if(draft.recallMode!==undefined)params.slothSideRecallModes={...params.slothSideRecallModes,
            [id]:normalizeSlothSideRecall(draft.recallMode)};
        await saveSettings();
        return id;
    };
    const remove=async id=>{
        const record=getSlothSidePresets(settings).find(item=>item.id===id);
        if(record?.sharedOwned)await removeSlothSharedSideTemplate(id);
        else if(record?.sharedKey)throw new Error('Use the Original template manager for this shared prompt.');
        params.slothSidePresets=getLocalSlothSidePresets(settings).filter(record=>record.id!==id);
        if(params.slothSideRecallModes)delete params.slothSideRecallModes[id];
        await saveSettings();
    };
    const list=document.createElement('div');
    list.className='stmb-side-cards';
    const add=document.createElement('button');
    add.type='button';
    add.className='menu_button stmb-side-card-add';
    const addIcon=document.createElement('i');
    addIcon.className='fa-solid fa-plus';
    addIcon.setAttribute('aria-hidden','true');
    add.append(addIcon,document.createTextNode(t('Custom prompt','SlothSideCustom')));
    const publish=document.createElement('button');publish.type='button';publish.className='menu_button';
    publish.textContent=t('Migrate legacy custom prompts','SlothShareCustomPrompts');
    const legacy=document.createElement('details');
    legacy.className='stmb-side-legacy-tools';
    const legacySummary=document.createElement('summary');
    legacySummary.textContent=t('Legacy custom prompts','SlothLegacyCustomHeading');
    const legacyHelp=document.createElement('p');
    legacyHelp.textContent=t('These custom presets are still stored in the old Sloth settings. They remain usable without migration. Migration makes the definitions available in Original mode too.','SlothLegacyCustomHelp');
    const legacyNames=document.createElement('ul');
    const refreshLegacy=()=>{
        const local=getLocalSlothSidePresets(settings);
        legacy.hidden=!local.length;
        legacyNames.replaceChildren(...local.map(record=>{
            const li=document.createElement('li');li.textContent=record.name;return li;
        }));
    };
    legacy.append(legacySummary,legacyHelp,legacyNames,publish);
    refreshLegacy();
    publish.addEventListener('click',async()=>{
        publish.disabled=true;
        try{
            const local=getLocalSlothSidePresets(settings);
            const warning=t('Move the listed legacy custom definitions into the shared Side Prompt library? Existing IDs, destinations and saved memories are retained. Conflicting definitions are not overwritten.','SlothShareCustomConfirm');
            if(await markStmbPopup(new Popup('<p>'+html(warning)+'</p><ul>'+local.map(record=>'<li>'+html(record.name)+'</li>').join('')+'</ul>',POPUP_TYPE.CONFIRM,'',{
                okButton:t('Migrate','SlothShareCustomApprove'),cancelButton:t('Cancel','Cancel')})).show()!==POPUP_RESULT.AFFIRMATIVE)return;
            for(const preset of local){
                const existing=getSlothSidePresets(settings).find(record=>record.id===preset.id&&record.sharedOwned);
                if(existing&&(existing.text!==preset.text||existing.name!==preset.name||existing.responseFormat!==preset.responseFormat))throw new Error('A shared prompt has a newer or different version. Open it to resolve the conflict.');
                if(!existing)await saveSlothSharedSideTemplate(preset);
            }
            // Remove only the unchanged local definitions that were shared by this operation.
            const published=new Map(local.map(record=>[record.id,record]));
            params.slothSidePresets=(params.slothSidePresets||[]).filter(record=>{
                const before=published.get(record?.id);
                return !before||record.name!==before.name||record.text!==before.text||(record.responseFormat||'')!==before.responseFormat;
            });
            await saveSettings();refreshLegacy();
            toastr.success(t('Custom prompts shared. Reopen the settings to refresh the list.','SlothShareCustomDone'),'STMemoryBooks');
        }catch(error){reportSettingsError(error);}finally{publish.disabled=false;}
    });
    target.append(list,legacy);
    target.parentElement.querySelector('.stmb-side-controls').prepend(add);
    const rows=[];
    let sequence=0;
    const persistSlots=async()=>{
        if(!enabled)return;
        verifyChat();
        params.slothSideSlots={...params.slothSideSlots,[ref.avatarUrl]:rows.map(row=>row.record?.id||'')};
        await saveSettings();
    };
    const setLink=(id,use)=>{
        if(!enabled||!id)return;
        setSlothSideLinked(settings,id,ref,use);
    };
    const reportSettingsError=error=>{
        console.warn('🦥 STMemoryBooks', 'Memory Books could not change a Side Prompt slot.',error);
        toastr.error(t('Failed to save settings. Please try again.','FailedToSaveSettings'),'STMemoryBooks');
    };
    const refreshRemoveButtons=()=>rows.forEach(row=>{row.remove.hidden=rows.length===1;});
    function addCard(initial,open) {
        const number=++sequence;
        const wrapper=document.createElement('div');
        wrapper.className='stmb-side-row';
        const checkbox=document.createElement('input');
        checkbox.type='checkbox';
        checkbox.className='stmb-side-card-link';
        const removeSlot=document.createElement('button');
        removeSlot.type='button';
        removeSlot.className='menu_button stmb-side-slot-remove';
        const removeLabel=t('Remove Side Prompt slot','SlothSideRemoveSlot');
        removeSlot.setAttribute('aria-label',removeLabel);
        removeSlot.title=removeLabel;
        removeSlot.innerHTML='<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        const row={record:initial,remove:removeSlot};
        rows.push(row);
        list.append(wrapper);
        const refresh=()=>{
            const label=t('Include with memory collection or configured tracker','SlothSideLink');
            const name=row.record?.name||t('Choose a prompt','SlothSideChoosePreset');
            wrapper.querySelector('.stmb-side-card-toggle').setAttribute('aria-label',t('Edit','Edit')+' · '+name);
            checkbox.title=label;
            checkbox.setAttribute('aria-label',label+' · '+name);
            checkbox.dataset.stmbSidePresetId=row.record?.id||'';
            checkbox.disabled=!enabled||!row.record?.id;
            checkbox.checked=!!row.record?.id&&isSlothSideLinked(settings,row.record.id,ref);
            row.refreshTracker?.();
        };
        checkbox.addEventListener('change',async()=>{
            try {
                verifyChat();
                setLink(row.record?.id,checkbox.checked);
                checkbox.disabled=true;
                await saveSettings();
            } catch(error) {reportSettingsError(error);}
            finally {refresh();}
        });
        removeSlot.addEventListener('click',async()=>{
            if(rows.length===1)return;
            try {
                if(enabled)verifyChat();
                setLink(row.record?.id,false);
                rows.splice(rows.indexOf(row),1);
                wrapper.remove();
                refreshRemoveButtons();
                await persistSlots();
            } catch(error) {reportSettingsError(error);}
        });
        row.library=mountPromptLibrary({target:wrapper,title:t('Choose a prompt','SlothSideChoosePreset'),
            records:getRecords(),appliedId:row.record?.id,format:'sloth-side-prompt',destination,recall,save,remove,
            card:{
                number,names:getRecords,checkbox,removeSlot,open,
                tracker:id=>getSlothTrackerInterval(settings,id,ref),
                openEditor:()=>rows.forEach(other=>{if(other!==row)other.library?.closeEditor();}),
                choices:()=>getRecords().filter(record=>!rows.some(other=>other!==row&&other.record?.id===record.id)),
                added:async next=>{addCard(next,true);await persistSlots();},
                changed:async next=>{
                    const previous=row.record?.id||'';
                    if(previous!==next.id&&enabled)verifyChat();
                    row.record=next.id?next:null;
                    refresh();
                    if(previous===next.id)return;
                    setLink(previous,false);
                    await persistSlots();
                },
            },
        });
        const trackerRow=document.createElement('label');
        trackerRow.className='stmb-sloth-select-row';
        trackerRow.append(document.createTextNode(t('Tracker interval (0 = off)','SlothTrackerInterval')));
        const tracker=document.createElement('input');
        tracker.type='number';tracker.min='0';tracker.max='10000';tracker.step='1';tracker.className='text_pole';
        tracker.title=t('Automatically run only this linked Side Prompt after this many visible messages, even with automatic memory collection off. Uses a separate source range and review; never collects Scenes or hides chat.','SlothTrackerHelp');
        tracker.setAttribute('aria-label',t('Tracker interval (0 = off)','SlothTrackerInterval'));
        trackerRow.append(tracker);
        const reset=document.createElement('button');
        reset.type='button';reset.className='menu_button';
        reset.textContent=t('Count again from current message','SlothTrackerReset');
        reset.addEventListener('click',async()=>{
            try{
                verifyChat();const id=row.record?.id;if(!id)return;
                const text=t('Start counting from the current chat end? Existing notes and memory coverage are unchanged.','SlothTrackerResetConfirm');
                if(await markStmbPopup(new Popup(html(text),POPUP_TYPE.CONFIRM,'')).show()!==POPUP_RESULT.AFFIRMATIVE)return;
                verifyChat();if(row.record?.id!==id)return;
                await resetSlothTrackerCheckpoint(id,ref);
                toastr.success(t('Tracker checkpoint reset.','SlothTrackerResetDone'),'STMemoryBooks');
            }catch(error){reportSettingsError(error);}
        });
        const trackerHelp=document.createElement('small');
        trackerHelp.className='stmb-side-hint';
        trackerHelp.textContent=t('Automatically run only this linked Side Prompt after this many visible messages, even with automatic memory collection off. Uses a separate source range and review; never collects Scenes or hides chat.','SlothTrackerHelp');
        const trackerGroup=document.createElement('div');trackerGroup.className='stmb-side-tracker';trackerGroup.append(trackerRow,trackerHelp,reset);
        wrapper.querySelector('.stmb-side-card-options').append(trackerGroup);
        row.refreshTracker=()=>{
            tracker.disabled=!enabled||!row.record?.id||!isSlothSideLinked(settings,row.record.id,ref);
            tracker.value=String(getSlothTrackerInterval(settings,row.record?.id,ref));
            reset.disabled=tracker.disabled;
            row.library.refreshSummary();
        };
        tracker.addEventListener('change',async()=>{
            try{verifyChat();if(!row.record?.id||tracker.disabled)return;
                const value=normalizeSlothTrackerInterval(tracker.value);
                params.slothTrackerIntervals ||= {};
                const key=JSON.stringify([ref.avatarUrl,row.record.id]);
                if(value)params.slothTrackerIntervals[key]=value;else delete params.slothTrackerIntervals[key];
                await saveSettings();
            }catch(error){reportSettingsError(error);}
            finally{row.refreshTracker();}
        });
        refresh();
        refreshRemoveButtons();
        return wrapper;
    }
    const available=getRecords();
    const stored=enabled?params.slothSideSlots?.[ref.avatarUrl]:null;
    const selected=Array.isArray(stored)?stored:available.filter(record=>{
        const choice=destination.get(record.id);
        return isSlothSideLinked(settings,record.id,ref)||choice.book||choice.create;
    }).map(record=>record.id);
    const generalSlots=selected.filter(id=>id!==SLOTH_NPC_RECORDS_ID);
    (generalSlots.length?generalSlots:['']).forEach(id=>{
        const record=rows.some(row=>row.record?.id===id)?null:available.find(item=>item.id===id);
        addCard(record||null,false);
    });
    target.stmbRefreshSideDestinations=()=>rows.forEach(row=>row.library?.refreshDestination());
    if(enabled&&getSlothSidePresets(settings).some(record=>destination.get(record.id).create)){
        void reconcileCreatedSlothSideBindings(ref).then(changed=>{
            if(changed&&target.isConnected&&getStmbChatKey()===chatKey)target.stmbRefreshSideDestinations();
        });
    }
    add.addEventListener('click',async()=>{
        add.disabled=true;
        try {
            if(enabled)verifyChat();
            addCard(null,true).querySelector('.stmb-side-card-body input').focus();
            await persistSlots();
        } catch(error) {reportSettingsError(error);}
        finally {add.disabled=false;}
    });
}

import { slothToastr as toastr } from './sloth-notifications.js';
