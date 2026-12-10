// Copyright (C) 2024–2026 Aiko Hanasaki
// SPDX-License-Identifier: AGPL-3.0-only

import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createViewSort } from './viewSortPolicy.js';

function jobsHarness() {
    const state = { blocked: false, loaded: true, saves: 0, metadata: { STMemoryBooks: { keep: true } } };
    const extension_settings = { STMemoryBooks: { moduleSettings: {} } };
    const source = readFileSync(new URL('./stmbJobs.js', import.meta.url), 'utf8')
        .replace(/^import[\s\S]*?;\r?\n/gm, '').replace(/^export /gm, '');
    const deps = {
        POPUP_RESULT: { CUSTOM1: 1001 }, createViewSort, structuredClone, console, setTimeout, clearTimeout, clearInterval, AbortController, extension_settings,
        translate: fallback => fallback,
        guardPendingProgress: () => state.blocked,
        isProgressChatLoaded: () => state.loaded,
        document: { getElementById: () => ({}) },
        getContext: () => ({
            characterId: 0, chatId: 'A', characters: [{ avatar: 'A.png', chat: 'A', name: 'A' }],
            chatMetadata: state.metadata, saveMetadata: async () => { state.saves++; },
        }),
    };
    const api = vm.runInNewContext(`(function () { ${source}\njobsEnabled = true; return { patchStmbMetadataForChatRef, enqueueStmbJob, registerStmbJobExecutor, jobStores, pruneIdleJobStores, areStmbJobsEnabled, syncStmbTopBarIconVisibility, setIconFixture(button, panel) { topBarButton = button; jobsPanel = panel; } }; })()`, deps);
    return { state, api, extension_settings };
}

test('generic metadata patches reject inactive chats and asynchronous switches', async () => {
    const { state, api } = jobsHarness();
    const ref = { type: 'character', avatarUrl: 'A.png', fileName: 'A' };
    state.loaded = false;
    await assert.rejects(api.patchStmbMetadataForChatRef(ref, metadata => metadata));
    state.loaded = true;
    await assert.rejects(api.patchStmbMetadataForChatRef(ref, async metadata => {
        state.metadata = { STMemoryBooks: { otherChat: true } };
        return { ...metadata, changed: true };
    }), {code:'STMB_METADATA_REPLACED'});
    assert.equal(state.saves, 0);
    assert.deepEqual(state.metadata, { STMemoryBooks: { otherChat: true } });
});

test('pending progress rejects new jobs but allows previously queued jobs to drain', async () => {
    const { state, api } = jobsHarness();
    const started = [];
    let release;
    api.registerStmbJobExecutor('memory', async job => {
        started.push(job.title);
        if (job.title === 'first') await new Promise(resolve => release = resolve);
    });
    assert.ok(api.enqueueStmbJob({ type: 'memory', title: 'first' }));
    assert.ok(api.enqueueStmbJob({ type: 'memory', title: 'already queued' }));
    state.blocked = true;
    assert.equal(api.enqueueStmbJob({ type: 'memory', title: 'new request' }), null);
    release();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(started, ['first', 'already queued']);
    assert.ok(api.enqueueStmbJob({ type: 'memory', title: 'saved-memory resume', payload: { resumeSavedMemory: true } }));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(started.at(-1), 'saved-memory resume');
});

test('the progress pipeline contains no direct chat replacement endpoint', () => {
    for (const file of ['stmbJobs.js', 'stmbProgress.js', 'pendingProgress.js']) {
        const source = readFileSync(new URL(file, import.meta.url), 'utf8');
        assert.doesNotMatch(source, /\/api\/chats\/(?:group\/)?save/);
    }
});

test('idle successful history is bounded without evicting current, running or retryable work',()=>{
    const {api}=jobsHarness(),stores=api.jobStores;
    const store=(state='completed',extra={})=>({queue:[],runningJobs:[],recentHistory:[{id:'job',state}],runnerActive:false,lastUpdated:1,...extra});
    const current='character:A.png:A';
    stores.set(current,store());
    stores.set('retry',store('failed'));
    stores.set('pending',store('completed',{queue:[{id:'queued'}]}));
    stores.set('running',store('completed',{runningJobs:[{id:'run'}]}));
    for(let i=0;i<40;i++)stores.set('done'+i,store('completed',{lastUpdated:i}));
    api.pruneIdleJobStores();
    for(const key of [current,'retry','pending','running','done39'])assert.ok(stores.has(key),key);
    assert.equal([...stores.keys()].filter(key=>key.startsWith('done')).length,32);
    assert.equal(stores.has('done0'),false);
});


test('optional top-bar icon visibility does not disable the job queue', () => {
    const { api, extension_settings } = jobsHarness();
    const attrs = new Map();
    const button = { hidden: false, setAttribute: (name, value) => attrs.set(name, value) };
    const classes = new Set(['visible']);
    const panel = { classList: { contains: key => classes.has(key), remove: key => classes.delete(key) } };
    api.setIconFixture(button, panel);
    const settings = extension_settings.STMemoryBooks.moduleSettings;
    api.syncStmbTopBarIconVisibility();
    assert.equal(button.hidden, false);
    settings.slothTopBarIconEnabled = false;
    api.syncStmbTopBarIconVisibility();
    assert.equal(button.hidden, true);
    assert.equal(classes.has('visible'), false);
    assert.equal(attrs.get('aria-expanded'), 'false');
    assert.equal(api.areStmbJobsEnabled(), true);
    settings.slothTopBarIconEnabled = true;
    api.syncStmbTopBarIconVisibility();
    assert.equal(button.hidden, false);
    assert.equal(classes.has('visible'), false);
    assert.equal(api.areStmbJobsEnabled(), true);
});
