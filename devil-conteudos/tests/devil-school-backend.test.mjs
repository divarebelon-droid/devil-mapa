import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const candidates = [
  process.env.DEVIL_APPS_SCRIPT_SOURCE,
  process.env.DEVIL_APPS_SCRIPT_DIR ? resolve(process.env.DEVIL_APPS_SCRIPT_DIR, 'Code.js') : null,
  resolve(process.cwd(), '..', '..', 'DEVIL_STORIES', 'copy-api-carousel-release', 'Code.js'),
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

test('Carousel revision intent prioritizes a specific slide over a preserved headline mention', backendTestOptions, () => {
  const { context } = loadBackendHelpers();
  assert.equal(context.carouselCopyIntent_('revise', 'Melhore apenas o texto do segundo slide. Preserve a headline e a ideia central.'), 'slide-revision');
  assert.equal(context.carouselCopyIntent_('revise', 'Quero trocar a headline para: 5 dicas para prospectar pelo WhatsApp.'), 'headline-assessment');
  assert.equal(context.carouselCopyIntent_('create', 'Slide 2 e headline'), 'create');
});

test('Carousel intent separates caption, CTA, and any requested slide and selects its target', backendTestOptions, () => {
  const { context } = loadBackendHelpers();
  assert.equal(context.carouselCopyIntent_('revise', 'Quero revisar a legenda para complementar os slides.'), 'caption-revision');
  assert.equal(context.carouselCopyIntent_('revise', 'Troque o CTA para a aula gratuita.'), 'cta-revision');
  assert.equal(context.carouselCopyIntent_('revise', 'Melhore apenas o slide 4.'), 'slide-revision');
  assert.equal(context.carouselCopyTargetSlideIndex_('Melhore apenas o slide 4.', 8, 'slide-revision'), 3);
  assert.equal(context.carouselCopyTargetSlideIndex_('Melhore somente o segundo slide.', 8, 'slide-revision'), 1);
});

test('Carousel model context is operation-scoped and diagnostics keep sizes and IDs without private text', backendTestOptions, () => {
  const { context } = loadBackendHelpers();
  const session = {
    objective: 'Ajudar social medias a prospectar', stage: 'Consideração', source: 'content-panel', taskId: 'task-1',
    originalContext: { title: 'Task real', requestText: 'Briefing', confidential: 'não incluir' },
    profile: { profile: { audience: 'Social medias iniciantes', positioning: 'Ensino vendas', offer: 'Reunião Garantida', officialCta: 'Comenta SIM', routine: 'rotina extensa não relacionada', documents: ['documento integral'] }, branding: { colors: ['#111'] } },
    secondBrain: [{ id: 'brain-relevant', knowledgeSummary: 'Método comercial baseado no nível de consciência do prospect.', backstageItems: [], storyItems: [], routineItems: [] }, { id: 'brain-irrelevant', knowledgeSummary: 'Documento/transcrição confidencial de rotina médica.' }],
    strategy: 'Focar diferença entre organização e análise.',
    slides: [{ headline: 'Capa', body: 'Contexto' }, { headline: 'Diagnóstico', body: 'Slide alvo com argumento relevante.' }, { headline: 'Próximo passo', body: 'Continuidade' }], caption: 'Legenda longa', cta: 'CTA oficial', messages: [{ role: 'user', content: 'Histórico redundante' }]
  };
  const payload = { intent: 'slide-revision', targetSlideIndex: 1, message: 'Melhore apenas o segundo slide', session, knowledge: [{ id: 'school-1', partIndex: 0, title: 'Copy de Carrossel', categories: ['Copywriting'], areas: ['Carrossel'], text: 'Trecho aplicável da Escola.' }] };
  const built = context.carouselModelContext_(payload);
  const serialized = JSON.stringify(built.context);
  assert.equal(built.context.targetSlideIndex, 1);
  assert.equal(built.context.neighboringSlides.length, 3);
  assert.equal(built.context.neighboringSlides.find(item => item.target).headline, 'Diagnóstico');
  assert.equal(Object.hasOwn(built.context, 'slides'), false);
  assert.equal(Object.hasOwn(built.context, 'caption'), false);
  assert.match(serialized, /Comenta SIM/);
  assert.doesNotMatch(serialized, /documento integral|confidencial de rotina médica|Histórico redundante/);
  assert.ok(built.detail.estimatedInputTokens > 0);
  assert.equal(JSON.stringify(built.detail.knowledgeIds), JSON.stringify(['school-1#0']));
  assert.equal(JSON.stringify(built.detail.privateRecordIds), JSON.stringify(['brain-relevant']));
  assert.doesNotMatch(JSON.stringify(built.detail), /Método comercial baseado/);
  assert.ok(payload.contextBreakdown.components.secondBrain > 0);
});

test('Carousel retrieval preserves task terms and profile-specific voice samples without cross-profile contamination', backendTestOptions, () => {
  const { context } = loadBackendHelpers();
  const profiles = [
    { id: 'direct', profile: { verbalStyle: 'Direta, informal e provocativa. Usa a expressão bagaça com moderação.' } },
    { id: 'warm', profile: { communicationPreferences: 'Acolhedora e educativa, explica com calma.' } },
    { id: 'technical', profile: { speakingStyle: 'Técnica e objetiva, usa termos profissionais precisos.' } }
  ];
  const contexts = profiles.map(profile => context.carouselRelevantProfile_(profile, 'create'));
  assert.match(contexts[0], /bagaça/);
  assert.match(contexts[1], /Acolhedora e educativa/);
  assert.match(contexts[2], /Técnica e objetiva/);
  assert.doesNotMatch(contexts[1], /bagaça|provocativa/);
  assert.doesNotMatch(contexts[2], /Acolhedora e educativa/);
  const memory = context.carouselRelevantSecondBrain_([{ id: 'prospecting-example', category: 'stories', text: 'Quando prospectava pelo WhatsApp, eu escrevia demais e os potenciais clientes não respondiam.' }], 'social media prospecting WhatsApp clientes sem resposta', 'create', 0);
  assert.equal(memory.items.length, 1);
  assert.equal(memory.items[0].id, 'prospecting-example');
  assert.match(context.carouselSchoolQuery_('Venda do Reunião Garantida', { stage: 'Decisão', objective: 'Gerar desejo' }, 'create', 0), /venda direta.*prova real.*conversão/i);
});

test('Carousel request payloads are captured locally with a stub and never include unrelated history for a slide edit', backendTestOptions, () => {
  const { context } = loadBackendHelpers();
  context.PropertiesService.getScriptProperties().setProperty('OPENAI_API_KEY', 'local-test-only');
  let captured = null, fetchCalls = 0;
  context.UrlFetchApp = { fetch: (url, options) => {
    fetchCalls += 1; captured = { url, request: JSON.parse(options.payload) };
    const result = { reply: 'Revisão local', stage: 'Consideração', slides: [{ headline: 'Slide 3 revisto', body: 'Corpo revisado.' }], caption: '', cta: '', rationale: '', copyChanged: true };
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ status: 'completed', model: 'stub-model', usage: { input_tokens: 100, output_tokens: 20, input_tokens_details: { cached_tokens: 10 }, total_tokens: 120 }, output: [{ content: [{ type: 'output_text', text: JSON.stringify(result) }] }] }) };
  } };
  const slides = Array.from({ length: 5 }, (_, index) => ({ headline: `Headline ${index + 1}`, body: `Corpo confidencial do slide ${index + 1}` }));
  const payload = { intent: 'slide-revision', targetSlideIndex: 2, message: 'Aprimore o slide 3', session: { objective: 'Objetivo', stage: 'Consideração', profileId: 'p1', profile: { profile: { audience: 'Social medias', offer: 'Aula gratuita', officialCta: 'Comenta SIM' } }, secondBrain: [{ id: 'brain-1', knowledgeSummary: 'Método de prospecção para social medias.' }], strategy: 'Estratégia preservada.', source: 'content-panel', taskId: 'task-1', originalContext: { title: 'Tarefa' }, slides, caption: 'Legenda integral não necessária', cta: 'CTA atual', messages: [{ role: 'user', content: 'Histórico de conversa não necessário para revisão pontual.' }] }, knowledge: [{ id: 'school-1', partIndex: 0, title: 'Copy', text: 'Princípio pertinente.' }] };
  const result = context.carouselCopyCallModelV2_({ requestId: 'local-request-id' }, {}, payload);
  const inputText = captured.request.input[0].content[0].text, sent = JSON.parse(inputText);
  assert.equal(fetchCalls, 1);
  assert.equal(captured.url, 'https://api.openai.com/v1/responses');
  assert.equal(sent.context.targetSlideIndex, 2);
  assert.equal(sent.context.neighboringSlides.find(item => item.target).headline, 'Headline 3');
  assert.deepEqual(JSON.parse(JSON.stringify(sent.context.neighboringSlides)).map(item => item.headline), ['Headline 2', 'Headline 3', 'Headline 4']);
  assert.doesNotMatch(inputText, /Corpo confidencial do slide 1|Corpo confidencial do slide 5|Histórico de conversa não necessário|Legenda integral não necessária/);
  assert.equal(result.slides[0].headline, 'Headline 1');
  assert.equal(result.slides[2].headline, 'Slide 3 revisto');
  assert.equal(result.slides[4].headline, 'Headline 5');
  assert.equal(result.usage.cached_input_tokens, 10);
  assert.equal(payload.providerCallCount, 1);
  assert.ok(payload.contextBreakdown.serializedUserInputChars > 0);
});
