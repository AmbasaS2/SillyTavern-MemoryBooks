// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

/** Local settings surface for the existing Side Prompt operation. */
export function createSlothSidePromptInline({ slot, signal, cancelLabel, cancel }) {
    const doc = slot.ownerDocument;
    const panel = doc.createElement('div');
    panel.className = 'stmb-sloth-side-inline';
    slot.append(panel);

    const makeButton = label => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'menu_button';
        button.textContent = label;
        return button;
    };
    const cancelButton = makeButton(cancelLabel);
    cancelButton.addEventListener('click', cancel);
    const progress = doc.createElement('p');
    progress.setAttribute('role', 'status');
    const buttons = doc.createElement('div');
    buttons.className = 'stmb-sloth-side-inline-actions';
    buttons.append(cancelButton);
    panel.append(progress, buttons);

    return {
        progress(text, { saving = false } = {}) {
            if (signal.aborted || !panel.isConnected) return;
            if (!panel.contains(progress)) {
                panel.replaceChildren(progress, buttons);
            }
            if (progress.textContent !== text) progress.textContent = text;
            cancelButton.disabled = saving;
        },
        async show({ markup, confirmLabel, bind }) {
            signal.throwIfAborted();
            const region = doc.createElement('div');
            region.innerHTML = markup;
            const confirm = makeButton(confirmLabel);
            confirm.classList.add('stmb-sloth-side-inline-confirm');
            buttons.append(confirm);
            panel.replaceChildren(region, buttons);
            const canConfirm = bind(region, confirm);
            const title = region.querySelector('h3');
            if (title) {
                title.tabIndex = -1;
                title.focus();
            }
            let abort;
            try {
                return await new Promise(resolve => {
                    abort = () => resolve(false);
                    signal.addEventListener('abort', abort, { once: true });
                    if (signal.aborted) abort();
                    confirm.addEventListener('click', () => {
                        if (canConfirm() && panel.isConnected && !signal.aborted) {
                            confirm.disabled = true;
                            resolve(true);
                        }
                    });
                });
            } finally {
                signal.removeEventListener('abort', abort);
                confirm.remove();
            }
        },
        close() {
            panel.remove();
        },
    };
}
