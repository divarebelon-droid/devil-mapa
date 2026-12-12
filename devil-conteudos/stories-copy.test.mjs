import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoryOperationIds, profileAudienceDescribesProblem } from './stories-copy.js';

test('each new Story review message receives fresh idempotency keys and a retry can retain them', () => {
  let next = 0;
  const uid = () => `operation-${++next}`;
  const first = createStoryOperationIds(uid);
  const retry = { ...first, attempt: 2 };
  const nextMessage = createStoryOperationIds(uid);
  assert.deepEqual(first, { generationId: 'operation-1', prepareRequestId: 'operation-2' });
  assert.deepEqual(retry, { generationId: 'operation-1', prepareRequestId: 'operation-2', attempt: 2 });
  assert.notEqual(nextMessage.generationId, first.generationId);
  assert.notEqual(nextMessage.prepareRequestId, first.prepareRequestId);
});

test('Stories uses the populated audience narrative as a resource signal without treating empty profiles as complete', () => {
  assert.equal(profileAudienceDescribesProblem('social medias com dificuldade para prospectar e que ficam ignoradas sem respostas'), true);
  assert.equal(profileAudienceDescribesProblem('profissionais em crescimento e criativos'), false);
  assert.equal(profileAudienceDescribesProblem(''), false);
});
