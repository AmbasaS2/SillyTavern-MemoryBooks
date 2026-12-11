// Copyright (C) 2024–2026 Aiko Hanasaki
// SPDX-License-Identifier: AGPL-3.0-only

import { chat } from '../../../../script.js';
import { saveMetadataDebounced, getContext } from '../../../extensions.js';
import { createSceneRequest, estimateTokenCount, compileScene } from './chatcompile.js';
import { t as __st_t_tag, translate } from '../../../i18n.js';

const MODULE_NAME = 'STMemoryBooks-SceneManager';

/**
 * GROUP CHAT SUPPORT: Get current scene markers from appropriate metadata location
 * Handles both group chats and single character chats through SillyTavern's active chat metadata.
 */
export function getSceneMarkers() {
    // Use SillyTavern's proper context API for both group chats and single chats
    const context = getContext();
    const chatMetadata = context.chatMetadata;

    if (!chatMetadata) {
        return { sceneStart: null, sceneEnd: null };
    }
    if (!chatMetadata.STMemoryBooks) {
        chatMetadata.STMemoryBooks = {};
    }

    // Setters update the live metadata synchronously; only the disk save is debounced.
    // Never copy a previous chat's range into the current metadata.
    chatMetadata.STMemoryBooks.sceneStart ??= null;
    chatMetadata.STMemoryBooks.sceneEnd ??= null;

    return chatMetadata.STMemoryBooks;
}

/**
 * GROUP CHAT SUPPORT: Save metadata for current context (group or single character)
 * Handles both group chat and single character chat metadata saving.
 */
export function saveMetadataForCurrentContext() {
    // Both group chats and single chats use chat_metadata as the authoritative source
    // SillyTavern persists it to the current chat file's metadata header.
    saveMetadataDebounced();
}

// Helper to get highest memory processed
export function getHighestMemoryProcessed() {
  const markers = getSceneMarkers();
  const v = markers?.highestMemoryProcessed;
  return Number.isFinite(v) ? v : null;
}

/** Update only the old and new endpoint buttons. Interior messages never change. */
function updateAffectedButtonStates(oldStart, oldEnd, newStart, newEnd) {
    const ids = [...new Set([oldStart, oldEnd, newStart, newEnd].filter(Number.isInteger))];
    if (!ids.length) return;
    const selector = ids.map(id => `#chat .mes[mesid="${id}"]`).join(', ');
    updateButtonStatesForElements(document.querySelectorAll(selector), getSceneMarkers());
}

/**
 * Set scene marker with validation
 * Returns a Promise that resolves immediately after state is committed to live metadata
 * (The debounced save to disk happens asynchronously in the background)
 */
function setSceneMarker(messageId, type) {
    const markers = getSceneMarkers();

    // Store previous state for optimization
    const oldStart = markers.sceneStart ?? null;
    const oldEnd = markers.sceneEnd ?? null;

    // Calculate new state atomically
    const newState = calculateNewSceneState(markers, messageId, type);

    // Update the live metadata synchronously
    markers.sceneStart = newState.start;
    markers.sceneEnd = newState.end;



    // Persist to metadata and update DOM to match committed state
    saveMetadataForCurrentContext();
    updateAffectedButtonStates(oldStart, oldEnd, newState.start, newState.end);
    
    // Return resolved Promise after the live metadata is updated.
    return Promise.resolve();
}

/**
 * Atomically set both scene markers (start and end) in the live metadata.
 */
export function setSceneRange(startId, endId) {
    const markers = getSceneMarkers();

    // Store previous state for optimization
    const oldStart = markers.sceneStart ?? null;
    const oldEnd = markers.sceneEnd ?? null;

    // Normalize to numbers
    const s = Number(startId);
    const e = Number(endId);

    // Update the live metadata synchronously
    markers.sceneStart = s;
    markers.sceneEnd = e;



    // Persist and update only affected DOM
    saveMetadataForCurrentContext();
    updateAffectedButtonStates(oldStart, oldEnd, s, e);
}

/**
 * Clear scene markers
 */
export function clearScene() {

    const markers = getSceneMarkers();

    // Store previous state for optimization
    const oldStart = markers.sceneStart ?? null;
    const oldEnd = markers.sceneEnd ?? null;
    
    // Clear the live metadata synchronously
    markers.sceneStart = null;
    markers.sceneEnd = null;


    
    // Persist and update DOM
    saveMetadataForCurrentContext();
    updateAffectedButtonStates(oldStart, oldEnd, null, null);
}

