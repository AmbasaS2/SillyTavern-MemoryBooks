// SPDX-License-Identifier: AGPL-3.0-only
// Keep chat and workshop choices separate from the existing global collection choice.
// Stable Memory Books profile keys survive reordering and renaming.
export function parseSlothProfileChoice(settings,value){
    const raw=String(value??'');
    if(raw.startsWith('st:')&&raw.length>3)return {kind:'connection',id:raw.slice(3)};
    if(!/^\d+$/.test(raw))return null;
    const key=settings?.profiles?.[Number(raw)]?.profileKey;
    return typeof key==='string'&&key?{kind:'profile',key}:null;
}
export function globalSlothProfileChoice(settings){
    const params=settings.moduleSettings||{},profiles=settings.profiles||[];
    if(params.slothConnectionProfileId)return {kind:'connection',id:String(params.slothConnectionProfileId)};
    // Only legacy settings without a stable key may resolve by name.
    // An externally removed explicit choice must not silently route to a different AI.
    if(params.slothProfileKey)return {kind:'profile',key:params.slothProfileKey};
    const profile=profiles.find(p=>p.name===params.slothProfileName)||profiles[settings.defaultProfile]||profiles[0];
    return profile?.profileKey?{kind:'profile',key:profile.profileKey}:null;
}
export function resolveSlothProfileChoice(settings,choice){
    const profiles=settings.profiles||[];
    const fallback=Number.isInteger(settings.defaultProfile)&&profiles[settings.defaultProfile]?settings.defaultProfile:0;
    if(choice?.kind==='connection'&&typeof choice.id==='string'&&choice.id)return {profileIndex:fallback,stConnectionProfileId:choice.id};
    if(choice?.kind==='profile'&&typeof choice.key==='string'){
        const profileIndex=profiles.findIndex(p=>p.profileKey===choice.key);
        // A deleted remembered profile must not silently send a request to another provider.
        return {profileIndex,stConnectionProfileId:''};
    }
    return {profileIndex:fallback,stConnectionProfileId:''};
}
export function getSlothProfileChoice(settings,markers,maintenance=false){
    return (maintenance&&settings.moduleSettings?.slothMaintenanceProfile)||markers?.slothChatProfile||globalSlothProfileChoice(settings);
}
export function getSlothProfileOptionValue(settings,choice){
    const config=resolveSlothProfileChoice(settings,choice);
    return config.stConnectionProfileId?'st:'+config.stConnectionProfileId:config.profileIndex<0?'missing':String(config.profileIndex);
}
export function setGlobalSlothProfileChoice(settings,choice){
    const params=settings.moduleSettings;
    if(choice?.kind==='connection'){
        params.slothConnectionProfileId=choice.id;
    }else if(choice?.kind==='profile'){
        const index=settings.profiles.findIndex(p=>p.profileKey===choice.key);
        if(index<0)return false;
        const profile=settings.profiles[index];
        settings.defaultProfile=index;
        params.slothConnectionProfileId='';
        params.slothProfileName=profile.name;
        params.slothProfileKey=choice.key;
    }else return false;
    return true;
}

// The two workspaces share Memory Books profile choices. Direct ST connection
// IDs are still Sloth-only; do not substitute a different Original provider.
export function setSlothChatProfileChoice(settings,markers,choice){
    if(!choice){
        delete markers.slothChatProfile;
        delete markers.memoryProfileKey;
        return true;
    }
    if(choice.kind==='profile'){
        if(!settings.profiles?.some(p=>p.profileKey===choice.key))return false;
        markers.memoryProfileKey=choice.key;
    }else if(choice.kind!=='connection'||typeof choice.id!=='string'||!choice.id)return false;
    markers.slothChatProfile=structuredClone(choice);
    return true;
}

/** On an explicit profile deletion, move the shared choice to the surviving default.
 * A stale choice from outside this UI stays missing until explicitly reselected.
 * Chat-specific and independent AI overrides must not be rewritten.
 */
export function resetDeletedGlobalSlothProfile(settings,deletedProfile,previousChoice){
    const params=settings.moduleSettings||{};
    if(params.slothConnectionProfileId||!deletedProfile?.profileKey||
        previousChoice?.kind!=='profile'||previousChoice.key!==deletedProfile.profileKey||
        (params.slothProfileKey?params.slothProfileKey!==deletedProfile.profileKey:
            !params.slothProfileName||params.slothProfileName!==deletedProfile.name)||
        settings.profiles.some(p=>p.profileKey===deletedProfile.profileKey))return null;
    const {profileIndex}=resolveSlothProfileChoice(settings,null);
    const fallback=parseSlothProfileChoice(settings,String(profileIndex));
    return fallback&&setGlobalSlothProfileChoice(settings,fallback)?settings.profiles[profileIndex]:null;
}

/** An explicit missing review profile stays missing; never fall back to another paid provider. */
export function resolveSlothReviewProfile(settings,collectionProfile,choice=settings?.moduleSettings?.slothReviewProfile){
    if(!choice)return collectionProfile;
    if(choice.kind!=='connection'&&choice.kind!=='profile')return null;
    const resolved=resolveSlothProfileChoice(settings,choice);
    return resolved.stConnectionProfileId?{stConnectionProfileId:resolved.stConnectionProfileId}:
        choice.kind==='profile'?(settings.profiles?.[resolved.profileIndex]??null):null;
}

/** A translation override is independent of summary review and Workshop. */
export function resolveSlothTranslationProfile(settings,collectionProfile){
    return resolveSlothReviewProfile(settings,collectionProfile,settings?.moduleSettings?.slothSideTranslationProfile??null);
}
