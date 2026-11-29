// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
export function parseSlothMiniRange(raw, length) {
    const match=String(raw??'').trim().match(/^(\d+)\s*-\s*(\d+)$/u);
    if (!match) return null;
    const start=Number(match[1]), end=Number(match[2]);
    return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<=end&&end<length?[start,end]:null;
}
export function parseSlothMiniStart(raw,length) {
    if(!/^\d+$/u.test(String(raw??'').trim())) return null;
    const start=Number(raw);
    return Number.isSafeInteger(start)&&start>=0&&start<length?start:null;
}
// No polling while the menu is closed or idle.
export function createSlothMiniMenu({labels,readStatus,readBoundary,isBusy,onAction,onCancel}) {
    const items=[['collect','book-open'],['partial','arrows-left-right'],['side','rotate'],['boundary-set','bookmark'],['boundary-clear','eraser']];
    let trigger=null, panel=null, header=null, stage=null, elapsed=null, cancel=null, bar=null, footer=null, buttons=[], timer=null;
    let open=false;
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
        panel.style.width=Math.max(0,Math.min(216,rightEdge-leftEdge-2*margin))+'px';
        const above=anchor.top-topEdge-gap-margin,below=bottomEdge-anchor.bottom-gap-margin;
        const placeAbove=above>=Math.min(panel.scrollHeight,240)||above>=below;
        panel.style.maxHeight=Math.max(36,placeAbove?above:below)+'px';
        const rect=panel.getBoundingClientRect();
        panel.style.left=Math.max(leftEdge+margin,Math.min(anchor.left+(anchor.width-rect.width)/2,rightEdge-rect.width-margin))+'px';
        panel.style.top=Math.max(topEdge+margin,Math.min(placeAbove?anchor.top-gap-rect.height:anchor.bottom+gap,bottomEdge-rect.height-margin))+'px';
    }
    function clearTimer(){if(timer!==null){clearInterval(timer);timer=null;}}
    function close({focus=false}={}) {
        if(!open)return;
        open=false;panel.hidden=true;clearTimer();
        trigger?.setAttribute('aria-expanded','false');
        if(focus&&trigger?.isConnected)trigger.focus({preventScroll:true});
    }
    function makePanel() {
        if(panel?.isConnected)return;
        panel=create('div','stmb-mini-menu');panel.id='stmb-sloth-mini-menu';panel.hidden=true;
        panel.setAttribute('role','dialog');panel.setAttribute('aria-label',text('menu'));
        header=create('div','stmb-mini-status');header.hidden=true;
        const first=create('div','stmb-mini-status-line');
        stage=create('strong','stmb-mini-stage');stage.setAttribute('role','status');stage.setAttribute('aria-live','polite');
        elapsed=create('span','stmb-mini-elapsed');
        cancel=create('button','stmb-mini-cancel');cancel.type='button';cancel.title=text('cancel');cancel.setAttribute('aria-label',text('cancel'));cancel.append(icon('xmark'));
        cancel.addEventListener('click',()=>{onCancel();refresh();});
        first.append(stage,elapsed,cancel);
        bar=create('progress','stmb-mini-progress');bar.max=1;bar.setAttribute('aria-label',text('progress'));
        header.append(first,bar);panel.append(header);
        buttons=items.map(([action,glyph],i)=>{
            if(i===3)panel.append(create('div','stmb-mini-separator'));
            const button=create('button','stmb-mini-action');button.type='button';button.dataset.action=action;
            button.append(icon(glyph),create('span','',text(action)));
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
        const status=readStatus(), busy=Boolean(status)||isBusy();
        if(trigger?.isConnected){
            trigger.classList.toggle('stmb-mini-busy',Boolean(status));
            trigger.setAttribute('aria-busy',String(Boolean(status)));
        }
        if(!open)return;
        if(!trigger?.isConnected){close();return;}
        header.hidden=!status;
        if(status){
            const description=[status.label,status.text].filter(Boolean).join(' / ');
            if(stage.textContent!==description)stage.textContent=description;
            elapsed.textContent=Math.max(0,Math.floor((Date.now()-status.startedAt)/1000))+'s';
            cancel.hidden=!status.cancellable;
            cancel.disabled=Boolean(status.saving);
            if(Number.isFinite(status.total)&&status.total>0&&Number.isFinite(status.completed)){
                bar.max=status.total;bar.value=Math.max(0,Math.min(status.completed,status.total));
            }else bar.removeAttribute('value');
            if(timer===null)timer=setInterval(refresh,1000);
        }else clearTimer();
        const boundary=readBoundary();
        footer.hidden=!boundary;
        if(boundary)footer.textContent=boundary.valid?text('start').replace('{{start}}',String(boundary.start)):text('stale');
        for(const button of buttons)button.disabled=busy||(button.dataset.action==='boundary-clear'&&!boundary);
        position();
    }
    function toggle(event){
        if(open){close({focus:true});return;}
        makePanel();open=true;panel.hidden=false;trigger.setAttribute('aria-expanded','true');refresh();
        if(event?.detail===0)buttons.find(button=>!button.disabled)?.focus();
    }
    function attach(button) {
        if(button===trigger){refresh();return;}
        close();trigger?.removeEventListener('click',toggle);trigger=button;
        if(button){button.setAttribute('aria-expanded','false');button.setAttribute('aria-haspopup','dialog');
            button.setAttribute('aria-controls','stmb-sloth-mini-menu');button.addEventListener('click',toggle);refresh();}
    }
    document.addEventListener('pointerdown',event=>{if(open&&!panel.contains(event.target)&&!trigger?.contains(event.target))close();},true);
    document.addEventListener('keydown',event=>{if(open&&event.key==='Escape'){event.preventDefault();event.stopPropagation();close({focus:true});}},true);
    window.addEventListener('resize',position,{passive:true});
    window.addEventListener('scroll',position,{passive:true,capture:true});
    window.visualViewport?.addEventListener('resize',position,{passive:true});
    window.visualViewport?.addEventListener('scroll',position,{passive:true});
    return {attach,close,refresh};
}
