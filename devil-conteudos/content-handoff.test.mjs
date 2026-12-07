import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandoffDiagnostic, waitForStoriesStudio } from './content-handoff.mjs';

test('admin handoff trace is bounded, versioned, and excludes unapproved fields and secrets', () => {
  const memory = new Map();
  globalThis.localStorage = {
    getItem: key => memory.get(key) || null,
    setItem: (key, value) => memory.set(key, value)
  };
  globalThis.window = {};
  globalThis.document = { scripts: [{ src: 'https://example.test/enhance.js?v=handoff-test' }] };
  const diagnostic = createHandoffDiagnostic({
    api: { user: { email: 'divarebel.on@gmail.com' }, app: {} },
    source: 'panel-to-studio', taskId: 'task-1', profileId: 'profile-1'
  });
  diagnostic.stage('copy_ready', { hasCopy: true, storyCount: 7, privateCopy: 'must not be stored' });
  diagnostic.finish('failed', new Error('Bearer secret sk-abcdefghijklmnop divarebel.on@gmail.com https://private.test/path idToken=supersecretpayload'));
  const saved = JSON.parse(memory.get('devil.admin.handoff-diagnostics.v1'))[0];
  assert.equal(saved.frontendVersion, 'handoff-test');
  assert.equal(saved.backendVersion, 'v176');
  assert.equal(saved.stages[0].storyCount, 7);
  assert.equal('privateCopy' in saved.stages[0], false);
  assert.match(saved.exception.message, /\[redacted\]/);
  assert.doesNotMatch(JSON.stringify(saved), /secret|divarebel\.on@gmail\.com|private\.test|supersecretpayload/);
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

test('Stories readiness requires visible Studio, matching identity, and exact copy', async () => {
  const view = { hidden: false, classList: { contains: name => name === 'active' }, getClientRects: () => [1] };
  const visible = { hidden: false, getClientRects: () => [1] };
  const composer = { disabled: false, getClientRects: () => [1] };
  const texts = ['Story one', 'Story two'];
  const session = {
    id: 'session-1', profileId: 'profile-1', userId: 'user-1', sourceTaskId: 'task-1', sourceStrategyId: 'strategy-1',
    episode: { stories: texts.map(text => ({ text })) }
  };
  const selectors = {
    '#view-studio': view,
    '#storiesConversation': visible,
    '#devilChatThread': visible,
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
