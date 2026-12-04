import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const require=createRequire(join(process.env.RUNNER_TEMP,'sloth-ui','package.json'));
const {chromium}=require('playwright');
const fixture=read('ci/sloth-workspace-layout-ui.mjs');
const host=Function('return '+fixture.match(/^const host=(.*);$/m)[1])();
const source=read('slothCollectionDialogs.js').replace(/^import .*;\n/gm,'').replaceAll('export async function ','async function ').replaceAll('export function ','function ');
const css=read('style.build.css');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const locale of ['ko-kr','en','de-de']){
  const dictionary=locale==='en'?{}:JSON.parse(read('locales/'+locale+'.json'));
  for(const width of [240,320,390,420,530,1280]){
   const page=await browser.newPage({viewport:{width,height:750}});
   await page.setContent('<style>'+host+css+'</style>');
   await page.evaluate(({source,dictionary})=>{
     const html=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
     const translate=(fallback,key)=>dictionary[key]||fallback;
     class Popup {
       constructor(root){const dlg=document.createElement('dialog');this.dlg=dlg;dlg.className='popup stmb-popup vertical_scrolling_dialogue_popup';dlg.innerHTML='<div class="popup-body"><div class="popup-content"></div><div class="popup-controls"><button class="menu_button">OK</button></div></div>';dlg.querySelector('.popup-content').append(root);document.body.append(dlg);}
       show(){this.dlg.showModal();return new Promise(resolve=>{this.resolve=resolve;});}
       complete(result){this.dlg.close();this.dlg.remove();this.resolve(result);}
     }
     const fn=Function('Popup','POPUP_TYPE','POPUP_RESULT','translate','escapeHtml','markStmbPopup',source+'\nreturn showSlothCollectionResult;')(Popup,{TEXT:1},{AFFIRMATIVE:1},translate,html,x=>x);
     window.openResult=status=>{window.resultPromise=fn(status==='failed'?{status,message:'Model request failed',elapsed:1000,canRetry:true}:{status,elapsed:12000,hiddenMessages:0,hideAfter:true,savedRanges:[[1,3]],undoId:'fixture'});};
   },{source,dictionary});
   for(const status of ['failed','saved']){
    await page.evaluate(status=>openResult(status),status);
    const buttons=page.locator('.stmb-collection-result-actions .menu_button');
    assert.equal(await buttons.count(),status==='saved'?2:1);
    const info=await buttons.evaluateAll(elements=>elements.map(e=>{
      const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect(),s=e.querySelector('span'),sr=s.getBoundingClientRect(),cs=getComputedStyle(e);
      const range=document.createRange();range.selectNodeContents(s);
      return {label:s.textContent,width:r.width,height:r.height,parent:p.width,left:r.left,right:r.right,parentRight:p.right,writing:cs.writingMode,breakMode:cs.wordBreak,lines:range.getClientRects().length,textWidth:sr.width,scroll:e.scrollWidth,client:e.clientWidth};
    }));
    for(const x of info){
      assert.equal(x.writing,'horizontal-tb');
      assert.equal(x.breakMode,'keep-all');
      assert.ok(x.width>60&&x.width<=x.parent+1&&x.right<=x.parentRight+1&&x.scroll<=x.client+1,JSON.stringify(x));
      assert.ok(x.lines<= (width>=320?2:3),JSON.stringify(x));
      if(locale==='ko-kr'&&width>=320)assert.equal(x.lines,1,JSON.stringify(x));
    }
    if(status==='failed')await buttons.first().click();else await buttons.last().click();
    assert.equal(await page.evaluate(()=>resultPromise),status==='failed'?'stats':'undo');
    console.log('RESULT_BUTTONS_PASS',locale,width,status,JSON.stringify(info.map(({label,width,height,lines})=>({label,width,height,lines}))));
   }
   await page.close();
  }
 }
}finally{await browser.close();}
