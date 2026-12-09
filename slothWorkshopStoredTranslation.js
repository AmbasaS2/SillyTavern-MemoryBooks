// Read-only, operation-local bridge to Lorebook Manager records.
import {managerTranslatedTitle,managerTranslatedBody} from './lore-manager-translations.js';
import {sceneNumberFromTitle,workshopSceneTitle} from './nexusSceneRotation.js';

export function createWorkshopStoredLookup(books,legacySettings){
    const values=new Map();
    const add=(source,value)=>{
        if(typeof source!=='string'||!source||!value||source===value)return;
        if(values.has(source)&&values.get(source)!==value)values.set(source,null);
        else if(!values.has(source))values.set(source,value);
    };
    for(const {name,book,snapshot} of books){
        for(const raw of Object.values(book?.entries||{})){
            const key=name+'\u241f'+raw.uid;
            const cached=snapshot?.records?.[key]??legacySettings?.translations?.[key];
            if(!cached)continue;
            const entry={...raw,world:name};
            let title=managerTranslatedTitle(entry,snapshot,legacySettings);
            if(!title&&sceneNumberFromTitle(entry.comment)){
                const previous=cached?.fields?.comment?.source;
                if(sceneNumberFromTitle(previous)&&workshopSceneTitle(previous)===workshopSceneTitle(entry.comment)){
                    const translated=managerTranslatedTitle({...entry,comment:previous},snapshot,legacySettings);
                    if(translated)title=String(sceneNumberFromTitle(entry.comment)).padStart(3,'0')+' - '+workshopSceneTitle(translated);
                }
            }
            add(entry.comment,title);
            add(entry.content,managerTranslatedBody(entry,snapshot,legacySettings));
        }
    }
    return source=>values.get(source)||null;
}
