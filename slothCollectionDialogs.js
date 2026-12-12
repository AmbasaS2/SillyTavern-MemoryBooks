// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { Popup, POPUP_TYPE, POPUP_RESULT } from '../../../popup.js';
import { translate } from '../../../i18n.js';
import { escapeHtml } from '../../../utils.js';
import { parseSlothMiniRange } from './slothMiniMenu.js';
import { slothSourceRanges } from './nexusCollectionPolicy.js';
import { markStmbPopup } from './utils.js';

const tr = (key, fallback) => translate(fallback, 'STMemoryBooks_' + key);
const label = (key, fallback) => tr('SlothRun' + key, fallback);
const html = value => escapeHtml(String(value ?? ''));
const number = value => Number(value).toLocaleString();
const ranges = values => values.map(([a, b]) => a === b ? '#' + a : '#' + a + '–#' + b).join(', ') || '—';
const pair = (key, value) => '<dt>' + html(key) + '</dt><dd>' + html(value) + '</dd>';
const summary = contents => '<dl class="stmb-mini-range-summary">' + contents + '</dl>';
const sourceRange = messages => ranges(slothSourceRanges(messages.map(message => message.id)));
const icon = name => '<i class="fa-solid fa-' + name + '" aria-hidden="true"></i>';
const heading = (title, glyph) => '<h3 class="stmb-collection-heading">' + icon(glyph) + html(title) + '</h3>';

function firstSourceIndexAtOrAfter(messages, id) {
    let low = 0, high = messages.length;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (messages[middle].id < id) low = middle + 1;
        else high = middle;
    }
    return low;
}

