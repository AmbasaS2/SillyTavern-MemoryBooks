// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const js=read('./index.js'),css=read('./style.css'),html=read('./templates.js');
const segment=(start,end)=>js.slice(js.indexOf(start),js.indexOf(end,js.indexOf(start)));
const model=vm.runInNewContext(segment('const SLOTH_COMPOSER_ICONS','const SLOTH_COMPOSER_SIZES')+';({SLOTH_COMPOSER_ICONS,getSlothComposerIcon,getSlothComposerIconClass})');
const {SLOTH_COMPOSER_ICONS:icons,getSlothComposerIcon:getIcon,getSlothComposerIconClass:getClass}=model;
const ids=['book','book-skull','house','otter','dog','horse','dragon','duolingo','kiwi-bird','crow','headphones','deezer','heart-regular','heart','heart-crack','chess','chess-knight','chess-rook','joint','children'];
test('composer palette preserves the approved order and default without replacing valid choices',()=>{
    assert.deepEqual(Object.keys(icons),ids);
    const settings=id=>({moduleSettings:{slothComposerIcon:id}});
    for(const id of ids)assert.equal(getIcon(settings(id)),id);
    for(const id of [undefined,null,'book-open','snowflake','frog','smog','__proto__','constructor'])assert.equal(getIcon(settings(id)),'book');
    assert.equal(getIcon(undefined),'book');
    assert.equal(getClass('unknown'),'fa-solid fa-book');
});
test('every picker and composer path uses the same class, including local SVG masks and Brands',()=>{
    for(const id of ids)if(!['duolingo','heart-regular','deezer'].includes(id))assert.equal(getClass(id),'fa-solid fa-'+id);
    assert.equal(getClass('deezer'),'fa-brands fa-deezer');
    assert.equal(getClass('duolingo'),'fa-brands fa-duolingo stmb-composer-duolingo');
    assert.equal(getClass('heart-regular'),'fa-regular fa-heart stmb-composer-heart-outline');
    assert.match(html,/class="\{\{slothComposerIcon.className\}\}"/);
    assert.match(html,/\{\{#each slothComposerIcons\}\}[\s\S]*?class="\{\{className\}\}"/);
    assert.match(js,/className:getSlothComposerIconClass\(id\)/);
    assert.match(js,/getSlothComposerIconClass\(getSlothComposerIcon\(settings\)\)/);
    assert.match(js,/trigger.querySelector\('i'\).className = getSlothComposerIconClass\(e.target.value\)/);
    for(const name of ['duolingo','heart-outline']){
        const re=new RegExp('i\\.stmb-composer-'+name+' \\{ --stmb-composer-svg: url\\("data:image/svg\\+xml,([^"]+)"\\)');
        const match=css.match(re);
        assert.ok(match,name);
        assert.match(decodeURIComponent(match[1]),/<svg[^>]+viewBox="[^"]+"><path d="[^"]+"\/><\/svg>/);
    }
    for(const locale of readdirSync(new URL('./locales',import.meta.url)).filter(x=>x.endsWith('.json')&&!x.startsWith('en'))){
        const labels=JSON.parse(read('./locales/'+locale));
        for(const id of ids)assert.ok(labels['STMemoryBooks_'+icons[id][1]],locale+' '+id);
    }
});
test('picker keeps five columns, fills both dropdown columns and does not squeeze beside the trigger',()=>{
    assert.match(css,/\.stmb-sloth-icon-options \{[^}]*repeat\(5,minmax\(0,1fr\)\)/);
    assert.match(css,/\.stmb-sloth-mini-fields > \.stmb-sloth-select-row > select \{[^}]*width:100%[^}]*justify-self:stretch/);
    const picker=segment('function showSlothIconPicker(', 'function syncSlothRecallPicker(');
    assert.doesNotMatch(picker,/rightSpace/);
    assert.match(picker,/menu\.style\.maxWidth = ''/);
});
test('active settings, manual and automatic work stay scoped to current chat, including pre-progress and saving',()=>{
    const context={getStmbChatKey:()=> 'chatA',getSlothCollectionProgress:()=>context.progress,slothMiniLabel:x=>x,activeSlothMiniOperation:null,activeSlothAutomaticOperation:null,activeSlothCollectionButton:null,progress:null};
    const readStatus=vm.runInNewContext(segment('function readSlothMiniStatus()', 'function cancelSlothMiniOperation(')+';readSlothMiniStatus',context);
    assert.equal(readStatus(),null);
    for(const slot of ['activeSlothCollectionButton','activeSlothMiniOperation','activeSlothAutomaticOperation']){
        context[slot]={chatKey:'chatA',action:'collect',startedAt:123,saving:false};
        assert.equal(readStatus().startedAt,123);
        assert.equal(readStatus().cancellable,true);
        context[slot].saving=true;
        assert.equal(readStatus().saving,true);
        context[slot].chatKey='other';
        assert.equal(readStatus(),null);
        context[slot]=null;
    }
    context.progress={kind:'side',text:'Working',startedAt:456};
    assert.equal(readStatus().label,'side');
    context.progress=null;
    assert.equal(readStatus(),null);
});
test('activity icon keeps the selected glyph and uses CSS-only rotation with reduced-motion support',()=>{
    assert.match(js,/busyGlyph\.className = 'fa-solid fa-hourglass-half stmb-mini-hourglass'/);
    assert.match(js,/button\.append\(glyph,busyGlyph\)/);
    assert.match(css,/\.stmb-mini-busy > i:first-child \{ visibility:hidden; \}/);
    assert.match(css,/animation:stmb-mini-hourglass-spin 1\.8s linear infinite/);
    assert.match(css,/prefers-reduced-motion:reduce[^\n]*stmb-mini-hourglass::before \{ animation:none; \}/);
    assert.doesNotMatch(css,/stmb-mini-pulse/);
});
