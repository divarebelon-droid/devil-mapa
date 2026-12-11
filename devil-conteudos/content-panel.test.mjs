import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyContentBoardFormat,
  contentBoardItemId,
  contentBoardKey,
  countContentBoardStatuses,
  buildCarouselPanelHandoff,
  hasContentBoardCopy,
  resolveContentBoardEpisode,
  resolveContentBoardSession,
  selectContentBoardExamples,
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

test('task opening identity falls back to the persisted session id for legacy items', () => {
  assert.equal(contentBoardItemId({ id: 'episode-1', sessionId: 'session-1' }), 'episode-1');
  assert.equal(contentBoardItemId({ sessionId: 'session-1' }), 'session-1');
  assert.equal(contentBoardItemId({ contentSessionId: 'content-session-1' }), 'content-session-1');
});

test('board chooses one newest complete copy per available format and hides empty legacy records', () => {
  const storiesOld = { id: 'ep-so', sessionId: 's-old', clientId: 'profileA', type: 'stories', updatedAt: '2026-12-01', episode: { id: 'ep-so', stories: [{ text: 'Copy antiga' }] } };
  const storiesNew = { id: 'ep-sn', sessionId: 's-new', clientId: 'profileA', type: 'stories', updatedAt: '2026-12-05', episode: { id: 'ep-sn', stories: [{ text: 'Copy nova' }] } };
  const reel = { id: 'r', clientId: 'profileA', format: 'reel', updatedAt: '2026-12-04', episode: { script: 'Roteiro de Reel pronto.' } };
  const empty = { id: 'empty', clientId: 'profileA', format: 'static', updatedAt: '2026-12-06', episode: { text: '' } };
  const state = { storySessions: { profileA: { 's-old': { ...storiesOld, id: 's-old' }, 's-new': { ...storiesNew, id: 's-new' } } }, history: [storiesOld, storiesNew, reel, empty] };
  assert.equal(hasContentBoardCopy(empty, empty.episode), false);
  const items = selectContentBoardExamples(state.history, state);
  assert.deepEqual(items.map(item => item.id).sort(), ['ep-sn', 'r']);
});

test('board keeps tasks with user progress in addition to format examples', () => {
  const first = { id: 'first', clientId: 'profileA', type: 'stories', updatedAt: '2026-12-05', episode: { brief: { contentFormat: 'stories' }, stories: [{ text: 'Copy pronta' }] } };
  const progress = { id: 'progress', clientId: 'profileA', type: 'stories', updatedAt: '2026-12-04', episode: { brief: { contentFormat: 'stories' }, stories: [{ text: 'Outra copy pronta' }] } };
  const state = { history: [first, progress], contentBoardMeta: { 'profileA::progress': { status: 'in-progress', checks: { produced: true } } } };
  assert.deepEqual(selectContentBoardExamples(state.history, state).map(item => item.id).sort(), ['first', 'progress']);
});

test('Stories format is recognized when persisted metadata uses the plural label', () => {
  assert.equal(classifyContentBoardFormat({ type: 'stories' }, { stories: [{ text: 'Copy' }] }, null), 'stories');
});

test('Stories format is still found when an earlier field contains a generic format value', () => {
  assert.equal(classifyContentBoardFormat(
    { kind: 'content', format: 'Stories', contentFormat: 'stories' },
    { format: 'content', stories: [{ text: 'Copy' }] },
    { type: 'content' }
  ), 'stories');
});

test('Carousel Panel handoff preserves task context and structured copy without converting legacy Story points', () => {
  const item = { id: 'task-9', clientId: 'profileA', title: 'Ideia de Carrossel', requestText: 'Explicar o diferencial' };
  const slides = [{ headline: 'Título', body: 'Argumento' }];
  const withCopy = buildCarouselPanelHandoff(item, { brief: { contentFormat: 'carousel', audience: 'Social medias', storyCount: 7 }, objective: 'Explicar', stage: 'Consideração', slides }, {});
  assert.equal(withCopy.format, 'carousel');
  assert.equal(withCopy.taskId, 'task-9');
  assert.equal(withCopy.profileId, 'profileA');
  assert.equal(withCopy.sourceCopy.slides[0].headline, 'Título');
  assert.equal(withCopy.originalContext.brief.storyCount, undefined);
  const briefOnly = buildCarouselPanelHandoff(item, { stories: Array.from({ length: 7 }, (_, index) => ({ point: `Ponto ${index + 1}`, text: 'Estrutura antiga de Stories' })), objective: 'Explicar' }, {});
  assert.equal(briefOnly.sourceCopy, null);
  assert.equal(briefOnly.originalContext.copyState, 'brief-only');
});


