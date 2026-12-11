import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const backendDir = process.env.DEVIL_APPS_SCRIPT_DIR
  ? resolve(process.env.DEVIL_APPS_SCRIPT_DIR)
  : resolve(process.cwd(), '..', '..', 'DEVIL_STORIES', 'copy-api-carousel-release');
const librarySource = readFileSync(join(backendDir, 'StoriesScriptLibrary.js'), 'utf8');
const adapterSource = readFileSync(join(backendDir, 'CarouselScriptLibraryAdapter.js'), 'utf8');
const routerSource = readFileSync(join(backendDir, 'Code.js'), 'utf8');
const seedPath = join(backendDir, '.private', 'carousel-collection-002.json');
const seed = JSON.parse(readFileSync(seedPath, 'utf8'));
const storiesSeed = JSON.parse(readFileSync(join(backendDir, '.private', 'stories-collection-001.json'), 'utf8'));
const scripts = seed.scripts.filter(item => item.kind === 'script');
  const directives = seed.scripts.filter(item => item.kind === 'strategic_directive');
const pdfPath = 'C:/Users/Aline/.t3/userdata/attachments/720d9d1a-8241-40c6-99c9-0fb81f59e8be-d6aa861f-1eaf-4717-b9ad-7c6a3e959c7e-pdf.pdf';
const OWNER = 'divarebel.on@gmail.com';

function responseFor(output) {
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ status: 'completed', model: 'mock-model', usage: { input_tokens: 555, output_tokens: 88, total_tokens: 643, input_tokens_details: { cached_tokens: 12 } }, output: [{ content: [{ type: 'output_text', text: JSON.stringify(output) }] }] }) };
}

function loadBackend(fetch) {
  const values = new Map(), cache = new Map();
  const properties = {
    getProperty: key => values.has(key) ? values.get(key) : null,
    setProperty: (key, value) => { values.set(key, String(value)); return properties; },
    deleteProperty: key => values.delete(key),
    getProperties: () => Object.fromEntries(values)
  };
  const lock = { waitLock() {}, releaseLock() {} };
  const context = vm.createContext({
    PropertiesService: { getScriptProperties: () => properties },
    LockService: { getScriptLock: () => lock },
    CacheService: { getScriptCache: () => ({ get: key => cache.get(key) || null, put: (key, value) => cache.set(key, String(value)) }) },
    Utilities: {
      newBlob: value => ({ getBytes: () => [...new TextEncoder().encode(String(value))] }),
      formatDate(date, timezone, format) {
        const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(date));
        const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
        const day = `${values.year}-${values.month}-${values.day}`;
        return format === 'yyyyMMdd' ? day.replaceAll('-', '') : day;
      }
    },
    COPY_MODEL: 'mock-model',
    STORIES_SCRIPT_LIBRARY_OWNER: OWNER,
    CAROUSEL_SCRIPT_LIBRARY_CLIENT_RELEASE: false,
    copyHash_: value => createHash('sha256').update(String(value)).digest('hex'),
    storiesAuthorizedContext_: (user, request) => ({ profileId: request.profileId, profileContext: request.profileContext, role: user.email === OWNER ? 'admin' : 'client' }),
    storiesSelectRelevantSecondBrain_: contextValue => ({ secondBrain: contextValue.secondBrain || [], selected: [], matches: [] }),
    storiesEssentialProfile_: contextValue => ({ profileId: contextValue.profileId, client: { id: contextValue.client.id, name: contextValue.client.name, profile: {}, products: [], services: [], offers: [] }, profileLearning: '' }),
    devilSchoolKnowledgeRetrieve_: () => ({ items: [{ id: 'school-copy-01', title: 'Copy', text: 'Princípio geral pertinente.' }] }),
    storiesMemoryUsageRefs_: value => value.selected || [],
    carouselCopyIntent_: (_mode, message) => /slide\s*2/i.test(message) ? 'slide-revision' : 'general-revision',
    carouselCopyTargetSlideIndex_: () => 1,
    UrlFetchApp: { fetch }
  });
  new vm.Script(librarySource, { filename: 'StoriesScriptLibrary.js' }).runInContext(context);
  new vm.Script(adapterSource, { filename: 'CarouselScriptLibraryAdapter.js' }).runInContext(context);
  return { context, values, cache, properties };
}

