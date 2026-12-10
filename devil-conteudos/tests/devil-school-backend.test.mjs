import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const candidates = [
  process.env.DEVIL_APPS_SCRIPT_SOURCE,
  resolve(process.cwd(), '..', 'DEVIL_STORIES', 'copy-api', 'Code.gs'),
  resolve(process.cwd(), '..', '..', 'DEVIL_STORIES', 'copy-api', 'Code.gs'),
  resolve(process.cwd(), '..', '..', 'DEVIL_STORIES', 'copy-api', 'Code.js')
].filter(Boolean);
const sourcePath = candidates.find(path => existsSync(path));
const source = sourcePath ? readFileSync(sourcePath, 'utf8') + '\n' + readFileSync(join(dirname(sourcePath), 'SchoolCollection.js'), 'utf8') : '';
const backendTestOptions = sourcePath ? {} : { skip: 'Apps Script source is external to this repository; set DEVIL_APPS_SCRIPT_SOURCE for local validation.' };

function loadBackendHelpers() {
  const store = new Map();
  const props = {
    getProperty: key => store.get(key) ?? null,
    setProperty: (key, value) => (store.set(key, String(value)), props),
    deleteProperty: key => store.delete(key),
    getProperties: () => Object.fromEntries(store)
  };
  const context = vm.createContext({
    PropertiesService: { getScriptProperties: () => props },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (_, value) => [...createHash('sha256').update(String(value)).digest()].map(byte => byte > 127 ? byte - 256 : byte),
      base64Decode: value => [...Buffer.from(String(value), 'base64')],
      newBlob: value => ({ getBytes: () => [...Buffer.from(String(value), 'utf8')], getDataAsString: encoding => Buffer.from(value).toString(encoding || 'utf8') })
    }
  });
  new vm.Script(source, { filename: 'DEVIL_STORIES/copy-api/Code.gs' }).runInContext(context);
  return { context, store };
}

test('Apps Script sync stores only active processed content in its independent namespace', backendTestOptions, () => {
  const { context, store } = loadBackendHelpers();
  const reply = context.devilSchoolKnowledgeSync_({ materials: [
    { id: 'active-1', title: 'Headlines', status: 'active', processingState: 'ready', categories: ['Copywriting'], areas: ['Carrossel'], tags: ['headline'], text: 'A headline deve ser clara e específica.' },
    { id: 'design-only', title: 'Headline visual', status: 'active', processingState: 'ready', copyEligible: false, categories: ['Design'], areas: ['Carrossel'], tags: ['headline'], text: 'Headline e composição tipográfica.' },
    { id: 'draft-1', title: 'Draft', status: 'draft', processingState: 'ready', areas: ['Carrossel'], text: 'Não sincronizar.' },
    { id: 'inactive-1', title: 'Inactive', status: 'inactive', processingState: 'ready', areas: ['Carrossel'], text: 'Não sincronizar.' }
  ] });
  assert.equal(reply.activeChunks, 2);
  assert.ok(store.has('DEVIL_SCHOOL_KNOWLEDGE_INDEX'));
  assert.equal([...store.keys()].some(key => key.startsWith('DEVIL_STRATEGIC_KNOWLEDGE_')), false);
});

test('Apps Script retrieval returns only relevant chunks for the requested format and records IDs only', backendTestOptions, () => {
  const { context, store } = loadBackendHelpers();
  context.devilSchoolKnowledgeSync_({ materials: [
    { id: 'carousel-1', title: 'Copywriting headline', status: 'active', processingState: 'ready', categories: ['Copywriting'], areas: ['Carrossel'], tags: ['headline'], text: 'Headline clara para carrossel com promessa específica.' },
    { id: 'design-only', title: 'Headline visual', status: 'active', processingState: 'ready', copyEligible: false, categories: ['Design'], areas: ['Carrossel'], tags: ['headline'], text: 'Headline e composição tipográfica.' },
    { id: 'stories-1', title: 'Story copy', status: 'active', processingState: 'ready', categories: ['Copywriting'], areas: ['Stories'], tags: ['headline'], text: 'Headline clara para Stories.' }
  ] });
  const result = context.devilSchoolKnowledgeRetrieve_({ uid: 'client-uid' }, { requestId: 'req-1', query: 'headline copy', format: 'carrossel', purpose: 'copy', limit: 4 });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].id, 'carousel-1');
  const log = JSON.parse(store.get('DEVIL_SCHOOL_RETRIEVAL_LOG'));
  assert.equal(log[0].uid, 'client-uid');
  assert.deepEqual(log[0].knowledgeIds, ['carousel-1#0']);
  assert.equal(Object.hasOwn(log[0], 'query'), false);
});

test('public Apps Script routes enforce owner-only sync and retrieval', backendTestOptions, () => {
  assert.match(source, /request\.action==='devilSchoolKnowledgeSync'[\s\S]*?portalRequireOwner_\(user\);result=devilSchoolKnowledgeSync_\(request\)/);
  assert.match(source, /request\.action==='devilSchoolKnowledgeRetrieve'[\s\S]*?portalRequireOwner_\(user\);result=devilSchoolKnowledgeRetrieve_\(user,request\)/);
});

test('official collection bootstrap returns all 18 records only through the owner-gated route', backendTestOptions, () => {
  const { context } = loadBackendHelpers();
  const collection = context.devilSchoolCollection001_();
  assert.equal(collection.ok, true);
  assert.equal(collection.collectionId, 'DEVIL_SCHOOL_COLLECTION_001');
  assert.equal(collection.items.length, 18);
  assert.equal(collection.items.at(-1).key, 'REGRAS');
  assert.match(source, /request\.action==='devilSchoolCollection001'[\s\S]*?portalRequireOwner_\(user\);result=devilSchoolCollection001_\(\)/);
});
