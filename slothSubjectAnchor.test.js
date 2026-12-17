import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWholeSlothCollection} from './slothSingleRecovery.js';
import {stageWholeSlothNexus} from './nexusCollectionPolicy.js';

const source='이전 기록. 그가 나에게 다가와 인사했다. 다음 기록.';
const patch={uid:1,action:'replace_exact',find:'에이잭스가 나에게 다가와',text:'그가 문을 열고'};
function stage(edit,content=source) {
    const book={entries:{1:{uid:1,comment:'Anchor - 방문',content}}};
    const {edits}=parseWholeSlothCollection(JSON.stringify({edits:[edit]}));
    const result=stageWholeSlothNexus(book,edits,()=>assert.fail());
    assert.equal(book.entries[1].content,content);
    return result;
}
test('whole collection restores a subject and stages a complete body with unchanged surroundings',()=>{
    const expected='이전 기록. 그가 문을 열고 인사했다. 다음 기록.';
    for(const find of [patch.find,'그가 나에게 다가와']){
        const r=stage({...patch,find});
        assert.equal(r.staged.entries[1].content,expected);
        assert.equal(r.changes[0].after,expected);
    }
    assert.equal(stage({uid:1,action:'update',content:'새 기록',evidence:[{quote:'없는 말'}]}).staged.entries[1].content,'새 기록');
});
test('ambiguous, missing, wrong-target, deletion and archived edits stay held',()=>{
    for(const [edit,content] of [[patch,source+source],[{...patch,uid:3},source],
        [{...patch,text:''},source],[patch,'다른 기록'],[patch,'=== BEGIN ORIGINAL A ===\n'+source+'\n=== END ORIGINAL A ===']]){
        const result=stage(edit,content);
        assert.equal(result.held.length,1);
        assert.equal(result.staged.entries[1].content,content);
    }
});
