import test from 'node:test';
import assert from 'node:assert/strict';
import { createSlothSidePromptInline } from './slothSidePromptInline.js';

function makeFixture() {
    class Element extends EventTarget {
        children = [];
        ownerDocument = document;
        classList = { add() {} };
        parent = null;
        get isConnected() { return this === slot || this.parent?.isConnected === true; }
        contains(child) { return this.children.includes(child); }
        append(...children) {
            for (const child of children) {
                child.remove();
                child.parent = this;
                this.children.push(child);
            }
        }
        replaceChildren(...children) {
            for (const child of [...this.children]) child.remove();
            this.append(...children);
        }
        remove() {
            if (!this.parent) return;
            this.parent.children.splice(this.parent.children.indexOf(this), 1);
            this.parent = null;
        }
        querySelector() { return null; }
        setAttribute() {}
        click() {
            if (!this.disabled) this.dispatchEvent(new Event('click'));
        }
    }
    const document = { createElement: () => new Element() };
    const slot = new Element();
    const controller = new AbortController();
    const surface = createSlothSidePromptInline({
        slot, signal: controller.signal, cancelLabel: 'Cancel', cancel: () => controller.abort(),
    });
    const panel = slot.children[0];
    const [progress, actions] = panel.children;
    const cancel = actions.children[0];
    return { surface, controller, panel, slot, progress, actions, cancel };
}

test('inline selection and review use the same panel and require explicit valid confirmation', async () => {
    const {surface, panel, slot, progress, actions, cancel} = makeFixture();
    surface.progress('Preparing');
    assert.equal(progress.textContent, 'Preparing');
    let valid = false;
    const selection = surface.show({ markup: '<h3>Source</h3>', confirmLabel: 'Generate', bind: () => () => valid });
    const generate = actions.children[1];
    generate.click();
    assert.equal(generate.disabled, undefined);
    valid = true;
    generate.click();
    assert.equal(await selection, true);
    surface.progress('Generating');
    assert.deepEqual(panel.children, [progress, actions]);
    const review = surface.show({ markup: '<h3>Draft</h3>', confirmLabel: 'Save', bind: () => () => true });
    actions.children[1].click();
    assert.equal(await review, true);
    surface.progress('Saving', {saving:true});
    assert.equal(cancel.disabled, true);
    surface.close();
    assert.equal(slot.children.length, 0);
});

test('cancelling an inline draft settles the waiting review and never confirms', async () => {
    const {surface, controller, actions, cancel} = makeFixture();
    const pending = surface.show({ markup: '', confirmLabel: 'Save', bind: () => () => true });
    const confirm = actions.children[1];
    cancel.click();
    confirm.click();
    assert.equal(controller.signal.aborted, true);
    assert.equal(await pending, false);
    assert.equal(actions.children.length, 1);
    await assert.rejects(surface.show({}), {name: 'AbortError'});
});
