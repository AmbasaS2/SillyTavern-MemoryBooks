import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createSettingsDocumentStore} from './settingsDocumentStore.js';
import * as constants from './constants.js';
import * as consolidation from './consolidationPromptPolicy.js';

const readSource=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
const silent={log(){},warn(){},error(){}};
const t=text=>text;
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const refs=vm.runInNewContext(readSource('utils.js').split('export function normalizeAdditionalContextEntries(refs) {')[1].split('export function generateProfileKey')[0].replace(/^/,'(function normalizeAdditionalContextEntries(refs) {').trim()+')');
const builtin=()=>({summary:'Built in summary'});
const arcBuiltin=()=>({arc_default:'Built in arc'});
const contextDoc=()=>({version:1,settings:{
    a:{key:'a',name:'A',entries:[{lorebookName:'Book A',uid:'1'}],createdAt:'2026-01-01',updatedAt:'2026-01-01'},
    b:{key:'b',name:'B',entries:[{lorebookName:'Book B',uid:'1'}],createdAt:'2026-01-01',updatedAt:'2026-01-01'}},
    migration:{additionalContextByProfileKey:{}}});
const promptDoc=()=>({version:1,overrides:{a:{displayName:'A',prompt:'A original'},b:{displayName:'B',prompt:'B original'}}});
const arcDoc=()=>({...promptDoc(),defaultPresetKey:'a'});
const fixtures=[
    {label:'summary',path:'summaryPromptManager.js',name:constants.FILE_NAMES.PROMPTS_FILE,doc:promptDoc,list:'listPresets',remove:'removePreset',upsert:'upsertPreset',field:'overrides'},
    {label:'consolidation',path:'arcAnalysisPromptManager.js',name:constants.FILE_NAMES.ARC_PROMPTS_FILE,doc:arcDoc,list:'listPresets',remove:'removePreset',upsert:'upsertPreset',field:'overrides'},
    {label:'context',path:'contextSettingsManager.js',name:constants.FILE_NAMES.CONTEXT_SETTINGS_FILE,doc:contextDoc,list:'listContextSettings',remove:'removeContextSetting',upsert:'upsertContextSetting',field:'settings'},
];
const response=(status,body='')=>({status,ok:status>=200&&status<300,statusText:String(status),text:async()=>body});
function harness(fixture,initial=JSON.stringify(fixture.doc())){
    const files=new Map(initial===null?[]:[[fixture.name,initial]]),calls=[];
    let getError=null,postError=null,afterWrite=null;
    const fetch=async(url,opts)=>{
        if(opts.method==='GET'){
            const name=url.split('/').at(-1);calls.push(['GET',name,opts.cache]);
            if(getError!==null){const error=getError;getError=null;if(error instanceof Error)throw error;return response(error);}
            return files.has(name)?response(200,files.get(name)):response(404);
        }
        const {name,data}=JSON.parse(opts.body);calls.push(['POST',name]);
        if(postError!==null){const error=postError;postError=null;if(error instanceof Error)throw error;return response(error);}
        files.set(name,Buffer.from(data,'base64').toString('utf8'));
        if(afterWrite){const action=afterWrite;afterWrite=null;await action(name,files);}
        return response(200);
    };
    const source=readSource(fixture.path).replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s*\{[\s\S]*?\};\n/gm,'');
    const exports=[...source.matchAll(/^export\s+(?:async\s+)?(?:function|const)\s+(\w+)/gm)].map(match=>match[1]);
    const api=vm.runInNewContext(source.replace(/^export\s+/gm,'')+'\n({'+exports.join(',')+'})',{
        ...constants,...consolidation,console:silent,fetch,translate:t,getRequestHeaders:()=>({}),
        getBuiltInPresetPrompts:builtin,getDefaultPrompt:()=>builtin().summary,
        getBuiltInArcPrompts:arcBuiltin,getDefaultArcPrompt:()=>arcBuiltin().arc_default,
        normalizeAdditionalContextEntries:refs,loadWorldInfo:async()=>({entries:{}}),world_names:[],
        getLorebookEntryDisplayName:()=>'',getLorebookEntryByUid:()=>null,
        btoa,unescape,encodeURIComponent,structuredClone,window:{dispatchEvent(){}},CustomEvent:class{},
        createSettingsDocumentStore:options=>createSettingsDocumentStore({...options,request:fetch,withLock:task=>task()}),
    });
    return {api,files,calls,fixture,
        failRead:value=>{getError=value;},failWrite:value=>{postError=value;},afterWrite:fn=>{afterWrite=fn;},
        disk:()=>JSON.parse(files.get(fixture.name)),
        writes:()=>calls.filter(([method])=>method==='POST').length,
        list:()=>api[fixture.list](),remove:key=>api[fixture.remove](key),
        edit:(key,value)=>fixture.label==='context'?api[fixture.upsert]({key,name:value}):api[fixture.upsert](key,value,key.toUpperCase()),
    };
}
for(const f of fixtures){
    test(f.label+': transient HTTP error and network failure do not initialize over an existing file',async()=>{
        for(const error of [500,403,new Error('temporary network failure')]){
            const h=harness(f),before=h.files.get(f.name);
            h.failRead(error);
            await assert.rejects(h.list());
            assert.equal(h.writes(),0);assert.equal(h.files.get(f.name),before);
            assert.ok((await h.list()).some(x=>x.key==='a'));
            assert.equal(h.writes(),0);
        }
    });
    test(f.label+': malformed JSON or invalid schema is never replaced during ordinary reads',async()=>{
        for(const raw of ['{broken', 'null', '[]', '{}', JSON.stringify({version:1,[f.field]:[]})]){
            const h=harness(f,raw);
            await assert.rejects(h.list());
            assert.equal(h.writes(),0);assert.equal(h.files.get(f.name),raw);
        }
    });
    test(f.label+': 404 creates defaults once under parallel initialization; cached reads do not fetch',async()=>{
        const h=harness(f,null);
        await Promise.all([h.list(),h.list(),h.list()]);
        assert.equal(h.writes(),1);
        const count=h.calls.length;
        await h.list();await h.list();
        assert.equal(h.calls.length,count);
        assert.ok(h.calls.filter(([method])=>method==='GET').every(call=>call[2]==='no-store'));
    });
    test(f.label+': failed deletion cannot leak into a later successful deletion',async()=>{
        const h=harness(f);
        await h.list();h.failWrite(500);
        await assert.rejects(h.remove('a'));
        assert.deepEqual(Object.keys(h.disk()[f.field]),['a','b']);
        await h.remove('b');
        assert.deepEqual(Object.keys(h.disk()[f.field]),['a']);
        assert.ok((await h.list()).some(x=>x.key==='a'));
    });
    test(f.label+': failed edit is discarded, and a later independent save preserves the original',async()=>{
        const h=harness(f),old=h.disk()[f.field].a;
        await h.list();h.failWrite(new Error('lost connection'));
        await assert.rejects(h.edit('a','uncommitted edit'));
        await h.edit('b','approved edit');
        assert.deepEqual(h.disk()[f.field].a,old);
        assert.equal(h.disk()[f.field].b[f.label==='context'?'name':'prompt'],'approved edit');
    });
    test(f.label+': same-page stale save cannot overwrite another completed edit',async()=>{
        const h=harness(f);
        await h.list();
        const [a,b]=await Promise.allSettled([h.edit('a','first'),h.edit('b','second')]);
        assert.equal(a.status,'fulfilled');assert.equal(b.status,'rejected');assert.equal(h.writes(),1);
        await h.edit('b','second');
        assert.equal(h.disk()[f.field].a[f.label==='context'?'name':'prompt'],'first');
        assert.equal(h.disk()[f.field].b[f.label==='context'?'name':'prompt'],'second');
    });
    test(f.label+': a write that persisted but lost its acknowledgement is not repeated or rolled back',async()=>{
        const h=harness(f);
        await h.list();h.afterWrite(()=>{throw new Error('connection closed after upload');});
        await assert.rejects(h.edit('a','actually stored'));
        assert.equal(h.writes(),1);
        await h.edit('b','second');
        assert.equal(h.writes(),2);
        assert.equal(h.disk()[f.field].a[f.label==='context'?'name':'prompt'],'actually stored');
    });
    test(f.label+': a mismatched readback preserves a newer external document',async()=>{
        const h=harness(f);
        await h.list();
        const external=f.doc();external[f.field].a[f.label==='context'?'name':'prompt']='external';
        h.afterWrite((name,files)=>files.set(name,JSON.stringify(external)));
        await assert.rejects(h.edit('a','unverified'),/could not be verified/);
        assert.deepEqual(h.disk(),external);assert.equal(h.writes(),1);
        await h.edit('b','next');
        assert.deepEqual(h.disk()[f.field].a,external[f.field].a);
    });
}
for(const f of fixtures.slice(0,2)){
    test(f.label+': explicit import can restore a valid backup over a malformed document',async()=>{
        const h=harness(f,'{broken');
        await assert.rejects(h.list());
        await h.api.importFromJSON(JSON.stringify(f.doc()));
        assert.equal(h.writes(),1);
        assert.equal(h.disk().overrides.a.prompt,'A original');
    });
}
test('consolidation: requested backup failure blocks the destructive reset',async()=>{
    const h=harness(fixtures[1]),before=h.files.get(h.fixture.name);
    h.failWrite(500);
    await assert.rejects(h.api.rebuildFromBuiltIns({backup:true}),/Backup failed/);
    assert.equal(h.files.get(h.fixture.name),before);
    assert.equal(h.calls.filter(([method,name])=>method==='POST'&&name===h.fixture.name).length,0);
});
test('consolidation: explicit reset retains its backup and publishes only the built-ins',async()=>{
    const h=harness(fixtures[1]);
    const result=await h.api.rebuildFromBuiltIns({backup:true});
    assert.ok(result.backupName);
    assert.equal(JSON.parse(h.files.get(result.backupName)).overrides.a.prompt,'A original');
    assert.deepEqual(Object.keys(h.disk().overrides),['arc_default']);
});
test('context: missing optional legacy migration metadata is accepted without writes',async()=>{
    const doc=contextDoc();delete doc.migration;
    const h=harness(fixtures[2],JSON.stringify(doc));
    assert.equal((await h.list()).length,2);assert.equal(h.writes(),0);
    const loaded=await h.api.loadContextSettings();
    assert.deepEqual(clone(loaded.migration),{additionalContextByProfileKey:{}});
});
test('context: invalid nested records are not silently discarded by normalization',async()=>{
    const f=fixtures[2],doc=f.doc();doc.settings.a.entries=[{lorebookName:'Book A'}];
    const h=harness(f,JSON.stringify(doc));
    await assert.rejects(h.list(),/invalid document/);assert.equal(h.writes(),0);
});
test('context: export/import keeps existing records and merges duplicate keys',async()=>{
    const h=harness(fixtures[2]);
    const exported=await h.api.exportContextSettingsJSON();
    await h.api.importContextSettingsJSON(exported);
    assert.equal(Object.keys(h.disk().settings).length,4);
    assert.deepEqual(h.disk().settings.a,contextDoc().settings.a);
});
test('context: migration failure retains legacy profile references; retry saves the correct entries',async()=>{
    const h=harness(fixtures[2]),settings={profiles:[{profileKey:'legacy',name:'Legacy',additionalContextEntries:[{lorebookName:'Legacy Book',uid:'42'}]}]};
    h.failWrite(500);
    await assert.rejects(h.api.migrateProfileAdditionalContext(settings));
    assert.equal(settings.profiles[0].additionalContextEntries.length,1);
    const outcome=await h.api.migrateProfileAdditionalContext(settings);
    assert.equal(outcome.verified,true);assert.equal(outcome.removedLegacy,1);
    assert.equal(settings.profiles[0].additionalContextEntries,undefined);
    const key=h.disk().migration.additionalContextByProfileKey.legacy.contextSettingKey;
    assert.deepEqual(h.disk().settings[key].entries,[{lorebookName:'Legacy Book',uid:'42'}]);
});
function picker(path,name,next){
    const source=readSource(path),start=source.indexOf('const entryPickerRequests = new WeakMap();'),end=source.indexOf('\n'+next,start);
    assert.ok(start>=0&&end>start);
    const pending=[];
    const fn=vm.runInNewContext(source.slice(start,end)+'\n'+name,{
        translate:t,escapeHtml,console:silent,MODULE_NAME:'test',
        getLorebookEntriesForPicker:book=>new Promise((resolve,reject)=>pending.push({book,resolve,reject})),
    });
    return {fn,pending};
}
for(const [path,name,next] of [['contextSettingsPopup.js','populateEntrySelect','async function openEditContextSetting'],['profileManager.js','populateAdditionalContextEntrySelect','function setupAdditionalContextControls']]){
    test(path+': stale success, stale error and blank selection cannot repaint a newer entry picker',async()=>{
        const {fn,pending}=picker(path,name,next),select={disabled:false,innerHTML:''};
        const a=fn(select,'A'),b=fn(select,'B');
        pending[1].resolve([{uid:'2',title:'B entry'}]);await b;
        pending[0].resolve([{uid:'1',title:'A entry'}]);await a;
        assert.match(select.innerHTML,/B entry/);assert.doesNotMatch(select.innerHTML,/A entry/);assert.equal(select.disabled,false);
        const c=fn(select,'C'),d=fn(select,'D');
        pending[3].resolve([{uid:'4',title:'D entry'}]);await d;
        pending[2].reject(new Error('stale failure'));await c;
        assert.match(select.innerHTML,/D entry/);assert.equal(select.disabled,false);
        const e=fn(select,'E');await fn(select,'');
        pending[4].resolve([{uid:'5',title:'E entry'}]);await e;
        assert.equal(select.disabled,true);assert.doesNotMatch(select.innerHTML,/E entry/);
    });
    test(path+': concurrent requests in different dialogs do not cancel each other',async()=>{
        const {fn,pending}=picker(path,name,next),a={},b={};
        const one=fn(a,'A'),two=fn(b,'B');
        pending[1].resolve([{uid:'2',title:'B entry'}]);await two;
        pending[0].resolve([{uid:'1',title:'A entry'}]);await one;
        assert.match(a.innerHTML,/A entry/);assert.match(b.innerHTML,/B entry/);
    });
}
test('profile deletion confirmation treats special characters in a profile name as text',async()=>{
    const source=readSource('profileManager.js');
    const start=source.indexOf('export async function deleteProfile('),end=source.indexOf('\n/**',start);
    let body;
    const fn=vm.runInNewContext(source.slice(start,end).replace(/^export /,'')+'\ndeleteProfile',{
        translate:t,escapeHtml,console:silent,toastr:{error(){},warning(){},success(){}},
        Popup:class {constructor(content){body=content;}async show(){return 0;}},
        POPUP_TYPE:{CONFIRM:1},POPUP_RESULT:{AFFIRMATIVE:1},
    });
    const name='<b>Profile $&</b>';
    const settings={profiles:[{name:'default',isBuiltinCurrentST:true},{name,profileKey:'a'}]};
    await fn(settings,1);
    assert.ok(body.includes('&lt;b&gt;Profile $&amp;&lt;/b&gt;'));assert.ok(!body.includes('<b>'));
    assert.equal(settings.profiles.length,2);
});

