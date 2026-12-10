import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import Handlebars from 'handlebars';
import { precompileSettingsTemplate } from './bin/precompile-settings-template.js';

const templateSource = readFileSync(new URL('./templates.js', import.meta.url), 'utf8');
const transformed = precompileSettingsTemplate(templateSource);

function loadTemplates(source, engine) {
    const code = source.replace(/^import .*;$/m, '').replace(/^export /gm, '');
    return runInNewContext(`${code}\nsettingsTemplate;`, { Handlebars: engine });
}

test('precompiled settings preserve HTML, escaping and runtime helpers in Original and Sloth', () => {
    const host = Handlebars.create();
    host.registerHelper('eq', (left, right) => left === right);
    const compile = host.compile.bind(host);
    const original = loadTemplates(templateSource, host);
    let otherCompilers = 0;
    host.compile = (...args) => {
        otherCompilers++;
        return compile(...args);
    };
    const precompiled = loadTemplates(transformed, host);
    assert.equal(otherCompilers, 6);

    const data = {
        slothCharacterAvailable: true,
        slothLinkedBooksAvailable: true,
        slothRoleActive: true,
        slothTargetWorld: 'Memory & Co',
        profiles: [{ name: 'Profile & Co' }],
        slothProfiles: [{ name: '<A & B>' }],
    };
    for (const context of [{}, data, { ...data, slothModeActive: true }]) {
        assert.equal(precompiled(context), original(context));
    }
    assert.match(precompiled(data), /&lt;A &amp; B&gt;/);
    assert.equal(otherCompilers, 6);
});

test('shipped bundle uses the precompiled settings and has a complete source map', () => {
    const map = JSON.parse(readFileSync(new URL('./index.build.js.map', import.meta.url), 'utf8'));
    const bundle = readFileSync(new URL('./index.build.js', import.meta.url), 'utf8');
    const index = map.sources.indexOf('templates.js');
    assert.notEqual(index, -1);
    assert.equal(map.sourcesContent[index], transformed);
    assert.equal(map.sourcesContent.length, map.sources.length);
    assert.ok(map.mappings.length > 0);
    assert.ok(map.sourcesContent.some(content => content === null));
    for (const [i, source] of map.sources.entries()) {
        const content = map.sourcesContent[i];
        if (content === null) {
            assert.ok(!source.startsWith('node_modules/'));
            assert.ok(readFileSync(new URL(source, import.meta.url), 'utf8').length > 0);
        } else {
            assert.equal(typeof content, 'string');
        }
    }
    assert.ok(bundle.includes('.template({') && bundle.includes('compiler:[8,'));
});
