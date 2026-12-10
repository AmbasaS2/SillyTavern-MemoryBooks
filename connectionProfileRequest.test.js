// Copyright (C) 2024–2026 Aiko Hanasaki
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { getSelectedConnectionProfile, listChatCompletionProfiles, prepareConnectionProfileRequest } from './connectionProfileRequest.js';
import { applyOpenRouterRoutingSettings } from './openRouterRouting.js';
import { resolveCustomConnectionProfile } from './customConnectionProfiles.js';
import { attachChatCompletionServiceError } from './chatCompletionServiceError.js';
import { withAiRequestTimeout } from './slothAiTimeout.js';

function fixture(source = 'nanogpt') {
    const calls = [];
    const context = {
        extensionSettings: { connectionManager: { selectedProfile: 'active' } },
        ConnectionManagerRequestService: {
            getProfile: id => ({ id }),
            validateProfile: () => ({ selected: 'openai', source }),
            sendRequest: async (...args) => { calls.push(args); return { choices: [] }; },
        },
    };
    const body = {
        chat_completion_source: source, model: 'stmb-model', temperature: 0.4,
        messages: [{ role: 'user', content: 'Summarize this scene' }],
        max_tokens: 1200, stream: false,
    };
    return { context, body, calls };
}

test('uses connected profile and its preset, overriding only generation fields', async () => {
    const { context, body, calls } = fixture();
    Object.assign(body, { custom_url: 'wrong-url', reverse_proxy: 'wrong-proxy', secret_id: 'wrong-key' });
    const signal = new AbortController().signal;
    const request = prepareConnectionProfileRequest(getSelectedConnectionProfile(context), body, signal);
    assert.deepEqual(await request(), { choices: [] });
    const [id, messages, tokens, options, overrides] = calls[0];
    assert.equal(id, 'active');
    assert.equal(messages, body.messages);
    assert.equal(tokens, 1200);
    assert.deepEqual(options, { stream: false, signal, extractData: false, includePreset: true });
    assert.equal(overrides.model, 'stmb-model');
    assert.equal(overrides.temperature, 0.4);
    for (const field of ['chat_completion_source', 'custom_url', 'reverse_proxy', 'secret_id']) {
        assert.equal(Object.hasOwn(overrides, field), false);
    }
    assert.equal(Object.hasOwn(overrides, 'json_schema'), true);
    assert.equal(overrides.json_schema, undefined);
});

test('preserves completion-token limits, schema and streaming', async () => {
    const { context, body, calls } = fixture();
    delete body.max_tokens;
    Object.assign(body, { max_completion_tokens: 2400, stream: true, json_schema: { name: 'memory' } });
    await prepareConnectionProfileRequest(getSelectedConnectionProfile(context), body, null)();
    const overrides = calls[0][4];
    assert.equal(calls[0][3].stream, true);
    assert.equal(Object.hasOwn(overrides, 'max_tokens'), true);
    assert.equal(overrides.max_tokens, undefined);
    assert.equal(overrides.max_completion_tokens, 2400);
    assert.deepEqual(overrides.json_schema, { name: 'memory' });
});

test('active Custom profile owns its credentials instead of STMB routing fields', async () => {
    const { context, body, calls } = fixture('custom');
    body.secret_id = 'stmb-keyless:explicit';
    await prepareConnectionProfileRequest(getSelectedConnectionProfile(context), body, null)();
    assert.equal(calls[0][0], 'active');
    assert.equal(Object.hasOwn(calls[0][4], 'secret_id'), false);
});

test('keeps the legacy route when no ST connection profile is selected', () => {
    const { context, body } = fixture();
    context.extensionSettings.connectionManager.selectedProfile = null;
    assert.equal(prepareConnectionProfileRequest(getSelectedConnectionProfile(context), body, null), null);
    assert.equal(getSelectedConnectionProfile({}), null);
});

