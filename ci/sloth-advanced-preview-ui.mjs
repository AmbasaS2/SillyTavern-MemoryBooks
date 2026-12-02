import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {wireSideDraftTranslation} from '../slothSideDraftTranslation.js';
const require=createRequire(join(process.env.RUNNER_TEMP,'sloth-ui','package.json'));
const {chromium}=require('playwright'), Handlebars=require('handlebars');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('templates.js'),css=read('style.css'),index=read('index.js'),ko=JSON.parse(read('locales/ko-kr.json'));
const start=source.indexOf('<details id="stmb-sloth-advanced"'),end=source.indexOf('</details>',start);
assert.ok(start>=0&&end>start);
const render=Handlebars.compile(source.slice(start,end+10));
const data={slothMemoryReminders:false,slothComposerEnabled:false,slothMemoryReminderInterval:50,
 slothComposerOnRight:true,slothComposerSizes:[{size:14,selected:true}],slothComposerIcon:{id:'book',className:'fa-solid fa-book',title:'Book'},
 slothComposerIcons:[{id:'book',className:'fa-solid fa-book',selected:true,title:'Book'}],slothMaintenanceInherit:true,slothTranslationInherit:true,
 slothProfiles:[{name:'Profile A'}],slothConnectionProfiles:[{id:'b',name:'Profile B',model:'model-b'}]};
const pick=(a,b)=>{const p=index.indexOf(a),q=index.indexOf(b,p);assert.ok(p>=0&&q>p);return index.slice(p,q);};
const handlers=pick("if (e.target.matches('#stmb-sloth-composer-enabled'))","if (e.target.matches('#stmb-sloth-composer-position'))")+pick("if(e.target.matches('#stmb-sloth-memory-reminders, #stmb-sloth-memory-reminder-interval'))","if (e.target.matches('#stmb-sloth-hide-after'))");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 await page.setContent('<style>body{font:14px Arial,sans-serif;} .text_pole{box-sizing:border-box;font:inherit;} button{font:inherit;}'+css+'</style><div class="popup stmb-popup" style="width:420px;max-width:none;display:block;position:static">'+render(data)+'<div class="stmb-sloth-side-draft"><label class="checkbox_label"><input type="checkbox" checked><strong>사이드 프롬프트 초안</strong></label><textarea class="text_pole stmb-sloth-side-review" rows="6">Original text</textarea></div></div>');
 await page.evaluate(({ko,handlers,wire})=>{
   document.querySelector('#stmb-sloth-advanced').open=true;
   document.querySelectorAll('[data-i18n]').forEach(n=>{const k=n.getAttribute('data-i18n');if(ko[k])n.textContent=ko[k];});
   const popupElement=document.querySelector('.popup'),settings={moduleSettings:{}},noop=()=>{},saveSettings=async()=>{};
   const bind=Function('popupElement','settings','normalizeReminderInterval','saveSettings','syncSlothComposerButton','closeSlothIconPicker','checkSlothMemoryReminders','return async function(e){'+handlers+'}');
   popupElement.addEventListener('change',bind(popupElement,settings,(v,d)=>Number(v)||d,saveSettings,noop,noop,noop));
   const row=document.querySelector('.stmb-sloth-side-draft');
   Function('return ('+wire+')')()({row,content:row.querySelector('textarea'),labels:{translate:'번역문 보기',original:'원문 보기'},signal:new AbortController().signal,request:async()=> '번역된 초안',onError:e=>{throw e;}});
 },{ko,handlers,wire:wireSideDraftTranslation.toString()});
 const reminder=page.locator('#stmb-sloth-memory-reminder-interval'),mini=page.locator('#stmb-sloth-mini-options');
 const remindToggle=page.locator('#stmb-sloth-memory-reminders'),miniToggle=page.locator('#stmb-sloth-composer-enabled');
 assert.equal(await reminder.isVisible(),false);assert.equal(await mini.isVisible(),false);
 await remindToggle.check();await miniToggle.check();
 assert.equal(await reminder.isVisible(),true);assert.equal(await mini.isVisible(),true);
 await reminder.fill('73');await page.locator('#stmb-sloth-composer-position').selectOption('left');
 await remindToggle.uncheck();await miniToggle.uncheck();
 assert.equal(await reminder.isVisible(),false);assert.equal(await mini.isVisible(),false);
 await remindToggle.check();await miniToggle.check();
 assert.equal(await reminder.inputValue(),'73');assert.equal(await page.locator('#stmb-sloth-composer-position').inputValue(),'left');
 const boxes=()=>page.evaluate(()=>{
   const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right};};
   return {position:rect('label[for="stmb-sloth-composer-position"]'),size:rect('label[for="stmb-sloth-composer-size"]'),label:rect('#stmb-sloth-composer-icon-label'),icon:rect('#stmb-sloth-icon-trigger'),button:rect('.stmb-sloth-side-translate'),draft:rect('.stmb-sloth-side-draft')};
 });
 let b=await boxes();
 assert.ok(Math.abs(b.position.y-b.size.y)<3&&b.size.x>b.position.x,'wide: two columns '+JSON.stringify(b));
 assert.ok(b.icon.x>b.label.x&&Math.abs((b.icon.y+b.icon.h/2)-(b.label.y+b.label.h/2))<3,'inline icon chooser');
 const original=page.locator('.stmb-sloth-side-draft textarea').first(),translated=page.locator('.stmb-sloth-side-draft textarea').last();
 await page.locator('.stmb-sloth-side-translate').click();
 assert.equal(await original.isVisible(),false);assert.equal(await translated.inputValue(),'번역된 초안');
 await page.locator('.stmb-sloth-side-translate').click();assert.equal(await original.inputValue(),'Original text');assert.equal(await original.isVisible(),true);
 assert.equal(await page.locator('#stmb-sloth-side-translation-profile option[value="st:b"]').count(),1);
 await page.evaluate(()=>document.querySelector('.popup').style.width='220px');
 b=await boxes();
 assert.ok(b.size.y>b.position.y+b.position.h-1,'narrow: fields wrap '+JSON.stringify(b));
 assert.ok(b.button.right<=b.draft.right+1,'narrow button stays in draft');
 console.log('Actual rendered template/CSS: toggles, retained values, inline icon, two-column/wrapped layout and read-only translation passed.');
}finally{await browser.close();}
