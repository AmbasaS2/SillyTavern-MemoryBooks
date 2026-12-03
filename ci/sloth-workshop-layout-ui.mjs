import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {renderWorkshopRecallField,renderWorkshopRecallBulk} from '../slothWorkshopUi.js';
import {createSlothMiniMenu} from '../slothMiniMenu.js';

const require=createRequire(join(process.env.RUNNER_TEMP,'sloth-ui','package.json'));
const {chromium}=require('playwright');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const css=read('style.css'),ko=JSON.parse(read('locales/ko-kr.json')),source=read('nexusCollectorRuntime.js');
const html=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const t=(fallback,key)=>ko[key]||fallback;
const code=source.slice(source.indexOf('const workshopText='),source.indexOf('async function chooseWorkshopScenes('));
let markup='';
const context={
 t,html,markStmbPopup:p=>p,Popup:function(body){markup=body;this.dlg={querySelector:()=>({value:'auto'})};},
 POPUP_TYPE:{CONFIRM:1},POPUP_RESULT:{AFFIRMATIVE:1},showCollectionPopup:async()=>1,
 renderWorkshopAI:()=>'<p class="stmb-workshop-note">정비소 AI · glm-5.3</p>',
};
const choose=vm.runInNewContext(code+'\nchooseWorkshopSearchMode',context);
await choose({title:'Scene 병합',icon:'code-merge',question:'하나의 인과적 사건을 설명하는 Scene을 찾아볼까요?',profile:{},total:55,plan:{count:17,batches:[[],[],[],[],[]]},options:{}});
const merge=markup;
await choose({title:'Scene 분할',icon:'code-branch',question:'독립적인 사건을 찾아볼까요?',profile:{},total:55,plan:{count:0,batches:[]},options:{}});
const unavailable=markup;
const entry=join(process.cwd(),'ci','.workshop-layout-bundle-entry.js'),bundle=join(process.env.RUNNER_TEMP,'workshop-layout-fixture.js');
writeFileSync(entry,"import {wireWorkshopRecallPicker} from '../slothWorkshopUi.js';import {createSlothWorkshopTranslationSession} from '../slothWorkshopDraftTranslation.js';window.mbFixture={wireWorkshopRecallPicker,createSlothWorkshopTranslationSession};");
try{execFileSync('bun',['build',entry,'--target=browser','--format=iife','--outfile='+bundle],{stdio:'inherit'});}finally{rmSync(entry,{force:true});}
const recall='<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact"><h3>기억 주입 변경</h3>'+renderWorkshopRecallBulk(t,html)+'<div class="stmb-workshop-recall-fields">'+
 renderWorkshopRecallField('entry-0','001 - The long and very important remembered conversation in the library',['preserve','keyword','vector'],t,html,{iconOnly:true,currentMode:'vector',needsKeywords:true})+
 renderWorkshopRecallField('entry-1','002 - 긴 한국어 기억 제목은 세로로 한 글자씩 쪼개지면 안 됩니다.',['preserve','constant','keyword','vector','disabled'],t,html,{iconOnly:true,currentMode:'vector'})+
 renderWorkshopRecallField('entry-2','003 - 최근 Scene',[],t,html,{iconOnly:true,currentMode:'constant',lockedReason:'최신 Scene 3개는 상시 주입 유지'})+
 '</div><button id="confirm" type="button">변경 검토</button></div>';
