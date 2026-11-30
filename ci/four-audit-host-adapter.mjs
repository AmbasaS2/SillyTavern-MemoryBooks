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
const target=path.join(manager,'ci/sloth-four-audit-host.mjs');
fs.writeFileSync(target,s);
console.log('Generated four-extension host fixture:',target);
