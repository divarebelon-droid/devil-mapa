import test from 'node:test';
import assert from 'node:assert/strict';
import { contentHandoffFingerprint, contentHandoffKey, createHandoffDiagnostic, ensureStoriesModulesReady, findExistingHandoffSession, isHandoffDiagnosticMessage, mergeAdminHandoffDiagnostics, nextHandoffOperation, waitForStoriesStudio } from './content-handoff.mjs';

test('general sync keeps remote diagnostic stages when the local snapshot is stale', () => {
  const remote = { run: { id: 'run', startedAt: '2026-12-08T12:00:00Z', result: 'opened', stages: [{ name: 'navigation_rendered' }] } };
  const staleLocal = { run: { id: 'run', startedAt: '2026-12-08T12:00:00Z', result: 'in_progress', stages: [{ name: 'session_saved' }] }, localOnly: { id: 'localOnly', startedAt: '2026-12-08T12:01:00Z' } };
  const merged = mergeAdminHandoffDiagnostics(remote, staleLocal);
  assert.deepEqual(merged.run, remote.run);
  assert.equal(merged.localOnly.id, 'localOnly');
});

test('admin handoff trace persists remotely and locally without copies, credentials, or raw exceptions', async () => {
  const memory = new Map();
  const remote = [];
  globalThis.localStorage = {
    getItem: key => memory.get(key) || null,
    setItem: (key, value) => memory.set(key, value)
  };
  globalThis.window = {};
  globalThis.document = { scripts: [{ src: 'https://example.test/enhance.js?v=handoff-test' }] };
  const diagnostic = createHandoffDiagnostic({
    api: { user: { email: 'divarebel.on@gmail.com' }, app: {}, persistAdminHandoffDiagnostic: async entry => { remote.push(structuredClone(entry)); return true; } },
    source: 'panel-to-studio', taskId: 'task-1', profileId: 'profile-1'
  });
  diagnostic.stage('copy_ready', { hasCopy: true, storyCount: 7, privateCopy: 'must not be stored' });
  diagnostic.finish('failed', Object.assign(new Error('Bearer secret sk-abcdefghijklmnop divarebel.on@gmail.com https://private.test/path idToken=supersecretpayload'), { code: 'module_not_ready' }));
  await diagnostic.flush();
  const saved = JSON.parse(memory.get('devil.admin.handoff-diagnostics.v2'))[0];
  assert.equal(saved.frontendVersion, 'handoff-test');
  assert.equal(saved.backendVersion.copyApi, 'v177 configured; not called by handoff');
  assert.equal(saved.stages[0].storyCount, 7);
  assert.equal('privateCopy' in saved.stages[0], false);
  assert.match(saved.exception.message, /withheld/);
  assert.doesNotMatch(JSON.stringify(saved), /secret|divarebel\.on@gmail\.com|private\.test|supersecretpayload/);
  assert.equal(remote.at(-1).result, 'failed');
  assert.equal(remote.at(-1).persistence, 'local_and_remote');
  assert.equal(diagnostic.entry.persistence, 'local_and_remote');
});

test('non-admin handoff trace is inert', () => {
  const memory = new Map();
  globalThis.localStorage = { getItem: key => memory.get(key) || null, setItem: (key, value) => memory.set(key, value) };
  globalThis.window = {};
  globalThis.document = { scripts: [] };
  const diagnostic = createHandoffDiagnostic({ api: { user: { email: 'other@example.com' }, app: {} }, source: 'panel' });
  diagnostic.stage('secret_stage', { storyCount: 9 });
  diagnostic.finish('opened');
  assert.equal(diagnostic.enabled, false);
  assert.equal(memory.size, 0);
});

