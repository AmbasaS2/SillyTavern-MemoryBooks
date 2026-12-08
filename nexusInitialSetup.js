// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

import { getCharacterNexusRoles } from './nexusCharacterRoles.js';
import { getNexusChatRoleOverride } from './nexusChatRoleOverrides.js';
import { deletedPairOverride,deletedRoleOverride } from './slothDeletedBooks.js';

export function canInitializeNexusBooks({ character, ref, key, settings }) {
    const avatar = character?.avatar;
    if (!avatar || ref?.type !== 'character' || ref.avatarUrl !== avatar || !ref.fileName || !key) return false;
    const roles = getCharacterNexusRoles(settings?.nexusCharacterRoles, avatar);
    const override=getNexusChatRoleOverride(settings?.nexusChatRoleOverrides,ref,key);
    if(override)return !!deletedPairOverride(settings,ref,key);
    return !roles.nexus && !roles.memory;
}

export function getNexusCompanionPlan({ character, ref, key, settings, linkedBooks }) {
    const avatar = character?.avatar;
    if (!avatar || ref?.type !== 'character' || ref.avatarUrl !== avatar || !ref.fileName || !key) return null;
    const override=getNexusChatRoleOverride(settings?.nexusChatRoleOverrides,ref,key);
    const deleted=deletedRoleOverride(settings,ref,key);
    if(override&&!deleted)return null;
    const roles = deleted||getCharacterNexusRoles(settings?.nexusCharacterRoles, avatar);
    if (Boolean(roles.nexus) === Boolean(roles.memory)) return null;
    const existingRole = roles.nexus ? 'nexus' : 'memory';
    const existing = roles[existingRole];
    if (!linkedBooks.includes(existing)) return null;
    return { existing, existingRole, missingRole: existingRole === 'nexus' ? 'memory' : 'nexus' };
}

export function initialNexusBookNames(character, existingNames = [], missingRole = null) {
    const label = String(character?.name || 'Character').normalize('NFC')
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim();
    const safeLabel = Array.from(label).slice(0, 36).join('') || 'Character';
    const used = new Set(existingNames.map(comparableName));
    const roles = missingRole ? [missingRole] : ['nexus', 'memory'];
    for (let number = 1; number <= used.size + 1; number++) {
        const suffix = number === 1 ? '' : ' (' + number + ')';
        const names = { nexus: 'Nexus - ' + safeLabel + suffix, memory: 'Memory - ' + safeLabel + suffix };
        if (roles.every(role => !used.has(comparableName(names[role])))) return names;
    }
    throw new Error('Could not allocate distinct lorebook names.');
}

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const comparableName = name => String(name).normalize('NFKC').toLowerCase();

// No create-if-absent or delete-if-unchanged exists in World Info. Use unique
// names, check absence before each write, and keep any partially created books
// for inspection. Do not delete a file another editor might have changed.
export async function commitInitialNexusBooks(states, {
    list, load, save, verifyOrigin, verifyUnbound, withLocks, link, equals=equal,
}) {
    const names = states.map(state => state.name);
    if (names.length < 1 || names.length > 2 || new Set(names.map(comparableName)).size !== names.length ||
        states.some(state => !state.name || !state.staged?.entries)) {
        throw new Error('The new lorebook drafts must have distinct names.');
    }
    return withLocks(names, async () => {
        const attempted = [];
        const assertAbsent = async name => {
            const existing = await list();
            if (existing.some(value => comparableName(value) === comparableName(name))) {
                throw new Error('A lorebook with the proposed name already exists: ' + name);
            }
        };
        try {
            for (const name of names) await assertAbsent(name);
            for (const state of states) {
                await verifyUnbound();
                await assertAbsent(state.name);
                verifyOrigin();
                attempted.push(state.name);
                await save(state.name, state.staged);
                if (!equals(await load(state.name), state.staged)) {
                    throw new Error('New lorebook could not be verified: ' + state.name);
                }
            }
            for (const state of states) {
                if (!equals(await load(state.name), state.staged)) {
                    throw new Error('New lorebook changed before linking: ' + state.name);
                }
            }
            await verifyUnbound();
            verifyOrigin();
            await link();
            for (const state of states) {
                if (!equals(await load(state.name), state.staged)) {
                    throw new Error('New lorebook changed during linking: ' + state.name);
                }
            }
            return { success: true, saved: names };
        } catch (cause) {
            if (!attempted.length) throw cause;
            const error = new Error(cause.message + ' Check these new lorebooks before retrying: ' +
                attempted.join(', '), { cause });
            error.partialRecovery = true;
            throw error;
        }
    });
}
