import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css=fs.readFileSync(new URL('./style.css',import.meta.url),'utf8');
test('Sloth callout hierarchy preserves readable headings and regular-weight statuses',()=>{
    assert.match(css,/\.stmb-sloth-advanced-group > summary \{[^}]*font-weight: 600;/);
    assert.match(css,/#stmb-sloth-panel > \.stmb-workspace-drawer:not\(\.stmb-sloth-maintenance\) > summary \{\s*font-weight: 700;/);
    assert.match(css,/\.stmb-sloth-drawer-status \{[^}]*font-weight: 400;/);
    assert.match(css,/\.stmb-workshop-tools > h4 \{[^}]*font-weight: 700;/);
    assert.match(css,/\.stmb-workshop-recall-book-name > strong \{ font-weight:600; \}/);
    assert.match(css,/\.stmb-health-section > summary > span \{ font-weight:400; \}/);
    assert.match(css,/\.stmb-workshop-more > summary \{[^}]*font-weight:400;/);
});
