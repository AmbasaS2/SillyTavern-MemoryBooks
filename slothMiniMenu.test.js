import test from 'node:test';
import assert from 'node:assert/strict';
import {createSlothMiniMenu,parseSlothMiniRange,parseSlothMiniStart} from './slothMiniMenu.js';

class Target {
    constructor(){this.listeners=new Map();}
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
    removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
    count(type){return this.listeners.get(type)?.size??0;}
    emit(type,event={}){for(const fn of [...(this.listeners.get(type)??[])])fn({target:this,detail:1,...event});}
}
class Element extends Target {
    constructor(tag){super();this.tag=tag;this.nodeType=1;this.children=[];this.attrs=new Map();this.style={};this.dataset={};this.hidden=false;this.disabled=false;this.isConnected=true;this.textContent='';this.scrollHeight=100;this.max=1;this._value=0;this.classes=new Set();this.classList={contains:k=>this.classes.has(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};}
    append(...nodes){this.children.push(...nodes);}
    setAttribute(k,v){this.attrs.set(k,String(v));}
    getAttribute(k){return this.attrs.get(k)??null;}
    hasAttribute(k){return this.attrs.has(k);}
    removeAttribute(k){this.attrs.delete(k);}
    get value(){return this._value;}
    set value(v){this._value=v;this.setAttribute('value',v);}
    contains(node){return node===this||this.children.some(c=>c.contains(node));}
    getBoundingClientRect(){return {left:100,right:120,top:400,bottom:420,width:this.className==='stmb-mini-menu'?Number.parseFloat(this.style.width)||170:20,height:100};}
    focus(){}
    find(cls){return this.className===cls?this:this.children.map(c=>c.find(cls)).find(Boolean);}
}
function fixture(t){
    const previous={document:globalThis.document,window:globalThis.window,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval};
    const doc=new Target(),win=new Target(),vp=new Target(),body=new Element('body'),frames=new Map(),timers=new Map();
    doc.body=body;doc.hidden=false;doc.documentElement={clientWidth:500,clientHeight:600};doc.createElement=tag=>new Element(tag);
    Object.assign(vp,{width:500,height:600,offsetLeft:0,offsetTop:0});win.visualViewport=vp;
    let seq=0;win.requestAnimationFrame=fn=>{const id=++seq;frames.set(id,fn);return id;};win.cancelAnimationFrame=id=>frames.delete(id);
    globalThis.document=doc;globalThis.window=win;
    globalThis.setInterval=fn=>{const id=++seq;timers.set(id,fn);return id;};globalThis.clearInterval=id=>timers.delete(id);
    t.after(()=>{for(const [key,value] of Object.entries(previous)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}});
    let status=null,reads=0,boundaries=0,busyReads=0,summaryReads=0;
    const menu=createSlothMiniMenu({labels:k=>k==='uncollected'?'Uncollected {{count}}':k,
        readStatus:()=>{reads++;return status;},readBoundary:()=>{boundaries++;return null;},
        readUncollected:()=>{summaryReads++;return 7;},isBusy:()=>{busyReads++;return false;},onAction(){},onCancel(){}});
    const trigger=new Element('button');menu.attach(trigger);
    return {doc,win,vp,body,frames,timers,menu,trigger,setStatus:v=>{status=v;menu.refresh();},
        counts:()=>[reads,boundaries,busyReads],summaryReads:()=>summaryReads,
        flush:()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn();}}};
}
test('range and start validation keep message indices within the chat',()=>{
    assert.deepEqual(parseSlothMiniRange('120-145',146),[120,145]);
    assert.equal(parseSlothMiniRange('2-1',5),null);
    assert.equal(parseSlothMiniRange('1-5',5),null);
    assert.equal(parseSlothMiniStart('0',1),0);
    assert.equal(parseSlothMiniStart('1',1),null);
});
test('global menu listeners exist only while open, including after reattach',t=>{
    const f=fixture(t);
    assert.equal(f.doc.count('pointerdown'),0);
    assert.equal(f.win.count('scroll'),0);
    assert.equal(f.vp.count('resize'),0);
    assert.equal(f.trigger.count('click'),1);
    f.trigger.emit('click');
    assert.equal(f.doc.count('pointerdown'),1);
    assert.equal(f.doc.count('keydown'),1);
    assert.equal(f.win.count('scroll'),1);
    assert.equal(f.vp.count('resize'),1);
    f.menu.attach(f.trigger);
    assert.equal(f.doc.count('pointerdown'),1);
    f.menu.close();
    assert.equal(f.doc.count('pointerdown'),0);
    assert.equal(f.doc.count('keydown'),0);
    assert.equal(f.win.count('scroll'),0);
    assert.equal(f.win.count('resize'),0);
    assert.equal(f.vp.count('resize'),0);
    assert.equal(f.vp.count('scroll'),0);
    f.menu.attach(null);
    assert.equal(f.trigger.count('click'),0);
});
test('active clock only updates elapsed text; no status reads or layout frames',t=>{
    const f=fixture(t);
    f.setStatus({label:'Collect',text:'Waiting',startedAt:Date.now()-10000,cancellable:true});
    assert.equal(f.timers.size,0);
    f.trigger.emit('click');
    assert.equal(f.timers.size,1);
    f.flush();
    const before=f.counts();
    for(const fn of f.timers.values())fn();
    assert.deepEqual(f.counts(),before);
    assert.equal(f.frames.size,0);
    assert.match(f.body.find('stmb-mini-elapsed').textContent,/^\d+s$/);
    f.menu.close();
    assert.equal(f.timers.size,0);
});
test('scroll and viewport resize coalesce per frame, close cancels queued layout',t=>{
    const f=fixture(t);
    f.trigger.emit('click');
    assert.equal(f.timers.size,0);
    f.win.emit('scroll');f.win.emit('scroll');f.vp.emit('resize');f.vp.emit('scroll');
    assert.equal(f.frames.size,1);
    f.flush();
    assert.equal(f.frames.size,0);
    f.win.emit('scroll',{target:f.body.find('stmb-mini-menu')});
    assert.equal(f.frames.size,0);
    f.win.emit('resize');
    assert.equal(f.frames.size,1);
    f.menu.close();
    assert.equal(f.frames.size,0);
    f.win.emit('resize');
    assert.equal(f.frames.size,0);
});

