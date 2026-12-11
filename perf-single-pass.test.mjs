import assert from 'node:assert/strict';
import fs from 'node:fs';
const scene=fs.readFileSync('sceneManager.js','utf8'), index=fs.readFileSync('index.js','utf8');
const fn=(src,name)=>{const start=src.indexOf('function '+name+'(');assert.ok(start>=0,name);const end=src.indexOf('\n}',start);return src.slice(start,end+2);};
let writes=0, queries=0, reads=0, refreshes=0, listeners=0;
const markers={sceneStart:3,sceneEnd:199}, rows=[];
function element(){const attrs=new Map(),classes=new Set(),children=[];return {children,classList:{contains:x=>classes.has(x),add:(...xs)=>xs.forEach(x=>classes.add(x)),toggle:(x,y)=>{writes++;y?classes.add(x):classes.delete(x);}},getAttribute:x=>attrs.get(x)??null,setAttribute:(x,y)=>{writes++;attrs.set(x,y);},appendChild:x=>{children.push(x);writes++;},querySelector(sel){return children.find(x=>x.classList.contains(sel.slice(1)))??children.map(x=>x.querySelector(sel)).find(Boolean)??null;},addEventListener(){listeners++;}}}
for(let i=0;i<200;i++){const e=element();e.setAttribute('mesid',String(i));rows.push(e);}
const document={createElement:element,querySelectorAll(){queries++;return rows;}};
const getSceneMarkers=()=>{reads++;return markers;}, refreshMemoryBoundaryUi=()=>{refreshes++;}, translate=x=>x;
const run=new Function('document','getSceneMarkers','refreshMemoryBoundaryUi','translate','setSceneMarker', [fn(scene,'syncSceneEndpointButton'),fn(scene,'createSceneButtons'),fn(index,'processExistingMessages'),'return processExistingMessages'].join('\n'))(document,getSceneMarkers,refreshMemoryBoundaryUi,translate,()=>{});
run();assert.equal(queries,1);assert.equal(reads,1);assert.equal(listeners,0);assert.equal(rows[3].querySelector('.mes_stmb_start').getAttribute('aria-pressed'),'true');assert.equal(rows[199].querySelector('.mes_stmb_end').getAttribute('aria-pressed'),'true');
writes=0;run();assert.equal(writes,0);assert.equal(listeners,0);assert.equal(queries,2);assert.equal(reads,2);
markers.sceneStart=4;writes=0;run();assert.equal(writes,4);assert.equal(rows[3].querySelector('.mes_stmb_start').getAttribute('aria-pressed'),'false');assert.equal(rows[4].querySelector('.mes_stmb_start').getAttribute('aria-pressed'),'true');assert.equal(refreshes,3);
console.log('PASS: 200 messages, one traversal, no unchanged DOM writes, endpoint change only');

// Existing and newly loaded messages share a single click handler.
let clickHandler, captures=0, removals=0, stopped=0;
const actions=[];
const root={
    addEventListener(type,handler,capture){assert.equal(type,'click');assert.equal(capture,true);captures++;clickHandler=handler;},
    removeEventListener(type,handler,capture){assert.equal(type,'click');assert.equal(capture,true);assert.equal(handler,clickHandler);removals++;clickHandler=null;},
    contains(node){return node?.inChat===true;},
};
const bind=new Function('setSceneMarker',fn(scene,'bindSceneEndpointActions')+'\nreturn bindSceneEndpointActions')((id,side)=>actions.push([id,side]));
const release=bind(root);
function click(id,side,inChat=true){
    const message={inChat,getAttribute:()=>String(id)};
    const button={inChat,closest:()=>message,classList:{contains:name=>name==='mes_stmb_start'&&side==='start'}};
    clickHandler({target:{closest:()=>button},stopPropagation(){stopped++;}});
}
click(3,'start');click(199,'end');click(200,'start');click(7,'start',false);click(-1,'end');
clickHandler({target:{closest:()=>null},stopPropagation(){assert.fail('unrelated click intercepted');}});
assert.deepEqual(actions,[[3,'start'],[199,'end'],[200,'start']]);
assert.equal(stopped,3);assert.equal(captures,1);
release();assert.equal(removals,1);assert.equal(clickHandler,null);
console.log('PASS: one delegated marker handler for existing/new messages, no unrelated click handling, cleanup verified');