test('context: startup migration with no legacy references does not read or create a file',async()=>{
    const h=harness(fixtures[2],null);
    const result=await h.api.migrateProfileAdditionalContext({profiles:[{profileKey:'a'},{profileKey:'b',additionalContextEntries:[]}]});
    assert.deepEqual(clone(result),{migrated:0,removedLegacy:0,verified:true});
    assert.equal(h.calls.length,0);
});
test('context: passive missing lookups reuse confirmed absence; explicit opening initializes once',async()=>{
    const h=harness(fixtures[2],null);
    assert.equal(await h.api.getMigratedContextSettingKeyForProfile({profileKey:'legacy'}),'');
    assert.equal(await h.api.getContextSetting('old'),null);
    assert.equal(await h.api.getMigratedContextSettingKeyForProfile({profileKey:'another'}),'');
    assert.equal(h.calls.length,1);assert.equal(h.writes(),0);
    await h.list();assert.equal(h.writes(),1);
    const key=await h.api.upsertContextSetting({name:'new',entries:[]});
    assert.equal((await h.api.getContextSetting(key)).name,'new');
});
test('context: legacy migration mapping remains readable without initialization',async()=>{
    const doc=contextDoc();doc.migration.additionalContextByProfileKey.legacy={contextSettingKey:'a'};
    const h=harness(fixtures[2],JSON.stringify(doc));
    assert.equal(await h.api.getMigratedContextSettingKeyForProfile({profileKey:'legacy'}),'a');
    assert.equal((await h.api.getContextSetting('a')).name,'A');
    assert.equal(h.calls.length,1);assert.equal(h.writes(),0);
});
test('context: a transient passive read failure is not cached as missing',async()=>{
    const doc=contextDoc();doc.migration.additionalContextByProfileKey.legacy={contextSettingKey:'a'};
    const h=harness(fixtures[2],JSON.stringify(doc));h.failRead(500);
    await assert.rejects(h.api.getMigratedContextSettingKeyForProfile({profileKey:'legacy'}));
    assert.equal(await h.api.getMigratedContextSettingKeyForProfile({profileKey:'legacy'}),'a');
    assert.equal(h.writes(),0);assert.equal(h.calls.length,2);
});
test('context: explicit opening discovers a file created after a cached missing result',async()=>{
    const h=harness(fixtures[2],null);
    assert.equal(await h.api.getContextSetting('a'),null);
    h.files.set(h.fixture.name,JSON.stringify(contextDoc()));
    assert.equal((await h.list()).length,2);assert.equal(h.writes(),0);
});

test('summary: passive profile preview never creates or overwrites a prompt document', async()=>{
    const f=fixtures[0], h=harness(f,null);
    assert.equal(await h.api.getPrompt('summary',null,{readOnly:true}),'Built in summary');
    assert.equal(h.writes(),0);
    const count=h.calls.length;
    assert.equal(await h.api.getPrompt('summary',null,{readOnly:true}),'Built in summary');
    assert.equal(h.calls.length,count);
    await h.list();assert.equal(h.writes(),1);
    const existing=harness(f);
    assert.equal(await existing.api.getPrompt('a',null,{readOnly:true}),'A original');
    assert.equal(existing.writes(),0);
    const invalid=harness(f,'{broken');
    await assert.rejects(invalid.api.getPrompt('a',null,{readOnly:true}));
    assert.equal(invalid.writes(),0);
});
