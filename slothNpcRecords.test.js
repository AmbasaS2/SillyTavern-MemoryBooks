import test from 'node:test';
import assert from 'node:assert/strict';
import { SLOTH_NPC_RECORDS_ID,listSlothNpcRecords,stageSlothNpcMigration,readSlothNpcChanges,stageSlothNpcChange,hasSlothNpcChatBinding,canBindSlothNpcBook,listSlothNpcAdoptionEntries,stageSlothNpcAdoption,listSlothNpcWorkshopSources,applySlothNpcWorkshopRecall,stageSlothNpcWorkshopCopies,suggestSlothNpcWorkshopAdoptions,buildSlothNpcPrompt } from './slothNpcRecords.js';
import { scopeNexusWorldInfo,isManagedNexusWorld } from './nexusWorldInfoScope.js';
import { getSlothSideDestination, getRunnableSlothSidePresets, SLOTH_CREATE_SIDE_BOOK } from './slothSidePrompts.js';
import { stageSlothSideIdentityRename } from './slothSideIdentity.js';

const ref={type:'character',avatarUrl:'A.png',fileName:'main'};
const storyKey=JSON.stringify(['A.png','Nexus','Memory']);
const sourceName='Nexus',bookName='NPC book';
const initial={uid:5,comment:'NPC 001 - Imani',content:'Aliases: Captain\nImani kept the spare wick.',constant:true,key:['wick'],custom:{keep:true}};
const records={entries:{5:initial,6:{uid:6,comment:'NPC Index'},7:{uid:7,comment:'NPC - Lamp',position:7,outletName:'panel'},
    8:{uid:8,comment:'NPC - Mira',disable:true,content:'Mira lives nearby.'}}};
const migrate=()=>stageSlothNpcMigration({nexus:records,sourceName,ref,storyKey});
const source=[{id:0,mes:'Imani, known as Captain, lent Kato the wick.'}];

test('migration preserves source and UID, retaining disabled, index and outlet semantics',()=>{
    const before=structuredClone(records);
    const {book,skipped}=migrate();
    assert.deepEqual(records,before);
    assert.deepEqual(Object.keys(book.entries),['5','8']);
    assert.deepEqual(skipped.map(row=>row.reason),['index','protected']);
    assert.equal(book.entries[8].disable,true);
    assert.deepEqual(book.entries[5].custom,initial.custom);
    assert.equal(book.entries[5].content,initial.content);
    assert.deepEqual(book.entries[5].key,initial.key);
    assert.deepEqual(listSlothNpcRecords(book,storyKey)[0].aliases,['Captain']);
});

test('a shared legacy alias keeps both ambiguous records in the source',()=>{
    const nexus=structuredClone(records);
    nexus.entries[8].content='Aliases: Captain\nMira lives nearby.';
    const {book,skipped}=stageSlothNpcMigration({nexus,sourceName,ref,storyKey});
    assert.deepEqual(Object.keys(book.entries),[]);
    assert.deepEqual(skipped.filter(row=>row.reason==='ambiguous').map(row=>row.uid),[5,8]);
    assert.equal(nexus.entries[8].disable,true);
});

test('one reviewed response can update an established UID and create a different person',()=>{
    const {book}=migrate();
    const evidence=[{id:0,quote:source[0].mes}];
    const rows=[{uid:5,name:'Imani',aliases:['Captain'],text:'Imani lent Kato the wick.',evidence},
        {uid:null,name:'Kato',aliases:[],text:'Kato borrowed the wick.',evidence}];
    const args={records:listSlothNpcRecords(book,storyKey),source};
    const changes=readSlothNpcChanges(JSON.stringify({records:rows}),args);
    const saved=changes.reduce((current,change)=>stageSlothNpcChange(current,change,{ref,storyKey,
        createEntry:()=>({uid:9}),recall:'keyword',content:change.text,keywords:['new cue']}),book);
    assert.deepEqual(Object.keys(saved.entries),['5','8','9']);
    assert.equal(saved.entries[5].content,rows[0].text);
    assert.equal(saved.entries[5].constant,true);
    assert.deepEqual(saved.entries[5].key,['wick']);
    assert.equal(saved.entries[9].comment,'NPC - Kato');
    assert.equal(readSlothNpcChanges(JSON.stringify({records:[{...rows[1],name:'Captain'}]}),args).length,1);
    assert.equal(readSlothNpcChanges(JSON.stringify({records:[{...rows[0],evidence:[]}]}),args).length,1);
    assert.throws(()=>readSlothNpcChanges(JSON.stringify({records:[{...rows[0],uid:999}]}),args),/UID/);
});

