import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { localeData_en } from './locales.js';
const file=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const key='STMemoryBooks_SlothSidePromptHelp';
test('long Sloth info help is stored as paragraphs, not split at runtime',()=>{
    const css=file('./style.css');
    assert.match(css,/\.stmb-sloth-help:not\(\[hidden\]\) \{[^}]*white-space: pre-line;[^}]*font-weight: 400;/);
    const tpl=file('./templates.js');
    const help=tpl.match(/id="stmb-sloth-side-help"[^>]*hidden>([\s\S]*?)<\/small>/)[1];
    assert.equal(help,localeData_en[key]);
    assert.equal(help.split('\n\n').length,3);
    for(const lang of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const data=JSON.parse(file('./locales/'+lang+'.json'));
        for(const suffix of ['SidePromptHelp','AutoHelp','RememberProfileHelp','SummaryReviewHelp','MaintenanceAIHelp','AiTimeoutHelp','UndoHelp','HideHelp','HideRecentHelp','BranchOptionsHelp','ReminderHelp']) {
            const value=data['STMemoryBooks_Sloth'+suffix];
            assert.ok(typeof value==='string'&&value.includes('\n'),lang+': '+suffix);
            assert.equal(value.trim(),value);
        }
    }
    const ko=JSON.parse(file('./locales/ko-kr.json'));
    assert.equal(ko[key].split('\n\n').length,3);
    assert.equal(ko.STMemoryBooks_SlothNoBooksYet,'첫 수집이 저장되면 Nexus와 Memory를 새로 만들어 이 캐릭터에 연결합니다.');
});
