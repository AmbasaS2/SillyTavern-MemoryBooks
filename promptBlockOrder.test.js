import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROMPT_BLOCK_ORDERS, resolvePromptBlockOrder, renderPromptBlocks } from './promptBlockOrder.js';
test('defaults preserve legacy interleaving and blank separators exactly',()=>{
 const blocks=[['instructions','a'],['additionalContext','b'],['instructions','c'],['sceneTranscript','d'],['instructions','e']];
 assert.equal(renderPromptBlocks('summary',undefined,blocks),'a\n\nb\n\nc\n\nd\n\ne');
 assert.equal(renderPromptBlocks('summary',DEFAULT_PROMPT_BLOCK_ORDERS.summary,blocks),'a\n\nb\n\nc\n\nd\n\ne');
 assert.equal(renderPromptBlocks('summary',['sceneTranscript','instructions'],blocks),'d\n\na\n\nc\n\ne\n\nb');
});
test('shared order preserves all blocks and repairs stale or duplicate names',()=>{
 assert.deepEqual(resolvePromptBlockOrder('sidePrompt',['responseFormat','bogus','responseFormat']),['responseFormat','instructions','priorEntry','previousMemories','additionalContext','sceneText']);
 assert.equal(renderPromptBlocks('sidePrompt',['responseFormat','sceneText'],[['instructions','I'],['additionalContext','A'],['sceneText','S'],['responseFormat','F']],'|'),'F|S|I|A');
 assert.equal(renderPromptBlocks('consolidation',['sourceEntries','instructions'],[['instructions','I'],['sourceEntries','S']],'|'),'S|I');
 assert.equal(renderPromptBlocks('sidePrompt',['sceneText','instructions'],[['instructions','I'],['sceneText','S'] ],''),'S\n\nI');
});
