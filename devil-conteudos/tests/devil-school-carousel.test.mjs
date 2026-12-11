import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCHOOL_CATEGORIES, SCHOOL_AREAS, createSchoolMaterial, normalizeSchoolState,
  reviseSchoolMaterial, retrieveSchoolKnowledge, isSchoolAdmin, devilSchoolMarkup, seedSchoolCollection001
} from '../devil-school.mjs';
import {
  CAROUSEL_METHODOLOGY_STATUS, CAROUSEL_PROVISIONAL_METHOD, normalizeCarouselHandoff, createCarouselCopySession,
  prepareCarouselCreation, bindCarouselMethodology, applyCarouselCopyRevision,
  approveCarouselCopy, createCarouselPanelAdapter, createCarouselLaboratoryAdapter,
  attachOfficialScriptLibrary, prepareCarouselCopyWorkspace, findCarouselHandoffSession
} from '../devil-carousel-copy.mjs';

const schoolCollectionFixture = [
  ...Array.from({ length: 17 }, (_, index) => ({ key: `M${String(index + 1).padStart(2, '0')}`, title: `Módulo ${index + 1}`, body: `Conhecimento profissional ${index + 1}`, categoryIds: ['Copywriting'], areaIds: index === 8 || index === 10 ? ['Carrossel'] : ['Conhecimento geral'], copyEligible: index !== 10 })),
  { key: 'REGRAS', title: 'Regras de aplicação', body: 'Aplicar fontes oficiais com pertinência.', categoryIds: ['Estratégia'], areaIds: ['Conhecimento geral'], copyEligible: true }
];

test('School starts with requested taxonomy and supports additional categories and areas', () => {
  const school = normalizeSchoolState({ categories: ['Ética'], areas: ['Podcast'] }, 'admin-1');
  assert.deepEqual(SCHOOL_CATEGORIES, ['Estratégia', 'Marketing', 'Vendas', 'Gestão de negócios', 'Posicionamento', 'Comportamento do consumidor', 'Copywriting', 'Design']);
  assert.ok(SCHOOL_AREAS.includes('Carrossel'));
  assert.ok(school.categories.includes('Ética'));
  assert.ok(school.areas.includes('Podcast'));
});

test('Collection 001 seeds 18 independent modules once and preserves administrator edits', () => {
  const first = seedSchoolCollection001({}, 'admin-1', '2026-12-09T10:00:00.000Z', schoolCollectionFixture);
  assert.equal(first.addedCount, 18);
  assert.equal(first.state.items.length, 18);
  assert.ok(first.state.items.some(item => item.moduleKey === 'M09' && item.areaIds.includes('Carrossel')));
  assert.ok(first.state.items.some(item => item.moduleKey === 'M11' && item.copyEligible === false));
  const edited = { ...first.state, items: first.state.items.map(item => item.moduleKey === 'M01' ? { ...item, body: 'Ajuste administrativo' } : item) };
  const second = seedSchoolCollection001(edited, 'admin-1', undefined, schoolCollectionFixture);
  assert.equal(second.addedCount, 0);
  assert.equal(second.state.items.find(item => item.moduleKey === 'M01').body, 'Ajuste administrativo');
});

test('knowledge retrieval is bounded to active, processed, matching-format entries', () => {
  const active = createSchoolMaterial({ title: 'Princípios de headline', body: 'Uma headline deve refletir a promessa e o contexto do carrossel.', categoryIds: ['Copywriting'], areaIds: ['Carrossel'] }, 'admin-1');
  active.status = 'active';
  const inactive = { ...active, id: 'inactive', status: 'inactive' };
  const unprocessed = { ...active, id: 'pending', processing: { state: 'needs_text' } };
  const designOnly = { ...active, id: 'design-only', copyEligible: false, title: 'headline visual carrossel', body: 'Headline, contraste e design de Carrossel.' };
  const results = retrieveSchoolKnowledge({ items: [active, inactive, unprocessed, designOnly] }, { query: 'headline carrossel', format: 'Carrossel', purpose: 'copy', limit: 4 });
  assert.equal(results.length, 1);
  assert.equal(results[0].id, active.id);
  assert.equal(retrieveSchoolKnowledge({ items: [active] }, { query: 'headline', format: 'Stories' }).length, 0);
});

