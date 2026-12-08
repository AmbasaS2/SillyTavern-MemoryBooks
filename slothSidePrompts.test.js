import test from 'node:test';
import assert from 'node:assert/strict';
import { canContinueSlothSideEntry, getSlothSideDestination, getSlothSidePresets, getRunnableSlothSidePresets, getStandaloneSlothSidePresets, pickSlothSidePresets,
    SLOTH_CREATE_SIDE_BOOK, SLOTH_DIARY_ID, slothSideBookName, slothSideBookOwner, planSlothSavedSideBindings } from './slothSidePrompts.js';
import { scopeNexusWorldInfo } from './nexusWorldInfoScope.js';

test('one run can select independent Side Prompts, including an always-on custom prompt', () => {
    const npc = { id: 'sloth-abc', name: 'NPC', text: 'Record recurring characters.', responseFormat: 'Name and role' };
    const diary = { id: 'sloth-def', name: 'Diary', text: 'Write a diary.' };
    const ref = { type: 'character', avatarUrl: 'mira.png', fileName: 'chat' };
    const npcLink = JSON.stringify([ref.avatarUrl, npc.id]);
    const diaryLink = JSON.stringify([ref.avatarUrl, diary.id]);
    const settings = { moduleSettings: { slothSidePresets: [npc, diary],
        slothSideRecallModes: { [npc.id]: 'constant' },
        slothSideCharacterLinks: { [npcLink]: true, [diaryLink]: true },
        slothSideBooks: { [npcLink]: 'Nexus', [diaryLink]: SLOTH_CREATE_SIDE_BOOK } } };
    assert.deepEqual(pickSlothSidePresets(settings, [], ref), []);
    const selected = pickSlothSidePresets(settings, [npc.id, npc.id, diary.id, 'unknown'], ref);
    assert.deepEqual(selected, [
        { ...npc, recall: 'constant', destination: { book: 'Nexus', create: false, entry: null } },
        { ...diary, responseFormat: '', recall: 'disabled', destination: { book: '', create: true, entry: null } },
    ]);
    delete settings.moduleSettings.slothSideBooks[npcLink];
    delete settings.moduleSettings.slothSideCharacterLinks[diaryLink];
    assert.deepEqual(pickSlothSidePresets(settings, [npc.id, diary.id], ref).map(p=>p.id), [diary.id]);
    assert.deepEqual(getRunnableSlothSidePresets(settings,ref),[]);
    assert.deepEqual(getSlothSideDestination(settings, npc.id, ref), { book: '', create: false, entry: null });
    assert.deepEqual(pickSlothSidePresets(settings, [npc.id, diary.id], { ...ref, avatarUrl: 'other.png' }), []);
});

