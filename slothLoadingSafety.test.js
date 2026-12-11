import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {SLOTH_NPC_RECORDS_ID,canBindSlothNpcBook,isSlothNpcBoundBook,getSlothNpcBookOptionsGuard} from './slothNpcRecords.js';

const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const clone=value=>JSON.parse(JSON.stringify(value));
const slice=(source,start,end)=>{
    const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
    assert.ok(a>=0&&b>a,start+' -> '+end);
    return source.slice(a,b);
};
const quiet={warn(){},log(){},error(){}};
function scenes(){
    let metadata={},saves=0;
    const source=read('sceneManager.js');
    const code=[
        slice(source,'export function getSceneMarkers()','// Helper to get highest memory processed'),
        slice(source,'export function setSceneRange(','/**\n * Update visual states of all'),
        slice(source,'export function updateSceneStateCache()','import { slothToastr'),
    ].join('\n').replace(/^export /gm,'');
    const api=vm.runInNewContext(code+'\n({getSceneMarkers,getCurrentSceneState,updateSceneStateCache,setSceneRange,clearScene})',{
        getContext:()=>({chatMetadata:metadata}),saveMetadataDebounced:()=>{saves++;},
        updateAffectedButtonStates(){},updateAllButtonStates(){},
    });
    return {api,switchTo:next=>{metadata=next;},meta:()=>metadata,saves:()=>saves};
}
test('scene: chat switches preserve the saved range and empty new chat, including early reads',()=>{
    const h=scenes(),a={},b={STMemoryBooks:{sceneStart:20,sceneEnd:29}},c={};
    h.switchTo(a);h.api.setSceneRange(2,8);
    h.switchTo(b);assert.deepEqual(clone(h.api.getSceneMarkers()),{sceneStart:20,sceneEnd:29});
    assert.deepEqual(clone(h.api.updateSceneStateCache()),{start:20,end:29});
    h.switchTo(c);assert.deepEqual(clone(h.api.getCurrentSceneState()),{start:null,end:null});
    h.switchTo(a);assert.deepEqual(clone(h.api.getCurrentSceneState()),{start:2,end:8});
    assert.equal(h.saves(),1);
});
test('scene: live metadata replacement, external edits, zero index and clear never revive stale markers',()=>{
    const h=scenes(),a={STMemoryBooks:{sceneStart:0,sceneEnd:5}};
    h.switchTo(a);assert.equal(h.api.getSceneMarkers().sceneStart,0);
    a.STMemoryBooks={sceneStart:7,sceneEnd:11};
    assert.deepEqual(clone(h.api.getCurrentSceneState()),{start:7,end:11});
    a.STMemoryBooks.sceneStart=null;assert.equal(h.api.getSceneMarkers().sceneStart,null);
    h.api.clearScene();assert.deepEqual(clone(h.api.getCurrentSceneState()),{start:null,end:null});
    assert.equal(h.saves(),1);
});
test('scene: missing host metadata returns empty state without inventing a range',()=>{
    const h=scenes();h.api.setSceneRange(1,3);
    h.switchTo(null);
    assert.deepEqual(clone(h.api.getCurrentSceneState()),{start:null,end:null});
});