export async function showSlothCollectionPreflight(messages, {
    roleNames, profileName, promptName, maxResponseTokens, hideAfter, keepRecent, reviewSummaries, createOnSave,
    interactiveRange, chatLength, markedRange, loadRange, prepareRange, show,
}) {
    const title = interactiveRange ? tr('SlothMiniPartial', 'Collect a range') : tr('SlothCollectionTitle', 'Collect memories');
    const root = document.createElement('div');
    root.className = 'stmb-sloth-review stmb-mini-input stmb-collection-preflight';
    root.innerHTML = heading(title, 'book') + '<section class="stmb-collection-range-card">' +
        '<div class="stmb-collection-range-line" data-stmb-run-source aria-live="polite"></div>' + (interactiveRange
        ? '<div data-stmb-run-remaining class="stmb-collection-range-line" aria-live="polite"></div>' +
            '<label class="stmb-sloth-edit">' + html(tr('SlothStatsRange', 'Message ranges')) +
            '<input class="text_pole" autofocus data-stmb-run-range placeholder="' +
            html(tr('ExampleRange', 'Example) 120-145')) + '"></label>' +
            (markedRange ? '<button type="button" class="menu_button stmb-mini-marked" data-stmb-run-marked>' +
                html(tr('SlothMiniMarked', 'Use marked scene') + ' ' + ranges([markedRange])) + '</button>' : '')
        : '') +
        '<small>' + html(label('RangeHelp', 'Collected messages are skipped. Unfinished events stay in the chat.')) + '</small>' +
        '</section>' +
        summary(pair(label('Destination', 'Save to'), createOnSave
            ? label('CreateDestination', 'Created and linked on the first save')
            : roleNames.nexus + ' + ' + roleNames.memory) +
            pair(label('Profile', 'Collection AI'), profileName) +
            pair(label('Prompt', 'Summary prompt'), promptName) +
            (Number.isSafeInteger(maxResponseTokens)&&maxResponseTokens>0?pair(tr('SlothMaxResponseTokens','Max response tokens'),number(maxResponseTokens)):'') +
            pair(label('Hide', 'Hide'), hideAfter
                ? label('HideOn', 'Keep {{count}} recent saved messages visible.').replace('{{count}}', number(keepRecent))
                : label('HideOff', 'Off'))) +
        (reviewSummaries ? '<small>' + html(tr('SlothSummaryReviewHelp', 'The selected summary review AI may make one extra request.')) + '</small>' : '') +
        '<label class="stmb-sloth-edit">' + html(label('Focus', 'One-time collection request (optional)')) +
        '<textarea class="text_pole" rows="3" data-stmb-run-focus></textarea></label>' +
        '<small>' + html(label('FocusHelp', 'Added to the selected summary prompt for this collection only.')) + '</small>';

    const rangeInput = root.querySelector('[data-stmb-run-range]');
    const rangeSummary = root.querySelector('[data-stmb-run-source]');
    const remainingSummary = root.querySelector('[data-stmb-run-remaining]');
    const focus = root.querySelector('[data-stmb-run-focus]');
    let selection = null, confirmed = null, confirmedRange = null, checking = false;
    let available = messages, rangeReady = !loadRange, rangeError = '';
    const hydration = loadRange ? new AbortController() : null;
    const display = (rows, note = '') => {
        rangeSummary.innerHTML = '<div><small>' + html(label('Source', 'Messages to collect')) +
            '</small><strong>' + html(rows ? sourceRange(rows) : '—') + '</strong></div>' +
            '<span class="stmb-collection-count">' + html(rows
                ? label('SourceCount', '{{count}} messages').replace('{{count}}', number(rows.length)) : '—') + '</span>' +
            (note ? '<small class="stmb-collection-range-note">' + html(note) + '</small>' : '');
    };
    const popup = markStmbPopup(new Popup(root, POPUP_TYPE.CONFIRM, '', {
        wide: false, allowVerticalScrolling: true,
        okButton: tr('SlothCollectionTitle', 'Collect memories'),
        cancelButton: tr('Cancel', 'Cancel'),
        onOpen: () => { if (hydration) void hydrateRange(); },
        onClosing: ({ result }) => {
            if (result !== POPUP_RESULT.AFFIRMATIVE) {
                hydration?.abort();
                return true;
            }
            if (!rangeInput) return true;
            if (hydration?.signal.aborted) return false;
            const range = parseSlothMiniRange(rangeInput.value, chatLength);
            if (!range || !rangeReady || !selection?.length) {
                display(rangeReady ? selection : null, rangeError || (!rangeReady ? tr('SlothMiniPreparing', 'Preparing') :
                    !range ? tr('Toast_InvalidRangeFormat', 'Invalid range format. Use X-Y') :
                    tr('SlothNoSource', 'No new visible messages need collection.')));
                return false;
            }
            if (confirmedRange === range.join('-')) return true;
            if (!checking) {
                checking = true;
                const preview = selection, originalInput = rangeInput.value;
                syncRangeButton();
                display(preview, tr('SlothMiniPreparing', 'Preparing'));
                // Popup.complete() awaits onClosing, then clears its mutable result on false.
                // A second complete in the same microtask can be overwritten by that first close.
                // Start validation on the next task, after the rejected close has fully unwound.
                setTimeout(() => void prepareSelection(range, preview, originalInput), 0);
            }
            return false;
        },
    }));
    popup.dlg.classList.add('stmb-mini-collection-popup');
    const ok = popup.dlg.querySelector('.popup-button-ok');
    const isOpen = () => popup.dlg.open && !popup.dlg.hasAttribute('closing');
    const syncRangeButton = () => {
        const disabled = checking || !rangeReady || !selection?.length;
        ok.toggleAttribute('disabled', disabled);
        ok.setAttribute('aria-disabled', String(disabled));
    };
    // SillyTavern keeps mutable result state while complete() runs. Do not
    // leave its closing callback pending while a tokenizer request is in flight.
    async function prepareSelection(range, preview, originalInput) {
        try {
            if (!isOpen() || hydration?.signal.aborted || rangeInput.value !== originalInput) return;
            const prepared = await prepareRange(range, preview, hydration?.signal);
            if (!isOpen() || hydration?.signal.aborted || rangeInput.value !== originalInput) return;
            confirmed = prepared;
            confirmedRange = range.join('-');
            await popup.completeAffirmative();
        } catch (error) {
            confirmed = null;
            confirmedRange = null;
            if (isOpen() && rangeInput.value === originalInput) display(preview, error.message);
        } finally {
            checking = false;
            if (isOpen()) syncRangeButton();
        }
    }
    const updateRemaining = () => {
        if (remainingSummary) remainingSummary.innerHTML = '<div><small>' + html(label('Remaining', 'Messages left ({{count}})').replace('{{count}}', rangeReady ? number(available.length) : '—')) + '</small><strong>' + html(rangeReady ? sourceRange(available) : '—') + '</strong></div>';
    };
    const updateRange = () => {
        confirmed = null;
        confirmedRange = null;
        const range = parseSlothMiniRange(rangeInput.value, chatLength);
        selection = rangeReady && range ? available.slice(firstSourceIndexAtOrAfter(available, range[0]),
            firstSourceIndexAtOrAfter(available, range[1] + 1)) : [];
        syncRangeButton();
        display(rangeReady ? selection : null, rangeError || (!rangeReady ? tr('SlothMiniPreparing', 'Preparing') :
            !range && rangeInput.value.trim() ? tr('Toast_InvalidRangeFormat', 'Invalid range format. Use X-Y') :
            range && !selection.length ? tr('SlothNoSource', 'No new visible messages need collection.') : ''));
    };
    if (rangeInput) {
        rangeInput.addEventListener('input', updateRange);
        root.querySelector('[data-stmb-run-marked]')?.addEventListener('click', () => {
            rangeInput.value = markedRange.join('-');
            updateRange();
        });
        updateRemaining();
        updateRange();
    } else {
        display(messages);
    }
    const shown = show(popup);
    // The native popup opens and focuses the range field before any source
    // reads. Only the affirmative action waits for authoritative coverage.
    async function hydrateRange() {
        if (!isOpen() || hydration.signal.aborted) return;
        try {
            const loaded = await loadRange(hydration.signal);
            if (!isOpen() || hydration.signal.aborted) return;
            available = loaded.messages;
            rangeReady = true;
            // Suggest the earliest remaining contiguous interval, but never overwrite typed input.
            if (rangeInput && !rangeInput.value.trim() && available.length) {
                const first = available[0].id;
                let last = first;
                for (let i = 1; i < available.length && available[i].id === last + 1; i++) last = available[i].id;
                rangeInput.value = first + '-' + last;
            }
        } catch (error) {
            if (!isOpen() || hydration.signal.aborted) return;
            rangeError = error.message;
        }
        updateRemaining();
        updateRange();
    }
    try {
        if (await shown !== POPUP_RESULT.AFFIRMATIVE) return null;
        if (rangeInput && !confirmed) throw new Error(tr('Toast_InvalidRangeFormat', 'Invalid range format. Use X-Y'));
        return { oneTimeRequest: focus.value.trim(), ...(confirmed ?? {}) };
    } finally {
        hydration?.abort();
    }
}