test('a linked copy replaces the migrated source in this story only',()=>{
    const {book}=migrate();
    const settings={nexusCharacterRoles:{'A.png':{nexus:'Nexus',memory:'Memory'}},
        moduleSettings:{slothSideBooks:{[JSON.stringify(['A.png',SLOTH_NPC_RECORDS_ID])]:bookName}}};
    const a={...initial,world:sourceName},b={...book.entries[5],world:bookName};
    function filter(entries){
        const lists={characterLore:entries};
        scopeNexusWorldInfo(lists,{settings,ref,chatKey:'character:A.png:main',avatar:'A.png'});
        return lists.characterLore;
    }
    assert.deepEqual(filter([a,b]),[b]);
    const updated={...a,content:'Imani gave away the wick.'};
    assert.deepEqual(filter([updated,b]),[updated]);
    assert.deepEqual(filter([a]),[a]);
    assert.deepEqual(filter([b]),[]);
    delete settings.moduleSettings.slothSideBooks;
    assert.deepEqual(filter([a,b]),[a]);
});

test('renaming Nexus retargets NPC metadata, matching history and migration provenance',()=>{
    const {book}=migrate();
    const change={type:'lorebook',oldBook:'Nexus',newBook:'Renamed Nexus'};
    const next=stageSlothSideIdentityRename(book,change);
    const renamed=JSON.stringify(['A.png','Renamed Nexus','Memory']);
    assert.equal(next.extensions.stmbSlothNpcBook.storyKey,renamed);
    assert.equal(next.entries[5].STMB_sidePromptHistory.storyKey,renamed);
    assert.equal(next.entries[5].STMB_slothNpcRecord.storyKey,renamed);
    assert.equal(next.entries[5].STMB_slothNpcRecord.origin.book,'Renamed Nexus');
    assert.equal(next.entries[5].uid,5);
    assert.equal(stageSlothSideIdentityRename(next,change),null);
});

test('a chat with a distinct pair selects its own NPC destination, while a shared pair uses the character destination',()=>{
    const main=JSON.stringify(['A.png',SLOTH_NPC_RECORDS_ID]),au={...ref,fileName:'alternate'};
    const key='character:A.png:alternate';
    const settings={nexusCharacterRoles:{'A.png':{nexus:'Nexus',memory:'Memory'}},
        nexusChatRoleOverrides:{[key]:{version:1,avatar:'A.png',nexus:'AU Nexus',memory:'AU Memory'}},
        moduleSettings:{slothSideBooks:{[main]:'Main NPC'},slothSideChatBooks:{
            [JSON.stringify(['A.png','alternate',SLOTH_NPC_RECORDS_ID])]:'AU NPC',
        }}};
    assert.equal(hasSlothNpcChatBinding(settings,au),true);
    assert.equal(getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,au).book,'AU NPC');
    assert.equal(getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,ref).book,'Main NPC');
    Object.assign(settings.nexusChatRoleOverrides[key],settings.nexusCharacterRoles['A.png']);
    assert.equal(hasSlothNpcChatBinding(settings,au),false);
    assert.equal(getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,au).book,'Main NPC');
});

test('adoption preserves entry UIDs, text and flags, only approved records become managed',()=>{
    const book={entries:{5:initial,6:{uid:6,comment:'NPC Index',content:'index'},17:{uid:17,comment:'Mira',content:'Mira lives nearby.',disable:true,key:['Mira']},18:{uid:18,comment:'Other',content:'unchanged'}},extensions:{keep:true}};
    const before=structuredClone(book);
    const review=listSlothNpcAdoptionEntries(book,storyKey);
    assert.deepEqual(review.candidates.map(row=>[row.uid,row.suggested]),[[5,true],[17,false],[18,false]]);
    const {staged}=stageSlothNpcAdoption({book,identities:[{uid:5,name:'Imani'},{uid:17,name:'Mira'}],ref,storyKey,nexus:records,sourceName:'Nexus'});
    assert.deepEqual(book,before);
    assert.equal(staged.entries[5].STMB_slothNpcRecord.origin.uid,5);
    assert.equal(staged.entries[17].content,book.entries[17].content);
    assert.equal(staged.entries[17].disable,true);
    assert.deepEqual(staged.entries[17].key,['Mira']);
    assert.deepEqual(staged.entries[18],book.entries[18]);
    assert.equal(staged.extensions.keep,true);
    assert.deepEqual(listSlothNpcRecords(staged,storyKey).map(row=>row.uid),[5,17]);
    assert.throws(()=>stageSlothNpcAdoption({book,identities:[{uid:5,name:'Imani'},{uid:17,name:'Captain'}],ref,storyKey}),/multiple records/);
    assert.throws(()=>listSlothNpcAdoptionEntries(staged,'foreign-story'),/different story/);
});
test('NPC book cannot also be a managed Nexus, Memory or another side destination',()=>{
    const settings={nexusCharacterRoles:{'A.png':{nexus:'Nexus',memory:'Memory'},'B.png':{nexus:'Other Nexus'}},
        moduleSettings:{slothSideBooks:{[JSON.stringify(['A.png',SLOTH_NPC_RECORDS_ID])]:'NPC',[JSON.stringify(['B.png',SLOTH_NPC_RECORDS_ID])]:'Other NPC',[JSON.stringify(['A.png','sloth-diary'])]:'Diary'}}};
    for(const name of ['Nexus','Memory','Other Nexus','Other NPC','Diary'])assert.equal(canBindSlothNpcBook(settings,ref,name,false),false,name);
    assert.equal(canBindSlothNpcBook(settings,ref,'NPC',false),true);
    assert.equal(canBindSlothNpcBook(settings,ref,'NPC',true),false);
    assert.equal(canBindSlothNpcBook(settings,ref,'Existing NPC',false),true);
});


