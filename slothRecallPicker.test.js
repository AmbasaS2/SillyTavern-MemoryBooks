import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import Handlebars from 'handlebars';
import {getNexusRecallModes,getSlothInsertionPositions} from './nexusCollectionPolicy.js';
import {SLOTH_RECALL_CHOICES} from './slothWorkshopUi.js';

const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const source=read('index.js');
const slice=(start,end)=>{
    const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
    assert.ok(a>=0&&b>a,start);
    return source.slice(a,b);
};
const host=Handlebars.create();
host.registerHelper('eq',(a,b)=>a===b);
const template=runInNewContext(read('templates.js').replace(/^import .*;$/m,'').replace(/^export /gm,'')+'\nsettingsTemplate;', {Handlebars:host});
const buildSections=runInNewContext(slice('function buildSlothRecallSections(', 'function buildSlothTemplateData(')+'\nbuildSlothRecallSections;', {getNexusRecallModes,getSlothInsertionPositions,SLOTH_RECALL_CHOICES});
const sync=runInNewContext(slice('function syncSlothRecallPicker(', 'function closeSlothRecallPickers(')+'\nsyncSlothRecallPicker;');
const ko=JSON.parse(read('locales/ko-kr.json'));
const allModes=['constant','keyword','vector','disabled'];

function field(settings,id,missingLabel=false){
    const sections=buildSections(settings.moduleSettings);
    const html=template({slothModeActive:true,slothCharacterAvailable:true,slothLinkedBooksAvailable:true,slothRoleActive:true,slothRecallSections:sections});
    const field=sections.flatMap(s=>s.fields).find(x=>x.id===id);
    const button=html.match(new RegExp('<button[^>]*id="'+id+'-trigger"[^>]*>([\\s\\S]*?)</button>'));
    assert.ok(button,'current actual template trigger');
    const span=button[1].match(new RegExp('<span id="'+id+'-mode" data-i18n="([^"]+)">([^<]*)</span>'));
    assert.ok(span,'visible mode label');
    const label={dataset:{i18n:span[1]},textContent:ko[span[1]]??span[2]};
    const icon={className:field.current.icon};
    const trigger={dataset:{mode:field.current.value,i18n:'[title]'+field.current.key},
        title:label.textContent,querySelector:s=>s==='i'?icon:s==='span[id$="-mode"]'&&!missingLabel?label:null};
    const options=field.options.map(x=>({value:x.value,textContent:ko[x.key]??x.label,dataset:{i18n:x.key,recallIcon:x.icon}}));
    const choices=field.options.map(x=>({dataset:{stmbRecallChoice:x.value},pressed:String(x.selected),setAttribute(name,value){assert.equal(name,'aria-pressed');this.pressed=value;}}));
    const control={querySelector:s=>s==='[data-stmb-recall-trigger]'?trigger:null,querySelectorAll:s=>s==='[data-stmb-recall-choice]'?choices:[]};
    const select={id,value:field.current.value,dataset:{stmbNexusRecallKind:field.kind},get selectedOptions(){return options.filter(x=>x.value===this.value);},closest:s=>s==='.stmb-sloth-recall-control'?control:null,
        matches:s=>s==='[data-stmb-nexus-recall-kind]'?field.isNexus===true:s==='#stmb-nexus-older-scene-mode, #stmb-sloth-memory-recall'&&id==='stmb-sloth-memory-recall'};
    return {select,label,icon,trigger,choices,options};
}
function handler(settings,body,popupElement){
    let saved=null,calls=0;
    const fn=runInNewContext('(async(e)=>{'+body+'})',{settings,popupElement,getNexusRecallModes,getSlothInsertionPositions,syncSlothRecallPicker:sync,saveSettings:async()=>{calls++;saved=JSON.parse(JSON.stringify(settings.moduleSettings));}});
    return {run:select=>fn({target:select}),saved:()=>saved,calls:()=>calls};
}
test('changing Nexus injection updates visible localized label, icon, selected state and saved choice',async()=>{
    const settings={moduleSettings:{nexusRecallModes:{core:'constant',continuity:'constant',lt:'vector',npc:'vector'}}};
    const f=field(settings,'stmb-nexus-recall-core');
    const h=handler(settings,slice("    if (e.target.matches('[data-stmb-nexus-recall-kind]'))", "    if(e.target.matches('#stmb-sloth-auto-rollback'))"));
    for(const mode of ['keyword','vector','disabled','constant']){
        f.select.value=mode;
        await h.run(f.select);
        const o=f.options.find(x=>x.value===mode);
        assert.equal(f.trigger.dataset.mode,mode);
        assert.equal(f.label.textContent,o.textContent);
        assert.equal(f.label.dataset.i18n,o.dataset.i18n);
        assert.equal(f.trigger.title,o.textContent);
        assert.equal(f.trigger.dataset.i18n,'[title]'+o.dataset.i18n);
        assert.equal(f.icon.className,o.dataset.recallIcon);
        assert.deepEqual(f.choices.filter(x=>x.pressed==='true').map(x=>x.dataset.stmbRecallChoice),[mode]);
        assert.equal(h.saved().nexusRecallModes.core,mode);
        assert.equal(h.saved().nexusRecallModes.continuity,'constant');
        const reopened=field({moduleSettings:h.saved()},'stmb-nexus-recall-core');
        assert.equal(reopened.label.textContent,o.textContent);
    }
    assert.equal(h.calls(),allModes.length);
});
test('older Scenes mode updates both panels and persists even if the optional label is absent',async()=>{
    const settings={moduleSettings:{nexusOlderSceneMode:'vector'}};
    const f=field(settings,'stmb-sloth-memory-recall',true);
    const original={value:'vector'};
    const popupElement={querySelector:s=>s==='#stmb-nexus-older-scene-mode'?original:s==='#stmb-sloth-memory-recall'?f.select:null};
    const h=handler(settings,slice('    if (e.target.matches("#stmb-nexus-older-scene-mode, #stmb-sloth-memory-recall"))','    if (e.target.matches("#stmb-show-memory-previews"))'),popupElement);
    f.select.value='keyword';
    await h.run(f.select);
    assert.equal(original.value,'keyword');
    assert.equal(f.trigger.dataset.mode,'keyword');
    assert.equal(f.trigger.title,'키워드');
    assert.equal(h.saved().nexusOlderSceneMode,'keyword');
    assert.equal(h.calls(),1);
    assert.equal(field({moduleSettings:h.saved()},'stmb-sloth-memory-recall').label.textContent,'키워드');
});