test('connection provider takes precedence; text completion and missing profiles are rejected', () => {
    const { context, body, calls } = fixture();
    body.chat_completion_source = 'openai';
    assert.equal(getSelectedConnectionProfile(context).source, 'nanogpt');
    context.ConnectionManagerRequestService.validateProfile = () => ({ selected: 'textgenerationwebui' });
    assert.throws(() => getSelectedConnectionProfile(context), /must use Chat Completion/);
    context.ConnectionManagerRequestService.getProfile = () => { throw new Error('Profile not found'); };
    assert.throws(() => getSelectedConnectionProfile(context), /Profile not found/);
    assert.equal(calls.length, 0);
});

test('propagates provider errors without sending a second request', async () => {
    const { context, body } = fixture();
    let attempts = 0;
    const error = new Error('Too Many Requests');
    context.ConnectionManagerRequestService.sendRequest = async () => { attempts++; throw error; };
    await assert.rejects(prepareConnectionProfileRequest(getSelectedConnectionProfile(context), body, null), candidate => candidate === error);
    assert.equal(attempts, 1);
});

// Exercise the real sender functions with ST/browser imports replaced by mocks.
const source = readFileSync(new URL('./stmemory.js', import.meta.url), 'utf8');
function senderHarness(context, overrides = {}) {
    const calls = [];
    const service = {
        sendRequest: async body => { calls.push(['legacy', body]); return { choices: [] }; },
        processRequest: async (body, options) => { calls.push(['preset', body, options]); return { choices: [] }; },
    };
    const scope = {
        Error, console, MODULE_NAME: 'test',
        getSelectedConnectionProfile, prepareConnectionProfileRequest, resolveCustomConnectionProfile,
        translate: source => source,
        applyOpenRouterRoutingSettings, attachChatCompletionServiceError, withAiRequestTimeout,
        getContext: () => context,
        getChatCompletionServiceOrNull: () => service,
        getCurrentCompletionEndpoint: () => '/generate',
        getRequestHeaders: () => ({}),
        oai_settings: { stream_openai: true, openai_max_tokens: 1500 },
        extension_settings: {},
        tr: (_key, fallback) => fallback,
        shouldForwardReverseProxy: () => false,
        extractCompletionText: () => '',
        parseCompletionResponse: async () => ({ choices: [] }),
        fetch: async (_url, options) => { calls.push(['fetch', JSON.parse(options.body)]); return { ok: true }; },
        ...overrides,
    };
    const functions = ['function getStreamingFinishReason(', 'async function sendViaChatCompletionService(', 'export async function sendRawCompletionRequest(']
        .map(marker => {
            const start = source.indexOf(marker);
            assert.notEqual(start, -1);
            return source.slice(start, source.indexOf(marker.startsWith('function getStreamingFinishReason')?'\nfunction makeStreamingParseError':'\n/**', start)).replace(/^export /, '');
        }).join('\n');
    const profileError=source.slice(source.indexOf('class InvalidProfileError'),source.indexOf('function getCurrentCompletionEndpoint'));
    vm.runInNewContext(profileError+'\n'+functions, scope);
    return { send: scope.sendRawCompletionRequest, calls, service };
}

test('checked sender uses active connection even with a separate STMB preset and provider', async () => {
    const { context, calls: connectionCalls } = fixture();
    const { send, calls } = senderHarness(context);
    await send({ api: 'openai', model: 'stmb-model', temperature: 0, prompt: 'scene', useChatCompletionService: true, chatCompletionPreset: 'ignored' });
    assert.equal(connectionCalls.length, 1);
    assert.equal(connectionCalls[0][0], 'active');
    assert.equal(connectionCalls[0][4].model, 'stmb-model');
    assert.equal(connectionCalls[0][4].temperature, 0);
    assert.equal(connectionCalls[0][4].max_tokens, 1500);
    assert.equal(calls.length, 0);
});

test('an explicit collection connection uses its model without switching the active connection', async () => {
    const { context, calls: connectionCalls } = fixture('custom');
    const manager = context.extensionSettings.connectionManager;
    manager.profiles = [{ id: 'active', model: 'chat-model' }, { id: 'collection', model: 'memory-model' }, { id: 'invalid' }];
    context.ConnectionManagerRequestService.getProfile = id => manager.profiles.find(profile => profile.id === id);
    assert.deepEqual(listChatCompletionProfiles(context).map(profile => profile.id), ['active', 'collection']);
    const { send, calls } = senderHarness(context);
    await send({ stConnectionProfileId: 'collection', model: 'chat-model', prompt: 'scene' });
    assert.equal(manager.selectedProfile, 'active');
    assert.equal(connectionCalls[0][0], 'collection');
    assert.equal(connectionCalls[0][4].model, 'memory-model');
    assert.equal(connectionCalls[0][3].stream, false);
    assert.equal(calls.length, 0);
});