test('the canonical Diary uses character-specific books and chat-specific continuation targets', () => {
    const avatar = 'mira.png';
    const fileName = 'chapter-a';
    const ref = { type: 'character', avatarUrl: avatar, fileName };
    const entry = { book: 'Archive', uid: 5, title: 'My diary' };
    const settings = { moduleSettings: {
        slothSideBooks: { [JSON.stringify([avatar, SLOTH_DIARY_ID])]: 'Archive' },
        slothSideCharacterLinks: { [JSON.stringify([avatar, SLOTH_DIARY_ID])]: true },
        slothSideEntries: { [JSON.stringify([avatar, fileName, SLOTH_DIARY_ID])]: entry },
    } };
    const [diary] = pickSlothSidePresets(settings, [SLOTH_DIARY_ID], ref);
    assert.match(diary.text, /PRIVATE DIARY as a first-person record/);
    assert.match(diary.responseFormat, /DIARY \(DON'T READ IT\) — \{\{char\}\}/u);
    assert.equal(diary.recall, 'disabled');
    assert.deepEqual(diary.destination, { book: 'Archive', create: false, entry });
    assert.deepEqual(pickSlothSidePresets(settings, [SLOTH_DIARY_ID], { ...ref, fileName: 'chapter-b' })[0].destination,
        { book: 'Archive', create: false, entry: null });
    assert.deepEqual(pickSlothSidePresets(settings, [SLOTH_DIARY_ID], { ...ref, avatarUrl: 'other.png' }), []);
    assert.ok(!getSlothSidePresets(settings).some(preset => preset.id === 'sloth-little-things'));
    const record = { uid: 5, comment: 'Private journal', content: 'Earlier diary.' };
    assert.ok(canContinueSlothSideEntry(record, SLOTH_DIARY_ID, ref));
    assert.ok(!canContinueSlothSideEntry({ ...record, STMB_chatId: 'chapter-b' }, SLOTH_DIARY_ID, ref));
    assert.ok(!canContinueSlothSideEntry({ ...record, position: 7 }, SLOTH_DIARY_ID, ref));
    assert.ok(!canContinueSlothSideEntry({ ...record, comment: 'Core Memory' }, SLOTH_DIARY_ID, ref));
});

test('Dedicated Side Prompt books have character-readable names and avoid unrelated existing names', () => {
    const character = { name: '캐서린 / Mira' };
    assert.equal(slothSideBookName(character, [], 'ababcd'), '캐서린 Mira-MemoryBook Side Prompt');
    assert.equal(slothSideBookName(character, ['캐서린 mira-memorybook side prompt'], 'ababcd'),
        '캐서린 Mira-MemoryBook Side Prompt - ababcd');
    assert.equal(slothSideBookName(character, [], '', '메모리북 사이드 프롬프트'), '캐서린 Mira-메모리북 사이드 프롬프트');
    assert.equal(slothSideBookOwner({ extensions: { stmbSlothSideBook: { version: 1, avatar: 'mira.png' } } }), 'mira.png');
    assert.equal(slothSideBookOwner({ extensions: { stmbSlothSideBook: { version: 2, avatar: 'mira.png' } } }), '');
});

test('Little Things stays in its source chat and replaces only the same previous Nexus prompt in recall', () => {
    const avatar = 'mira.png';
    const ref = { type: 'character', avatarUrl: avatar, fileName: 'chapter-a' };
    const history = { version: 1, templateKey: 'sloth-abc', titleSource: 'name',
        chatKey: JSON.stringify(['character', avatar, ref.fileName]) };
    const note = { world: 'Nexus', STMB_slothSideNote: true, STMB_sidePromptHistory: history };
    const dedicated = { ...note, world: 'Little Things', STMB_slothSideBook: true, disable: true };
    const other = { ...note, STMB_sidePromptHistory: { ...history, templateKey: 'sloth-def' } };
    const core = { world: 'Nexus', constant: true };
    const settings = { nexusCharacterRoles: { [avatar]: { nexus: 'Nexus', memory: 'Memory' } } };
    const lists = { globalLore: [note, other, core], characterLore: [dedicated] };
    scopeNexusWorldInfo(lists, { settings, ref, avatar });
    assert.deepEqual(lists.globalLore, [other, core]);
    assert.deepEqual(lists.characterLore, [dedicated]);
    scopeNexusWorldInfo(lists, { settings, ref: { ...ref, fileName: 'chapter-b' }, avatar });
    assert.deepEqual(lists.globalLore, [core]);
    assert.deepEqual(lists.characterLore, []);
});

test('reader-facing built-ins are distinct, optional, and support all four recall modes', () => {
    const settings = {moduleSettings:{}};
    const presets = getSlothSidePresets(settings);
    assert.deepEqual(presets.map(p=>p.id), ['sloth-diary','sloth-npc-records','sloth-memorable-quotes']);
    assert.ok(presets.every(p=>p.builtin));
    assert.match(presets[1].text, /Individual NPC records/);
    assert.match(presets[2].text, /verbatim/);
    const ref={type:'character',avatarUrl:'test.png',fileName:'a'};
    const legacy=JSON.stringify([ref.avatarUrl,'sloth-npc-directory']);
    settings.moduleSettings.slothSideBooks={[legacy]:'Notes'};
    assert.ok(getSlothSidePresets(settings).some(p=>p.id==='sloth-npc-directory'));
    for(const p of presets){
        const link=JSON.stringify([ref.avatarUrl,p.id]);
        settings.moduleSettings.slothSideCharacterLinks={[link]:true};
        settings.moduleSettings.slothSideBooks={[link]:'Notes'};
        delete settings.moduleSettings.slothSideRecallModes;
        assert.equal(pickSlothSidePresets(settings,[p.id],ref)[0].recall,'disabled');
        for(const recall of ['disabled','constant','vector','keyword']){
            settings.moduleSettings.slothSideRecallModes={[p.id]:recall};
            assert.equal(pickSlothSidePresets(settings,[p.id],ref)[0].recall,recall);
        }
    }
});

test('settings card and command links share one per-character record; all is limited to configured presets',async()=>{
    const {getConfiguredSlothSidePresets,setSlothSideLinked,isSlothSideLinked,getSlothSidePresets}=await import('./slothSidePrompts.js');
    const ref={type:'character',avatarUrl:'A.png',fileName:'chat'},other={...ref,avatarUrl:'B.png'};
    const [diary,npc]=getSlothSidePresets({});
    const settings={moduleSettings:{slothSideSlots:{'A.png':[diary.id]},slothSideCharacterLinks:{}}};
    assert.deepEqual(getConfiguredSlothSidePresets(settings,ref).map(p=>p.id),[diary.id]);
    assert.equal(setSlothSideLinked(settings,diary.id,ref,true),true);
    assert.equal(setSlothSideLinked(settings,diary.id,ref,true),false);
    assert.equal(isSlothSideLinked(settings,diary.id,other),false);
    assert.equal(setSlothSideLinked(settings,npc.id,other,true),true);
    assert.equal(setSlothSideLinked(settings,diary.id,ref,false),true);
    assert.equal(isSlothSideLinked(settings,npc.id,other),true);
    assert.deepEqual(getConfiguredSlothSidePresets(settings,ref).map(p=>p.id),[diary.id]);
});

test('Side Prompt destinations respect linked-only selection while retaining an existing assignment',async()=>{
    const {listSlothSideDestinationChoices}=await import('./slothSidePrompts.js');
    const names=['Nexus','Memory','Unrelated','Reserved','Nexus'],linked=['Nexus','Memory','Reserved'];
    const allowed=name=>name!=='Reserved';
    assert.deepEqual(listSlothSideDestinationChoices(names,linked,{allowed}).map(x=>x.name),['Nexus','Memory']);
    assert.deepEqual(listSlothSideDestinationChoices(names,linked,{linkedOnly:false,allowed}).map(x=>x.name),['Nexus','Memory','Unrelated']);
    const retained=listSlothSideDestinationChoices(names,linked,{current:'Unrelated',allowed});
    assert.deepEqual(retained.at(-1),{name:'Unrelated',linked:false,retained:true});
    assert.deepEqual(listSlothSideDestinationChoices(names,linked,{current:'Reserved',allowed}).at(-1),{name:'Reserved',linked:true,retained:true});
});

test('standalone choice includes configured unchecked prompts, while follow-ups and trackers retain their checked contract',()=>{
    const [diary,npc,quotes]=getSlothSidePresets({});
    const ref={type:'character',avatarUrl:'A.png',fileName:'chat'};
    const key=id=>JSON.stringify([ref.avatarUrl,id]);
    const settings={moduleSettings:{
        slothSideBooks:{[key(diary.id)]:'Journal',[key(npc.id)]:'NPC',[key(quotes.id)]:'Quotes'},
        slothSideCharacterLinks:{[key(diary.id)]:true,[key(quotes.id)]:true},
        slothTrackerIntervals:{[key(quotes.id)]:30,[key(npc.id)]:25}
    }};
    const original=structuredClone(settings);
    assert.deepEqual(getStandaloneSlothSidePresets(settings,ref).map(p=>p.id),[diary.id,npc.id,quotes.id]);
    assert.deepEqual(getRunnableSlothSidePresets(settings,ref).filter(p=>!p.trackerInterval).map(p=>p.id),[diary.id]);
    assert.deepEqual(getRunnableSlothSidePresets(settings,ref).filter(p=>p.trackerInterval).map(p=>p.id),[quotes.id]);
    assert.deepEqual(pickSlothSidePresets(settings,[npc.id],ref).map(p=>p.id),[npc.id]);
    assert.deepEqual(settings,original);
    assert.deepEqual(getStandaloneSlothSidePresets(settings,{...ref,avatarUrl:'B.png'}),[]);
    assert.deepEqual(getStandaloneSlothSidePresets(settings,{...ref,type:'group'}),[]);
});


test('saved automatic side destination becomes the actual book without changing existing targets or NPC links',()=>{
    const ref={type:'character',avatarUrl:'A.png',fileName:'one'};
    const key=id=>JSON.stringify([ref.avatarUrl,id]),diary=SLOTH_DIARY_ID,quotes='sloth-memorable-quotes';
    const settings={moduleSettings:{slothSideBooks:{[key(diary)]:SLOTH_CREATE_SIDE_BOOK,[key(quotes)]:'Explicit',[key('sloth-npc-records')]:'NPC'},slothSideCharacterLinks:{[key(diary)]:true}}};
    const original=structuredClone(settings),book={extensions:{stmbSlothSideBook:{version:1,avatar:'A.png'}}};
    const plan=planSlothSavedSideBindings(settings,ref,[{id:diary,name:'Saved notes',book},{id:quotes,name:'Saved notes',book},{id:'sloth-npc-records',name:'Saved notes',book}]);
    assert.deepEqual(settings,original);
    assert.equal(plan.registry,'slothSideBooks');assert.deepEqual(plan.changed,[key(diary)]);
    settings.moduleSettings[plan.registry]=plan.next;
    assert.deepEqual(getSlothSideDestination(settings,diary,ref),{book:'Saved notes',create:false,entry:null});
    assert.equal(getSlothSideDestination(settings,diary,{...ref,fileName:'two'}).book,'Saved notes');
    assert.equal(getSlothSideDestination(settings,quotes,ref).book,'Explicit');
    assert.equal(getSlothSideDestination(settings,'sloth-npc-records',ref).book,'NPC');
    assert.equal(planSlothSavedSideBindings(settings,ref,[{id:diary,name:'New',book}]),null);
});
test('automatic bindings respect owned independent branch scope and foreign books',()=>{
    const ref={type:'character',avatarUrl:'A.png',fileName:'branch'};
    const id=SLOTH_DIARY_ID,key=JSON.stringify(['A.png',id]),branchKey=JSON.stringify(['A.png','branch',id]);
    const settings={nexusChatRoleOverrides:{'character:A.png:branch':{version:1,avatar:'A.png',nexus:'Branch N',memory:'Branch M',branchSource:'independent'}},
        moduleSettings:{slothSideBooks:{[key]:SLOTH_CREATE_SIDE_BOOK},slothSideChatBooks:{[branchKey]:SLOTH_CREATE_SIDE_BOOK}}};
    const owner=(avatar,branchChat)=>({extensions:{stmbSlothSideBook:{version:1,avatar,branchChat}}});
    for(const book of [owner('B.png','branch'),owner('A.png','other'),owner('A.png',undefined)]){
        assert.equal(planSlothSavedSideBindings(settings,ref,[{id,name:'Wrong',book}]),null);
    }
    const plan=planSlothSavedSideBindings(settings,ref,[{id,name:'Branch notes',book:owner('A.png','branch')}]);
    assert.equal(plan.registry,'slothSideChatBooks');
    settings.moduleSettings[plan.registry]=plan.next;
    assert.equal(getSlothSideDestination(settings,id,ref).book,'Branch notes');
    assert.equal(settings.moduleSettings.slothSideBooks[key],SLOTH_CREATE_SIDE_BOOK);
});