test('administrator handoff traces remain persisted but are not rendered in the creation interface', async () => {
  const memory = new Map();
  const remote = [];
  let appended = 0;
  globalThis.localStorage = { getItem: key => memory.get(key) || null, setItem: (key, value) => memory.set(key, value) };
  globalThis.window = {};
  globalThis.document = { scripts: [] };
  const diagnostic = createHandoffDiagnostic({
    api: { user: { email: 'divarebel.on@gmail.com' }, app: {}, persistAdminHandoffDiagnostic: async entry => { remote.push(structuredClone(entry)); return true; } },
    source: 'panel-to-studio'
  });
  diagnostic.stage('studio_opened', { ok: true });
  diagnostic.show({ append: () => { appended++; } });
  diagnostic.finish('opened');
  await diagnostic.flush();
  assert.equal(appended, 0);
  assert.equal(remote.at(-1).persistence, 'local_and_remote');
  assert.equal(diagnostic.entry.result, 'opened');
});

test('legacy handoff trace messages are filtered from the Studio without removing persisted diagnostics', () => {
  assert.equal(isHandoffDiagnosticMessage({ role: 'assistant', content: 'Rastreamento do encaminhamento (HF-abc-ABC123) · 20261207-handoff-diagnostics-v6' }), true);
  assert.equal(isHandoffDiagnosticMessage({ role: 'assistant', handoffDiagnostic: true, content: 'diagnostic' }), true);
  assert.equal(isHandoffDiagnosticMessage({ role: 'user', content: 'Rastreamento do encaminhamento (HF-abc-ABC123)' }), false);
  assert.equal(isHandoffDiagnosticMessage({ role: 'assistant', content: 'A copy está pronta para revisar.' }), false);
});

test('diagnostic persistence failures retain the failed stage, safe backend code, and sanitized stack locally', async () => {
  const memory = new Map();
  globalThis.localStorage = {
    getItem: key => memory.get(key) || null,
    setItem: (key, value) => memory.set(key, value)
  };
  globalThis.window = {};
  globalThis.document = { scripts: [] };
  const diagnostic = createHandoffDiagnostic({
    api: {
      user: { email: 'divarebel.on@gmail.com' }, app: {},
      persistAdminHandoffDiagnostic: async () => { throw Object.assign(new Error('denied'), { code: 'PERMISSION_DENIED' }); }
    },
    source: 'panel-to-studio'
  });
  diagnostic.stage('click_event_received');
  diagnostic.finish('opened');
  await diagnostic.flush();
  const saved = JSON.parse(memory.get('devil.admin.handoff-diagnostics.v2'))[0];
  assert.equal(saved.persistence, 'local_only_remote_failed');
  assert.equal(saved.persistenceErrorCode, 'PERMISSION_DENIED');
  assert.equal(saved.persistenceException.code, 'PERMISSION_DENIED');
  assert.ok(saved.persistenceException.stack.length <= 8);
  assert.ok(saved.stages.some(stage => stage.name === 'diagnostic_persistence_failed' && stage.errorCode === 'PERMISSION_DENIED'));
});

test('controlled failure is persisted with its stage, exception, and sanitized stack', async () => {
  const memory = new Map();
  const remote = [];
  globalThis.localStorage = { getItem: key => memory.get(key) || null, setItem: (key, value) => memory.set(key, value) };
  globalThis.window = {};
  globalThis.document = { scripts: [] };
  const diagnostic = createHandoffDiagnostic({
    api: { user: { email: 'divarebel.on@gmail.com' }, app: {}, persistAdminHandoffDiagnostic: async row => { remote.push(structuredClone(row)); return true; } },
    source: 'controlled-diagnostic-failure-test'
  });
  const error = Object.assign(new Error('controlled failure'), { code: 'controlled_test_failure' });
  diagnostic.stage('controlled_test_started', { ok: true });
  diagnostic.stage('controlled_failure_injected', { ok: false, errorName: error.name, errorCode: error.code, errorMessage: error.message });
  diagnostic.finish('controlled_failure_recorded', error);
  await diagnostic.flush();
  const persisted = remote.at(-1);
  assert.equal(persisted.id, diagnostic.id);
  assert.equal(persisted.result, 'controlled_failure_recorded');
  assert.equal(persisted.exception.code, 'controlled_test_failure');
  assert.ok(persisted.stages.some(stage => stage.name === 'controlled_failure_injected'));
  assert.ok(Array.isArray(persisted.exception.stack));
});