test('mini menu fits smaller viewports and reads the uncollected count only on opening',t=>{
    const f=fixture(t);
    assert.equal(f.summaryReads(),0);
    f.trigger.emit('click');
    const panel=f.body.find('stmb-mini-menu');
    assert.equal(panel.style.width,'184px');
    assert.equal(f.body.find('stmb-mini-summary').textContent,'Uncollected 7');
    f.vp.width=148;
    f.vp.emit('resize');
    f.flush();
    assert.equal(panel.style.width,'136px');
    f.menu.close();
    assert.equal(f.summaryReads(),1);
    assert.equal(f.timers.size,0);
    assert.equal(f.frames.size,0);
});

test('mini menu aligns with the composer icon edge on either toolbar',t=>{
    const f=fixture(t);
    f.trigger.getBoundingClientRect=()=>({left:80,right:104,top:400,bottom:424,width:24,height:24});
    f.menu.attach(f.trigger,'left');
    f.trigger.emit('click');
    const panel=f.body.find('stmb-mini-menu');
    assert.equal(panel.style.left,'80px');
    assert.equal(panel.style.top,'295px');
    f.menu.close();
    f.trigger.getBoundingClientRect=()=>({left:396,right:420,top:400,bottom:424,width:24,height:24});
    f.menu.attach(f.trigger,'right');
    f.trigger.emit('click');
    assert.equal(panel.style.left,'236px');
    assert.equal(panel.style.top,'295px');
    f.menu.close();
});
test('edge alignment clamps only when necessary and follows changed toolbar without extra idle frames',t=>{
    const f=fixture(t);
    f.vp.width=700;
    f.trigger.getBoundingClientRect=()=>({left:340,right:364,top:400,bottom:424,width:24,height:24});
    f.trigger.emit('click');
    const panel=f.body.find('stmb-mini-menu');
    assert.equal(panel.style.left,'340px');
    f.menu.attach(f.trigger,'left');
    assert.equal(f.frames.size,0);
    f.menu.attach(f.trigger,'right');
    assert.equal(f.frames.size,1);
    f.flush();
    assert.equal(panel.style.left,'180px');
    f.trigger.getBoundingClientRect=()=>({left:10,right:34,top:400,bottom:424,width:24,height:24});
    f.win.emit('resize');f.flush();
    assert.equal(panel.style.left,'6px');
    f.menu.attach(f.trigger,'left');
    f.trigger.getBoundingClientRect=()=>({left:680,right:704,top:400,bottom:424,width:24,height:24});
    f.flush();
    assert.equal(panel.style.left,'510px');
    f.menu.close();
    assert.equal(f.frames.size,0);
    assert.equal(f.timers.size,0);
});

