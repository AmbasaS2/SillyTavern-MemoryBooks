import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {countSlothUncollectedMessages} from './slothMemoryBoundary.js';
import {createSlothReminderController} from './memoryReminders.js';
test('uncollected count ignores saved noncontiguous spans, hidden messages and manual-start history',()=>{
 const chat=Array.from({length:12},(_,i)=>({mes:String(i),is_system:i===7}));
 chat[9].mes=' ';
 assert.equal(countSlothUncollectedMessages(chat,[[0,2],[5,6],[10,10]],3),4);
});
test('disabled/render-only reminder does no source reads and repeat notifications are bounded',()=>{
 let enabled=false,pending=50,reads=0,busy=false,chatKey='a';const shown=[],cleared=[];
 const ctrl=createSlothReminderController({current:read=>{if(read)reads++;return {enabled,chatKey,interval:50,pending,busy};},
   show:(n,close)=>{const t={n,close};shown.push(t);return t;},clear:t=>cleared.push(t)});
 ctrl.check({notify:true});assert.equal(reads,0);enabled=true;
 for(let i=0;i<100;i++)ctrl.check();assert.equal(reads,0);
 busy=true;ctrl.check({notify:true});assert.equal(shown.length,0);
 busy=false;ctrl.check({notify:true});assert.equal(shown.length,1);
 ctrl.check({notify:true});assert.equal(shown.length,1);
 shown[0].close();pending=99;ctrl.check({notify:true});assert.equal(shown.length,1);
 pending=100;ctrl.check({notify:true});assert.equal(shown.length,2);
 pending=0;ctrl.check({refresh:true});assert.equal(cleared.length,1);
 chatKey='b';pending=50;ctrl.check({notify:true});assert.equal(shown.length,3);
 enabled=false;ctrl.check();assert.equal(cleared.length,2);
});
test('new informational disclosures use existing delegated i controls and remain hidden initially',()=>{
 const src=readFileSync(new URL('./templates.js',import.meta.url),'utf8');
 for(const id of ['stmb-sloth-auto-link-help','stmb-sloth-recall-note','stmb-sloth-reminder-help']){
  assert.ok(src.includes('aria-controls="'+id+'"'));
  assert.match(src,new RegExp('id="'+id+'"[^>]*\\bhidden\\b'));
 }
});

test('redundant mode caption is removed while the actual mode selector remains accessible',()=>{
 const template=readFileSync(new URL('./templates.js',import.meta.url),'utf8');
 const script=readFileSync(new URL('./index.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('./style.css',import.meta.url),'utf8');
 for(const source of [template,script,css]){
  assert.doesNotMatch(source,/stmb-mode-(?:control|help)|STMemoryBooks_Mode(?:Label|Help)\b/);
 }
 assert.match(template,/<select id="stmb-memorybooks-mode"[^>]*aria-label="Mode"/);
 assert.match(script,/setMemoryBooksMode\(settings, ref, next\)/);
});