test('Stories readiness requires visible Studio, matching identity, rendered copy, and strategy context', async () => {
  const view = { hidden: false, classList: { contains: name => name === 'active' }, getClientRects: () => [1] };
  const visible = { hidden: false, getClientRects: () => [1] };
  const composer = { disabled: false, getClientRects: () => [1] };
  const texts = ['Story one', 'Story two'];
  const session = {
    id: 'session-1', profileId: 'profile-1', userId: 'user-1', sourceTaskId: 'task-1', sourceStrategyId: 'strategy-1',
    strategyContext: 'Recommendation context',
    messages: [{ sourceStrategyId: 'strategy-1' }],
    episode: { stories: texts.map(text => ({ text })) }
  };
  const selectors = {
    '#view-studio': view,
    '#storiesConversation': visible,
    '#storiesChatLog': { ...visible, textContent: 'Story one Story two Recommendation context' },
    '#devilConversation': composer,
    '.view.active': { id: 'view-studio' }
  };
  globalThis.document = { querySelector: selector => selectors[selector] || null };
  const api = { app: { storySessions: { 'profile-1': { 'session-1': session } } } };
  const valid = await waitForStoriesStudio({ api, profileId: 'profile-1', userId: 'user-1', sessionId: 'session-1', taskId: 'task-1', strategySessionId: 'strategy-1', expectedStoryTexts: texts, timeoutMs: 0 });
  assert.equal(valid.ok, true);
  const wrongCopy = await waitForStoriesStudio({ api, profileId: 'profile-1', userId: 'user-1', sessionId: 'session-1', taskId: 'task-1', strategySessionId: 'strategy-1', expectedStoryTexts: ['changed'], timeoutMs: 0 });
  assert.equal(wrongCopy.ok, false);
  view.classList.contains = () => false;
  const hiddenStudio = await waitForStoriesStudio({ api, profileId: 'profile-1', userId: 'user-1', sessionId: 'session-1', taskId: 'task-1', strategySessionId: 'strategy-1', expectedStoryTexts: texts, timeoutMs: 0 });
  assert.equal(hiddenStudio.ok, false);
});

test('an existing handoff can resume a reviewed copy only when its original source version and lineage remain intact', async () => {
  const view = { hidden: false, classList: { contains: name => name === 'active' }, getClientRects: () => [1] };
  const visible = { hidden: false, getClientRects: () => [1] };
  const sourceTexts = ['Original one', 'Original two'];
  const revisedTexts = ['Revised one', 'Original two'];
  const session = {
    id: 'session-1', profileId: 'profile-1', userId: 'user-1', sourceTaskId: 'task-1', sourceContentSessionId: 'source-1', sourceStrategyId: 'strategy-1',
    strategyContext: 'Recommendation context', historyBase: { sourceContentSessionId: 'source-1' }, versions: [{ episode: { stories: sourceTexts.map(text => ({ text })) } }],
    messages: [], episode: { stories: revisedTexts.map(text => ({ text })) }
  };
  const selectors = {
    '#view-studio': view,
    '#storiesConversation': visible,
    '#storiesChatLog': { ...visible, textContent: 'Revised one Original two Recommendation context' },
    '#devilConversation': { disabled: false, getClientRects: () => [1] },
    '.view.active': { id: 'view-studio' }
  };
  globalThis.document = { querySelector: selector => selectors[selector] || null };
  const api = { app: { storySessions: { 'profile-1': { 'session-1': session } } } };
  const resumed = await waitForStoriesStudio({ api, profileId: 'profile-1', userId: 'user-1', sessionId: 'session-1', taskId: 'task-1', strategySessionId: 'strategy-1', sourceContentSessionId: 'source-1', expectedStoryTexts: sourceTexts, allowReviewedCopy: true, timeoutMs: 0 });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.sourceCopyRetained, true);
  assert.equal(resumed.sourceOriginMatch, true);
  assert.equal(resumed.strategyContextPresent, true);
  session.historyBase = { sourceContentSessionId: 'different-source' };
  const wrongLineage = await waitForStoriesStudio({ api, profileId: 'profile-1', userId: 'user-1', sessionId: 'session-1', taskId: 'task-1', strategySessionId: 'strategy-1', sourceContentSessionId: 'source-1', expectedStoryTexts: sourceTexts, allowReviewedCopy: true, timeoutMs: 0 });
  assert.equal(wrongLineage.ok, false);
});

