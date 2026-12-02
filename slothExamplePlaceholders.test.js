import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('numeric examples are explicitly marked and Korean translations keep the example prefix',()=>{
    const paths=['index.js','nexusCollectorRuntime.js','templates.js'];
    for(const path of paths)assert.doesNotMatch(read(path),/placeholder\s*=\s*["']\d+(?:-\d+)?["']/i);
    assert.match(read('index.js'),/Example\) 120-145/);
    assert.match(read('nexusCollectorRuntime.js'),/Example\) 120-145/);
    const ko=JSON.parse(read('locales/ko-kr.json'));
    for(const key of ['Range','Start','4000','30000','2','50','0'])
        assert.match(ko['STMemoryBooks_Example'+key],/^예시\) \d/);
});
