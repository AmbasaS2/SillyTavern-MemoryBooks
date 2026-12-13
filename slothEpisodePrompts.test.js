// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { getSlothCompressionInstructions } from './nexusSceneCompression.js';
import { getActiveSlothSummaryPreset } from './slothSummaryPrompts.js';
import { SLOTH_R07_DISPLAY_TEXT, SLOTH_R07_PREVIOUS_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT } from './slothR07Prompt.js';

test('earlier default copies retain their own wording and reading layout', () => {
    const hash = text => createHash('sha256').update(text).digest('hex');
    assert.equal(hash(SLOTH_R07_PREVIOUS_DISPLAY_TEXT), 'b1fce4b923897a1f8cd43d6cc6bd24bc2ae24615ae5cf0668d8bd677b86f03db');
    assert.equal(hash(SLOTH_R07_LEGACY_DISPLAY_TEXT), 'aed2581faa3e651d74995ecb6bf7d7d479f9a6b1f9814771a5d551498f73b061');
    assert.match(SLOTH_R07_DISPLAY_TEXT, /join the resumed episode with separate ranges/);
    assert.doesNotMatch(SLOTH_R07_DISPLAY_TEXT, /Treat brief changes of activity/);
    for (const base of [SLOTH_R07_PREVIOUS_DISPLAY_TEXT, SLOTH_R07_LEGACY_DISPLAY_TEXT]) {
        for (const text of [base, base + '\n\nMy own preference.']) {
            const settings = {moduleSettings:{slothSummaryPresetId:'mine', slothSummaryPresets:[{id:'mine',name:'Original',text}]}};
            const before = structuredClone(settings);
            const preset = getActiveSlothSummaryPreset(settings);
            assert.equal(preset.usesR07Writing, true);
            assert.equal(preset.r07WritingText, text);
            assert.deepEqual(settings, before);
        }
    }
});

test('only the selected compression priorities are sent with the retained preferences', () => {
    const scene = 'Mina said “A roof with a limp.” Later she asked “Where?”';
    const priorities = {75:'emotional nuance',55:'main developments',35:'lasting consequences'};
    for (const amount of [75,55,35]) {
        const draft = getSlothCompressionInstructions(scene,amount,['voice'],'Keep the arrival.');
        assert.equal(draft.target, Math.floor(scene.length * amount / 100));
        for (const [key,value] of Object.entries(priorities)) {
            assert.equal(draft.instructions.includes(value), Number(key) === amount);
        }
        assert.match(draft.instructions, /Keep the arrival\./);
        assert.match(draft.instructions, /character-specific humor/);
        assert.match(draft.instructions, /"scene"/);
        assert.doesNotMatch(draft.instructions, /Compression example/);
    }
});
