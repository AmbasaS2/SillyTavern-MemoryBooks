import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {shouldShowSlothTutorial,slothBudgetRoleSnapshot} from "./slothOnboarding.js";
const ref={type:"character",avatarUrl:"a.png",fileName:"branch"};
test("only pending fresh installs with an active Sloth chat auto-open",()=>{
 assert.equal(shouldShowSlothTutorial({slothTutorialPending:true},ref,"sloth"),true);
 for(const settings of [{},{slothTutorialPending:false}])assert.equal(shouldShowSlothTutorial(settings,ref,"sloth"),false);
 assert.equal(shouldShowSlothTutorial({slothTutorialPending:true},ref,"original"),false);
 assert.equal(shouldShowSlothTutorial({slothTutorialPending:true},{type:"group"},"sloth"),false);
});
test("companion resolves only ready roles for the explicitly queried branch",()=>{
 const input={ref,mode:"sloth",chatKey:"branch-key",resolveRole:role=>({state:"ready",name:role+" branch"})};
 assert.deepEqual(slothBudgetRoleSnapshot(input),{avatar:"a.png",chatKey:"branch-key",nexus:"nexus branch",memory:"memory branch"});
 assert.equal(slothBudgetRoleSnapshot({...input,disabled:true,resolveRole:()=>assert.fail("disabled queried")}),null);
 assert.equal(slothBudgetRoleSnapshot({...input,mode:"original",resolveRole:()=>assert.fail("original queried")}),null);
 assert.deepEqual(slothBudgetRoleSnapshot({...input,resolveRole:role=>({state:role==="nexus"?"shared":"ready",name:role})}),{avatar:"a.png",chatKey:"branch-key",nexus:null,memory:"memory"});
 assert.equal(slothBudgetRoleSnapshot({...input,resolveRole:()=>({state:"ready",name:"same"})}),null);
});
test("onboarding contract has no observer, polling, requests or host events",()=>{
 const source=readFileSync(new URL("./slothOnboarding.js",import.meta.url),"utf8");
 assert.doesNotMatch(source,/MutationObserver|setInterval|setTimeout|fetch\(|addEventListener|eventSource/);
});