export function openSlothCollectionProgress(cancel, started = Date.now()) {
    const root = document.createElement('div');
    const steps = [
        label('Prepare', 'Prepare source'), label('Write', 'Write memories'), label('Verify', 'Save and verify results'),
    ];
    root.className = 'stmb-sloth-review stmb-mini-input stmb-collection-progress';
    root.innerHTML = heading(label('InProgress', 'Collecting memories'), 'book') +
        '<progress max="3" value="0" aria-label="' + html(label('InProgress', 'Collecting memories')) + '"></progress>' +
        '<ol class="stmb-collection-steps">' + steps.map(step =>
            '<li><span>' + html(step) + '</span><span data-stmb-phase-status></span></li>').join('') + '</ol>' +
        '<div class="stmb-collection-progress-line"><span role="status"></span><time></time></div>' +
        '<small data-stmb-save-note hidden>' + html(label('SaveLocked', 'Collection cannot be canceled during saving.')) + '</small>';
    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'menu_button';
    cancelButton.textContent = tr('SlothCancelCollection', 'Cancel memory collection');
    const progress = root.querySelector('progress');
    const rows = Array.from(root.querySelectorAll('[data-stmb-phase-status]'));
    const phaseMessage = root.querySelector('[role="status"]');
    const clock = root.querySelector('time');
    const saveNote = root.querySelector('[data-stmb-save-note]');
    let closing = false;
    let saving = false;
    let canceled = false;
    const requestCancel = () => {
        if (closing || saving || canceled) return;
        canceled = true;
        cancelButton.disabled = true;
        cancel();
    };
    cancelButton.addEventListener('click', requestCancel);
    const popup = markStmbPopup(new Popup(root, POPUP_TYPE.TEXT, '', {
        okButton: false, wide: false, allowVerticalScrolling: true,
        onClosing: () => {
            if (!closing) requestCancel();
            return closing;
        },
    }));
    popup.buttonControls.append(cancelButton);
    popup.dlg.classList.add('stmb-mini-collection-popup', 'stmb-collection-progress-popup');
    const tick = () => {
        const seconds = Math.floor((Date.now() - started) / 1000);
        if (document.hidden) return;
        const value = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
        if (clock.textContent !== value) clock.textContent = value;
    };
    tick();
    const shown = popup.show();
    const timer = setInterval(tick, 3000);
    return {
        update(phase, message, saveStarted = false) {
            saving ||= saveStarted;
            tick();
            progress.value = phase + 1;
            rows.forEach((row, i) => {
                const active = i === phase;
                row.parentElement.setAttribute('aria-current', active ? 'step' : 'false');
                row.textContent = i < phase ? label('StepDone', 'Done')
                    : active ? label('StepActive', 'In progress') : label('StepWaiting', 'Waiting');
            });
            phaseMessage.textContent = message;
            cancelButton.disabled = saving || canceled;
            saveNote.hidden = !saving;
        },
        async close() {
            clearInterval(timer);
            closing = true;
            if (popup.dlg.open) await popup.completeCancelled();
            await shown;
        },
    };
}