test('NPC options: per-render guard matches the existing live validation, including own and foreign bindings',()=>{
    const ref={type:'character',avatarUrl:'A.png',fileName:'chat'};
    const id=SLOTH_NPC_RECORDS_ID;
    const settings={nexusCharacterRoles:{a:{nexus:'Nexus',memory:'Memory'},b:{nexus:'Other'}},
        nexusChatRoleOverrides:{child:{nexus:'Child',memory:'Child memory'}},nexusChatScopedWorlds:{a:['Scoped']},
        moduleSettings:{
            slothSideBooks:{[JSON.stringify(['A.png',id])]:'Own NPC',[JSON.stringify(['B.png',id])]:'Other NPC',[JSON.stringify(['A.png','diary'])]:'Diary',bad:'Bad'},
            slothSideChatBooks:{[JSON.stringify(['A.png','chat',id])]:'Chat NPC',[JSON.stringify(['A.png','other',id])]:'Foreign NPC'},
        }};
    const candidates=['','New','Nexus','Memory','Other','Child','Child memory','Scoped','Own NPC','Other NPC','Diary','Bad','Chat NPC','Foreign NPC'];
    for(const scope of [false,true])for(const current of [ref,{...ref,fileName:'other'},{...ref,avatarUrl:'B.png'},{type:'group'},null]){
        const guard=getSlothNpcBookOptionsGuard(settings,current,scope);
        for(const name of candidates){
            assert.equal(guard.canBind(name),canBindSlothNpcBook(settings,current,name,scope),JSON.stringify([current,scope,name]));
            assert.equal(guard.isNpcBook(name),isSlothNpcBoundBook(settings,name),name);
        }
    }
});
test('NPC options: a new explicit render sees changed bindings without any listener or persistent cache',()=>{
    const settings={nexusCharacterRoles:{a:{nexus:'Nexus'}},moduleSettings:{}};
    const ref={type:'character',avatarUrl:'a',fileName:'one'};
    const before=getSlothNpcBookOptionsGuard(settings,ref,false);
    assert.equal(before.canBind('Fresh'),true);
    settings.nexusCharacterRoles.a.memory='Fresh';
    assert.equal(getSlothNpcBookOptionsGuard(settings,ref,false).canBind('Fresh'),false);
    assert.equal(before.canBind('Fresh'),true);
});

function autocomplete(load){
    const manager=read('sidePromptsManager.js');
    const helper=vm.runInNewContext(slice(manager,'function resolveSetItemRuntimeMacros(','/**\n * Resolve a set to runnable side prompt items.').replace(/^export /gm,'')+'\ncollectSetRuntimeMacrosFromDocument',{
        applySidePromptMacros:(value,macros)=>value.replace(/\{\{\w+\}\}/g,token=>macros[token]??token),
        collectTemplateRuntimeMacros:(tpl,macros={})=>(tpl.prompt.match(/\{\{\w+\}\}/g)||[]).filter(token=>!Object.hasOwn(macros,token)),
    });
    const index=read('index.js');
    const env={loadSidePrompts:load,collectSetRuntimeMacrosFromDocument:helper,
        collectTemplateRuntimeMacros:tpl=>tpl.prompt.match(/\{\{\w+\}\}/g)||[],
        translate:s=>s,console:quiet,window:{addEventListener(){}}};
    return vm.runInNewContext(slice(index,'let sidePromptNameCache = [];','function findCachedSidePromptByName')+
        '\n({refreshSidePromptCache,read:()=>[sidePromptNameCache,sidePromptSetNameCache]})',env);
}
test('autocomplete: twenty sets and all templates use exactly one library snapshot with stable ordering and resolved macros',async()=>{
    let loads=0;
    const data={prompts:{
        p:{name:'Older',updatedAt:'2026-01-01',prompt:'{{arg}} {{other}}',triggers:{commands:['sideprompt']}},
        q:{name:'Newer',updatedAt:'2026-02-01',prompt:'{{next}}',triggers:{}},
    },sets:Object.fromEntries(Array.from({length:20},(_,i)=>['s'+i,{name:'Set '+i,updatedAt:'2026-01-'+String(i+1).padStart(2,'0'),items:[{promptKey:'p',runtimeMacros:{'{{arg}}':'set value'}},{promptKey:'missing'}]}]))};
    const api=autocomplete(async()=>{loads++;return structuredClone(data);});
    await api.refreshSidePromptCache();
    const [templates,sets]=clone(api.read());
    assert.equal(loads,1);assert.equal(sets.length,20);
    assert.deepEqual(templates.map(x=>[x.name,x.manualEnabled]),[['Newer',false],['Older',true]]);
    assert.equal(sets[0].name,'Set 19');assert.deepEqual(sets[0].runtimeMacros,['{{other}}']);
    assert.ok(sets.every(set=>set.runtimeMacros.length===1));
});
test('autocomplete: delayed older snapshot cannot overwrite the newer library update',async()=>{
    const pending=[],api=autocomplete(()=>new Promise(resolve=>pending.push(resolve)));
    const first=api.refreshSidePromptCache(),second=api.refreshSidePromptCache();
    pending[1]({prompts:{p:{name:'New',prompt:'{{new}}'}},sets:{}});await second;
    pending[0]({prompts:{p:{name:'Old',prompt:'{{old}}'}},sets:{}});await first;
    assert.equal(api.read()[0][0].name,'New');
});
test('autocomplete: only one startup refresh call; existing update event remains',()=>{
    const source=read('index.js');
    assert.equal((source.match(/(?<!function )refreshSidePromptCache\(\)/g)||[]).length,1);
    assert.match(source,/addEventListener\("stmb-sideprompts-updated", refreshSidePromptCache\)/);
    assert.match(source,/await sidePromptCacheReady;/);
});