/**
 * Update visual states of all currently rendered message buttons (FULL UPDATE)
 * Use this for: chat loads, scene marker changes, initialization
 */
export function updateAllButtonStates() {
    const markers = getSceneMarkers();
    
    // Find all rendered message elements
    const messageElements = document.querySelectorAll('#chat .mes[mesid]');
    
    // Apply button states to all messages
    updateButtonStatesForElements(messageElements, markers);    
}

/**
 * Update visual states of specific message buttons only (PARTIAL UPDATE)
 * Use this for: new messages added to current chat
 * @param {NodeList|Array} messageElements - Specific message elements to update
 */
export function updateNewMessageButtonStates(messageElements) {
    if (!messageElements || messageElements.length === 0) return;
    
    const markers = getSceneMarkers();
    
    // Apply button states to only the specified messages
    updateButtonStatesForElements(messageElements, markers);
    
}

/**
 * Core logic for updating button states on a set of message elements
 * @private
 * @param {NodeList|Array} messageElements - Message elements to update
 * @param {Object} markers - Current scene markers
 */
function syncSceneEndpointButton(button, selected) {
    if (!button) return;
    if (button.classList.contains('on') !== selected) button.classList.toggle('on', selected);
    if (button.getAttribute('aria-pressed') !== String(selected)) button.setAttribute('aria-pressed', String(selected));
}

function updateButtonStatesForElements(messageElements, markers) {
    const { sceneStart, sceneEnd } = markers;
    for (const messageElement of messageElements) {
        const id = parseInt(messageElement.getAttribute('mesid'));
        const startBtn = messageElement.querySelector('.mes_stmb_start');
        const endBtn = messageElement.querySelector('.mes_stmb_end');
        syncSceneEndpointButton(startBtn, id === sceneStart);
        syncSceneEndpointButton(endBtn, id === sceneEnd);
    }
}

/**
 * Validate scene markers after message changes
 */
export function validateSceneMarkers() {
    const markers = getSceneMarkers();

    // Store previous state for optimization
    const oldStart = markers.sceneStart ?? null;
    const oldEnd = markers.sceneEnd ?? null;
    
    let hasChanges = false;
    
    // Check if markers are within chat bounds
    const chatLength = chat.length;

    // If no messages exist, clear markers and exit
    if (chatLength === 0) {
        if (markers.sceneStart !== null || markers.sceneEnd !== null) {
            markers.sceneStart = null;
            markers.sceneEnd = null;
            hasChanges = true;
        }
    } else {
        // Lower bound clamps
        if (markers.sceneStart !== null && markers.sceneStart < 0) {
            markers.sceneStart = null;
            hasChanges = true;
        }
        
        if (markers.sceneEnd !== null && markers.sceneEnd < 0) {
            markers.sceneEnd = null;
            hasChanges = true;
        }

        // Upper bounds
        if (markers.sceneStart !== null && markers.sceneStart >= chatLength) {
            markers.sceneStart = null;
            hasChanges = true;
        }
        
        if (markers.sceneEnd !== null && markers.sceneEnd >= chatLength) {
            // For end marker, try to fall back to last message
            markers.sceneEnd = chatLength - 1;
            hasChanges = true;
        }
        
        // Ensure start <= end (start = end is valid for single message)
        if (markers.sceneStart !== null && markers.sceneEnd !== null && markers.sceneStart > markers.sceneEnd) {
            markers.sceneStart = null;
            markers.sceneEnd = null;
            hasChanges = true;
        }
    }
    
    if (hasChanges) {


        saveMetadataForCurrentContext();
        
        // Use selective update instead of full update
        updateAffectedButtonStates(oldStart, oldEnd, markers.sceneStart, markers.sceneEnd);
    }
}

/**
 * Handle message deletion events
 */