function localizedSlothIssue(reason) {
    const rules=[
        [/^Scene source range is invalid\./,'Range','The original message range is invalid.'],
        [/^Scene (?:has no recorded outcome|body or outcome is missing or invalid|completion is missing or invalid)\./,'Scene','The memory body, outcome or completion field is missing or invalid.'],
        [/^Conflicting completed and unfinished classification\./,'Conflict','The same incident is marked both complete and unfinished.'],
        [/^Nexus (?:UID .*ambiguous\/missing|edit needs existing numeric UID)/,'Target','The target lorebook entry is missing or ambiguous.'],
        [/^Nexus exact text does not match uniquely:/,'Span','The existing text to replace could not be located uniquely.'],
        [/^Special\/disabled Nexus entry cannot be edited\./,'Protected','The destination is a protected or disabled entry.'],
        [/^Historical source slice cannot change live continuity\./,'Historical','An older source range cannot change the live continuity.'],
        [/^Nexus UID does not match the requested role:/,'Role','The target does not match the requested memory role.'],
        [/^(?:Invalid or oversized Nexus edits array|Nexus edit has empty text|Invalid Nexus entry kind|Invalid Nexus edit action)/,'Format','The proposed edit has a missing or invalid field.'],
    ];
    const known=rules.find(([pattern])=>pattern.test(reason));
    return known?tr('SlothIssue'+known[1],known[2]):reason;
}
export function renderSlothRecoveryIssues(issues) {
    if(!Array.isArray(issues)||!issues.length)return '';
    const rows=issues.slice(0,80).map(issue=>{
        const row=Number.isSafeInteger(issue?.row)?' #'+issue.row:'';
        const kind=issue?.type==='scene'?label('Scenes','New Scenes'):label('NexusChanges','Nexus changes');
        const title=typeof issue?.title==='string'&&issue.title.trim()?' · '+issue.title.slice(0,180):'';
        const reason=String(issue?.reason??'');
        return '<li><strong>'+html(kind+row+title)+'</strong> · '+html(localizedSlothIssue(reason).slice(0,500))+'</li>';
    }).join('');
    return '<details><summary>'+html(tr('SlothRecoveryIssueTitle','Validation details'))+' ('+html(String(issues.length))+')</summary><ul>'+rows+'</ul></details>';
}

// Keep the review popup and its translation session alive if the user
// backs out of cancellation. Never await nested UI in the host close hook:
// Popup.complete keeps mutable result state until that hook returns.
export async function confirmSlothCollectionDiscard(signal,{side=false}={}) {
    if(signal?.aborted)return true;
    const root=document.createElement('div');
    root.className='stmb-sloth-review stmb-sloth-confirm-review stmb-collection-discard';
    root.innerHTML=heading(side?label('SideDiscardTitle','Cancel Side Prompts?'):label('DiscardTitle','Cancel memory collection?'),'circle-question')+
        '<p>'+html(side?label('SideDiscardBody','The Side Prompt changes from this run will not be saved.'):label('DiscardBody','The memories and Side Prompt changes from this collection will not be saved.'))+'</p>'+
        '<p>'+html(label('DiscardHide','The original chat will remain unchanged. No messages will be hidden.'))+'</p>';
    const confirmation=markStmbPopup(new Popup(root,POPUP_TYPE.CONFIRM,'',{
        wide:false,allowVerticalScrolling:true,
        okButton:side?label('SideDiscardAction','Cancel Side Prompts'):tr('SlothCancelCollection','Cancel memory collection'),
        cancelButton:label('ContinueReview','Continue reviewing'),
        defaultResult:POPUP_RESULT.NEGATIVE,
    }));
    const close=()=>{void confirmation.completeCancelled();};
    signal?.addEventListener('abort',close,{once:true});
    try{return await confirmation.show()===POPUP_RESULT.AFFIRMATIVE||!!signal?.aborted;}
    finally{signal?.removeEventListener('abort',close);}
}