const candidate='<div class="stmb-sloth-review stmb-workshop-dialog stmb-workshop-compact"><h3>병합 후보</h3><article class="stmb-workshop-selection" data-stmb-workshop-translation-group><label class="checkbox_label"><input type="radio" name="candidate" checked><span data-stmb-workshop-translate>055 - The Louvre Compliment — The Imaginary Parisian and the Winged Victory</span></label><p data-stmb-workshop-translate>Both records concern the same event.</p></article></div>';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const width of [320,390,530,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const content=async body=>{await page.setContent('<style>:root{--SmartThemeBodyColor:#504842;--SmartThemeBlurTintColor:#f2ede7;--SmartThemeBorderColor:#c8bfcc;--SmartThemeQuoteColor:#89a8be;}body{font:14px Arial,sans-serif;margin:0;word-break:break-all;}button,input,select{font:inherit;}.menu_button{width:min-content;display:flex;align-items:center;justify-content:center;}.checkbox_label{display:flex;gap:5px;align-items:baseline;}.fa-solid::before{content:"◆";font-size:12px;}.popup{display:block;box-sizing:border-box;padding:18px;margin:12px auto;background:#f2ede7;}.popup-content{min-width:0;}'+css+'</style><div class="popup stmb-popup"><div class="popup-body"><div class="popup-content">'+body+'</div></div></div>');};
  const inside=async()=>{const v=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(v.scroll<=v.client+1,JSON.stringify(v));};
  await content(merge);
  assert.equal(await page.locator('.stmb-workshop-mode-choice').count(),2);
  assert.ok(await page.locator('[value=auto]').isChecked());
  const a=await page.locator('.stmb-workshop-mode-choice').first().boundingBox(),b=await page.locator('.stmb-workshop-mode-choice').last().boundingBox();
  assert.ok(b.y>=a.y+a.height-1&&a.width>=200);
  assert.equal(await page.locator('.stmb-workshop-footer details').evaluate(e=>e.open),false);
  await page.locator('.stmb-workshop-footer summary').click();assert.equal(await page.locator('.stmb-workshop-footer details').evaluate(e=>e.open),true);
  await inside();
  await content(unavailable);
  assert.ok(await page.locator('[value=auto]').isDisabled());assert.ok(await page.locator('[value=manual]').isChecked());
  await content(recall);await page.addScriptTag({path:bundle});
  await page.evaluate(()=>window.mbFixture.wireWorkshopRecallPicker(document.querySelector('.stmb-workshop-dialog'),ok=>document.querySelector('#confirm').disabled=!ok));
  const row=page.locator('.stmb-workshop-icon-row').first();
  assert.equal(await row.locator('[data-workshop-target-icon] [data-mode]').getAttribute('data-mode'),'vector');
  await row.locator('summary').click();
  const strip=await row.locator('.stmb-workshop-recall-options').boundingBox();
  assert.ok(strip.width<=140,JSON.stringify(strip));
  const buttons=await row.locator('[data-workshop-recall-choice]').evaluateAll(es=>es.map(e=>({y:e.getBoundingClientRect().y,w:e.getBoundingClientRect().width})));
  assert.ok(buttons.length===2&&buttons.every(b=>Math.abs(b.y-buttons[0].y)<2&&b.w>=29),JSON.stringify(buttons));
  await row.locator('[data-workshop-recall-choice=keyword]').click();
  const field=row.locator('[data-workshop-recall-keywords]');
  assert.ok(await field.isVisible());assert.ok(await page.locator('#confirm').isDisabled());
  await field.fill('red letter, promise');assert.ok(await page.locator('#confirm').isEnabled());
  assert.equal(await row.locator('[data-workshop-target-icon] [data-mode]').getAttribute('data-mode'),'keyword');
  await row.locator('summary').click();await row.locator('[data-workshop-recall-choice=vector]').click();
  assert.equal(await field.isVisible(),false);assert.ok(await page.locator('#confirm').isDisabled());
  assert.equal(await row.locator('[data-workshop-target-icon] [data-mode]').getAttribute('data-mode'),'vector');
  const all=page.locator('[data-recall-all]');
  assert.equal(await page.locator('[data-workshop-recall-check]').count(),2);
  await all.check();
  assert.ok(await page.locator('[data-recall-bulk-mode=constant]').isDisabled());
  await page.locator('[data-recall-bulk-mode=keyword]').click();
  assert.deepEqual(await page.locator('[data-recall-kind]').evaluateAll(es=>es.map(e=>e.value)),['keyword','keyword']);
  assert.ok(await field.isVisible());assert.ok(await page.locator('#confirm').isEnabled());
  await page.locator('[data-recall-bulk-mode=vector]').click();
  assert.deepEqual(await page.locator('[data-recall-kind]').evaluateAll(es=>es.map(e=>e.value)),['preserve','preserve']);
  assert.ok(await page.locator('#confirm').isDisabled());
  await all.uncheck();await page.locator('[data-workshop-recall-check="entry-1"]').check();
  await page.locator('[data-recall-bulk-mode=constant]').click();
  assert.deepEqual(await page.locator('[data-recall-kind]').evaluateAll(es=>es.map(e=>e.value)),['preserve','constant']);
  assert.equal(await page.locator('.stmb-workshop-locked-row [data-mode]').getAttribute('data-mode'),'constant');
  await inside();
  await content(candidate);await page.addScriptTag({path:bundle});
  await page.evaluate(()=>window.mbFixture.createSlothWorkshopTranslationSession({locale:'ko',labels:{translate:'번역문 보기',original:'원문 보기'},request:async texts=>texts.map(()=> '긴 한국어 번역 제목도 읽을 수 있게 가로로 줄바꿈합니다.')}).mount(document.querySelector('.stmb-workshop-dialog')));
  const heading=page.locator('.stmb-workshop-translation-heading'),title=heading.locator('label'),button=heading.locator('button');
  const box=await title.boundingBox(),btn=await button.boundingBox(),outer=await heading.boundingBox();
  assert.ok(box.width>=Math.min(190,outer.width-1),JSON.stringify({box,btn,outer}));
  assert.ok(btn.width>=65&&btn.height<45&&btn.x+btn.width<=outer.x+outer.width+1,JSON.stringify({btn,outer}));
  await button.click();await page.locator('.stmb-workshop-translated-inline').waitFor();
  const translation=await page.locator('.stmb-workshop-translated-inline').boundingBox();
  assert.ok(translation.width>=120,JSON.stringify(translation));await inside();
  await content('<button id="mini-anchor" style="position:fixed;bottom:25px;right:18px">MB</button>');
  await page.evaluate(({factory,ko})=>{
    let status=null;
    const map={menu:'메모리북',collect:'기억 수집',partial:'구간 수집',side:'사이드 프롬프트','boundary-set':'수집 시작점 지정','boundary-clear':'수집 시작점 해제',uncollected:'미수집 {{count}}개'};
    const menu=Function('return ('+factory+')')()({labels:k=>map[k]||k,readStatus:()=>status,readBoundary:()=>null,readUncollected:()=>42,isBusy:()=>false,onAction(){},onCancel(){}});
    menu.attach(document.querySelector('#mini-anchor'),'right');
    window.miniFixture={set(value){status=value;menu.refresh();},close:()=>menu.close()};
  },{factory:createSlothMiniMenu.toString(),ko});
  await page.locator('#mini-anchor').click();
  const mini=page.locator('.stmb-mini-menu'),idle=await mini.boundingBox();
  assert.equal(idle.width,184);
  assert.equal(await mini.locator('.stmb-mini-summary').evaluate(e=>getComputedStyle(e).fontSize),'10px');
  assert.equal(await mini.locator('.stmb-mini-summary').evaluate(e=>getComputedStyle(e).fontWeight),'400');
  assert.equal(await mini.locator('.stmb-mini-title i').count(),0);
  assert.ok(idle.height<185,JSON.stringify(idle));
  await page.evaluate(()=>miniFixture.set({label:'수집 진행 중',text:'아주 긴 기억 수집 진행 상태를 표시하고 있습니다',startedAt:Date.now(),cancellable:true}));
  await page.waitForFunction(()=>document.querySelector('.stmb-mini-menu').getBoundingClientRect().width===280);
  const active=await mini.boundingBox();assert.ok(active.x>=0&&active.x+active.width<=width+1,JSON.stringify(active));
  await page.evaluate(()=>miniFixture.set(null));
  await page.waitForFunction(()=>document.querySelector('.stmb-mini-menu').getBoundingClientRect().width===184);
  await page.evaluate(()=>miniFixture.close());
  assert.ok(await mini.isHidden());
  console.log('WORKSHOP_AND_MINI_LAYOUT_PASS',width,JSON.stringify({idle,active}));await page.close();
 }
}finally{await browser.close();}