function activeCollection() {
  return { collectionId: seed.collectionId, scripts: seed.scripts.map(record => ({ ...record, status: 'active' })) };
}

const allConfirmedResources = Object.fromEntries(scripts.flatMap(item => item.dependencies || []).map(code => [code, true]));

function session(slides = []) {
  return { id: 'carousel-session-123456789012', uid: 'admin-uid', profileId: 'profile-diva', format: 'carousel', source: 'studio', taskId: 'task-1', stage: 'Decisão', objective: 'Eliminar uma objeção pertinente à decisão de compra', topic: 'Objeção de compra', strategy: 'Contexto estratégico confirmado', originalContext: { origin: 'studio' }, slides, caption: 'Legenda original', cta: 'CTA original', copyStatus: 'in_review' };
}

function request(overrides = {}) {
  const current = overrides.session || session();
  return {
    requestId: 'carousel-request-123456789012', contentSessionId: current.id, profileId: current.profileId,
    session: current, format: 'carousel', source: current.source,
    profileContext: { profileId: current.profileId, client: { id: current.profileId, name: 'Perfil administrativo', profile: {} }, secondBrain: [], timezone: 'America/Sao_Paulo' },
    creationBrief: { strategic_stage: current.stage, goal: current.objective, topic: current.topic, offer_or_product: 'Oferta confirmada' },
    message: 'Criar um carrossel', resourceStatus: allConfirmedResources, ...overrides
  };
}

test('Carousel seed contains the 12 complete originals, 4 stage directives, expected slide counts and source hash', () => {
  assert.equal(scripts.length, 12);
  assert.equal(directives.length, 4);
  assert.equal(seed.scripts.length, 16);
  assert.deepEqual(scripts.map(item => item.id), ['CAR_DES_001','CAR_DES_002','CAR_DES_003','CAR_CON_001','CAR_CON_002','CAR_CON_003','CAR_DEC_001','CAR_DEC_002','CAR_DEC_003','CAR_FID_001','CAR_FID_002','CAR_FID_003']);
  assert.deepEqual(scripts.map(item => item.slideCount), [8,8,8,8,8,9,7,7,7,7,7,7]);
  assert.deepEqual(directives.map(item => item.id), ['DIR_CAR_DES','DIR_CAR_CON','DIR_CAR_DEC','DIR_CAR_FID']);
  for (const item of seed.scripts) {
    assert.equal(item.format, 'carousel');
    assert.equal(item.status, 'draft');
    assert.ok(item.originalText.length > 400);
    assert.ok(item.sourcePages.length);
    assert.match(item.sourceHash, /^[a-f0-9]{64}$/);
  }
  if (existsSync(pdfPath)) assert.equal(createHash('sha256').update(readFileSync(pdfPath)).digest('hex'), seed.sourceSha256);
});