test('handoff operations reuse a failed retry id and mint a new id after success or a changed source', () => {
  const base = { userId: 'user', profileId: 'profile', taskId: 'task', sourceContentSessionId: 'source', strategySessionId: 'strategy' };
  const fingerprint = contentHandoffFingerprint({ ...base, sourceText: 'copy A' });
  const otherFingerprint = contentHandoffFingerprint({ ...base, sourceText: 'copy B' });
  let next = 0;
  const uid = () => `handoff-${++next}`;
  const first = nextHandoffOperation(null, { sourceFingerprint: fingerprint, uid });
  const retry = nextHandoffOperation({ ...first, status: 'failed' }, { sourceFingerprint: fingerprint, uid });
  assert.equal(retry.id, first.id);
  assert.equal(retry.reused, true);
  const nextAfterOpen = nextHandoffOperation({ ...retry, status: 'opened' }, { sourceFingerprint: fingerprint, uid });
  assert.notEqual(nextAfterOpen.id, first.id);
  const nextAfterCopyEdit = nextHandoffOperation({ ...retry, status: 'failed' }, { sourceFingerprint: otherFingerprint, uid });
  assert.notEqual(nextAfterCopyEdit.id, first.id);
  const keyBase = { userId: 'user', profileId: 'profile', taskId: 'task', sourceContentSessionId: 'source', strategySessionId: 'strategy' };
  assert.equal(contentHandoffKey(keyBase), 'user::profile::task::source::strategy');
  assert.notEqual(contentHandoffKey({ ...keyBase, operationId: first.id }), contentHandoffKey({ ...keyBase, operationId: nextAfterOpen.id }));
});

test('handoff retry finds the persisted session and never creates another one', () => {
  const saved = { id: 'already-saved', sourceHandoffKey: 'same-key', userId: 'user', profileId: 'profile', episode: { stories: [{ text: 'kept copy' }] } };
  assert.equal(findExistingHandoffSession({ [saved.id]: saved }, { handoffKey: 'same-key', userId: 'user', profileId: 'profile' }), saved);
  assert.equal(findExistingHandoffSession({ [saved.id]: saved }, { handoffKey: 'same-key', userId: 'another-user', profileId: 'profile' }), null);
  assert.equal(findExistingHandoffSession({ [saved.id]: { ...saved, episode: null } }, { handoffKey: 'same-key', userId: 'user', profileId: 'profile' }), null);
});

test('handoff waits for the real Stories and Creation Hub contracts', async () => {
  globalThis.window = {
    __devilEnsureStoriesReady: async () => ({ startHistoryBase() {}, startFromStrategy() {} }),
    devilCreationHub: { openStoriesChat() { return true; } },
    __devilStoriesModuleState: 'ready'
  };
  const stages = [];
  const result = await ensureStoriesModulesReady({ diagnostic: { stage: (...args) => stages.push(args) }, timeoutMs: 1000 });
  assert.equal(typeof result.startFromStrategy, 'function');
  assert.ok(stages.some(([name, details]) => name === 'stories_modules_ready' && details.moduleReady));
});

test('handoff waits when the Creation Hub DOM mounts after the Stories modules load', async () => {
  let releaseHub;
  globalThis.window = {
    __devilStoriesModuleState: 'failed',
    __devilEnsureStoriesReady: async () => ({ startHistoryBase() {}, startFromStrategy() {} }),
    __devilEnsureCreationHubReady: () => new Promise(resolve => { releaseHub = () => { const hub = { openStoriesChat() { return true; } }; window.devilCreationHub = hub; window.__devilCreationHubState = 'ready'; resolve(hub); }; })
  };
  const stages = [];
  const resultPromise = ensureStoriesModulesReady({ diagnostic: { stage: (...args) => stages.push(args) }, timeoutMs: 1000 });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(typeof releaseHub, 'function');
  releaseHub();
  const result = await resultPromise;
  assert.equal(typeof result.startFromStrategy, 'function');
  assert.ok(stages.some(([name, details]) => name === 'creation_hub_readiness_confirmed' && details.moduleReady));
});
