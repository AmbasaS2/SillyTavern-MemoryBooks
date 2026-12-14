import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { slothNotificationTitle, createSlothToastr, createSlothExceptionFormatter } from './sloth-notification-policy.js';
import { withSlothRoleSync } from './nexusAuxLinks.js';
import { localeData } from './locales.js';

test('Sloth toast titles use the current language and preserve specific titles', () => {
    assert.equal(slothNotificationTitle('ko-KR', 'STMemoryBooks'), '🦥 메모리북');
    assert.equal(slothNotificationTitle('en-US'), '🦥 STMemoryBooks');
    assert.equal(slothNotificationTitle('en', 'Memory rollback failed'), '🦥 STMemoryBooks · Memory rollback failed');
    assert.equal(slothNotificationTitle('ko', '🦥 메모리북'), '🦥 메모리북');
});
test('all severities, native receiver, toast handle, onclick and clear options are unchanged', () => {
    let locale = 'en-US';
    const calls = [], handle = {};
    const native = {};
    for (const level of ['error', 'warning', 'info', 'success', 'clear']) {
        native[level] = function (...args) { assert.equal(this, native); calls.push([level, ...args]); return handle; };
    }
    const branded = createSlothToastr(() => native, () => locale);
    const options = { timeOut: 0, extendedTimeOut: 0, onclick: () => true };
    for (const level of ['error', 'warning', 'info', 'success']) {
        assert.equal(branded[level]('body', 'STMemoryBooks', options), handle);
        assert.deepEqual(calls.at(-1), [level, 'body', '🦥 STMemoryBooks', options]);
        assert.equal(calls.at(-1)[3], options);
    }
    locale = 'ko-KR';
    assert.equal(branded.warning('body'), handle);
    assert.deepEqual(calls.at(-1), ['warning', 'body', '🦥 메모리북']);
    const clearOptions = { force: true };
    assert.equal(branded.clear(handle, clearOptions), handle);
    assert.deepEqual(calls.at(-1), ['clear', handle, clearOptions]);
    assert.equal(native.warning === branded.warning, false);
});

test('exception formatting follows the registered host locale and preserves localized messages',()=>{
    let locale='ko-KR';const warnings=[];
    const fmt=createSlothExceptionFormatter(()=>locale,(text,key)=>key==='STMemoryBooks_SlothOperationError'?'작업을 완료하지 못했습니다. 메모리북 디버그 로그를 확인해 주세요.':text,error=>warnings.push(error));
    fmt.register(locale,{known:'기억을 저장했습니다.',template:'로어북 {{book}} 저장 실패.'},{known:'Memory saved.'});
    assert.equal(fmt.format(new Error('기억을 저장했습니다.')),'기억을 저장했습니다.');
    assert.equal(fmt.format(new Error('Memory saved.')),'기억을 저장했습니다.');
    assert.equal(fmt.format(new Error('로어북 Nexus 저장 실패.')),'로어북 Nexus 저장 실패.');
    assert.match(fmt.format(new Error('Provider failed HTTP 503')),/디버그 로그.*HTTP 503/);
    assert.equal(warnings.length,1);
    locale='en-US';assert.equal(fmt.format(new Error('Provider failed')),'Provider failed');
});

test('overlapping role selection is blocked and explains how to retry in the active locale', async () => {
    const key = 'STMemoryBooks_SlothAutoLinkBusy';
    let finish;
    const first = withSlothRoleSync(() => new Promise(resolve => { finish = resolve; }));
    try {
        await assert.rejects(withSlothRoleSync(() => assert.fail('overlapping edit ran')), error => {
            assert.equal(error.message, localeData.en[key]);
            const localeDir = new URL('locales/', import.meta.url);
            for (const file of fs.readdirSync(localeDir).filter(name => !/^en(?:[.-])/.test(name) && name.endsWith('.json'))) {
                const locale = file.slice(0, -5);
                const current = JSON.parse(fs.readFileSync(new URL(file, localeDir), 'utf8'));
                const formatter = createSlothExceptionFormatter(() => locale, text => text, () => assert.fail('missing translation '+locale));
                formatter.register(locale, current, localeData.en);
                assert.ok(current[key], locale);
                assert.equal(formatter.format(error), current[key], locale);
            }
            return true;
        });
    } finally {
        finish();
        await first;
    }
    assert.equal(await withSlothRoleSync(() => 'saved after verification'), 'saved after verification');
});
