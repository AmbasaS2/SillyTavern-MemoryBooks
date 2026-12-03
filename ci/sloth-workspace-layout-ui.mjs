import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {listSlothSideDestinationChoices} from '../slothSidePrompts.js';
import {SLOTH_RECALL_CHOICES} from '../slothWorkshopUi.js';
const require=createRequire(join(process.env.RUNNER_TEMP,'sloth-ui','package.json'));
const {chromium}=require('playwright'),Handlebars=createRequire(import.meta.url)('handlebars');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const css=read('style.css'),ko=JSON.parse(read('locales/ko-kr.json'));
const ts=read('templates.js'),start=ts.indexOf('Handlebars.compile(')+'Handlebars.compile('.length+1,end=ts.indexOf('\n'+String.fromCharCode(96)+');',start);
const markup=Handlebars.compile(ts.slice(start,end))({slothModeActive:true,slothRoleActive:true,slothCharacterAvailable:true,slothLinkedBooksAvailable:true,slothRoleChoicesAvailable:true,slothHasWorldBooks:true,slothLinkedBooksOnly:true,slothNexusName:'Nexus',slothMemoryName:'Memory',slothComposerEnabled:true,slothMemoryReminders:true,slothComposerSizes:[{size:14,selected:true}],slothComposerIcon:{id:'book',className:'fa-solid fa-book',title:'Book'},slothMaintenanceInherit:true,slothTranslationInherit:true});
const src=read('slothSettingsDialogs.js'),mount=src.slice(src.indexOf('const t ='),src.lastIndexOf('import { slothToastr')).replace(/export function /g,'function ');
const stats=read('slothCollectionStatsDialog.js').split('export async function showSlothCollectionStats')[1];
// Relevant ST 1.19.1 popup flex constraints, with synthetic fixture data.
const host=':root{--SmartThemeBodyColor:#514842;--SmartThemeBlurTintColor:#f2ede7;--SmartThemeChatTintColor:#f2ede7;--SmartThemeBorderColor:#c8bfcc;--SmartThemeQuoteColor:#89a8be;}*{box-sizing:border-box;}body{font:14px Arial,sans-serif;margin:0;word-break:break-all;}button,input,select,textarea{font:inherit;}.menu_button{width:min-content;display:flex;align-items:center;justify-content:center;margin:5px 0;padding:3px 5px;}.checkbox_label{display:flex;gap:5px;align-items:baseline;}.popup{width:500px;text-align:center;display:flex;flex-direction:column;max-height:calc(100dvh - 2em);max-width:calc(100dvw - 2em);min-height:fit-content;overflow:visible;padding:4px 14px;border:1px solid #aaa;border-radius:10px;background:#f2ede7;}.popup .popup-body{display:flex;flex-direction:column;overflow:hidden;width:min(100%,100vw);height:100%;padding:1px;}.popup:not(:has(.img_enlarged_container)) .popup-body{max-height:95dvh;}.popup .popup-content{margin-top:10px;padding:0 8px;overflow:hidden;flex-grow:1;}.popup.vertical_scrolling_dialogue_popup .popup-content{overflow-y:auto;}.popup-controls{margin-top:10px;display:flex;align-self:center;gap:20px;}.popup-controls .menu_button{width:unset;}[hidden]{display:none!important;}.fa-solid::before{content:"◆";font-size:12px;}';
const base='<style>'+host+css+'</style>';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const width of [320,390,530,1280]){
  const height=width<600?650:850,page=await browser.newPage({viewport:{width,height}});
  await page.setContent(base+'<dialog class="popup stmb-popup stmb-memorybooks-workspace vertical_scrolling_dialogue_popup"><div class="popup-body"><div class="popup-content">'+markup+'</div><div class="popup-controls"><button class="menu_button popup-button-cancel">닫기</button></div></div></dialog>');
  await page.evaluate(()=>{document.querySelector('#stmb-original-panel').hidden=true;document.querySelector('dialog').showModal();});
  await page.evaluate(({mount,ko,choiceSource,icons})=>{
   const ref={type:'character',avatarUrl:'fixture.png',fileName:'fixture'},preset={id:'sloth-abc',name:'명대사 모음',text:'Preserve selected dialogue.',responseFormat:''};
   const key=JSON.stringify([ref.avatarUrl,preset.id]),settings={moduleSettings:{slothSideSlots:{[ref.avatarUrl]:[preset.id]},slothSideBooks:{[key]:'Memory'},slothSideRecallModes:{[preset.id]:'disabled'},slothLinkedBooksOnly:true}};
   let writes=0;
   const deps={translate:(v,k)=>ko[k]||v,escapeHtml:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),DOMPurify:{sanitize:x=>x},SLOTH_RECALL_CHOICES:icons,
    getCurrentStmbChatRef:()=>ref,getStmbChatKey:()=> 'fixture',getSlothSidePresets:()=>[preset],getLocalSlothSidePresets:()=>[],
    getSlothSideDestination:(_s,id)=>({book:settings.moduleSettings.slothSideBooks[JSON.stringify([ref.avatarUrl,id])]||'',entry:null,create:false}),
    getSlothSideRecall:(_s,id)=>settings.moduleSettings.slothSideRecallModes[id]||'disabled',normalizeSlothSideRecall:x=>x,
    isSlothSideLinked:()=>true,setSlothSideLinked:()=>{},getSlothTrackerInterval:()=>0,normalizeSlothTrackerInterval:Number,
    SLOTH_NPC_RECORDS_ID:'npc-records',SLOTH_DIARY_ID:'diary',SLOTH_NPC_DIRECTORY_ID:'npc-dir',SLOTH_QUOTES_ID:'quotes',SLOTH_CREATE_SIDE_BOOK:'create',
    getActiveNexusRoleContext:()=>({worldNames:['Nexus','Memory','Unrelated'],linkedBooks:['Nexus','Memory'],character:{name:'Fixture'}}),
    listSlothSideDestinationChoices:Function('return ('+choiceSource+')')(),usesSlothBranchBooks:()=>false,hasSlothNpcChatBinding:()=>false,isSlothNpcBoundBook:()=>false,slothBranchSideDestinationAllowed:()=>true,slothSideBookName:()=> 'New notes',
    saveSettings:async()=>{writes++;},toastr:{error:m=>{throw Error(m);},success(){},warning(){}},isR07SummaryPreset:()=>false};
   Function(...Object.keys(deps),mount+'\nreturn mountSlothSidePromptSettings;')(...Object.values(deps))(document.querySelector('[data-stmb-prompt-library-slot="side"]'),settings);
   window.fixture={settings,writes:()=>writes};
  },{mount,ko,choiceSource:listSlothSideDestinationChoices.toString(),icons:SLOTH_RECALL_CHOICES});
  const side=page.locator('#stmb-sloth-side-prompts');
  await side.locator(':scope > summary').click();
  await side.locator('.stmb-side-card-options > summary').first().click();
  assert.deepEqual(await page.locator('#stmb-side-1-prompt-book option').evaluateAll(es=>es.map(e=>e.value)),['','Nexus','Memory','create']);
  assert.equal(await page.evaluate(()=>fixture.writes()),0);
  assert.equal(await page.locator('#stmb-side-1-prompt-choice').evaluate(e=>getComputedStyle(e).fontWeight),'400');
  const opts=side.locator('.stmb-side-recall-options');assert.equal(await opts.locator('button').count(),4);
  assert.equal(await opts.locator('[data-side-recall=disabled]').getAttribute('aria-pressed'),'true');
  await opts.locator('[data-side-recall=vector]').click();
  await page.waitForFunction(()=>fixture.settings.moduleSettings.slothSideRecallModes['sloth-abc']==='vector');
  assert.equal(await opts.locator('[data-side-recall=vector]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>fixture.writes()),1);
  assert.equal(await side.locator('.stmb-side-card-summary [data-mode]').getAttribute('data-mode'),'vector');
  assert.match(await side.locator('.stmb-sloth-side-target').first().innerText(),/이어 쓸 로어 고르기/);
  await page.locator('.stmb-side-card-toggle').first().click();
  for(const id of ['stmb-sloth-advanced','stmb-sloth-advanced-ai','stmb-sloth-advanced-chat','stmb-sloth-advanced-mini'])await page.locator('#'+id+' > summary').click();
  const layout=await page.evaluate(()=>{const d=document.querySelector('dialog'),c=d.querySelector('.popup-content'),footer=d.querySelector('.popup-controls');c.scrollTop=c.scrollHeight;const bottom=document.querySelector('#stmb-sloth-advanced-mini .stmb-sloth-advanced-group-fields').getBoundingClientRect().bottom;return {scroll:c.scrollTop,max:c.scrollHeight-c.clientHeight,bottom,contentBottom:c.getBoundingClientRect().bottom,footerBottom:footer.getBoundingClientRect().bottom,dialogBottom:d.getBoundingClientRect().bottom,overflow:c.scrollWidth-c.clientWidth};});
  assert.ok(layout.max>0&&Math.abs(layout.scroll-layout.max)<2&&layout.bottom<=layout.contentBottom+2&&layout.footerBottom<=layout.dialogBottom+1&&layout.dialogBottom<=height&&layout.overflow<=1,JSON.stringify(layout));
  assert.equal(await side.evaluate(e=>getComputedStyle(e).borderTopWidth),'1px');
  console.log('WORKSPACE_PASS',width,JSON.stringify(layout));
  await page.setContent(base);
  await page.evaluate(({stats,ko})=>{
   const html=v=>String(v),tr=(k,f)=>ko['STMemoryBooks_SlothStats'+k]||f,translate=(f,k)=>ko[k]||f;let rows=[];
   const deps={html,tr,translate,readSlothCollectionHistory:()=>rows,markStmbPopup:x=>x,
    Popup:function(body){document.querySelector('dialog')?.remove();const dlg=document.createElement('dialog');dlg.className='popup stmb-popup vertical_scrolling_dialogue_popup';dlg.innerHTML='<div class="popup-body"><div class="popup-content">'+body+'</div><div class="popup-controls"><button class="menu_button">OK</button></div></div>';document.body.append(dlg);this.dlg=dlg;this.show=async()=>{dlg.showModal();return 0;};},
    POPUP_TYPE:{TEXT:1,CONFIRM:2},POPUP_RESULT:{AFFIRMATIVE:1},renderRun:()=>'<p>Sample run</p>',dateLabel:()=> '2026-12-03',triggerLabel:x=>x,statusLabel:x=>x};
   const show=Function(...Object.keys(deps),'async function showSlothCollectionStats'+stats+'\nreturn showSlothCollectionStats;')(...Object.values(deps));
   window.showStats=async populated=>{rows=populated?[{finishedAt:0,trigger:'manual',status:'saved'}]:[];await show();};
  },{stats,ko});
  await page.evaluate(()=>showStats(false));assert.ok(await page.locator('[data-sloth-stats-actions]').isHidden());
  await page.evaluate(()=>showStats(true));const clear=page.locator('[data-sloth-stats-clear]'),box=await clear.boundingBox();assert.ok(box.width>=80&&box.height<48,JSON.stringify(box));
  assert.equal(await clear.evaluate(e=>getComputedStyle(e).whiteSpace),'nowrap');console.log('STATS_PASS',width,JSON.stringify(box));
  await page.close();
 }
}finally{await browser.close();}
