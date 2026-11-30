// Audit-only adapter: use the existing three-extension browser scenario unchanged
// except installing the exact Memory Books bundle and requiring its menu to load.
// No provider calls or user files are involved.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const manager=process.env.MANAGER_REPO_DIR;
const memory=process.env.MEMORY_REPO_DIR;
assert.ok(manager&&memory);
const source=path.join(manager,'ci/sloth-memory-host-regression.mjs');
let s=fs.readFileSync(source,'utf8');
function one(old,next) {
    assert.ok(s.includes(old)&&s.indexOf(old)===s.lastIndexOf(old),'Fixture changed: '+old);
    s=s.replace(old,next);
}
one("for(const [source,name] of [[stloRepo,'SillyTavern-LorebookOrdering'],[repo,'lore-manager'],[wiiRepo,'SillyTavern-WorldInfoInfo']])",
    "for(const [source,name] of [[stloRepo,'SillyTavern-LorebookOrdering'],[repo,'lore-manager'],[wiiRepo,'SillyTavern-WorldInfoInfo'],[process.env.MEMORY_REPO_DIR,'SillyTavern-MemoryBooks']])");
one("['locales','i18n','assets'].includes(item.name)","['locales','i18n','assets','resources'].includes(item.name)");
one("s.extension_settings.worldInfoInfo={linkLoreLibrary:true,showTokenTotal:false};",
    "s.extension_settings.STMemoryBooks={moduleSettings:{slothAutoEnabled:false}};\n s.extension_settings.worldInfoInfo={linkLoreLibrary:true,showTokenTotal:false};");
one("window.__slbLoreLibraryBridge?.apiVersion===1&&SillyTavern.getContext().characters.some",
    "window.__slbLoreLibraryBridge?.apiVersion===1&&document.querySelectorAll('#stmb-menu-item-container').length===1&&SillyTavern.getContext().characters.some");
// Capture the draft at the moment of saving and the native write traffic.
const shelf=path.join(manager,'library-shelf.js');
let shelfSrc=fs.readFileSync(shelf,'utf8');
const point='const next = active.textarea?.value;';
assert.ok(shelfSrc.includes(point));
shelfSrc=shelfSrc.replace(point,point+" console.log('AUDIT_SAVE_ENTRY '+JSON.stringify({next,initial:active.initial,connected:active.textarea?.isConnected,inputs:[...document.querySelectorAll('.slb-library-editor-text')].map(e=>({value:e.value,active:e===active.textarea}))}));");
fs.writeFileSync(shelf,shelfSrc);
one("await openPage();", `page.on('console',m=>{if(m.text().startsWith('AUDIT_'))console.log(m.text())});
    page.on('request',r=>{if(r.url().includes('/api/worldinfo/edit')){try{const b=r.postDataJSON();console.log('AUDIT_WRITE '+JSON.stringify({name:b.name,core:b.data?.entries?.[1]?.content,comment:b.data?.entries?.[2]?.comment}));}catch{}}});
    await openPage();`);
one("await detail.locator('.slb-library-editor-text').fill(newCore);", `await detail.locator('.slb-library-editor-text').fill(newCore);
    console.log('AUDIT_FILLED '+JSON.stringify(await detail.locator('.slb-library-editor-text').inputValue()));`);
one("await detail.locator('[data-action=\\"save-edit\\"]').evaluate(e=>e.click());", `await detail.locator('[data-action="save-edit"]').evaluate(e=>e.click());
    await pause(800);
    console.log('AUDIT_AFTER '+JSON.stringify(await page.evaluate(()=>({toasts:[...document.querySelectorAll('#toast-container .toast-message')].map(e=>e.textContent),editor:document.querySelector('.slb-library-editor-text')?.value}))));`);
const target=path.join(manager,'ci/sloth-four-audit-host.mjs');
fs.writeFileSync(target,s);
console.log('Generated four-extension host fixture:',target);