/** Local close guard shared by memory and Side Prompt previews. The parent
 * remains mounted (including edits and translations) until discard is confirmed. */
export function createSlothReviewCloseGuard(getPopup,{signal,side=false,valid=()=>true}={}){
    let confirming=false,discardConfirmed=false;
    return ({result})=>{
        if(signal?.aborted||discardConfirmed)return true;
        if(confirming)return false;
        if(result===POPUP_RESULT.AFFIRMATIVE)return valid();
        confirming=true;
        void (async()=>{
            try{
                const discard=await confirmSlothCollectionDiscard(signal,{side});
                if(discard||signal?.aborted){
                    discardConfirmed=true;
                    const popup=getPopup();
                    if(popup.dlg.open)await popup.completeCancelled();
                }
            }catch(error){console.warn('🦥 STMemoryBooks','Could not confirm collection cancellation.',error);}
            finally{confirming=false;}
        })();
        return false;
    };
}

export async function showSlothCollectionResult(result, { review = false, signal, show = popup => popup.show() } = {}) {
    const { status, message, scenes = [], reused = 0, nexusChanges = [], savedRanges = [],
        remainingRanges = [], remainingCount = 0, remainingInRange = remainingCount, unclassifiedRanges = [], hiddenMessages, hiddenRanges = [], hideAfter, elapsed,
        skippedScenes = 0, skippedNexusEdits = 0, undoId = '', canRetry = false, sideCount = 0 } = result;
    const title = review ? label('ReviewTitle', 'Review collected memories') : label('Result', 'Collection result');
    const statusText = review ? label('ReviewPending', 'Ready to save') : ({
        saved: label('SavedToBooks', 'Saved to lorebooks'),
        recovered: tr('SlothStatsRecovered', 'Recovered'),
        partial: label('Partial', 'Partially completed'),
        held: tr('SlothStatsHeld', 'Held for recovery'),
        empty: tr('SlothStatsEmpty', 'Nothing to save'),
        failed: tr('SlothStatsFailed', 'Failed'),
        cancelled: tr('SlothStatsCancelled', 'Cancelled'),
        uncertain: tr('SlothStatsUncertain', 'Save unverified'),
        blocked: tr('SlothStatsBlocked', 'Blocked before sending'),
    })[status];
    const sceneRows = scenes.map(entry => '<details data-stmb-workshop-translation-group><summary class="stmb-collection-review-summary"><span class="stmb-collection-summary-inner"><span class="stmb-collection-summary-title"><span data-stmb-workshop-translate>' + html(entry.comment) + '</span>' +
        (entry.STMB_sourceRanges?.length ? '<small>' + html(ranges(entry.STMB_sourceRanges)) + '</small>' : '') +
        '</span></span></summary><pre data-stmb-workshop-translate>' + html(entry.content) + '</pre></details>').join('');
    const nexusRows = nexusChanges.map(change => '<details data-stmb-workshop-translation-group><summary class="stmb-collection-review-summary"><span class="stmb-collection-summary-inner"><span class="stmb-collection-summary-title"><span data-stmb-workshop-translate>' + html(change.title) + '</span></span></span></summary>' +
        (change.before ? '<h4>' + html(tr('SlothHealthReviewBefore', 'Before')) + '</h4><pre data-stmb-workshop-translate>' + html(change.before) + '</pre>' : '') +
        '<h4>' + html(tr('SlothHealthReviewAfter', 'After')) + '</h4><pre data-stmb-workshop-translate>' + html(change.after) + '</pre></details>').join('');
    const metric = (text, count) => '<div><small>' + html(text) + '</small><strong>' + html(number(count)) + '</strong></div>';
    const complete = hiddenMessages !== undefined;
    const root = document.createElement('div');
    root.className = 'stmb-sloth-review stmb-mini-input stmb-collection-result';
    root.innerHTML = (review ? '<div class="stmb-collection-review-heading">' + heading(title, 'book') +
        '<details class="stmb-collection-review-help"><summary aria-label="' + html(statusText) + '">' + icon('circle-info') + '</summary><p>' +
        html(label('ReviewHelp', 'Nothing has been saved yet. Translations are previews; the original text is saved. Cancel to discard this collection.')) + '</p></details></div>' :
        heading(title, 'book') + '<div class="stmb-collection-result-state" data-status="' + html(status) + '"><strong>' +
        icon(review ? 'circle-info' : ['saved', 'recovered'].includes(status) ? 'circle-check' : ['empty', 'cancelled'].includes(status) ? 'circle-info' : 'triangle-exclamation') +
        html(statusText) + '</strong>' + (message ? '<p>' + html(message) + '</p>' : '') + '</div>') +
        (review || complete || status === 'empty' ? '<div class="stmb-collection-metrics">' +
            metric(label('Scenes', 'New Scenes'), scenes.length) + metric(label('NexusChanges', 'Nexus changes'), nexusChanges.length) +
            metric(label('RemainingMetric', 'Remaining in range'), remainingInRange) + '</div>' : '') +
        (sceneRows ? '<section><h4>' + html(label('SavedScenes', 'New memories')) + '</h4>' + sceneRows + '</section>' : '') +
        (reused ? '<small>' + html(label('Reused', '{{count}} already saved Scenes reused.').replace('{{count}}', number(reused))) + '</small>' : '') +
        (nexusRows ? '<section><h4>' + html(label('NexusChanges', 'Nexus changes')) + '</h4>' + nexusRows + '</section>' : '') +
        summary((review ? pair(label('ProposedRange', 'Ranges to save'), ranges(savedRanges)) : complete ? pair(label('SavedRange', 'Saved ranges'), ranges(savedRanges)) : '') +
            (hiddenMessages === undefined ? '' : pair(label('Hide', 'Hide'),
                !hideAfter ? label('HideOff', 'Off') : hiddenMessages === null
                    ? tr('SlothStatsNotVerified', 'Not verified') : ranges(hiddenRanges))) +
            (remainingCount || hiddenMessages !== undefined
                ? pair(label('Remaining', 'Messages left ({{count}})').replace('{{count}}', number(remainingCount)), ranges(remainingRanges)) : '') +
            (unclassifiedRanges.length ? pair(label('Unclassified', 'Not classified by AI (still uncollected)'), ranges(unclassifiedRanges)) : '') +
            (review && sideCount ? pair(tr('SlothSidePromptAction', 'Run Side Prompts'), number(sideCount)) : '') +
            (!review ? pair(tr('SlothStatsElapsed', 'Total elapsed time'), (Math.round(elapsed / 100) / 10).toLocaleString() + ' s') : '')) +
        (skippedScenes ? '<small>' + html(tr('SlothCollectionSkippedScenes', '{{count}} planned memories were incomplete and were skipped.')
            .replace('{{count}}', number(skippedScenes))) + '</small>' : '') +
        (skippedNexusEdits ? '<small>' + html(tr('SlothCollectionSkippedNexus', 'Skipped {{count}} Nexus changes that could not be verified.')
            .replace('{{count}}', number(skippedNexusEdits))) + '</small>' : '') +
        (review ? '' : '<div class="stmb-collection-result-actions"><button type="button" class="menu_button" data-stmb-run-result="2">' +
        icon('chart-column') + '<span>' + html(tr('SlothStatsTitle', 'Collection statistics')) + '</span></button>' +
        (undoId ? '<button type="button" class="menu_button" data-stmb-run-result="3">' +
            icon('rotate-left') + '<span>' + html(label('Undo', 'Undo this collection')) + '</span></button>' : '') + '</div>');
    const popup = markStmbPopup(new Popup(root, review ? POPUP_TYPE.CONFIRM : POPUP_TYPE.TEXT, '', {
        wide: false, allowVerticalScrolling: true, okButton: review ? tr('Save', 'Save') : tr('Confirm', 'OK'),
        ...(review ? {
            cancelButton:tr('Cancel','Cancel'),
        } : {}),
        customButtons: !review && canRetry ? [{text: label('Retry', 'Retry the same request'), result: 5}] : [],
    }));
    popup.dlg.classList.add('stmb-mini-collection-popup', 'stmb-collection-result-popup');
    for (const button of root.querySelectorAll('[data-stmb-run-result]')) {
        button.addEventListener('click', () => void popup.complete(Number(button.dataset.stmbRunResult)));
    }
    const answer = await show(popup);
    return review ? answer === POPUP_RESULT.AFFIRMATIVE ? 'save' : 'cancel' : ({2: 'stats', 3: 'undo', 5: 'retry'})[answer];
}