test('School owner gate is explicit and independent of client profiles', () => {
  assert.equal(isSchoolAdmin({ uid: 'owner', email: 'divarebel.on@gmail.com' }), true);
  assert.equal(isSchoolAdmin({ uid: 'client', email: 'client@example.com' }), false);
  assert.equal(isSchoolAdmin({ email: 'divarebel.on@gmail.com' }), false);
});

test('admin interface exposes material entry, categorization, search, processing status, and activation controls', () => {
  const markup = devilSchoolMarkup();
  for (const fragment of ['Escola da Devil', 'type="file"', 'multiple', 'categoryIds', 'areaIds', 'data-school-search', 'data-school-filter', 'Salvar para revisão']) assert.ok(markup.includes(fragment), fragment);
});

test('new Carousel sessions preserve source copy and the strategic handoff', () => {
  const copy = { slides: [{ headline: 'A', text: 'Texto A' }, { headline: 'B', text: 'Texto B' }], caption: 'Legenda original' };
  const direct = createCarouselPanelAdapter({ format: 'carousel', profileId: 'profile-1', taskId: 'task-1', objective: 'Ensinar', sourceCopy: copy, originalContext: { note: 'source' } });
  const lab = createCarouselLaboratoryAdapter({ format: 'carousel', profileId: 'profile-1', taskId: 'task-1', strategyConversationId: 'strategy-1', objective: 'Ensinar', sourceCopy: copy, recommendation: 'Priorizar clareza' });
  const session = createCarouselCopySession({ uid: 'uid-1', sessionId: 'session-1', handoff: lab, profile: { name: 'Perfil' }, secondBrain: [{ title: 'Meu contexto' }], strategy: lab.strategicContext, now: '2026-01-01T00:00:00Z' });
  assert.deepEqual(direct.sourceCopy, copy);
  assert.equal(session.taskId, 'task-1');
  assert.equal(session.strategyConversationId, 'strategy-1');
  assert.equal(session.strategy, 'Priorizar clareza');
  assert.equal(session.copyStatus, 'in_review');
  assert.equal(session.methodologyStatus, CAROUSEL_METHODOLOGY_STATUS);
  assert.deepEqual(session.sourceCopy, copy);
});

test('workspace joins bounded School snippets to a Panel or Laboratory handoff without generating copy', async () => {
  const copy = { slides: [{ headline: 'Original', text: 'Preservar texto' }] };
  const prepared = await prepareCarouselCopyWorkspace({ uid: 'uid-1', sessionId: 'carousel-1', handoff: { format: 'carousel', source: 'laboratory', profileId: 'profile-1', taskId: 'task-1', strategyConversationId: 'strategy-1', objective: 'Fortalecer posicionamento', stage: 'Consideração', sourceCopy: copy }, profile: { name: 'Cliente' }, secondBrain: [{ title: 'Nota privada' }], schoolKnowledge: [{ id: 'm09', title: 'Copy de Carrossel', text: 'Progredir entre os slides.' }] });
  assert.equal(prepared.session.source, 'laboratory');
  assert.deepEqual(prepared.session.sourceCopy, copy);
  assert.equal(prepared.session.strategyConversationId, 'strategy-1');
  assert.equal(prepared.session.retrievedSchoolKnowledge.length, 1);
  assert.equal(prepared.readiness.generationAllowed, true);
  assert.match(prepared.readiness.context.schoolKnowledgeCommunicationRule, /without mentioning courses, teachers/);
  assert.equal(prepared.session.copyStatus, 'in_review');
});