test('shared library validates Carousel metadata and selects only the exact format, stage, kind and required slide count', () => {
  const { context, properties } = loadBackend(() => { throw new Error('No provider call expected'); });
  const imported = context.storiesScriptLibraryAdminImport_({ collection: activeCollection() });
  assert.equal(imported.importedCount, 16);
  assert.equal(imported.count, 16);
  const index = context.storiesScriptLibraryIndex_();
  assert.equal(index.length, 16);
  const chosen = context.storiesScriptLibrarySelect_(index, { format: 'carousel', stage: 'Decisão', creationBrief: { strategic_stage: 'Decisão', goal: 'Apresentar a solução', topic: 'Oferta' }, resourceStatus: {} }, []);
  assert.equal(chosen.status, 'need_information');
  assert.ok(chosen.missing.length);
  const confirmed = context.storiesScriptLibrarySelect_(index, { format: 'carousel', stage: 'Decisão', creationBrief: { strategic_stage: 'Decisão', goal: 'Apresentar a solução', topic: 'Oferta' }, resourceStatus: allConfirmedResources }, []);
  assert.equal(confirmed.status, 'selected');
  assert.match(confirmed.record.id, /^CAR_DEC_00[1-3]$/);
  assert.equal(confirmed.record.slideCount, 7);
  assert.equal(context.storiesScriptLibrarySelect_(index, { format: 'carousel', stage: 'Descoberta', requiredSlideCount: 9, creationBrief: { strategic_stage: 'Descoberta' } }, []).status, 'none_available');
  assert.equal(context.storiesScriptLibrarySelect_(index.filter(row => row.kind === 'strategic_directive'), { format: 'carousel', stage: 'Decisão' }, []).status, 'none_available');
  const stored = properties.getProperties();
  assert.equal(stored.DEVIL_STORIES_PRIVATE_SCRIPT_LIBRARY_INDEX_V1, undefined);
  assert.ok(JSON.parse(stored.DEVIL_STORIES_PRIVATE_SCRIPT_LIBRARY_INDEX_V2_MANIFEST).count > 1);
  assert.ok(Object.keys(stored).filter(key => key.includes('_INDEX_V2_PART_')).every(key => Buffer.byteLength(stored[key]) <= 7000));
  assert.ok(Object.values(stored).every(value => Buffer.byteLength(value) <= 8500));
});

test('combined Stories and Carousel collections fit the shared private store and retain all existing IDs', () => {
  const { context, properties } = loadBackend(() => { throw new Error('No provider call expected'); });
  context.storiesScriptLibraryAdminImport_({ collection: { collectionId: 'STORIES_COLLECTION_001', scripts: storiesSeed.scripts.map(record => ({ ...record, status: 'active' })) } });
  context.storiesScriptLibraryAdminImport_({ collection: activeCollection() });
  const index = context.storiesScriptLibraryIndex_();
  assert.equal(index.length, 22);
  assert.equal(index.filter(row => row.format === 'stories').length, 6);
  assert.equal(index.filter(row => row.format === 'carousel' && row.kind === 'script').length, 12);
  assert.equal(index.filter(row => row.format === 'carousel' && row.kind === 'strategic_directive').length, 4);
  for (const item of storiesSeed.scripts) assert.ok(index.some(row => row.id === item.id && row.format === 'stories'));
  for (const item of seed.scripts) assert.ok(index.some(row => row.id === item.id && row.format === 'carousel'));
  const stored = properties.getProperties();
  const bytes = Object.entries(stored).reduce((sum, [key, value]) => sum + Buffer.byteLength(key) + Buffer.byteLength(value), 0);
  assert.ok(bytes < 450 * 1024);
  assert.ok(Object.values(stored).every(value => Buffer.byteLength(value) <= 8500));
});

test('remote storage report is owner-only and returns byte counts without private source data', () => {
  const { context } = loadBackend(() => { throw new Error('No provider call expected'); });
  context.PropertiesService.getScriptProperties().setProperty('DEVIL_SCHOOL_COLLECTION_001', 'school-private-material');
  context.storiesScriptLibraryAdminImport_({ collection: activeCollection() });
  const report = context.storiesScriptLibraryAdminStorage_({ email: OWNER });
  assert.equal(report.ok, true);
  assert.equal(report.storage.collectionRecords, 16);
  assert.ok(report.storage.schoolBytes > 0);
  assert.ok(report.storage.libraryBytes > 0);
  assert.ok(report.storage.libraryBreakdown.originalsAndVersions > 0);
  assert.ok(report.storage.libraryBreakdown.indexesAndMetadata > 0);
  assert.equal(Object.values(report.storage.libraryBreakdown).reduce((sum, value) => sum + value, 0), report.storage.libraryBytes);
  assert.equal(report.storage.limitBytes, 500 * 1024);
  assert.equal(JSON.stringify(report).includes('school-private-material'), false);
  assert.equal(JSON.stringify(report).includes(seed.scripts[0].originalText), false);
  assert.throws(() => context.storiesScriptLibraryAdminStorage_({ email: 'client@example.com' }), error => error.errorCode === 'stories_library_admin_only');
});