test('a character NPC destination is protected from Original memory writes, but blank roles are not reserved',()=>{
    const settings={moduleSettings:{slothSideBooks:{[JSON.stringify(['A.png',SLOTH_NPC_RECORDS_ID])]:'NPC'}}};
    assert.equal(isManagedNexusWorld(settings,'NPC'),true);
    settings.moduleSettings.slothSideBooks[JSON.stringify(['A.png',SLOTH_NPC_RECORDS_ID])]='';
    assert.equal(isManagedNexusWorld(settings,''),false);
});


test('NPC workshop can create an empty named destination, copy into it and preserve source',()=>{
    const empty=stageSlothNpcAdoption({book:{entries:{}},identities:[],ref,storyKey}).staged;
    const snapshot=structuredClone(records);
    const result=stageSlothNpcWorkshopCopies({book:empty,nexus:records,selectedUids:[5,8],sourceName,ref,storyKey});
    assert.deepEqual(result.copied.map(row=>row.targetUid),[5,8]);
    assert.deepEqual(records,snapshot);
    const vector=applySlothNpcWorkshopRecall(result.staged,storyKey,'vector');
    assert.equal(vector.entries[5].vectorized,true);
    assert.equal(vector.entries[5].constant,false);
    assert.equal(vector.entries[8].disable,true);
    assert.equal(vector.extensions.stmbSlothNpcBook.recall,'vector');
});

test('NPC workshop copies around UID collision and proposes differing same-person content',()=>{
    const target={entries:{5:{uid:5,comment:'Unrelated',content:'Keep this.'},10:{uid:10,comment:'NPC - Imani',content:'Imani lived by the river.'}}};
    const adopted=stageSlothNpcAdoption({book:target,identities:[{uid:10,name:'Imani'}],ref,storyKey}).staged;
    const result=stageSlothNpcWorkshopCopies({book:adopted,nexus:records,selectedUids:[5,8],sourceName,ref,storyKey});
    assert.deepEqual(result.review,[5]);
    assert.equal(result.staged.entries[10].content,target.entries[10].content);
    assert.deepEqual(result.staged.entries[5],target.entries[5]);
    const empty=stageSlothNpcAdoption({book:{entries:{5:target.entries[5]}},identities:[],ref,storyKey}).staged;
    const copied=stageSlothNpcWorkshopCopies({book:empty,nexus:records,selectedUids:[5],sourceName,ref,storyKey});
    assert.equal(copied.copied[0].targetUid,0);
    assert.equal(copied.staged.entries[0].STMB_slothNpcRecord.origin.uid,5);
    assert.deepEqual(copied.staged.entries[5],target.entries[5]);
});

test('NPC workshop discovers directories, preserves unrelated entries and excludes foreign story',()=>{
    const sourceBook={entries:{1:{uid:1,comment:'NPC Directory',content:'## Imani\nKeeper.'},
        2:{uid:2,comment:'Other',content:'Other details.'},
        3:{uid:3,comment:'NPC - Mira',content:'Foreign.',STMB_sidePromptHistory:{storyKey:'foreign'}},
        4:{uid:4,comment:'PanelAssets',content:'=== NPC DIRECTORY ==='},
        5:{uid:5,comment:'NPC - Protected',content:'Panel source.',position:7},
        6:{uid:6,comment:'NPC Directory',content:'Outlet source.',outletName:'Panel'},
        7:{uid:7,comment:'NPC - Imani',content:'Valid source.'}}};
    assert.deepEqual(listSlothNpcWorkshopSources(sourceBook,storyKey).map(row=>row.uid),[1,7]);
    const prompt=buildSlothNpcPrompt({records:[],source:[{id:0,mes:'Imani'}],fromLorebook:true});
    assert.match(prompt,/historical records/);
    assert.match(prompt,/Split directories/);
});