class Node {
    constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.dataset={};this.handlers={};this.parentElement=null;this.textContent='';}
    append(...nodes){for(const node of nodes){node.remove();this.children.push(node);node.parentElement=this;}}
    replaceChildren(...nodes){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...nodes);}
    remove(){if(this.parentElement){const p=this.parentElement;p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}}
    querySelectorAll(){return this.children.filter(child=>Object.hasOwn(child.dataset,'lorebookName')&&Object.hasOwn(child.dataset,'entryUid'));}
    querySelector(){return this.querySelectorAll()[0]||null;}
    addEventListener(type,fn){assert.ok(!this.handlers[type]);this.handlers[type]=fn;}
    click(){this.handlers.click?.();}
}
function contextRows(){
    const doc={createElement:tag=>new Node(doc,tag)},list=doc.createElement('div');
    let requests=0,resolve,initializations=0,refreshes=0,initialized=false;
    const source=read('contextSettingsPopup.js');
    const api=vm.runInNewContext(slice(source,'function readEntriesFromList(list)','function populateLorebookSelect(select)')+
        '\n({renderEntryRows,appendEntryRow,readEntriesFromList,setupSortableList})',{
        translate:s=>s,console:quiet,
        normalizeAdditionalContextEntries:refs=>structuredClone(refs),
        resolveContextEntryRows:()=>{requests++;return new Promise(r=>{resolve=r;});},
        getSortableDelay:()=>0,window:{jQuery:()=>({
            data:()=>initialized,
            sortable:arg=>{if(arg==='refresh')refreshes++;else{assert.equal(typeof arg,'object');initializations++;initialized=true;}},
        })},
    });
    return {api,list,resolve:rows=>resolve(rows),requests:()=>requests,sorts:()=>[initializations,refreshes]};
}
const entry=(name,uid)=>({lorebookName:name,uid});
test('context rows: immediate ordered references survive rapid adds, deletion, reordering and delayed titles',async()=>{
    const h=contextRows(),a=entry('A','1'),b=entry('B','2'),c=entry('C','3'),d=entry('D','4');
    const pending=h.api.renderEntryRows(h.list,[a,b]);
    assert.deepEqual(clone(h.api.readEntriesFromList(h.list)),[a,b]);
    const first=h.list.children[0],second=h.list.children[1];
    h.api.appendEntryRow(h.list,c,'C title');h.api.setupSortableList(h.list);
    h.api.appendEntryRow(h.list,d,'D title');h.api.setupSortableList(h.list);
    first.children.at(-1).click();
    h.list.append(second);
    assert.deepEqual(clone(h.api.readEntriesFromList(h.list)),[c,d,b]);
    h.resolve([{...a,title:'Late A'},{...b,title:'Late B',staleReason:'missing'}]);await pending;
    assert.deepEqual(clone(h.api.readEntriesFromList(h.list)),[c,d,b]);
    assert.equal(h.list.children[2],second);assert.equal(second.children[1].textContent,'B - Late B');
    assert.equal(second.children[2].hidden,false);
    assert.equal(h.list.children[0].children[1].textContent,'C - C title');
    assert.equal(h.requests(),1);assert.deepEqual(h.sorts(),[1,3]);
});
test('context rows: deleting the last row and readding the same reference cannot revive old data',async()=>{
    const h=contextRows(),a=entry('A','1');
    const pending=h.api.renderEntryRows(h.list,[a]);
    h.list.children[0].children.at(-1).click();
    assert.deepEqual(clone(h.api.readEntriesFromList(h.list)),[]);
    h.api.appendEntryRow(h.list,a,'New title');
    h.resolve([{...a,title:'Old title',staleReason:'old'}]);await pending;
    assert.deepEqual(clone(h.api.readEntriesFromList(h.list)),[a]);
    assert.equal(h.list.children[0].children[1].textContent,'A - New title');
    assert.equal(h.list.children[0].children[2].hidden,true);assert.equal(h.requests(),1);
});

