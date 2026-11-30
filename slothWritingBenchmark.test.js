import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assembleWritingRequest,assembleWritingRequests,CANDIDATES} from './experiments/writing/assemble-requests.mjs';
import {SLOTH_R07_CLOSING,SLOTH_R07_OPENING} from './slothR07Prompt.js';
import {getActiveSlothSummaryPreset} from './slothSummaryPrompts.js';

test('benchmark candidates use the same real runtime wrapper and source without modifying default settings',()=>{
    const {cases}=JSON.parse(readFileSync(new URL('./experiments/writing/fixtures.json',import.meta.url),'utf8'));
    const snapshot=JSON.stringify(cases);
    const requests=assembleWritingRequests(cases);
    assert.equal(requests.length,cases.length*CANDIDATES.length);
    for(const fixture of cases){
        const base=assembleWritingRequest(fixture,'R07');
        assert.ok(base.startsWith(SLOTH_R07_OPENING[0]));
        const marker='Perform causal event classification';
        const shared=base.slice(base.indexOf(marker)).replace('\n\n'+SLOTH_R07_CLOSING,'');
        for(const candidate of CANDIDATES.slice(1)){
            const preset=JSON.parse(readFileSync(new URL('./experiments/writing/'+candidate+'.json',import.meta.url),'utf8'));
            assert.equal(preset.writingMode,'r07');
            const actual=assembleWritingRequest(fixture,candidate);
            assert.ok(actual.startsWith(SLOTH_R07_OPENING[0]));
            assert.equal(actual.slice(actual.indexOf(marker)),shared);
            assert.ok(actual.includes(preset.text.split('\n\n')[0]));
            assert.notEqual(actual,base);
        }
        assert.match(base,/Reading section 1 of/);
    }
    assert.equal(JSON.stringify(cases),snapshot);
    assert.equal(getActiveSlothSummaryPreset({moduleSettings:{}}).id,'builtin');
});