export function handleMessageDeletion(deletion, settings) {
    const start = Number(typeof deletion === 'object' ? deletion?.start : deletion);
    const count = Number(typeof deletion === 'object' ? deletion?.count : 1);
    if (!Number.isInteger(start) || start < 0 || !Number.isInteger(count) || count < 1) return;
    const end = start + count - 1;
    const markers = getSceneMarkers();
    const oldStart = markers.sceneStart ?? null;
    const oldEnd = markers.sceneEnd ?? null;
    const adjust = value => {
        if (value == null) return null;
        if (value < start) return value;
        if (value > end) return value - count;
        return null;
    };
    let newStart = adjust(oldStart);
    let newEnd = adjust(oldEnd);
    const chatLength = chat.length;
    if (chatLength === 0 || (newStart != null && newEnd != null && newStart > newEnd)) {
        newStart = null;
        newEnd = null;
    } else {
        if (newStart != null && newStart >= chatLength) newStart = null;
        if (newEnd != null && newEnd >= chatLength) newEnd = chatLength - 1;
    }

    // Persist and update if changed
    const hasChanges = (newStart !== markers.sceneStart) || (newEnd !== markers.sceneEnd);
    if (hasChanges) {
        markers.sceneStart = newStart;
        markers.sceneEnd = newEnd;


        saveMetadataForCurrentContext();
        updateAffectedButtonStates(oldStart, oldEnd, newStart, newEnd);

        if (settings?.moduleSettings?.showNotifications) {
            const cleared = (oldStart != null && newStart == null) || (oldEnd != null && newEnd == null);
            toastr.warning(
                cleared
                    ? translate('Scene marker cleared due to message deletion.', 'STMemoryBooks_Toast_SceneMarkerCleared')
                    : translate('Scene markers adjusted due to message deletion.', 'STMemoryBooks_Toast_SceneMarkersAdjusted'),
                'STMemoryBooks',
            );
        }
    }

    // Always validate the markers after any deletion
    validateSceneMarkers();
}

/**
 * Create message action buttons with consistent styling
 */
export function createSceneButtons(messageElement, markers = getSceneMarkers()) {
    const id = parseInt(messageElement.getAttribute('mesid'));
    const existingStart = messageElement.querySelector('.mes_stmb_start');
    const existingEnd = messageElement.querySelector('.mes_stmb_end');
    syncSceneEndpointButton(existingStart, id === markers.sceneStart);
    syncSceneEndpointButton(existingEnd, id === markers.sceneEnd);
    if (existingStart && existingEnd) return false;
    let extraButtonsContainer = messageElement.querySelector('.extraMesButtons');
    let addedButton = false;

    // If the button container doesn't exist (e.g., on user messages), create and append it.
    if (!extraButtonsContainer) {
        extraButtonsContainer = document.createElement('div');
        extraButtonsContainer.classList.add('extraMesButtons');
        
        // SillyTavern messages have a 'mes_block' that contains the text and buttons.
        // Appending our container here ensures consistent placement.
        const messageBlock = messageElement.querySelector('.mes_block');
        if (messageBlock) {
            messageBlock.appendChild(extraButtonsContainer);
        } else {
            // As a fallback, append to the main message element.
            // The .extraMesButtons CSS should still position it reasonably well.
            messageElement.appendChild(extraButtonsContainer);
        }
    }
    
    if (!existingStart) {
        const startButton = document.createElement('div');
        startButton.title = translate('Mark Scene Start', 'STMemoryBooks_MarkSceneStart');
        startButton.classList.add('mes_stmb_start', 'fa-solid', 'fa-caret-right', 'interactable');
        startButton.setAttribute('tabindex', '0');
        startButton.setAttribute('role', 'button');
        syncSceneEndpointButton(startButton, id === markers.sceneStart);
        startButton.setAttribute('data-i18n', '[title]STMemoryBooks_MarkSceneStart');
        extraButtonsContainer.appendChild(startButton);
        addedButton = true;
    }

    if (!existingEnd) {
        const endButton = document.createElement('div');
        endButton.title = translate('Mark Scene End', 'STMemoryBooks_MarkSceneEnd');
        endButton.classList.add('mes_stmb_end', 'fa-solid', 'fa-caret-left', 'interactable');
        endButton.setAttribute('tabindex', '0');
        endButton.setAttribute('role', 'button');
        syncSceneEndpointButton(endButton, id === markers.sceneEnd);
        endButton.setAttribute('data-i18n', '[title]STMemoryBooks_MarkSceneEnd');
        extraButtonsContainer.appendChild(endButton);
        addedButton = true;
    }

    return addedButton;
}

