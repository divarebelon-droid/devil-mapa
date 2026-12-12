import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoryOperationIds, profileAudienceDescribesProblem, storiesResourceStatusForBackend } from './stories-copy.js';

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

test('Stories dependency codes are preserved for the backend while unknown dotted keys are rejected', () => {
  assert.deepEqual(storiesResourceStatusForBackend({
    profile_selected_problem: true,
    context_real_observation: true,
    profile_verified_method_or_examples: true,
    profile_active_offer: true,
    profile_confirmed_features: false,
    'untrusted.key': true,
    safe_flag: 'confirmed'
  }), {
    'profile.selected_problem': true,
    'context.real_observation': true,
    'profile.verified_method_or_examples': true,
    'profile.active_offer': true,
    'profile.confirmed_features': false,
    safe_flag: 'confirmed'
  });
});
