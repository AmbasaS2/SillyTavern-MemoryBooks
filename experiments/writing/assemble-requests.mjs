import { renderPromptBlocks, hasCustomPromptBlockOrder } from '../../promptBlockOrder.js';
// Offline benchmark helper: run the exact prompt-assembly portion of the
// production collector. No model, host, network, settings or lorebook writes.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {SLOTH_R07_OPENING,SLOTH_R07_CLOSING} from '../../slothR07Prompt.js';
import {getActiveSlothSummaryPreset} from '../../slothSummaryPrompts.js';
import {describeNexusCollectionEntry} from '../../nexusCollectionPolicy.js';
import {isCompletedSceneEntry,sceneNumberFromTitle,isSlothRecallScene} from '../../nexusSceneRotation.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const source=read('../../nexusCollectionAI.js');
function extract(start,end){
    const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
    if(a<0||b<a)throw new Error('Production prompt assembly changed: '+start);
    return source.slice(a,b);
}
const assembly=[
    extract('const originalMessages=','async function requestValidatedDraft('),
    extract('const DEFAULT_SLOTH_COLLECTION_PROMPTS=','const DEEPSEEK_FLASH_TAIL_GUIDANCE'),
    extract('function slothNexusGuidance(','function readSlothNexusEdits('),
    extract('export async function composeSingleSlothCollection(','    let inputTokens=null,inputTokensExact=false;').replace('export async function composeSingleSlothCollection','function assemble')+'\nreturn prompt;\n}',
    'assemble',
].join('\n');
const assemble=vm.runInNewContext(assembly,{renderPromptBlocks,hasCustomPromptBlockOrder,SLOTH_R07_OPENING,SLOTH_R07_CLOSING,getActiveSlothSummaryPreset,
    describeNexusCollectionEntry,isCompletedSceneEntry,sceneNumberFromTitle,isSlothRecallScene});
export const CANDIDATES=Object.freeze(['R07','B','B2','B3']);
export function assembleWritingRequest(fixture,candidate){
    if(!CANDIDATES.includes(candidate))throw new Error('Unknown writing candidate.');
    if(!Array.isArray(fixture.messages)||!fixture.messages.length||fixture.messages.some(m=>!Number.isSafeInteger(m.id)||typeof m.mes!=='string'))
        throw new Error('Expected original source messages with IDs and text.');
    const settings=structuredClone(fixture.settings||{});
    const params=settings.moduleSettings||={};
    // Clone settings, never activate a preset in the user's real profile.
    delete params.slothCollectionPrompt;
    if(candidate==='R07'){delete params.slothSummaryPresetId;params.slothSummaryPresets=[];}
    else{
        const preset=JSON.parse(read('./'+candidate+'.json'));
        params.slothSummaryPresets=[{id:'benchmark-'+candidate,...preset}];
        params.slothSummaryPresetId='benchmark-'+candidate;
    }
    return assemble({...fixture,settings,nexus:fixture.nexus||{entries:{}},memory:fixture.memory||{entries:{}}});
}
export function assembleWritingRequests(fixtures){
    const cases=Array.isArray(fixtures)?fixtures:fixtures.cases;
    if(!Array.isArray(cases)||!cases.length)throw new Error('Expected a nonempty cases array.');
    return cases.flatMap(fixture=>CANDIDATES.map(candidate=>({caseId:fixture.id,candidate,prompt:assembleWritingRequest(fixture,candidate)})));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
    const [input,output]=process.argv.slice(2);
    if(!output)throw new Error('Usage: node experiments/writing/assemble-requests.mjs <fixtures.json> <output.json>');
    writeFileSync(output,JSON.stringify(assembleWritingRequests(JSON.parse(readFileSync(input,'utf8'))),null,2)+'\n',{flag:'wx'});
}