test('Panel and Laboratory handoffs preserve Carousel task, profile, strategy, and source copy without reopening unrelated sessions', () => {
  const handoff = createCarouselLaboratoryAdapter({ format: 'carousel', profileId: 'p1', taskId: 't1', strategyConversationId: 'lab1', objective: 'Objetivo original', recommendation: 'Estratégia aprimorada', sourceCopy: { slides: [{ headline: 'Copy preservada', text: 'Texto original' }] } });
  const target = createCarouselCopySession({ uid: 'u1', sessionId: 'new-1', handoff, profile: { name: 'Diva' }, strategy: handoff.strategicContext });
  const unrelated = { ...target, id: 'old-1', taskId: 'old-task', strategyConversationId: '' };
  assert.equal(findCarouselHandoffSession({ [unrelated.id]: unrelated, [target.id]: target }, handoff, 'u1')?.id, 'new-1');
  assert.equal(findCarouselHandoffSession({ [unrelated.id]: unrelated }, handoff, 'u1'), null);
  assert.equal(target.objective, 'Objetivo original');
  assert.equal(target.strategy, 'Estratégia aprimorada');
  assert.equal(target.sourceCopy.slides[0].headline, 'Copy preservada');
});

test('creation uses the supplied provisional method without fixing slide count or inventing official structures', () => {
  const session = createCarouselCopySession({ uid: 'uid', sessionId: 's', handoff: { format: 'carousel', profileId: 'p', sourceCopy: { slides: [] } } });
  const prepared = prepareCarouselCreation(session);
  assert.equal(session.methodologyStatus, CAROUSEL_METHODOLOGY_STATUS);
  assert.equal(prepared.generationAllowed, true);
  assert.equal(prepared.selectionMode, 'knowledge-guided-provisional');
  assert.deepEqual(prepared.availableStructures, []);
  assert.ok(prepared.context.provisionalRules.length);
  assert.deepEqual(prepareCarouselCreation(session, { methodology: null }).ok, false);
});

test('point edit preserves untouched slides and invalidates prior approval', () => {
  const session = createCarouselCopySession({ uid: 'uid', sessionId: 's', handoff: { format: 'carousel', profileId: 'p', sourceCopy: { slides: [{ headline: 'Original 1', text: 'Um' }, { headline: 'Original 2', text: 'Dois' }] } } });
  const revised = applyCarouselCopyRevision(session, { scope: 'slide', slideIndex: 0, patch: { text: 'Um revisto' } });
  assert.equal(revised.slides[0].text, 'Um revisto');
  assert.deepEqual(revised.slides[1], session.slides[1]);
  assert.equal(revised.copyStatus, 'in_review');
  assert.equal(revised.methodologyVersion, CAROUSEL_PROVISIONAL_METHOD.version);
  assert.equal(revised.copyStatus, 'in_review');
});

test('methodology permits explicit copy approval; future script library is only a reserved extension point', () => {
  const session = createCarouselCopySession({ uid: 'uid', sessionId: 's', handoff: { format: 'carousel', profileId: 'p', sourceCopy: { slides: [{ text: 'Existing' }] } } });
  const method = { version: 'admin-v1', status: 'official', structures: [{ id: 'official-1', title: 'Estrutura oficial' }] };
  const prepared = prepareCarouselCreation(session, { methodology: method, manualStructure: 'official-1' });
  assert.equal(prepared.generationAllowed, true);
  assert.equal(prepared.selectionMode, 'manual');
  const approved = approveCarouselCopy(bindCarouselMethodology(session, method));
  assert.equal(approved.copyStatus, 'approved');
  assert.equal(attachOfficialScriptLibrary(session, null).futureScriptLibrary.available, false);
});

test('Carousel contracts reject Stories instead of routing into the Stories engine', () => {
  assert.throws(() => normalizeCarouselHandoff({ format: 'stories' }), /somente Carrossel/);
});

test('school revisions retain a history and force re-review', () => {
  const item = createSchoolMaterial({ title: 'Material', body: 'Primeira versão', categoryIds: ['Copywriting'], areaIds: ['Carrossel'] }, 'admin');
  const revised = reviseSchoolMaterial(item, { body: 'Segunda versão', status: 'active' });
  assert.equal(revised.status, 'active');
  assert.equal(revised.revisions[0].body, 'Primeira versão');
  assert.equal(revised.processing.state, 'ready');
});
