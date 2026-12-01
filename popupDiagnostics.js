// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
// Temporary opt-in diagnostics. Never collect chat text, book names, URLs,
// credentials, or settings values. No storage, network, polling or observers.
export function isPopupDiagnosticEnabled(search) {
    return new URLSearchParams(search || '').get('stmbPopupDiag') === '1';
}
export const popupDiagnosticsEnabled = isPopupDiagnosticEnabled(globalThis.location?.search);
let runNumber = 0;
let pointer = null;

function eventTime(event, origin, at) {
    let time = Number(event?.originalEvent?.timeStamp ?? event?.timeStamp);
    if (!Number.isFinite(time) || time <= 0) return null;
    if (time > 1e12) time -= origin;
    return time >= 0 && time <= at + 1 ? Math.min(time, at) : null;
}

export function capturePopupDiagnosticPointer(event) {
    if (!popupDiagnosticsEnabled) return;
    const at = performance.now();
    pointer = { time: eventTime(event, performance.timeOrigin, at) ?? at, captured: at };
}

export function beginPopupDiagnostic(event) {
    if (!popupDiagnosticsEnabled) return null;
    const now = performance.now();
    const previousPointer = event && pointer && now - pointer.captured <= 30000 ? pointer : null;
    pointer = null;
    return createPopupDiagnostic({ event, pointer: previousPointer, number: ++runNumber });
}

export function createPopupDiagnostic({
    event, pointer: input = null, number = 1,
    now = () => performance.now(), timeOrigin = performance.timeOrigin,
    requestFrame = callback => requestAnimationFrame(callback),
} = {}) {
    const start = now();
    const click = eventTime(event, timeOrigin, start);
    let last = start;
    let mode = 'unknown';
    let frame1 = null, frame2 = null, animation = null, native = null;
    let output = null;
    const phases = [];
    const elapsed = at => at - start;
    const ms = value => value == null ? 'n/a' : Math.round(Math.max(0, value)) + ' ms';
    function mark(label) {
        const at = now();
        phases.push([label, at - last, elapsed(at)]);
        last = at;
    }
    function report() {
        return [
            'STMB .56 diagnostic #' + number + ' (' + mode + ')',
            'Page age: ' + ms(start),
            'Tap -> handler: ' + ms(input ? start - input.time : null),
            'Click queue: ' + ms(click == null ? null : start - click),
            'Step: duration / since handler',
            ...phases.map(([label, duration, total]) => label + ': ' + ms(duration) + ' / ' + ms(total)),
            'Native showModal: ' + (native ? ms(native.duration) + ' (at ' + ms(native.at) + ')' : 'n/a'),
            'Frame 1 (before paint): ' + ms(frame1),
            'Frame 2 (paint opportunity): ' + ms(frame2),
            'Host opening callback: ' + (animation == null ? 'not yet observed' : ms(animation)),
        ].join('\n');
    }
    function publish() {
        if (!output || !output.isCurrent()) return;
        try { output.publish(report()); }
        catch (error) { console.warn('STMB popup diagnostic display failed', error); }
    }
    return {
        mark,
        setMode(value) { mode = value === 'sloth' ? 'sloth' : 'original'; },
        // Wrap only this dialog's native method during the synchronous host
        // show() call; never patch the prototype or any other popup.
        show(popup) {
            const dialog = popup.dlg;
            const original = dialog.showModal;
            if (typeof original !== 'function') return popup.show();
            const own = Object.getOwnPropertyDescriptor(dialog, 'showModal');
            try {
                Object.defineProperty(dialog, 'showModal', {
                    configurable: true, writable: true,
                    value: function (...args) {
                        const at = now();
                        try { return original.apply(this, args); }
                        finally { native = { at: elapsed(at), duration: now() - at }; }
                    },
                });
            } catch { return popup.show(); }
            try { return popup.show(); }
            finally {
                if (own) Object.defineProperty(dialog, 'showModal', own);
                else delete dialog.showModal;
            }
        },
        animationEnded() {
            animation = elapsed(now());
            if (frame2 != null) publish();
        },
        captureFrames({ isCurrent, publish: display }) {
            output = { isCurrent, publish: display };
            requestFrame(() => {
                if (!isCurrent()) return;
                frame1 = elapsed(now());
                requestFrame(() => {
                    if (!isCurrent()) return;
                    frame2 = elapsed(now());
                    publish();
                });
            });
        },
        report,
    };
}

// Insert only after the two measured frame opportunities, outside the
// replaceable popup content so a tab refresh cannot discard the report.
export function displayPopupDiagnostic(popup, report) {
    const doc = popup.dlg.ownerDocument;
    let panel = popup.dlg.querySelector('[data-stmb-popup-diagnostic]');
    if (!panel) {
        panel = doc.createElement('details');
        panel.dataset.stmbPopupDiagnostic = 'true';
        panel.open = true;
        panel.style.cssText = 'flex:none;min-width:0;text-align:left;border:1px solid currentColor;padding:4px;';
        const heading = doc.createElement('summary');
        heading.textContent = 'STMB popup diagnostic';
        const pre = doc.createElement('pre');
        pre.style.cssText = 'margin:0;max-height:45vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;line-height:1.25;user-select:text;-webkit-user-select:text;';
        const copy = doc.createElement('button');
        copy.type = 'button';
        copy.className = 'menu_button';
        copy.textContent = 'Copy report';
        copy.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(pre.textContent);
                copy.textContent = 'Copied';
            } catch {
                const selection = doc.getSelection();
                if (!selection) return;
                const range = doc.createRange();
                range.selectNodeContents(pre);
                selection.removeAllRanges();
                selection.addRange(range);
            }
        });
        panel.append(heading, pre, copy);
        popup.content.before(panel);
    }
    panel.querySelector('pre').textContent = report;
    console.info('STMB popup diagnostic\n' + report);
}