test('Carousel generation retrieves one private script and one stage directive, keeps originals server-side, and binds the weekly use', () => {
  let calls = 0, captured;
  const output = { reply: 'Adaptei a copy ao contexto confirmado.', slides: Array.from({ length: 7 }, (_, index) => ({ headline: `Headline própria ${index + 1}`, body: `Argumento adaptado e específico ${index + 1}.` })), caption: 'Legenda complementar.', cta: 'Conheça a oferta.', rationale: 'A progressão acompanha o objetivo.', copyChanged: true };
  const { context } = loadBackend((_url, options) => { calls++; captured = JSON.parse(options.payload); return responseFor(output); });
  context.PropertiesService.getScriptProperties().setProperty('OPENAI_API_KEY', 'mock-only');
  context.storiesScriptLibraryAdminImport_({ collection: activeCollection() });
  const clarification = context.carouselScriptLibraryGenerate_({ email: OWNER, uid: 'admin-uid' }, request({ requestId: 'carousel-needs-info-123456789', contentSessionId: 'carousel-needs-info-123456', session: { ...session(), id: 'carousel-needs-info-123456' }, resourceStatus: {} }));
  assert.equal(clarification.status, 'need_information');
  assert.equal(clarification.missing, undefined);
  assert.equal(JSON.stringify(clarification).includes('profile.real_objection'), false);
  assert.equal(calls, 0);
  const result = context.carouselScriptLibraryGenerate_({ email: OWNER, uid: 'admin-uid' }, request());
  assert.equal(calls, 1);
  assert.equal(result.status, 'ready_for_review');
  assert.equal(result.slides.length, 7);
  assert.equal(result.copyStatus, 'in_review');
  assert.equal(result.usage, undefined);
  assert.equal(result.contextIds, undefined);
  const payloadText = JSON.stringify(captured);
  const diagnostic = context.storiesScriptLibraryDiagnostics_({ email: OWNER }, { limit: 100 }).records[0];
  const selectedScript = scripts.find(item => item.id === diagnostic.scriptId);
  const selectedDirective = directives.find(item => item.id === diagnostic.directiveId);
  assert.match(diagnostic.scriptId, /^CAR_DEC_00[1-3]$/);
  assert.ok(payloadText.includes(selectedScript.originalText));
  assert.ok(payloadText.includes(selectedDirective.originalText));
  for (const record of scripts.filter(item => item.id !== diagnostic.scriptId)) assert.equal(payloadText.includes(record.originalText), false);
  assert.equal(JSON.stringify(result).includes(diagnostic.scriptId), false);
  assert.equal(JSON.stringify(result).includes(selectedScript.title), false);
  assert.equal(JSON.stringify(result).includes(selectedDirective.id), false);
  assert.equal(JSON.stringify(result).includes(selectedDirective.title), false);
  const use = context.storiesScriptLibraryFindUse_('profile-diva', 'carousel-session-123456789012', 'carousel');
  assert.equal(use.scriptId, diagnostic.scriptId);
  assert.equal(use.directiveId, 'DIR_CAR_DEC');
  assert.equal(use.format, 'carousel');
  const anotherSession = session(); anotherSession.id = 'carousel-session-223456789012';
  const nextUse = context.storiesScriptLibraryReserve_('profile-diva', request({ requestId: 'carousel-request-223456789012', contentSessionId: anotherSession.id, session: anotherSession }), 'content-panel');
  assert.notEqual(nextUse.record.id, use.scriptId);
  const otherProfile = session(); otherProfile.id = 'carousel-session-323456789012'; otherProfile.uid = 'admin-uid'; otherProfile.profileId = 'profile-other';
  const otherUse = context.storiesScriptLibraryReserve_('profile-other', request({ requestId: 'carousel-request-323456789012', contentSessionId: otherProfile.id, profileId: 'profile-other', session: otherProfile, profileContext: { profileId: 'profile-other', client: { id: 'profile-other', name: 'Outro perfil', profile: {} }, secondBrain: [] } }), 'laboratory');
  assert.ok(scripts.some(item => item.id === otherUse.record.id));
  const diagnostics = context.storiesScriptLibraryDiagnostics_({ email: OWNER }, { limit: 100 }).records;
  assert.equal(diagnostics[0].status, 'delivered');
  assert.equal(diagnostics[0].scriptId, use.scriptId);
  assert.equal(JSON.stringify(diagnostics).includes(selectedScript.originalText), false);
  assert.equal(diagnostics[0].directiveId, 'DIR_CAR_DEC');
  assert.equal(diagnostics[0].format, 'carousel');
});