test('active state toggles on the closed composer without polling, survives opening, and clears when finished',t=>{
    const f=fixture(t);
    assert.equal(f.trigger.getAttribute('aria-busy'),'false');
    f.setStatus({label:'Collect',text:'Working',startedAt:Date.now(),cancellable:true});
    assert.equal(f.trigger.classList.contains('stmb-mini-busy'),true);
    assert.equal(f.trigger.getAttribute('aria-busy'),'true');
    assert.equal(f.timers.size,0);
    assert.equal(f.frames.size,0);
    assert.equal(f.doc.count('pointerdown'),0);
    f.trigger.emit('click');
    assert.equal(f.body.find('stmb-mini-cancel').hidden,false);
    f.setStatus(null);
    assert.equal(f.trigger.classList.contains('stmb-mini-busy'),false);
    assert.equal(f.trigger.getAttribute('aria-busy'),'false');
    assert.equal(f.timers.size,0);
    f.menu.close();
    assert.equal(f.frames.size,0);
});

test('compact mini menu has a distinct plain title and only icon and label for each action',t=>{
    const f=fixture(t);
    f.trigger.emit('click');
    const panel=f.body.find('stmb-mini-menu');
    const title=panel.find('stmb-mini-title');
    assert.equal(title.tag,'span');
    assert.equal(title.textContent,'menu');
    assert.equal(title.children.length,0);
    const actions=panel.children.filter(x=>x.className==='stmb-mini-action');
    assert.deepEqual(actions.map(x=>x.dataset.action),['collect','partial','side','boundary-set','boundary-clear']);
    for(const action of actions){
        assert.equal(action.children.length,2);
        assert.equal(action.children[0].tag,'i');
        assert.equal(action.children[1].tag,'span');
        assert.equal(action.children[1].textContent,action.dataset.action);
        assert.equal(action.children[1].children.length,0);
    }
    assert.equal(f.timers.size,0);
    f.menu.close();
    assert.equal(f.doc.count('pointerdown'),0);
});

test('mini menu expands for long progress and returns to idle width without additional timers',t=>{
    const f=fixture(t);f.trigger.emit('click');
    const panel=f.body.find('stmb-mini-menu');
    assert.equal(panel.style.width,'184px');
    f.setStatus({label:'수집 중',text:'아주 긴 기억 수집 진행 상태를 표시하고 있습니다',startedAt:Date.now(),cancellable:true});
    f.flush();assert.equal(panel.style.width,'280px');assert.equal(f.timers.size,1);
    f.vp.width=240;f.vp.emit('resize');f.flush();assert.equal(panel.style.width,'228px');
    f.setStatus(null);f.flush();assert.equal(panel.style.width,'184px');assert.equal(f.timers.size,0);
    f.menu.close();assert.equal(f.doc.count('pointerdown'),0);
});
