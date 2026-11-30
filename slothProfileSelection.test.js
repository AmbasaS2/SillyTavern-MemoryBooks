import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSlothProfileChoice,getSlothProfileChoice,resolveSlothProfileChoice,setGlobalSlothProfileChoice,getSlothProfileOptionValue,resolveSlothReviewProfile,resolveSlothTranslationProfile} from './slothProfileSelection.js';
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

test('review choice inherits collection by default and never changes collection or workshop profiles',()=>{
    const s=settings(),collection=s.profiles[0];
    assert.equal(resolveSlothReviewProfile(s,collection),collection);
    s.moduleSettings.slothMaintenanceProfile=parseSlothProfileChoice(s,'st:workshop');
    s.moduleSettings.slothReviewProfile=parseSlothProfileChoice(s,'1');
    assert.equal(resolveSlothReviewProfile(s,collection),s.profiles[1]);
    s.profiles.reverse();
    assert.equal(resolveSlothReviewProfile(s,collection).profileKey,'b');
    s.profiles.shift();
    assert.equal(resolveSlothReviewProfile(s,collection),null);
    s.moduleSettings.slothReviewProfile=parseSlothProfileChoice(s,'st:reviewer');
    assert.deepEqual(resolveSlothReviewProfile(s,collection),{stConnectionProfileId:'reviewer'});
    assert.equal(s.moduleSettings.slothMaintenanceProfile.id,'workshop');
    delete s.moduleSettings.slothReviewProfile;
    assert.equal(resolveSlothReviewProfile(s,collection),collection);
});

test('translation model selection is independent and missing explicit profiles never fall back',()=>{
    const s=settings(),collection=s.profiles[0];
    s.moduleSettings.slothReviewProfile=parseSlothProfileChoice(s,'1');
    s.moduleSettings.slothMaintenanceProfile=parseSlothProfileChoice(s,'st:workshop');
    assert.equal(resolveSlothTranslationProfile(s,collection),collection);
    s.moduleSettings.slothSideTranslationProfile=parseSlothProfileChoice(s,'st:translator');
    assert.deepEqual(resolveSlothTranslationProfile(s,collection),{stConnectionProfileId:'translator'});
    assert.equal(resolveSlothReviewProfile(s,collection),s.profiles[1]);
    s.moduleSettings.slothSideTranslationProfile=parseSlothProfileChoice(s,'1');
    s.profiles.reverse();
    assert.equal(resolveSlothTranslationProfile(s,collection).profileKey,'b');
    s.profiles.shift();
    assert.equal(resolveSlothTranslationProfile(s,collection),null);
});