test('Panel source copy is forwarded for adaptation with bounded strategic context and without replacing persisted source data', () => {
  let captured;
  const output = { reply: 'Adaptei a copy recebida.', slides: Array.from({ length: 7 }, (_, index) => ({ headline: `Headline ${index + 1}`, body: `Corpo ${index + 1}` })), caption: 'Legenda.', cta: 'CTA.', rationale: 'Mantive o objetivo.', copyChanged: true };
  const { context } = loadBackend((_url, options) => { captured = JSON.parse(options.payload); return responseFor(output); });
  context.PropertiesService.getScriptProperties().setProperty('OPENAI_API_KEY', 'mock-only');
  context.storiesScriptLibraryAdminImport_({ collection: activeCollection() });
  const current = { ...session(), source: 'content-panel', sourceCopy: { text: 'Copy original do Painel. '.repeat(300) }, strategy: 'Estratégia relevante. '.repeat(500), originalContext: { title: 'Tarefa real', requestText: 'Briefing contextual. '.repeat(500), irrelevantPrivateField: 'nao enviar' } };
  const preservedSource = current.sourceCopy.text;
  context.carouselScriptLibraryGenerate_({ email: OWNER, uid: 'admin-uid' }, request({ session: current, sourceCopy: current.sourceCopy }));
  const input = JSON.parse(captured.input[0].content[0].text);
  assert.ok(input.sourceCopy.text.startsWith('Copy original do Painel.'));
  assert.ok(input.sourceCopy.text.length <= 4000);
  assert.ok(JSON.stringify(input.strategy).length <= 2200);
  assert.ok(JSON.stringify(input.originalContext).length <= 2200);
  assert.equal(input.originalContext.irrelevantPrivateField, undefined);
  assert.equal(current.sourceCopy.text, preservedSource);
});

test('slide revision stays bound to the original script and changes only the requested slide', () => {
  let calls = 0, captured;
  const revised = { reply: 'Revisei apenas o slide solicitado.', slides: [{ headline: 'Headline atualizada', body: 'Novo texto pontual.' }], caption: 'Legenda original', cta: 'CTA original', rationale: 'Mantive os outros slides.', copyChanged: true };
  const initial = { reply: 'Copy adaptada.', slides: Array.from({ length: 7 }, (_, index) => ({ headline: `Headline ${index + 1}`, body: `Corpo ${index + 1}` })), caption: 'Legenda gerada.', cta: 'CTA gerado.', rationale: 'Sequência coerente.', copyChanged: true };
  const { context } = loadBackend((_url, options) => { calls++; captured = JSON.parse(options.payload); return responseFor(calls === 1 ? initial : revised); });
  context.PropertiesService.getScriptProperties().setProperty('OPENAI_API_KEY', 'mock-only');
  context.storiesScriptLibraryAdminImport_({ collection: activeCollection() });
  const created = context.carouselScriptLibraryGenerate_({ email: OWNER, uid: 'admin-uid' }, request());
  const before = created.slides;
  const revisionRequest = request({ requestId: 'carousel-revision-12345678901', session: { ...session(before), caption: created.caption, cta: created.cta }, message: 'Melhore o slide 2' });
  const after = context.carouselScriptLibraryRevise_({ email: OWNER, uid: 'admin-uid' }, revisionRequest);
  assert.equal(calls, 2);
  assert.equal(after.slides.length, 7);
  assert.equal(after.slides[1].headline, 'Headline atualizada');
  assert.equal(after.slides[0].headline, before[0].headline);
  assert.equal(after.slides[2].headline, before[2].headline);
  assert.equal(after.caption, created.caption);
  assert.equal(after.cta, created.cta);
  const input = JSON.parse(captured.input[0].content[0].text);
  assert.equal(input.revision.currentSlides.length, 3);
  assert.equal(input.revision.currentSlides[1].isTarget, true);
  assert.equal(input.scriptEngineering.includes(scripts.find(item => item.id === 'CAR_DEC_001').originalText), false);
});

