const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {chromium}=require(process.env.STMB_PLAYWRIGHT_PATH);
const Handlebars=require(process.cwd()+'/node_modules/handlebars');
const read=p=>fs.readFileSync(p,'utf8');
const js=read('index.js'),html=read('templates.js'),css=read('style.build.css');
const segment=(start,end)=>js.slice(js.indexOf(start),js.indexOf(end,js.indexOf(start)));
const model=vm.runInNewContext(segment('const SLOTH_COMPOSER_ICONS','const SLOTH_COMPOSER_SIZES')+';({SLOTH_COMPOSER_ICONS,getSlothComposerIconClass})');
const data=Object.entries(model.SLOTH_COMPOSER_ICONS).map(([id,[title]])=>({id,title,className:model.getSlothComposerIconClass(id),selected:id==='book'}));
const start=html.indexOf('<div id="stmb-sloth-mini-options"'),end=html.indexOf('<hr class="stmb-sloth-settings-rule"',start);
assert.ok(start>=0&&end>start);
const markup=Handlebars.compile(html.slice(start,end))({slothComposerEnabled:true,slothComposerIcon:data[0],slothComposerIcons:data,slothComposerSizes:[{size:14,selected:true},{size:28}],slothComposerOnRight:true});
const fa=read(process.env.STMB_FA_PATH+'/fontawesome.min.css')+read(process.env.STMB_FA_PATH+'/solid.min.css')+read(process.env.STMB_FA_PATH+'/brands.min.css');
const faEmbedded=fa.replace(/url\((?:["'])?\.\.\/webfonts\/([^"')]+)(?:["'])?\)/g,(m,name)=>name.endsWith('.woff2')?'url(data:font/woff2;base64,'+fs.readFileSync(process.env.STMB_FA_PATH+'/'+name).toString('base64')+')':'url(data:,)');
const picker=segment('function showSlothIconPicker(', 'function syncSlothRecallPicker(');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 const root='<div class="popup stmb-popup" style="width:420px;max-width:none;display:block;position:static;margin:auto">'+ '<details id="stmb-sloth-advanced" open><div class="stmb-sloth-advanced-fields">'+markup+'</div></details></div>';
 const bar='<div id="leftSendForm" style="display:flex;height:42px"><div id="stmb-sloth-composer-slot"><button id="stmb-sloth-composer" style="--stmb-collect-size:28px"><i class="fa-brands fa-duolingo stmb-composer-duolingo"></i><i class="fa-solid fa-hourglass-half stmb-mini-hourglass"></i></button></div></div>';
 await page.setContent('<style>body{font:14px Arial,sans-serif;--SmartThemeBorderColor:#777;--SmartThemeBodyColor:#eee;--SmartThemeBlurTintColor:#333;color:#eee;background:#333}.text_pole{box-sizing:border-box;font:inherit}button{font:inherit}'+faEmbedded+css+'</style>'+root+bar);
 await page.evaluate(picker=>{
   document.querySelector('#stmb-sloth-advanced').open=true;
   window.openPicker=Function(picker+';return showSlothIconPicker')();
 },picker);
 for(const width of [1280,390,320]){
   await page.setViewportSize({width,height:740});
   await page.evaluate(width=>{const popup=document.querySelector('.popup');popup.style.width=Math.min(420,width-24)+'px';const btn=document.querySelector('#stmb-sloth-icon-trigger');btn.style.position='fixed';btn.style.left=width-140+'px';btn.style.top='620px';window.openPicker(document.querySelector('#stmb-sloth-icon-popover'),btn);},width);
   await page.evaluate(()=>document.fonts.ready);
   const result=await page.evaluate(()=>{
     const menu=document.querySelector('#stmb-sloth-icon-popover'),grid=menu.firstElementChild;
     const box=menu.getBoundingClientRect(),items=[...grid.querySelectorAll('label')],positions=items.map(x=>x.getBoundingClientRect());
     const rows=Object.values(positions.reduce((m,p)=>{(m[Math.round(p.y)]??=[]).push(Math.round(p.x));return m;},{})).map(r=>r.length);
     const selectors=[...document.querySelectorAll('.stmb-sloth-mini-fields select')].map(x=>[x.getBoundingClientRect().width,x.parentElement.getBoundingClientRect().width]);
     const glyphs=items.map(x=>{const i=x.querySelector('i'),before=getComputedStyle(i,'::before');return {className:i.className,content:before.content,mask:before.maskImage,width:before.width,height:before.height};});
     return {rows,rect:{x:box.x,y:box.y,right:box.right,bottom:box.bottom,width:box.width},selectors,glyphs};
   });
   assert.deepEqual(result.rows,[5,5,5,5]);
   assert.ok(result.rect.x>=7 && result.rect.right<=width-7,JSON.stringify(result.rect));
   assert.ok(result.rect.y>=7 && result.rect.bottom<=733,JSON.stringify(result.rect));
   for(const [w,p] of result.selectors)assert.ok(Math.abs(w-p)<2,JSON.stringify(result.selectors));
   for(const g of result.glyphs)if(g.className.includes('stmb-composer-')){assert.ok(g.mask.startsWith('url('),g.className);assert.ok(parseFloat(g.width)>0&&parseFloat(g.height)>0);}else assert.notEqual(g.content,'none',g.className);
   console.log(width+'px: 5x4, both full-width selects, all 20 glyphs, popover in viewport');
   await page.evaluate(()=>{const menu=document.querySelector('#stmb-sloth-icon-popover');menu.hidePopover();menu.hidden=true;});
 }
 const state=()=>page.evaluate(()=>{const btn=document.querySelector('#stmb-sloth-composer'),[selected,busy]=btn.children;return {width:btn.getBoundingClientRect().width,selected:getComputedStyle(selected).visibility,busy:getComputedStyle(busy).display,duration:getComputedStyle(busy,'::before').animationDuration,animation:getComputedStyle(busy,'::before').animationName,content:getComputedStyle(busy,'::before').content};});
 const idle=await state();assert.equal(idle.selected,'visible');assert.equal(idle.busy,'none');
 await page.evaluate(()=>document.querySelector('#stmb-sloth-composer').classList.add('stmb-mini-busy'));
 const busy=await state();assert.equal(busy.selected,'hidden');assert.equal(busy.busy,'grid');assert.equal(busy.duration,'1.8s');assert.equal(busy.animation,'stmb-mini-hourglass-spin');assert.notEqual(busy.content,'none');assert.equal(busy.width,idle.width);
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal((await state()).animation,'none');
 await page.evaluate(()=>document.querySelector('#stmb-sloth-composer').classList.remove('stmb-mini-busy'));
 assert.deepEqual(await state(),idle);
 console.log('Composer: rotating hourglass, same button width, reduced motion, original SVG returns');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
