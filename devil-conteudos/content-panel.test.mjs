import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyContentBoardFormat,
  contentBoardKey,
  countContentBoardStatuses,
  resolveContentBoardEpisode,
  resolveContentBoardSession,
  statusFromContentChecklist,
} from './content-panel.mjs';

test('task hydration recovers the full Story copy through its profile session', () => {
  const fullEpisode = { id: 'episode-1', stories: [{ headline: 'Gancho', text: 'Texto integral do Story.' }] };
  const state = { storySessions: {
    profileA: { sessionA: { id: 'sessionA', type: 'stories', episode: fullEpisode } },
    profileB: { sessionA: { id: 'sessionA', type: 'stories', episode: { id: 'episode-1', stories: [{ text: 'De outro perfil' }] } } },
  } };
  const item = { id: 'episode-1', clientId: 'profileA', sessionId: 'sessionA', episode: { id: 'episode-1', stories: [] } };
  assert.equal(resolveContentBoardSession(item, state).id, 'sessionA');
  assert.equal(resolveContentBoardEpisode(item, state).stories[0].text, 'Texto integral do Story.');
  assert.equal(classifyContentBoardFormat(item, resolveContentBoardEpisode(item, state), resolveContentBoardSession(item, state)), 'stories');
});

test('legacy task without a session id can recover a matching saved episode', () => {
  const state = { storySessions: { profileA: { sessionA: { id: 'sessionA', type: 'stories', finalCopy: { id: 'episode-legacy', stories: [{ text: 'Copy recuperada.' }] } } } } };
  const item = { id: 'episode-legacy', clientId: 'profileA' };
  assert.equal(resolveContentBoardEpisode(item, state).stories[0].text, 'Copy recuperada.');
});

test('content formats are derived from saved metadata and unknown formats are not mislabeled Stories', () => {
  assert.equal(classifyContentBoardFormat({ format: 'carousel' }, null, null), 'carousel');
  assert.equal(classifyContentBoardFormat({ format: 'reel' }, null, null), 'reel');
  assert.equal(classifyContentBoardFormat({ id: 'legacy' }, { stories: [{ text: 'x' }] }, null), 'unknown');
});

test('summary counts include every Kanban status and checklist progression remains consistent', () => {
  const items = [{ status: 'to-produce' }, { status: 'in-progress' }, { status: 'review' }, { status: 'ready' }, { status: 'published' }];
  const counts = countContentBoardStatuses(items, (item) => item.status);
  assert.deepEqual(counts, { 'to-produce': 1, 'in-progress': 1, review: 1, ready: 1, published: 1 });
  assert.equal(statusFromContentChecklist({ copyReviewed: true, produced: true }), 'review');
});

test('task metadata is keyed by profile and history identity', () => {
  assert.notEqual(contentBoardKey({ clientId: 'profileA', id: 'x' }), contentBoardKey({ clientId: 'profileB', id: 'x' }));
});
