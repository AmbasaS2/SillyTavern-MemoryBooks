import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {planSlothNpcAuxBooks,getCharacterAuxBooks} from './nexusAuxLinks.js';
const avatar='A.png',registry='slothSideBooks',binding=JSON.stringify([avatar,'sloth-npc-records']);
const branch=JSON.stringify([avatar,'AU','sloth-npc-records']);
const settings=()=>({moduleSettings:{slothSideBooks:{[binding]:'NPC'},slothAutoLinkCharacterBooks:true},nexusCharacterRoles:{[avatar]:{nexus:'Nexus',memory:'Memory'}}});
const plan=(s,name='',overrides={})=>planSlothNpcAuxBooks({current:['World','NPC','Nexus','Memory'],settings:s,avatar,registry,binding,name,...overrides});
test('only the explicitly removed NPC destination is detached; replacement links the new one',()=>{
    const s=settings(),snapshot=structuredClone(s);
    assert.deepEqual(plan(s),['World','Nexus','Memory']);
    assert.deepEqual(plan(s,'NPC2'),['World','Nexus','Memory','NPC2']);
    assert.deepEqual(plan(s,'NPC'),['World','NPC','Nexus','Memory']);
    assert.deepEqual(s,snapshot);
    assert.deepEqual(plan(s,'NPC2',{current:['World','NPC2','NPC']}),['World','NPC2']);
    assert.deepEqual(plan(s,'NPC2',{current:['World'],primary:'NPC2'}),['World']);
});
test('other NPC chat and ordinary side prompt references preserve the former native link',()=>{
    const s=settings();s.moduleSettings.slothSideChatBooks={[branch]:'NPC'};
    assert.deepEqual(plan(s),['World','NPC','Nexus','Memory']);
    delete s.moduleSettings.slothSideChatBooks;
    s.moduleSettings.slothSideBooks[JSON.stringify([avatar,'diary'])]='NPC';
    assert.deepEqual(plan(s,'NPC2'),['World','NPC','Nexus','Memory','NPC2']);
    const b=settings();b.moduleSettings.slothSideChatBooks={[branch]:'NPC'};
    assert.deepEqual(plan(b,'',{registry:'slothSideChatBooks',binding:branch}),['World','NPC','Nexus','Memory']);
    delete b.moduleSettings.slothSideBooks[binding];
    assert.deepEqual(plan(b,'',{registry:'slothSideChatBooks',binding:branch}),['World','Nexus','Memory']);
});
test('Nexus/Memory roles and malformed possible references are protected without touching unrelated characters',()=>{
    const s=settings();s.nexusChatRoleOverrides={'character:A.png:AU':{version:1,avatar,nexus:'Nexus2',memory:'NPC'}};
    assert.deepEqual(plan(s),['World','NPC','Nexus','Memory']);
    delete s.nexusChatRoleOverrides;
    s.moduleSettings.slothSideChatBooks={'invalid legacy key':'NPC'};
    assert.deepEqual(plan(s),['World','NPC','Nexus','Memory']);
    s.moduleSettings.slothSideChatBooks={[JSON.stringify(['B.png','AU','sloth-npc-records'])]:'NPC'};
    assert.deepEqual(plan(s),['World','Nexus','Memory']);
});
test('disabling auto-link leaves existing native list unchanged and legacy sentinel is never detached',()=>{
    const s=settings();s.moduleSettings.slothAutoLinkCharacterBooks=false;
    assert.deepEqual(plan(s,'NPC2'),['World','NPC','Nexus','Memory']);
    assert.deepEqual(plan(s),['World','NPC','Nexus','Memory']);
    s.moduleSettings.slothAutoLinkCharacterBooks=true;s.moduleSettings.slothSideBooks[binding]=':little-things:';
    assert.deepEqual(plan(s,'',{current:['World',':little-things:']}),['World',':little-things:']);
});
const source=fs.readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
function fixture({off=false,stale=false,fail=false,primary='',shared=false}={}){
    const s=settings();s.moduleSettings.slothAutoLinkCharacterBooks=!off;
    if(shared)s.moduleSettings.slothSideChatBooks={[branch]:'NPC'};
    const world={charLore:[{name:'A',extraBooks:['World','NPC','Nexus','Memory']},{name:'B',extraBooks:['NPC']}]};
    let disk={world:structuredClone(world),extensions:structuredClone(s)};
    if(stale)disk.world.charLore[0].extraBooks.push('External');
    const calls=[];
    const ctx={console,menu_type:'character',event_types:{WORLDINFO_SETTINGS_UPDATED:'world'},eventSource:{emit:async()=>calls.push('event')},
        getActiveNexusRoleContext:()=>({character:{avatar,data:{extensions:{world:primary}}}}),getCharaFilename:()=> 'A',
        worldInfoHost:{world_info:world,charSetAuxWorlds:(file,names)=>{calls.push(['link',file,[...names]]);world.charLore[0].extraBooks=[...names];}},
        getCharacterAuxBooks,planSlothNpcAuxBooks,stringify:JSON.stringify,t:x=>x,
        saveSettings:async()=>{calls.push('save');if(fail)throw Error('save failed');disk={world:structuredClone(world),extensions:structuredClone(s)};},
        readNexusSetupSettings:async()=>{calls.push('readback');return structuredClone(disk);},
    };
    const start=source.indexOf('async function persistSlothNpcBinding(');
    vm.runInNewContext(source.slice(start,source.indexOf('/** Bind an existing dedicated book',start)),ctx);
    return {s,world,calls,run:name=>ctx.persistSlothNpcBinding({ref:{avatarUrl:avatar},settings:s,registry,binding,name,stored:structuredClone(disk),verifyOrigin:()=>{},conflict:()=>Error('conflict')})};
}
test('actual binding helper saves the binding and native list together with one native mutation',async()=>{
    const f=fixture();await f.run('NPC2');
    assert.equal(f.s.moduleSettings.slothSideBooks[binding],'NPC2');
    assert.deepEqual(f.world.charLore[0].extraBooks,['World','Nexus','Memory','NPC2']);
    assert.deepEqual(f.world.charLore[1].extraBooks,['NPC']);
    assert.deepEqual(f.calls,[['link','A',['World','Nexus','Memory','NPC2']],'save','readback','event']);
});
test('actual binding helper clears without touching unrelated native links, respects off and shared cases',async()=>{
    const f=fixture();await f.run('');assert.deepEqual(f.world.charLore[0].extraBooks,['World','Nexus','Memory']);
    assert.equal(f.s.moduleSettings.slothSideBooks[binding],'');
    for(const opts of [{off:true},{shared:true}]){const g=fixture(opts);await g.run('');assert.deepEqual(g.world.charLore[0].extraBooks,['World','NPC','Nexus','Memory']);assert.deepEqual(g.calls,['save','readback']);}
    const h=fixture({off:true});await assert.rejects(h.run('NPC2'),/conflict/);assert.equal(h.calls.length,0);
});
test('changed native list rejects before any mutation; uncertain save never replays native writes',async()=>{
    const f=fixture({stale:true});await assert.rejects(f.run(''),/conflict/);assert.equal(f.calls.length,0);
    const g=fixture({fail:true});await assert.rejects(g.run(''),e=>e.partialRecovery===true);
    assert.deepEqual(g.calls,[['link','A',['World','Nexus','Memory']],'save']);
});
test('both NPC selection and Workshop use the helper; other Side Prompt link path stays separate',()=>{
    const bind=source.slice(source.indexOf('export async function bindExistingSlothNpcBook'),source.indexOf('export async function migrateSlothNpcBook'));
    const workshop=source.slice(source.indexOf('export async function migrateSlothNpcBook'),source.indexOf('async function showSlothSideForm'));
    assert.match(bind,/await persistSlothNpcBinding\(/);assert.match(workshop,/await persistSlothNpcBinding\(/);
    assert.match(workshop,/commitInitialNexusBooks\(\[\{name,staged\}\]/);
    assert.match(source,/async function ensureSlothSideBookLink\(/);
    assert.doesNotMatch(bind,/deleteWorldInfo|deleteLorebook/);
    for(const lang of ['de-de','es-es','fr-fr','id-id','ja-jp','ko-kr','ms-my','pt-br','ru-ru','zh-cn','zh-tw']){
        const j=JSON.parse(fs.readFileSync(new URL('./locales/'+lang+'.json',import.meta.url),'utf8'));
        for(const key of ['SlothAutoLinkCharacterBooksHelp','SlothNpcUnbindHelp','SlothNpcAdoptPartial'])assert.ok(j['STMemoryBooks_'+key],lang+': '+key);
    }
});
