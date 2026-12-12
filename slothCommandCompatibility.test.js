import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {parseSlothMiniRange,parseSlothMiniStart} from './slothMiniMenu.js';
import {resolveSlothMemoryBoundary} from './slothMemoryBoundary.js';
import {hasLocalSlothUndoPending} from './slothUndoJournal.js';

const source=readFileSync(new URL('./index.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const slice=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start+a.length);assert.ok(start>=0&&end>start);return source.slice(start,end);};
const clean=value=>JSON.parse(JSON.stringify(value));
const tag=(strings,...args)=>strings.reduce((out,s,i)=>out+s+(i<args.length?args[i]:''),'');
const toast={info(){},error(){},success(){},warning(){}};

test('original command names route to the current Sloth action, Original keeps its own path',async()=>{
    let original=false;const calls=[];
    const env={getSceneMarkers:()=>({sceneStart:10,sceneEnd:15}),isOriginalMemoryBooksChat:()=>original,
        runSlothMiniAction:async(...args)=>{calls.push(args);return '';},initiateMemoryCreation:()=>calls.push(['original']),
        runSceneMemoryRange:async(...args)=>calls.push(['original-range',...args]),guardPendingProgress:()=>true,
        toastr:toast,console,translate:s=>s};
    const code=slice('async function handleCreateMemoryCommand','function parseRequiredIntegerArg')+
        slice('async function handleSceneMemoryCommand','async function handleStmbCatchupCommand')+
        slice('async function handleNextMemoryCommand','/**\n * Slash: /stmb-stop');
    const api=vm.runInNewContext(code+'\n({handleCreateMemoryCommand,handleSceneMemoryCommand,handleNextMemoryCommand})',env);
    await api.handleCreateMemoryCommand();
    await api.handleSceneMemoryCommand({},'20–25');
    await api.handleNextMemoryCommand();
    assert.deepEqual(clean(calls),[['partial','10-15',{direct:true}],['partial','20-25',{direct:true}],['collect','',{direct:true}]]);
    original=true;calls.length=0;
    await api.handleCreateMemoryCommand();await api.handleSceneMemoryCommand({},'20-25');await api.handleNextMemoryCommand();
    assert.deepEqual(clean(calls),[['original'],['original-range',20,25]]);
});

test('highest returns a string and uses actual contiguous evidence, with a separate explicit manual checkpoint',async()=>{
    let original=false,manual=null,target={id:31,after:false};const starts=[];
    const fn=vm.runInNewContext(slice('async function handleHighestMemoryProcessedCommand','async function handleSetHighestMemoryProcessedCommand')+'\nhandleHighestMemoryProcessedCommand',
        {isOriginalMemoryBooksChat:()=>original,getHighestMemoryProcessed:()=>17,getSlothCollectionBoundary:()=>manual,
            getSceneMarkers:()=>({}),getStmbChatKey:()=> 'chat',getSlothSourceConflict:()=>null,
            getMemoryBoundaryTarget:start=>{starts.push(start);return target;}});
    assert.equal(await fn(),'30');
    target={id:99,after:true};assert.equal(await fn(),'99');
    target=null;assert.equal(await fn(),'null');
    manual={start:90,valid:true};assert.equal(await fn(),'89');assert.equal(starts.at(-1),90);
    manual={start:90,valid:false};assert.equal(await fn(),'null');assert.equal(starts.at(-1),0);
    original=true;assert.equal(await fn(),'17');
});

test('legacy set-highest uses N+1 and none clears only the Sloth manual start',async()=>{
    const calls=[];let original=false;const markers={highestMemoryProcessed:7};
    const fn=vm.runInNewContext(slice('async function handleSetHighestMemoryProcessedCommand','/**\n * Check if memory is currently being processed')+'\nhandleSetHighestMemoryProcessedCommand',{
        chat:Array(100).fill({}),getSceneMarkers:()=>markers,isOriginalMemoryBooksChat:()=>original,
        runSlothMiniAction:async(...args)=>{calls.push(args);return '';},toastr:toast,translate:s=>s,tr:(_k,s)=>s,
        clampInt:(n,min,max)=>Math.min(max,Math.max(n,min)),invalidatePendingProgress(){},
        saveMetadataForCurrentContext(){},refreshPopupContent:async()=>{},refreshMemoryBoundaryUi(){}});
    await fn({},'-1');await fn({},'60');await fn({},'99');await fn({},'none');
    assert.deepEqual(clean(calls),[['boundary-set','0',{direct:true}],['boundary-set','61',{direct:true}],['boundary-set','100',{direct:true}],['boundary-clear','',{direct:true}]]);
    assert.equal(markers.highestMemoryProcessed,7);
    original=true;await fn({},'-1');assert.equal(markers.highestMemoryProcessed,7);await fn({},'12');assert.equal(markers.highestMemoryProcessed,12);await fn({},'none');assert.equal(Object.hasOwn(markers,'highestMemoryProcessed'),false);
});

test('visible divider never advances to a future start, and query can use a manual start',()=>{
    const args={chatLength:100,chatKey:'chat',roles:{nexus:'N',memory:'M'},receipt:{chatKey:'chat',books:{nexus:'N',memory:'M'},savedRanges:[[0,30],[40,60]]}};
    assert.deepEqual(resolveSlothMemoryBoundary(args),{id:31,after:false});
    assert.deepEqual(resolveSlothMemoryBoundary({...args,startAt:40}),{id:61,after:false});
    assert.deepEqual(resolveSlothMemoryBoundary({...args,startAt:100}),{id:99,after:true});
    assert.equal(parseSlothMiniStart('100',100),null);
    assert.equal(parseSlothMiniStart('100',100,true),100);
    assert.equal(parseSlothMiniStart('0',0,true),null);
    assert.deepEqual(parseSlothMiniRange('20—25',100),[20,25]);
});

test('future start remains valid after append, not after editing its anchor',()=>{
    const runtime=readFileSync(new URL('./nexusCollectorRuntime.js',import.meta.url),'utf8');
    const start=runtime.indexOf('function manualSlothBoundary('),end=runtime.indexOf('function activeSource(',start);
    const messages=[{mes:'a'},{mes:'b'}];
    const fn=vm.runInNewContext(runtime.slice(start,end)+'\nmanualSlothBoundary',{getStmbChatKey:()=> 'chat',
        fingerprintSlothReviewedRanges:(msgs,[[a]])=>msgs[a].mes});
    const markers={slothManualBoundary:{chatKey:'chat',version:1,start:2,anchor:1,fingerprint:'b'}};
    assert.equal(fn(markers,{},messages).valid,true);
    messages.push({mes:'c'});assert.equal(fn(markers,{},messages).valid,true);
    messages[1].mes='changed';assert.equal(fn(markers,{},messages).valid,false);
});

function actionFixture(){
    const calls=[],results=[],notices=[];let popupCount=0;
    const chat=Array.from({length:100},(_,i)=>({mes:String(i)}));
    const ref={type:'character',fileName:'chat'};
    const env={hasSlothDeletionWork:()=>false,initializeSettings:()=>({}),structuredClone,getCurrentStmbChatRef:()=>ref,getStmbChatKey:()=> 'chat',hasLocalSlothUndoPending,
        getMemoryBooksMode:()=> 'sloth',isOriginalMemoryBooksChat:()=>false,extension_settings:{STMemoryBooks:{}},chat,getSceneMarkers:()=>({}),
        slothMiniBusy:()=>false,slothMiniMenu:{refresh(){}},activeSlothMiniOperation:null,AbortController,parseSlothMiniRange,parseSlothMiniStart,
        showSlothMiniInput:async()=>{popupCount++;return {confirmed:true,value:[20,25]};},
        runSlothCollectionEntryPoint:async options=>{calls.push({range:options.range,batch:options.batch,interactiveRange:options.interactiveRange,
            presentResult:options.presentResult});return results.shift()??{saved:true,rangeCompleted:true};},
        getNexusRoleResolutionForChatRef:role=>({state:'ready',name:role}),fingerprintSlothReviewedRanges:(_chat,ranges)=>JSON.stringify(ranges),
        setSlothCollectionBoundary:async value=>calls.push({start:value}),refreshSlothRoleControls:async()=>{},
        toastr:{...toast,error:v=>notices.push(v),success:v=>notices.push(v)},translate:s=>s,formatSlothException:e=>e?.message||String(e),__st_t_tag:tag};
    const run=vm.runInNewContext(slice('async function runSlothMiniAction','function ensureSlothMiniMenu')+'\nrunSlothMiniAction',env);
    return {run,calls,results,notices,env,popupCount:()=>popupCount};
}
test('menu and canonical explicit range share one collection entry; no extra popup or call for explicit arguments',async()=>{
    const f=actionFixture();await f.run('partial');await f.run('partial','20-25',{direct:true});
    assert.deepEqual(clean(f.calls),[{interactiveRange:true,presentResult:true},{range:[20,25]}]);assert.equal(f.popupCount(),0);
    await f.run('boundary-set','100',{direct:true});await f.run('boundary-clear','',{direct:true});
    assert.deepEqual(clean(f.calls.slice(-2)),[{start:100},{start:null}]);assert.equal(f.popupCount(),0);
    const before=f.calls.length;await f.run('partial','25-20',{direct:true});assert.equal(f.calls.length,before);
});
test('catch-up advances over verified/no-source chunks but stops before paying for a later chunk after a partial save',async()=>{
    const f=actionFixture();f.results.push({reason:'no-source'},{saved:true,rangeCompleted:false},{saved:true,rangeCompleted:true});
    await f.run('catchup',[{start:0,end:9},{start:10,end:19},{start:20,end:29}]);
    assert.deepEqual(clean(f.calls),[{range:[0,9],batch:true},{range:[10,19],batch:true}]);
    assert.ok(f.notices.some(s=>s.includes('stopped at messages 10-19')));
    assert.ok(!f.notices.some(s=>s.includes('catch-up complete')));
    assert.equal(f.popupCount(),0);
});
test('global stop aborts the shared action across chat switches but not an operation that is saving',()=>{
    const active={chatKey:'old',controller:new AbortController(),saving:false};
    const env={activeSlothMiniOperation:active,activeSlothCollectionButton:null,activeSlothAutomaticOperation:null,getStmbChatKey:()=> 'new',getSlothCollectionProgress:()=>null};
    const cancel=vm.runInNewContext(slice('function cancelSlothMiniOperation','function slothMiniBusy')+'\ncancelSlothMiniOperation',env);
    assert.equal(cancel(),false);assert.equal(cancel({allChats:true}),true);assert.equal(active.controller.signal.aborted,true);
    env.activeSlothMiniOperation={chatKey:'old',controller:new AbortController(),saving:true};
    assert.equal(cancel({allChats:true}),false);assert.equal(env.activeSlothMiniOperation.controller.signal.aborted,false);
    env.activeSlothMiniOperation=null;env.activeSlothAutomaticOperation={chatKey:'new',controller:new AbortController(),saving:false};
    assert.equal(cancel({allChats:true}),true);assert.equal(env.activeSlothAutomaticOperation.controller.signal.aborted,true);
    env.activeSlothAutomaticOperation={chatKey:'new',controller:new AbortController(),saving:true};
    assert.equal(cancel({allChats:true}),false);assert.equal(env.activeSlothAutomaticOperation.controller.signal.aborted,false);
});
test('Sloth memory assistance uses the non-Scene Nexus role and fails closed without both books',()=>{
    const review=readFileSync(new URL('./clipReview.js',import.meta.url),'utf8');
    let mode='sloth',memoryReady=true;
    const a=review.indexOf('function getDefaultReviewLorebookName()'),z=review.indexOf('function getClipReviewReportDetails',a);
    const resolve=vm.runInNewContext(review.slice(a,z)+'\ngetDefaultReviewLorebookName',{
        extension_settings:{STMemoryBooks:{}},getCurrentStmbChatRef:()=>({}),getMemoryBooksMode:()=>mode,
        getNexusRoleResolutionForChatRef:role=>({state:role==='memory'&&!memoryReady?'missing':'ready',name:role}),
        world_names:['nexus','memory','original'],chat_metadata:{bound:'original'},METADATA_KEY:'bound'});
    assert.equal(resolve(),'nexus');memoryReady=false;assert.equal(resolve(),'');mode='original';assert.equal(resolve(),'original');
});

test('canonical sideprompt command routes Sloth picker, range and named presets; legacy named templates preserve macros',async()=>{
    const calls=[];let original=false;
    const fn=vm.runInNewContext(slice('async function handleSidePromptCommand','async function handleSidePromptSetCommand')+'\nhandleSidePromptCommand',{
        isOriginalMemoryBooksChat:()=>original,initializeSettings:()=>({}),parseSidePromptCommandInput:raw=>raw.includes('macro')?
            {name:'Diary',runtimeMacros:{'{{macro}}':'x'}}:{name:raw.includes('Diary')?'Diary':'Legacy',range:'4-8',runtimeMacros:{}},
        findSlothSideCommandPreset:(_settings,name)=>name==='Diary'?{id:'diary'}:null,
        runSlothMiniAction:async(...args)=>{calls.push(args);return '';},
        runSidePrompt:async raw=>{calls.push(['legacy',raw]);return '';},toastr:toast,translate:s=>s,
    });
    await fn({},'');await fn({},'4-8');await fn({},'"Diary" 4-8');await fn({},'"Legacy" 4-8');await fn({},'"Diary" {{macro}}="x"');
    original=true;await fn({},'"Diary" 4-8');
    assert.deepEqual(clean(calls),[['side','',{direct:true}],['side','4-8',{direct:true}],
        ['side','4-8',{direct:true,presetIds:['diary']}],['legacy','"Legacy" 4-8'],
        ['legacy','"Diary" {{macro}}="x"'],['legacy','"Diary" 4-8']]);
});


test('only canonical public commands remain; mini menu still calls internal actions',()=>{
    const start=source.indexOf('function registerSlashCommands() {');
    assert.ok(start>=0);
    assert.doesNotMatch(source.slice(start), /['"]sloth-(?:collect|collect-range|side-refresh|set-start|clear-start)['"]/);
    for(const name of ['nextmemory','scenememory','creatememory','stmb-highest','stmb-set-highest','stmb-catchup','stmb-stop','memory-assist','sideprompt','sideprompt-set','sideprompt-macroset','sideprompt-on','sideprompt-off']) assert.ok(source.slice(start).includes('name: "'+name+'"') || source.slice(start).includes("name: '"+name+"'"),name);
    assert.match(source,/onAction:runSlothMiniAction/);
});

test('opening and cancelling a range reuses live settings and only drains editor deletes on close',async()=>{
    const f=actionFixture(),events=[];
    f.env.initializeSettings=()=>assert.fail('settings already loaded');
    f.env.hasSlothDeletionWork=options=>{events.push(options?.nativeOnly);return false;};
    f.env.runSlothCollectionEntryPoint=async options=>{
        assert.equal(options.settings,f.env.extension_settings.STMemoryBooks);
        options.onRangeOpen();
        events.push('picker');
        return {reason:'range-cancelled'};
    };
    await f.run('partial');
    assert.deepEqual(events,['picker',true]);
});