function popupRefresh({original=false,changeChat=false}={}){
    let builds=0,key='A';
    const popup={stmbSlothChatKey:'A',dlg:{hasAttribute:name=>name==='open',dataset:{}},content:{querySelector:()=>({dataset:{stmbWorkspaceTab:original?'original':'sloth'}})}};
    const buildSlothTemplateData=()=>{builds++;return {slothRoleActive:true};};
    const buildSettingsTemplateData=async()=>{const data=buildSlothTemplateData();if(changeChat)key='B';return {...data,showOriginalSettings:true};};
    const source=read('index.js');
    const code=slice(source,'async function refreshPopupContent(','    const newHtml = DOMPurify.sanitize(settingsTemplate(templateData));')+
        '\nreturn {templateData,slothData};}catch(error){throw error;}}\nrefreshPopupContent';
    const fn=vm.runInNewContext(code,{currentPopupInstance:popup,initializeSettings:()=>({}),getStmbChatKey:()=>key,buildSlothTemplateData,buildSettingsTemplateData});
    return {fn,builds:()=>builds};
}
test('settings refresh: original and Sloth paths each compute role data exactly once',async()=>{
    for(const original of [false,true]){
        const h=popupRefresh({original});
        const result=await h.fn();
        assert.equal(h.builds(),1);assert.equal(result.templateData,result.slothData);
        assert.equal(!!result.templateData.showOriginalSettings,original);
    }
});
test('settings refresh: data from a previous chat is discarded after an awaited Original load',async()=>{
    const h=popupRefresh({original:true,changeChat:true});
    assert.equal(await h.fn(),undefined);assert.equal(h.builds(),1);
});

test('legacy context prompt does not read settings in Sloth; Original still runs and stale requests do not open prompts',async()=>{
    let mode='sloth', key='a', reads=0, prompts=0, resolve;
    const source=read('index.js');
    const api=vm.runInNewContext(slice(source,'let lastContextPromptChatKey = null;','function clearLegacySlothResponseForCurrentChat()')+
        '\nmaybePromptContextSettingForChatOpen',{
        isOriginalMemoryBooksChat:()=>mode==='original',getStmbChatKeySafe:()=>key,
        hasValidChatContextSettingSelection:()=>{reads++;return new Promise(r=>{resolve=r;});},
        initializeSettings:()=>({profiles:[{}]}),getChatProfileIndex:()=>0,
        maybePromptForMigratedContextSetting:async()=>{prompts++;},console:quiet,
    });
    await api();assert.equal(reads,0);assert.equal(prompts,0);
    mode='original';const stale=api();assert.equal(reads,1);
    mode='sloth';resolve(false);await stale;assert.equal(prompts,0);
    mode='original';const active=api();resolve(false);await active;
    assert.equal(reads,2);assert.equal(prompts,1);
    await api();assert.equal(reads,2);
    key='b';const next=api();key='c';resolve(false);await next;
    assert.equal(reads,3);assert.equal(prompts,1);
});