// One delegated listener for all rendered and subsequently loaded messages.
// Capture preserves the marker button's existing stop-propagation behavior.
export function bindSceneEndpointActions(root) {
    const handle = event => {
        const button = event.target?.closest?.('.mes_stmb_start, .mes_stmb_end');
        if (!button || !root.contains(button)) return;
        const message = button.closest('.mes[mesid]');
        if (!message || !root.contains(message)) return;
        const rawId = message.getAttribute('mesid');
        if (!/^\d+$/.test(rawId ?? '')) return;
        const id = Number(rawId);
        if (!Number.isSafeInteger(id) || id < 0) return;
        event.stopPropagation();
        setSceneMarker(id, button.classList.contains('mes_stmb_start') ? 'start' : 'end');
    };
    root.addEventListener('click', handle, true);
    return () => root.removeEventListener('click', handle, true);
}

/**
 * Get scene data with message excerpts
 * @param {Object} [options] - Scene preview options
 * @param {boolean} [options.includeHiddenMessages=false] - Include hidden messages when estimating the post-unhide scene
 * @param {boolean} [options.warnOnHiddenMessages=true] - Show the legacy hidden-range warning for this preview
 */
export async function getSceneData({ includeHiddenMessages = false, warnOnHiddenMessages = true } = {}) {
    const markers = getSceneMarkers();
    
    if (markers.sceneStart === null || markers.sceneEnd === null) {
        return null;
    }
    
    const startMessage = chat[markers.sceneStart];
    const endMessage = chat[markers.sceneEnd];
    
    if (!startMessage || !endMessage) {
        return null;
    }
    
    const getExcerpt = (message) => {
        const content = message.mes || '';
        return content.length > 100 ? content.substring(0, 100) + '...' : content;
    };

    // Build a temporary compiled scene for consistent token estimation
    try {
        const tempRequest = createSceneRequest(markers.sceneStart, markers.sceneEnd);
        const tempCompiled = compileScene(tempRequest, { includeHiddenMessages });
        const estimatedTokens = await estimateTokenCount(tempCompiled);
        const hiddenMessageCount = tempCompiled.metadata.hiddenMessagesSkipped;
        const totalMessageCount = tempCompiled.metadata.totalRequestedRange;
        
        return {
            sceneStart: markers.sceneStart,
            sceneEnd: markers.sceneEnd,
            startExcerpt: getExcerpt(startMessage),
            endExcerpt: getExcerpt(endMessage),
            startSpeaker: startMessage.name || 'Unknown',
            endSpeaker: endMessage.name || 'Unknown',
            messageCount: totalMessageCount,
            hasMostlyHiddenMessages: hiddenMessageCount > totalMessageCount / 2,
            estimatedTokens
        };
    } catch (e) {
        console.warn('🦥 STMemoryBooks', 'STMemoryBooks-SceneManager: getSceneData failed:', e);
        try {
            const msg = e?.message || '';
            if (warnOnHiddenMessages && msg.includes('No visible messages')) {
                toastr?.error?.(
                    translate(
                        'This range contains only hidden messages. Unhide them or choose another range.',
                        'STMemoryBooks_NoVisibleMessages'
                    ),
                    'STMemoryBooks',
                    {
                        timeOut: 4500,
                        extendedTimeOut: 1000,
                        tapToDismiss: true,
                        closeButton: true,
                    }
                );
            }
        } catch {}
        return null;
    }
}

/**
 * Calculate new scene state based on marker type and message ID
 * @private
 */
function calculateNewSceneState(markers, messageId, type) {
    const numericId = parseInt(messageId);
    let newStart = markers.sceneStart;
    let newEnd = markers.sceneEnd;
    
    if (type === 'start') {
        // If setting start, clear end if it would be invalid (start = end is valid)
        if (markers.sceneEnd !== null && (markers.sceneEnd ?? null) < numericId) {
            newEnd = null;
        }

        // Toggle start marker
        newStart = markers.sceneStart === numericId ? null : numericId;
    } else if (type === 'end') {
        // If setting end, clear start if it would be invalid (start = end is valid)
        if (markers.sceneStart !== null && (markers.sceneStart ?? null) > numericId) {
            newStart = null;
        }
        
        // Toggle end marker
        newEnd = markers.sceneEnd === numericId ? null : numericId;
    }
    
    return { start: newStart, end: newEnd };
}

/** Compatibility entry point: normalize markers in the currently loaded chat. */
export function updateSceneStateCache() {
    return getCurrentSceneState();
}

/** Derive the display state from the current chat, without a cross-chat cache. */
export function getCurrentSceneState() {
    const markers = getSceneMarkers();
    return { start: markers.sceneStart, end: markers.sceneEnd };
}

import { slothToastr as toastr } from './sloth-notifications.js';