test('checked sender reports underlying rate-limit error without a direct retry', async () => {
    const { context } = fixture();
    const rateLimit = new Error('Too Many Requests');
    context.ConnectionManagerRequestService.sendRequest = async () => { throw new Error('API request failed', { cause: rateLimit }); };
    const { send, calls } = senderHarness(context);
    await assert.rejects(send({ api: 'nanogpt', model: 'model', prompt: 'scene', useChatCompletionService: true }), error => error === rateLimit);
    assert.equal(calls.length, 0);
});

test('unchecked sender and Full Manual preserve direct requests despite selected ST connection', async () => {
    const { context, calls: connectionCalls } = fixture();
    const { send, calls } = senderHarness(context);
    await send({ api: 'openai', model: 'model', prompt: 'scene' });
    await send({ api: 'full-manual', endpoint: 'https://example.test', model: 'model', prompt: 'scene', useChatCompletionService: true });
    assert.equal(connectionCalls.length, 0);
    assert.equal(calls.length, 2);
    assert.equal(calls[0][0], 'fetch');
    assert.equal(calls[0][1].chat_completion_source, 'openai');
    assert.equal(calls[1][0], 'fetch');
});

test('no selected ST connection retains both legacy service and explicit preset routes', async () => {
    const { context } = fixture();
    context.extensionSettings.connectionManager.selectedProfile = null;
    const { send, calls } = senderHarness(context);
    const options = { api: 'nanogpt', model: 'model', prompt: 'scene', useChatCompletionService: true };
    await send(options);
    await send({ ...options, chatCompletionPreset: 'chosen' });
    assert.equal(calls[0][0], 'legacy');
    assert.equal(calls[1][0], 'preset');
    assert.equal(calls[1][2].presetName, 'chosen');
});

test('single-attempt collection never falls back after a legacy service request fails', async () => {
    const { context } = fixture();
    context.extensionSettings.connectionManager.selectedProfile = null;
    const { send, calls, service } = senderHarness(context);
    const failure = new Error('Provider failed');
    let attempts = 0;
    service.sendRequest = async () => { attempts++; throw failure; };
    await assert.rejects(send({ api: 'nanogpt', model: 'model', prompt: 'scene',
        useChatCompletionService: true, singleAttempt: true }), error =>
        error.code === 'STMB_PROVIDER_REQUEST_FAILED' && error.cause === failure);
    assert.equal(attempts,1);
    assert.equal(calls.length,0);
});

test('connection streaming uses the existing accumulation path', async () => {
    const { context } = fixture();
    context.ConnectionManagerRequestService.sendRequest = async () => async function* () {
        yield { text: 'memory' };
        yield { text: 'memory content' };
    };
    const { send } = senderHarness(context);
    const result = await send({ api: 'nanogpt', model: 'model', prompt: 'scene', useChatCompletionService: true });
    assert.equal(result.text, 'memory content');
    assert.equal(result.full.choices[0].message.content, 'memory content');
});

test('cancellation retains the original error and does not retry', async () => {
    const { context } = fixture();
    const controller = new AbortController();
    const error = new Error('Cancelled', { cause: new Error('underlying abort') });
    context.ConnectionManagerRequestService.sendRequest = async () => { controller.abort(); throw error; };
    const { send, calls } = senderHarness(context);
    await assert.rejects(send({ api: 'nanogpt', prompt: 'scene', signal: controller.signal, useChatCompletionService: true }), candidate => candidate === error);
    assert.equal(calls.length, 0);
});

