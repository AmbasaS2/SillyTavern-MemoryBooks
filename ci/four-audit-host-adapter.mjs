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
// Diagnose a refusal rather than weakening the save guard or ignoring the test.
one("await detail.locator('[data-action=\"save-edit\"]').evaluate(e=>e.click());",
    `const beforeShelf=await page.evaluate(async name=>{
      const w=await import('/scripts/world-info.js');
      return {cached:w.worldInfoCache.get(name),label:document.querySelector('.slb-library-edit-panel label')?.textContent};
    },aBook);
    const diskBefore=readBook(aBook);
    const diff=(a,b,p='',out=[])=>{
      if(out.length>=40||Object.is(a,b))return out;
      if(a&&b&&typeof a==='object'&&typeof b==='object'){
        for(const k of new Set([...Object.keys(a),...Object.keys(b)]))diff(a[k],b[k],p+'.'+k,out);
      }else out.push({path:p,cached:a,disk:b});
      return out;
    };
    console.log('AUDIT_BEFORE_SHELF '+JSON.stringify({caseId,label:beforeShelf.label,diff:diff(beforeShelf.cached,diskBefore)}));
    await detail.locator('[data-action="save-edit"]').evaluate(e=>e.click());
    await pause(800);
    console.log('AUDIT_AFTER_SHELF '+JSON.stringify(await page.evaluate(()=>({
      toasts:[...document.querySelectorAll('#toast-container .toast-message')].map(e=>e.textContent),
      editor:document.querySelector('.slb-library-editor-text')?.value,
      disabled:document.querySelector('.slb-library-editor-text')?.disabled
    }))));`);
const target=path.join(manager,'ci/sloth-four-audit-host.mjs');
fs.writeFileSync(target,s);
console.log('Generated four-extension host fixture:',target);
