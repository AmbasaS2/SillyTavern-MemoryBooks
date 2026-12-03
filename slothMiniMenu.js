// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
export function parseSlothMiniRange(raw, length) {
    const match=String(raw??'').trim().match(/^(\d+)\s*[-–—]\s*(\d+)$/u);
    if (!match) return null;
    const start=Number(match[1]), end=Number(match[2]);
    return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<=end&&end<length?[start,end]:null;
}
export function parseSlothMiniStart(raw,length,allowEnd=false) {
    if(!/^\d+$/u.test(String(raw??'').trim())) return null;
    const start=Number(raw);
    return Number.isSafeInteger(start)&&start>=0&&length>0&&(start<length||(allowEnd&&start===length))?start:null;
}
// No polling while the menu is closed or idle.
export function createSlothMiniMenu({labels,readStatus,readBoundary,readUncollected,isBusy,onAction,onCancel}) {
    const items=[['collect','book-open'],['partial','arrows-left-right'],['side','rotate'],['boundary-set','bookmark'],['boundary-clear','eraser']];
    let trigger=null, panel=null, summary=null, header=null, stage=null, elapsed=null, cancel=null, bar=null, footer=null, buttons=[], timer=null;
    let open=false, frame=null, clockStartedAt=null, viewport=null, alignment='left';
    const text=(key)=>labels(key);
    const create=(tag,className,content)=>{const node=document.createElement(tag);if(className)node.className=className;if(content!==undefined)node.textContent=content;return node;};
    const icon=name=>{const node=create('i','fa-solid fa-'+name);node.setAttribute('aria-hidden','true');return node;};
    function position() {
        if(!open||!trigger?.isConnected)return;
        const vp=window.visualViewport;
        const leftEdge=vp?.offsetLeft??0, topEdge=vp?.offsetTop??0;
        const rightEdge=leftEdge+(vp?.width??document.documentElement.clientWidth);
        const bottomEdge=topEdge+(vp?.height??document.documentElement.clientHeight);
        const anchor=trigger.getBoundingClientRect(), margin=6, gap=5;
        const available=Math.max(0,rightEdge-leftEdge-2*margin);
        // Measure only when the existing event-driven position routine runs.
        // A short status stays compact; longer text gets room up to 280px.
        const base=Math.min(184,available);
        let width=base;
        if(!header.hidden){
            const limit=Math.min(280,available);
            // Text length is a cheap upper bound; no extra layout measurement,
            // DOM nodes or timers. Reserve space for elapsed time and cancel.
            const units=[...stage.textContent].reduce((n,c)=>n+(/[\u1100-\u11ff\u2e80-\uffef]/u.test(c)?11:6),0);
            width=Math.min(limit,Math.max(base,units+74));
        }
        panel.style.width=width+'px';
        const above=anchor.top-topEdge-gap-margin,below=bottomEdge-anchor.bottom-gap-margin;
        const placeAbove=above>=Math.min(panel.scrollHeight,240)||above>=below;
        panel.style.maxHeight=Math.max(36,placeAbove?above:below)+'px';
        const rect=panel.getBoundingClientRect();
        const alignedLeft=alignment==='right'?anchor.right-rect.width:anchor.left;
        panel.style.left=Math.max(leftEdge+margin,Math.min(alignedLeft,rightEdge-rect.width-margin))+'px';
        panel.style.top=Math.max(topEdge+margin,Math.min(placeAbove?anchor.top-gap-rect.height:anchor.bottom+gap,bottomEdge-rect.height-margin))+'px';
    }
    function queuePosition(){
        if(!open||frame!==null)return;
        frame=window.requestAnimationFrame(()=>{frame=null;position();});
    }
    function onScroll(event){
        if(event.target?.nodeType&&panel?.contains(event.target))return;
        queuePosition();
    }
    function onOutsidePointer(event){
        if(!panel.contains(event.target)&&!trigger?.contains(event.target))close();
    }
    function onEscape(event){
        if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close({focus:true});}
    }
    function listen(){
        document.addEventListener('pointerdown',onOutsidePointer,true);
        document.addEventListener('keydown',onEscape,true);
        window.addEventListener('resize',queuePosition,{passive:true});
        window.addEventListener('scroll',onScroll,{passive:true,capture:true});
        viewport=window.visualViewport??null;
        viewport?.addEventListener('resize',queuePosition,{passive:true});
        viewport?.addEventListener('scroll',queuePosition,{passive:true});
    }
    function unlisten(){
        document.removeEventListener('pointerdown',onOutsidePointer,true);
        document.removeEventListener('keydown',onEscape,true);
        window.removeEventListener('resize',queuePosition);
        window.removeEventListener('scroll',onScroll,true);
        viewport?.removeEventListener('resize',queuePosition);
        viewport?.removeEventListener('scroll',queuePosition);
        viewport=null;
        if(frame!==null){window.cancelAnimationFrame(frame);frame=null;}
    }
    function setText(node,value){
        if(node.textContent===value)return false;
        node.textContent=value;return true;
    }
    function setHidden(node,value){
        if(node.hidden===value)return false;
        node.hidden=value;return true;
    }
    function setAttribute(node,name,value){
        if(node.getAttribute(name)!==value)node.setAttribute(name,value);
    }
    function tickElapsed(){
        if(!open||document.hidden||clockStartedAt===null)return;
        setText(elapsed,Math.max(0,Math.floor((Date.now()-clockStartedAt)/1000))+'s');
    }
    function clearTimer(){if(timer!==null){clearInterval(timer);timer=null;}clockStartedAt=null;}
    function close({focus=false}={}) {
        if(!open)return;
        open=false;panel.hidden=true;clearTimer();unlisten();
        trigger?.setAttribute('aria-expanded','false');
        if(focus&&trigger?.isConnected)trigger.focus({preventScroll:true});
    }
    function makePanel() {
        if(panel?.isConnected)return;
        panel=create('div','stmb-mini-menu');panel.id='stmb-sloth-mini-menu';panel.hidden=true;
        panel.setAttribute('role','dialog');panel.setAttribute('aria-label',text('menu'));
        const title=create('div','stmb-mini-top');
        const titleLabel=create('span','stmb-mini-title');
        titleLabel.textContent=text('menu');
        summary=create('small','stmb-mini-summary');summary.hidden=true;
        title.append(titleLabel,summary);
        panel.append(title);
        header=create('div','stmb-mini-status');header.hidden=true;
        const first=create('div','stmb-mini-status-line');
        stage=create('strong','stmb-mini-stage');stage.setAttribute('role','status');stage.setAttribute('aria-live','polite');
        elapsed=create('span','stmb-mini-elapsed');
        cancel=create('button','stmb-mini-cancel');cancel.type='button';cancel.title=text('cancel');cancel.setAttribute('aria-label',text('cancel'));cancel.append(icon('xmark'));
        cancel.addEventListener('click',()=>{onCancel();refresh();});
        first.append(stage,elapsed,cancel);
        bar=create('progress','stmb-mini-progress');bar.max=1;bar.setAttribute('aria-label',text('progress'));
        header.append(first,bar);panel.append(header);
        buttons=items.map(([action,glyph])=>{
            const button=create('button','stmb-mini-action');button.type='button';button.dataset.action=action;
            const caption=create('span','stmb-mini-caption',text(action));
            button.append(icon(glyph),caption);
            button.addEventListener('click',()=>{close();void onAction(action);});panel.append(button);return button;
        });
        footer=create('div','stmb-mini-boundary');footer.hidden=true;panel.append(footer);document.body.append(panel);
        panel.addEventListener('keydown',event=>{
            if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
            const enabled=[...panel.querySelectorAll('button:not(:disabled):not([hidden])')];
            if(!enabled.length)return;
            const at=enabled.indexOf(document.activeElement),step=event.key==='ArrowDown'?1:-1;
            enabled[(at+step+enabled.length)%enabled.length]?.focus();event.preventDefault();
        });
    }
    function refresh() {
        if(open&&!trigger?.isConnected){close();return;}
        if(!trigger?.isConnected)return;
        const status=readStatus(), active=Boolean(status);
        if(trigger.classList.contains('stmb-mini-busy')!==active)trigger.classList.toggle('stmb-mini-busy',active);
        setAttribute(trigger,'aria-busy',String(active));
        if(!open)return;
        const busy=active||isBusy();
        let layoutChanged=setHidden(header,!status);
        if(status){
            const description=[status.label,status.text].filter(Boolean).join(' / ');
            if(setText(stage,description))layoutChanged=true;
            clockStartedAt=status.startedAt;
            tickElapsed();
            if(setHidden(cancel,!status.cancellable))layoutChanged=true;
            if(cancel.disabled!==Boolean(status.saving))cancel.disabled=Boolean(status.saving);
            if(Number.isFinite(status.total)&&status.total>0&&Number.isFinite(status.completed)){
                if(bar.max!==status.total)bar.max=status.total;
                const value=Math.max(0,Math.min(status.completed,status.total));
                if(!bar.hasAttribute('value')||bar.value!==value)bar.value=value;
            }else if(bar.hasAttribute('value'))bar.removeAttribute('value');
            if(timer===null)timer=setInterval(tickElapsed,1000);
        }else clearTimer();
        const boundary=readBoundary();
        if(setHidden(footer,!boundary))layoutChanged=true;
        if(boundary&&setText(footer,boundary.valid?text('start').replace('{{start}}',String(boundary.start)):text('stale')))layoutChanged=true;
        for(const button of buttons){
            const disabled=busy||(button.dataset.action==='boundary-clear'&&!boundary);
            if(button.disabled!==disabled)button.disabled=disabled;
        }
        if(layoutChanged)queuePosition();
    }
    function toggle(event){
        if(open){close({focus:true});return;}
        makePanel();
        const count=readUncollected?.();
        summary.hidden=count===null||count===undefined;
        if(!summary.hidden)summary.textContent=text('uncollected').replace('{{count}}',count.toLocaleString());
        open=true;panel.hidden=false;trigger.setAttribute('aria-expanded','true');listen();refresh();
        if(frame!==null){window.cancelAnimationFrame(frame);frame=null;}position();
        if(event?.detail===0)buttons.find(button=>!button.disabled)?.focus();
    }
    function attach(button, side='left') {
        const nextAlignment=side==='right'?'right':'left';
        if(button===trigger){
            const changed=alignment!==nextAlignment;
            alignment=nextAlignment;
            refresh();
            if(changed)queuePosition();
            return;
        }
        close();trigger?.removeEventListener('click',toggle);trigger=button;alignment=nextAlignment;
        if(button){button.setAttribute('aria-expanded','false');button.setAttribute('aria-haspopup','dialog');
            button.setAttribute('aria-controls','stmb-sloth-mini-menu');button.addEventListener('click',toggle);refresh();}
    }
    return {attach,close,refresh};
}
