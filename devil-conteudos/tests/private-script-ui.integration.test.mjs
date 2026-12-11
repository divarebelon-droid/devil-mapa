import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('published Studio entry exposes the four Carousel stages and cache-busts its child module', () => {
  const entry = read('index.html');
  const enhancer = read('enhance.js');
  const carousel = read('carousel-copy-studio.mjs');
  for (const stage of ['Descoberta', 'Considera', 'Decis', 'Fideliza']) assert.ok(carousel.includes(stage));
  assert.match(entry, /enhance\.js\?v=20261211-private-script-library-v3/);
  assert.match(enhancer, /carousel-copy-studio\.mjs\?v=20261211-carousel-copy-v3/);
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
  assert.match(enhancer, /stories-copy\.js\?v=20261211-private-script-library-v5/);
  assert.match(entry, /creation-hub\.js\?v=20261211-admin-private-stories-v2/);
});
