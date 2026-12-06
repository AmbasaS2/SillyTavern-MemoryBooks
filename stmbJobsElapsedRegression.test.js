import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./stmbJobs.js',import.meta.url),'utf8');
test('elapsed clock touches only live jobs and skips hidden tabs and closed panels',()=>{
    const get=name=>source.match(new RegExp('^function '+name+'\\([^]*?^}','m'))[0];
    const terminal=new Set(['completed','failed','blocked','canceled']);
    const running={id:'active',state:'running',startedAt:1000};
    const queued={id:'queued',state:'queued',createdAt:2000};
    const finished={id:'done',state:'completed',startedAt:1000,finishedAt:2000};
    const labels=[{dataset:{stmbJobClock:'active'},textContent:'0s'},{dataset:{stmbJobClock:'queued'},textContent:'0s'},
        {dataset:{stmbJobClock:'done'},textContent:'1s'}];
    let callback,intervals=0,clears=0,scans=0,visible=true,hidden=false;
    const store={runningJobs:[running],queue:[queued,finished],get recentHistory(){throw Error('clock must not read history');}};
    const ctx={jobsPanel:{classList:{contains:()=>visible}},TERMINAL_STATES:terminal,
        setInterval:fn=>{callback=fn;return ++intervals;},clearInterval:()=>clears++,
        document:{get hidden(){return hidden;}},jobStores:new Map([['A',store]]),getStmbChatKey:()=> 'A',
        getRunningJobs:s=>s.runningJobs,jobsRows:{querySelectorAll(){scans++;return labels;}},
        Date:{now:()=>5000}};
    const run=new Function(...Object.keys(ctx),'let jobsElapsedTimer=null;\n'+get('formatElapsed')+'\n'+get('syncJobsElapsedTimer')+'\nreturn syncJobsElapsedTimer;')(...Object.values(ctx));
    run([running,queued,finished]);run([running]);assert.equal(intervals,1);
    callback();assert.deepEqual(labels.map(x=>x.textContent),['4s','3s','1s']);
    hidden=true;callback();assert.equal(scans,1);
    visible=false;run([running]);assert.equal(clears,1);
});
