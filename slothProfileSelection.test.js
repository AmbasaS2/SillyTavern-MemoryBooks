import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSlothProfileChoice,getSlothProfileChoice,resolveSlothProfileChoice,setGlobalSlothProfileChoice,getSlothProfileOptionValue} from './slothProfileSelection.js';
const settings=()=>({defaultProfile:0,profiles:[{profileKey:'a',name:'A'},{profileKey:'b',name:'B'}],moduleSettings:{slothProfileName:'B',slothConnectionProfileId:''}});
test('existing global choice is retained; remembered chat profile and workshop override are independent',()=>{
    const s=settings(),a={slothChatProfile:parseSlothProfileChoice(s,'0')},b={};
    assert.equal(getSlothProfileOptionValue(s,getSlothProfileChoice(s,a)),'0');
    assert.equal(getSlothProfileOptionValue(s,getSlothProfileChoice(s,b)),'1');
    s.moduleSettings.slothMaintenanceProfile=parseSlothProfileChoice(s,'st:workshop');
    assert.equal(resolveSlothProfileChoice(s,getSlothProfileChoice(s,a,true)).stConnectionProfileId,'workshop');
    assert.equal(resolveSlothProfileChoice(s,getSlothProfileChoice(s,a)).profileIndex,0);
    assert.equal(s.moduleSettings.slothProfileName,'B');
});
test('stable key survives rename and reorder; deleted explicitly selected key never resolves to another index',()=>{
    const s=settings(),markers={slothChatProfile:parseSlothProfileChoice(s,'1')};
    s.profiles.reverse();s.profiles[0].name='renamed';
    assert.equal(getSlothProfileOptionValue(s,getSlothProfileChoice(s,markers)),'0');
    s.profiles.shift();
    assert.equal(resolveSlothProfileChoice(s,getSlothProfileChoice(s,markers)).profileIndex,-1);
    assert.equal(getSlothProfileOptionValue(s,getSlothProfileChoice(s,markers)),'missing');
});
test('setting shared profile preserves existing fields and stores a stable key',()=>{
    const s=settings();assert.equal(setGlobalSlothProfileChoice(s,parseSlothProfileChoice(s,'0')),true);
    assert.equal(s.moduleSettings.slothProfileName,'A');assert.equal(s.moduleSettings.slothProfileKey,'a');
    assert.equal(parseSlothProfileChoice(s,'inherit'),null);
});