test('Sloth position selects are independent, default Before, persist After and restore on reopening',async()=>{
 const settings={moduleSettings:{},profiles:[{position:1}]};
 const render=()=>template({slothModeActive:true,slothCharacterAvailable:true,slothLinkedBooksAvailable:true,slothRoleActive:true,slothRecallSections:buildSections(settings.moduleSettings)});
 const getSelected=(html,role)=>{
  const select=html.match(new RegExp('<select[^>]*id="stmb-sloth-position-'+role+'"[^>]*>([\\s\\S]*?)</select>'));
  assert.ok(select,'rendered '+role+' select');
  return select[1].match(/<option value="([01])" selected>/)?.[1];
 };
 assert.equal(getSelected(render(),'nexus'),'0');assert.equal(getSelected(render(),'memory'),'0');
 const h=handler(settings,slice("    if (e.target.matches('[data-stmb-sloth-insertion-position]'))","    if (e.target.matches('[data-stmb-nexus-recall-kind]'))"));
 const select={value:'1',dataset:{stmbSlothInsertionPosition:'memory'},matches:s=>s==='[data-stmb-sloth-insertion-position]'};
 await h.run(select);
 assert.deepEqual(h.saved().slothInsertionPositions,{nexus:0,memory:1});
 assert.equal(getSelected(render(),'nexus'),'0');assert.equal(getSelected(render(),'memory'),'1');
 select.dataset.stmbSlothInsertionPosition='nexus';await h.run(select);
 assert.deepEqual(h.saved().slothInsertionPositions,{nexus:1,memory:1});
 select.value='7';await h.run(select);
 assert.equal(h.calls(),2);
 assert.equal(settings.profiles[0].position,1);
 assert.deepEqual(getSlothInsertionPositions({slothInsertionPositions:{nexus:7,memory:'1'}}),{nexus:0,memory:1});
});