test('connection timeout fails without direct fallback even if the provider resolves late', async () => {
    const { context } = fixture();
    const { send, calls } = senderHarness(context);
    let signal, resolveLate, attempts=0;
    context.ConnectionManagerRequestService.sendRequest = async (_id,_messages,_tokens,opts) => {
        attempts++;signal=opts.signal;return new Promise(resolve=>{resolveLate=resolve;});
    };
    await assert.rejects(send({ api:'nanogpt',model:'model',prompt:'scene',useChatCompletionService:true,timeoutSeconds:1 }), e=>e.code==='STMB_SLOTH_AI_TIMEOUT');
    assert.equal(signal.aborted,true);
    resolveLate({choices:[]});
    await Promise.resolve();
    assert.equal(attempts,1);
    assert.equal(calls.length,0);
});
test('direct provider timeout covers response parsing rather than only response headers', async () => {
    const { context } = fixture();
    const { send } = senderHarness(context, { parseCompletionResponse:()=>new Promise(()=>{}) });
    await assert.rejects(send({api:'openai',model:'model',prompt:'scene',timeoutSeconds:1}),e=>e.code==='STMB_SLOTH_AI_TIMEOUT');
});


test('Sloth explicit 20k output wins over legacy 4k for direct, manual and named connection requests; Original is unchanged',async()=>{
    const {context,calls:connectionCalls}=fixture('nanogpt');
    context.ConnectionManagerRequestService.getProfile=id=>({id,model:'z-ai/glm-5.3'});
    const {send,calls}=senderHarness(context,{extension_settings:{STMemoryBooks:{moduleSettings:{maxTokens:4000}}}});
    const opts={api:'nanogpt',model:'z-ai/glm-5.3',prompt:'source'};
    await send({...opts,maxResponseTokens:20000});
    await send(opts);
    await send({...opts,api:'full-manual',endpoint:'https://example.test',maxResponseTokens:16000});
    await send({...opts,stConnectionProfileId:'collection',maxResponseTokens:20000,extra:{max_tokens:4000}});
    assert.equal(calls[0][1].max_tokens,20000);
    assert.equal(calls[1][1].max_tokens,4000);
    assert.equal(calls[2][1].max_tokens,16000);
    assert.equal(connectionCalls[0][2],20000);
    assert.equal(connectionCalls[0][4].max_tokens,20000);
    assert.equal(context.extensionSettings.connectionManager.selectedProfile,'active');
});
test('Sloth stream preserves real finish reason and usage without changing Original stream accumulation',async()=>{
    const {context}=fixture();
    context.ConnectionManagerRequestService.sendRequest=async()=>async function*(){
        yield {text:'partial',finish_reason:'length',usage:{completion_tokens:4000}};
        yield {text:'partial text'};
    };
    const {send}=senderHarness(context);
    const opts={api:'nanogpt',model:'model',prompt:'source',useChatCompletionService:true};
    const sloth=await send({...opts,maxResponseTokens:20000});
    assert.equal(sloth.full.choices[0].finish_reason,'length');
    assert.equal(sloth.full.usage.completion_tokens,4000);
    const original=await send(opts);
    assert.equal(original.text,'partial text');
    assert.equal(original.full.choices[0].finish_reason,null);
    assert.equal(original.full.usage,undefined);
});

test('incomplete collection routing reports configuration errors without sending a request', async () => {
    const {context,calls:connectionCalls}=fixture('custom');
    context.ConnectionManagerRequestService.getProfile=id=>id==='missing'?undefined:{id,model:' '};
    const {send,calls}=senderHarness(context);
    await assert.rejects(send({stConnectionProfileId:'missing',prompt:'scene'}),{code:'STMB_AI_CONNECTION_REQUIRED'});
    await assert.rejects(send({stConnectionProfileId:'empty',prompt:'scene'}),{code:'STMB_AI_MODEL_REQUIRED'});
    await assert.rejects(send({api:'custom',model:'',prompt:'scene'}),{code:'STMB_AI_MODEL_REQUIRED'});
    await assert.rejects(send({api:'full-manual',endpoint:'',prompt:'scene'}),{code:'STMB_AI_CONNECTION_REQUIRED'});
    assert.equal(connectionCalls.length+calls.length,0);
});
