import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPopupDiagnosticEnabled, beginPopupDiagnostic, createPopupDiagnostic } from './popupDiagnostics.js';

test('only exact opt-in URL activates diagnostics; normal path returns null', () => {
    for (const search of ['', '?stmbPopupDiag=0', '?stmbPopupDiag', '?other=1']) {
        assert.equal(isPopupDiagnosticEnabled(search), false);
    }
    assert.equal(isPopupDiagnosticEnabled('?other=2&stmbPopupDiag=1'), true);
    assert.equal(beginPopupDiagnostic({ timeStamp: 1 }), null);
});

test('phase report separates tap, click queue, native modal and frame opportunities', () => {
    let at = 1000;
    const frames = [];
    const reports = [];
    const diag = createPopupDiagnostic({
        event: { originalEvent: { timeStamp: 995 } }, pointer: { time: 970 },
        now: () => at, number: 2, requestFrame: fn => frames.push(fn),
    });
    diag.setMode('sloth');
    at += 200;
    diag.mark('Handlebars template');
    const proto = { showModal() { assert.equal(this, dlg); at += 350; } };
    const dlg = Object.create(proto);
    const popup = { dlg, show() { at += 10; dlg.showModal(); at += 15; return 'same result'; } };
    assert.equal(diag.show(popup), 'same result');
    assert.equal(Object.hasOwn(dlg, 'showModal'), false);
    diag.mark('Popup.show');
    diag.captureFrames({ isCurrent: () => true, publish: text => reports.push(text) });
    assert.equal(reports.length, 0);
    at += 50;
    frames.shift()();
    assert.equal(reports.length, 0);
    at += 16;
    frames.shift()();
    assert.equal(reports.length, 1);
    assert.match(reports[0], /diagnostic #2 \(sloth\)/);
    assert.match(reports[0], /Tap -> handler: 30 ms/);
    assert.match(reports[0], /Click queue: 5 ms/);
    assert.match(reports[0], /Handlebars template: 200 ms \/ 200 ms/);
    assert.match(reports[0], /Popup.show: 375 ms \/ 575 ms/);
    assert.match(reports[0], /Native showModal: 350 ms \(at 210 ms\)/);
    assert.match(reports[0], /Frame 1 \(before paint\): 625 ms/);
    assert.match(reports[0], /Frame 2 \(paint opportunity\): 641 ms/);
    at += 100;
    diag.animationEnded();
    assert.match(reports[1], /Host opening callback: 741 ms/);
});

test('restores native own method even if show throws, and ignores closed or replaced dialog', () => {
    const original = () => { throw new Error('native failure'); };
    const dlg = { showModal: original };
    const frames = [];
    const diag = createPopupDiagnostic({ requestFrame: fn => frames.push(fn) });
    const descriptor = Object.getOwnPropertyDescriptor(dlg, 'showModal');
    assert.throws(() => diag.show({ dlg, show: () => dlg.showModal() }), /native failure/);
    assert.deepEqual(Object.getOwnPropertyDescriptor(dlg, 'showModal'), descriptor);
    let current = true;
    diag.captureFrames({ isCurrent: () => current, publish: () => assert.fail('stale report') });
    frames.shift()();
    current = false;
    frames.shift()();
    diag.animationEnded();
});

test('normal popup show is unwrapped, and capture is after post-show processing', () => {
    const source = readFileSync(new URL('./index.js', import.meta.url), 'utf8');
    const open = source.slice(source.indexOf('async function showSettingsPopup('), source.indexOf('async function showGeneralSettingsPopup('));
    assert.match(open, /diagnostic \? diagnostic\.show\(popup\) : popup\.show\(\)/);
    assert.ok(open.indexOf("diagnostic?.mark('Post-show')") < open.indexOf('diagnostic?.captureFrames('));
    assert.match(source, /if \(popupDiagnosticsEnabled\) menuItem\[0\]\.addEventListener\('pointerdown'/);
});
