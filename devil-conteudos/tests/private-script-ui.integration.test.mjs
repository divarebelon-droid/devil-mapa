
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveStrategyContentFormat } from '../strategy-intelligence.mjs';
import { resolvePrivateScriptResources } from '../carousel-copy-studio.mjs';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('published Studio entry exposes the four Carousel stages and cache-busts its child module', () => {
  const entry = read('index.html');
  const enhancer = read('enhance.js');
  const carousel = read('carousel-copy-studio.mjs');
  for (const stage of ['Descoberta', 'Considera', 'Decis', 'Fideliza']) assert.ok(carousel.includes(stage));
  assert.match(entry, /enhance\.js\?v=20261212-r032-profile-adaptation-v1/);
  assert.match(enhancer, /carousel-copy-studio\.mjs\?v=20261211-carousel-copy-v5/);
});

test('private Stories generation is an admin-only Studio path with no legacy fallback', () => {
  const entry = read('index.html');
  const hub = read('creation-hub.js');
  const stories = read('stories-copy.js');
  const enhancer = read('enhance.js');
  assert.match(hub, /creationPrivateStories[\s\S]*?divarebel\.on@gmail\.com/);
  assert.match(hub, /openPrivateScriptCreator\?\.\(\{stage\}\)/);
  assert.match(stories, /privateLibraryAdmin\(\)/);
  assert.match(stories, /action:isRevision\?'storiesScriptLibraryRevise':'storiesScriptLibraryGenerate'/);
  assert.match(stories, /if\(session\.privateScriptLibrary\)[\s\S]*?else await processStoryPipeline/);
  assert.match(stories, /privateScriptResourceStatus=\{\.\.\.\(session\.privateScriptResourceStatus\|\|\{\}\),\.\.\.privateScriptResourceStatus\(c,message\)\}/);
  assert.match(stories, /function privateScriptResourceStatus\(c,message\)/);
  assert.match(stories, /privateScriptOperationFailed/);
  assert.match(stories, /action:'storiesScriptLibraryRecover'/);
  assert.match(stories, /validatePrivateScriptResponse/);
  assert.match(stories, /privateScriptCompletionValidated!==true/);
  assert.match(stories, /conversation:\(session\.messages\|\|\[\]\)\.filter/);
  assert.match(stories, /Recuperar resposta salva/);
  assert.match(enhancer, /stories-copy\.js\?v=20261212-stories-dependency-contract-v11/);
  assert.match(entry, /enhance\.js\?v=20261212-r032-profile-adaptation-v1/);
  assert.match(entry, /creation-hub\.js\?v=20261211-admin-private-stories-v3/);
});

test('Stories navigation clears the previous Carousel presentation state', () => {
  const hub = read('creation-hub.js');
  const carousel = read('carousel-copy-studio.mjs');
  assert.match(carousel, /const deactivate\s*=\s*\(\)\s*=>\s*\{\s*node\.hidden\s*=\s*true;\s*studio\.classList\.remove\('carousel-copy-active'\)/);
  assert.match(carousel, /window\.devilCarouselCopy\s*=\s*\{[^}]*deactivate/);
  assert.match(hub, /openStoriesChat\s*=\s*\(\)\s*=>\s*\{\s*\/\/ A previously opened Carousel studio owns a view-level class that hides\s*\/\/ Stories\. Clear that presentation state before routing into Stories\.\s*window\.devilCarouselCopy\?\.deactivate\?\.\(\)/);
});

test('Strategy Lab derives the destination format from linked content when the recommendation omits it', () => {
  const linkedStory = { id: 'story-1', type: 'stories', profileId: 'profile-1', creationBrief: { contentFormat: 'stories' } };
  assert.equal(resolveStrategyContentFormat({}, { profileId: 'profile-1' }, linkedStory), 'stories');
  assert.equal(resolveStrategyContentFormat({ contentFormat: 'Carrossel' }, { profileId: 'profile-1' }, linkedStory), 'carousel');
});
test('private Stories resource dependency keys remain Firebase-safe and are translated for the backend', () => {
  const stories = read('stories-copy.js');
  assert.match(stories, /profile_selected_problem/);
  assert.match(stories, /context_real_observation/);
  assert.match(stories, /profile_verified_method_or_examples/);
  assert.match(stories, /normalizePrivateScriptResourceStatusForStorage\(session\)/);
  assert.match(stories, /resourceStatus:privateScriptResourceStatusForBackend\(session\.privateScriptResourceStatus\)/);
  assert.match(stories, /'profile\.selected_problem':'profile_selected_problem'/);
  assert.match(stories, /'profile\.active_offer':'profile_active_offer'/);
  assert.match(stories, /'profile\.confirmed_features':'profile_confirmed_features'/);
});

test('private script dependencies use only active offers and explicitly confirmed features', () => {
  const profile = { profile: { productName: 'Oferta', productStatus: 'Ativa', productDelivery: '' } };
  assert.deepEqual(resolvePrivateScriptResources(profile), { 'profile.active_offer': true });
  assert.deepEqual(resolvePrivateScriptResources(profile, 'Fatos confirmados: método e pilares públicos do produto.'), {
    'profile.active_offer': true, 'profile.confirmed_features': true
  });
  assert.deepEqual(resolvePrivateScriptResources({ profile: { productName: 'Oferta', productStatus: 'Indisponível' } }), {});
  assert.deepEqual(resolvePrivateScriptResources({ profile: { productName: 'Oferta', productStatus: 'Ativa', productDelivery: 'Conteúdo confirmado' } }), {
    'profile.active_offer': true, 'profile.confirmed_features': true
  });
});



test('account load continues with Firebase state when the browser local cache is full', () => {
  const entry = read('index.html');
  assert.match(entry, /try\{localStorage\.setItem\(cacheKey,JSON\.stringify\(app\)\)\}catch\(storageError\)\{window\.__devilLocalSaveDiagnostic=/);
  assert.match(entry, /catch\(storageError\)[\s\S]{0,700}suppressCloudSync=true;renderAll\(\);/);
  assert.match(entry, /local account cache unavailable; continuing with remote account state/);
});