test('NPC workshop suggests only one canonical adoption among duplicate names',()=>{
    const existing={entries:{1:{uid:1,comment:'NPC - Imani',content:'First.'},
        2:{uid:2,comment:'NPC 02 - Imani',content:'Second.'}}};
    assert.deepEqual(suggestSlothNpcWorkshopAdoptions(existing,storyKey),[1]);
});

test('NPC destination is opt-in and cannot auto-create through a legacy sentinel',()=>{
    const key=JSON.stringify([ref.avatarUrl,SLOTH_NPC_RECORDS_ID]);
    const settings={moduleSettings:{slothSideCharacterLinks:{[key]:true},slothSideBooks:{}}};
    assert.deepEqual(getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,ref),{book:'',create:false,entry:null});
    assert.ok(!getRunnableSlothSidePresets(settings,ref).some(p=>p.id===SLOTH_NPC_RECORDS_ID));
    settings.moduleSettings.slothSideBooks[key]=SLOTH_CREATE_SIDE_BOOK;
    assert.deepEqual(getSlothSideDestination(settings,SLOTH_NPC_RECORDS_ID,ref),{book:'',create:false,entry:null});
    assert.ok(!getRunnableSlothSidePresets(settings,ref).some(p=>p.id===SLOTH_NPC_RECORDS_ID));
    settings.moduleSettings.slothSideBooks[key]=bookName;
    assert.equal(getRunnableSlothSidePresets(settings,ref).find(p=>p.id===SLOTH_NPC_RECORDS_ID).destination.book,bookName);
});

test('empty NPC inventory ignores model numbering on new records, while established updates use real IDs',()=>{
    const rows=[{uid:12,name:'Imani',content:'One person.'},{uid:12,name:'Kato',text:'Another person.'}];
    const changes=readSlothNpcChanges(JSON.stringify({records:rows}),{records:[],source});
    assert.deepEqual(changes.map(row=>row.uid),[null,null]);
    assert.match(buildSlothNpcPrompt({records:[],source}),/inventory is empty/);
    const {book}=migrate(),args={records:listSlothNpcRecords(book,storyKey),source};
    const known={uid:'5',text:'Updated Imani.'};
    assert.equal(readSlothNpcChanges(JSON.stringify({records:[known,known]}),args).length,1);
    assert.equal(readSlothNpcChanges(JSON.stringify({records:[{action:'create',uid:5,name:'Kato',text:'New person.'}]}),args)[0].uid,null);
    assert.throws(()=>readSlothNpcChanges(JSON.stringify({records:[{uid:99,name:'Wrong',text:'Bad update.'}]}),args),/UID/);
});

test('reviewed keywords are applied to an existing keyword-recalled NPC without changing identity or recall flags',()=>{
    const {book}=migrate();
    Object.assign(book.entries[5],{constant:false,vectorized:false,disable:false,selective:true});
    const before=structuredClone(book);
    const [change]=readSlothNpcChanges(JSON.stringify({records:[{uid:5,text:'Imani lent the wick.',keywords:'wick, Captain'}]}),{records:listSlothNpcRecords(book,storyKey),source});
    assert.deepEqual(change.keywords,['wick','Captain']);
    const saved=stageSlothNpcChange(book,change,{ref,storyKey,recall:'keyword',content:change.text,keywords:['reviewed cue'],createEntry:()=>{throw Error('Unexpected creation');}});
    assert.deepEqual(saved.entries[5].key,['reviewed cue']);
    assert.equal(saved.entries[5].constant,false);assert.equal(saved.entries[5].selective,true);
    assert.equal(saved.entries[5].uid,5);assert.deepEqual(book,before);
});


test('explicit NPC injection changes preserve the default for future records and allow a managed disabled record',()=>{
    const {book}=migrate();
    book.extensions.stmbSlothNpcBook.recall='vector';
    const changed=applySlothNpcWorkshopRecall(book,storyKey,'constant',{includeDisabled:true,updateDefault:false});
    assert.equal(changed.entries[8].disable,false);
    assert.equal(changed.entries[8].constant,true);
    assert.equal(changed.extensions.stmbSlothNpcBook.recall,'vector');
    assert.equal(book.entries[8].disable,true);
});
