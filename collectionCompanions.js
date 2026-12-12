// SPDX-License-Identifier: AGPL-3.0-only
import { stableHashString } from './clipReviewPolicy.js';
import { slothDebug } from './slothDebug.mjs';

const fields = ['content','comment','key','keysecondary'];
const value = (entry,key) => Array.isArray(entry[key]) ? entry[key].join(', ') : String(entry[key] ?? '');
function change(entry, old) {
    if (!entry || entry.uid == null) return null;
    const changed = fields.filter(key => !old || value(entry,key) !== value(old,key));
    if (!changed.length) return null;
    const text = JSON.stringify(fields.map(key => value(entry,key)));
    return {uid:String(entry.uid), fields:changed, version:parseInt(stableHashString(text),16).toString(36)+'_'+text.length};
}

// Direct notifications to optional versioned handlers. No load-order dependency,
// event bus subscriptions, background worker or access to companion stores.
function translate(books) {
    if (!books.length) return;
    const api = globalThis.__slbLoreLibraryBridge;
    if (api?.apiVersion !== 1 || !api.onMemoriesSaved) return;
    void Promise.resolve(api.onMemoriesSaved(books)).catch(error => slothDebug.error('companion.translation.failed',error));
}

export async function notifyCollected({options,roles,states,scenes,edits}) {
    if (options.translateCollected === true && globalThis.__slbLoreLibraryBridge?.onMemoriesSaved) {
        try {
            const books = [];
            for (const [name,rows] of [[roles.memory,scenes],[roles.nexus,edits]]) {
                if (!rows.length) continue;
                const state = states.find(s => s.name === name);
                const changes = [];
                for (const uid of new Set(rows.map(row => row.uid))) {
                    const item = change(state.staged.entries[uid],state.original.entries[uid]);
                    if (item) changes.push(item);
                }
                if (changes.length) books.push({name,changes});
            }
            translate(books);
        } catch (error) { slothDebug.error('companion.translation.failed',error); }
    }
    if (options.applyStloBudget === true) {
        try {
            const api = globalThis.STLOMemoryBudget;
            if (api?.apiVersion === 1) return await api.onMemoriesSaved({nexus:roles.nexus,memory:roles.memory});
        } catch (error) { slothDebug.error('companion.budget.failed',error); }
    }
}

// Original mode may copy one memory to multiple books. Native saveWorldInfo
// does not check HTTP status, so confirm the new UIDs on disk before dispatch.
export async function notifyOriginal(result,readBook,enabled) {
    try {
        const books = [];
        for (const row of [result,...(result.copiedResults ?? [])]) {
            if (!enabled() || !row.success || row.entryId == null || !row.lorebookName) return;
            const entry = (await readBook(row.lorebookName)).entries[row.entryId];
            if (!entry || String(entry.uid)!==String(row.entryId) || entry.comment!==row.entryTitle || !entry.stmemorybooks) return;
            books.push({name:row.lorebookName,changes:[change(entry)]});
        }
        if (enabled()) translate(books);
    } catch (error) { slothDebug.error('companion.original.failed',error); }
}