test('private originals remain in ignored backend seed, never public bundles; endpoint is admin-gated and Stories release remains unchanged', () => {
  const publicRoot = process.cwd();
  const files = [];
  const walk = directory => readdirSync(directory, { withFileTypes: true }).forEach(entry => { const path = join(directory, entry.name); if (entry.isDirectory()) walk(path); else if (/\.(?:html|js|mjs|json|css)$/i.test(entry.name)) files.push(path); });
  walk(publicRoot);
  const fragments = scripts.map(item => item.originalText.slice(0, 90));
  for (const path of files) { const text = readFileSync(path, 'utf8'); for (const fragment of fragments) assert.equal(text.includes(fragment), false, path); }
  assert.ok(readFileSync(join(backendDir, '.gitignore'), 'utf8').includes('.private/'));
  assert.ok(readFileSync(join(backendDir, '.claspignore'), 'utf8').includes('.private/**'));
  assert.match(routerSource, /request\.action==='carouselScriptLibraryGenerate'[\s\S]*?portalRequireOwner_\(user\)/);
  assert.match(routerSource, /request\.action==='carouselScriptLibraryRevise'[\s\S]*?portalRequireOwner_\(user\)/);
  assert.equal(vm.runInContext('STORIES_SCRIPT_LIBRARY_CLIENT_RELEASE', loadBackend(() => {}).context), false);
  assert.equal(vm.runInContext('CAROUSEL_SCRIPT_LIBRARY_CLIENT_RELEASE', loadBackend(() => {}).context), false);
});

test('client cannot call either Carousel script endpoint even when request data is otherwise valid', () => {
  const { context } = loadBackend(() => { throw new Error('No provider call expected'); });
  assert.throws(() => context.carouselScriptLibraryGenerate_({ email: 'client@example.com', uid: 'client-uid' }, request()), error => error.errorCode === 'carousel_script_not_released');
  assert.throws(() => context.carouselScriptLibraryRevise_({ email: 'client@example.com', uid: 'client-uid' }, request({ session: session([{ headline: 'H', body: 'B' }]) })), error => error.errorCode === 'carousel_script_not_released');
});

test('diagnostics remain admin-only and are persisted in bounded values without source text', () => {
  const { context, properties } = loadBackend(() => { throw new Error('No provider call expected'); });
  const diagnosticRequest = { requestId: 'safe-request-123456789012', contentSessionId: 'safe-session-12345678901', format: 'carousel', source: 'studio' };
  const scope = { profileId: 'profile-a' }, reservation = { record: { id: 'CAR_DEC_001', version: 1 }, directiveId: 'DIR_CAR_DEC', directiveVersion: 1 };
  for (let i = 0; i < 30; i++) context.storiesScriptLibraryRecordDiagnostic_({ ...diagnosticRequest, requestId: `safe-request-${String(i).padStart(3,'0')}-123456789`, _libraryStartedAt: new Date(i * 1000).toISOString() }, scope, reservation, { usage: { model: 'mock-model', inputTokens: 10, outputTokens: 4 }, contextChars: { selectedScript: 5000 }, contextIds: { school: ['school-01'] } }, 'delivered', null);
  const all = properties.getProperties();
  assert.equal(all.DEVIL_STORIES_SCRIPT_DIAGNOSTICS_V1, undefined);
  assert.ok(Object.values(all).every(value => Buffer.byteLength(value) <= 8500));
  assert.equal(context.storiesScriptLibraryDiagnostics_({ email: OWNER }, { limit: 100 }).records.length, 30);
  assert.throws(() => context.storiesScriptLibraryDiagnostics_({ email: 'client@example.com' }, { limit: 100 }), error => error.errorCode === 'stories_library_admin_only');
});
