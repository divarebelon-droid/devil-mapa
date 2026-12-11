export const SCHOOL_CATEGORIES = Object.freeze([
  'Estratégia', 'Marketing', 'Vendas', 'Gestão de negócios', 'Posicionamento',
  'Comportamento do consumidor', 'Copywriting', 'Design'
]);

export const SCHOOL_AREAS = Object.freeze([
  'Laboratório de Estratégias', 'Stories', 'Carrossel', 'Reels',
  'Post estático', 'Live', 'YouTube', 'TikTok', 'Conhecimento geral'
]);

export const SCHOOL_OWNER_EMAIL = 'divarebel.on@gmail.com';
export const SCHOOL_COLLECTION_ID = 'DEVIL_SCHOOL_COLLECTION_001';

const clean = value => String(value ?? '').trim();
const uid = () => globalThis.crypto?.randomUUID?.() || `school-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export function normalizeSchoolState(value = {}, ownerUid = '') {
  const items = Array.isArray(value.items) ? value.items : [];
  const categories = Array.isArray(value.categories) ? value.categories : [];
  const areas = Array.isArray(value.areas) ? value.areas : [];
  return {
    schemaVersion: 1,
    ownerUid: String(value.ownerUid || ownerUid),
    categories: [...new Set([...SCHOOL_CATEGORIES, ...categories.map(clean).filter(Boolean)])],
    areas: [...new Set([...SCHOOL_AREAS, ...areas.map(clean).filter(Boolean)])],
    items: items.filter(item => item && typeof item === 'object' && (!item.ownerUid || String(item.ownerUid) === String(ownerUid)))
      .map(item => ({ ...item, categoryIds: Array.isArray(item.categoryIds) ? item.categoryIds : [], areaIds: Array.isArray(item.areaIds) ? item.areaIds : [], attachments: Array.isArray(item.attachments) ? item.attachments : [], revisions: Array.isArray(item.revisions) ? item.revisions : [] }))
  };
}

export function createSchoolMaterial(input, ownerUid, now = new Date().toISOString()) {
  const title = clean(input?.title), body = clean(input?.body);
  if (!ownerUid) throw new Error('É necessário autenticar a administradora.');
  const attachments = (input.attachments || []).map(file => ({ id: String(file.id), name: clean(file.name), mimeType: clean(file.mimeType) }));
  if (!title || (!body && !attachments.length)) throw new Error('Informe um título e um conteúdo ou anexo.');
  const categories = [...new Set((input.categoryIds || []).map(clean).filter(Boolean))];
  const areas = [...new Set((input.areaIds || []).map(clean).filter(Boolean))];
  return {
    id: input.id || uid(), ownerUid: String(ownerUid), title, body, contentRole: 'professional_knowledge',
    sourceType: input.sourceType || 'text', categoryIds: categories, areaIds: areas,
    tags: [...new Set((input.tags || []).map(clean).filter(Boolean))], copyEligible: input.copyEligible !== false,
    collectionId: clean(input.collectionId), moduleKey: clean(input.moduleKey),
    attachments,
    status: 'draft', processing: { state: body ? 'ready' : 'needs_text', processedAt: body ? now : null, chunkCount: chunkKnowledge(body).length },
    revisions: [], createdAt: now, updatedAt: now
  };
}

export function reviseSchoolMaterial(material, patch, now = new Date().toISOString()) {
  const next = { ...material, ...patch, id: material.id, ownerUid: material.ownerUid, updatedAt: now };
  next.revisions = [...(material.revisions || []), { updatedAt: now, title: material.title, body: material.body, status: material.status }];
  next.processing = { state: clean(next.body) ? 'ready' : 'needs_text', processedAt: clean(next.body) ? now : null, chunkCount: clean(next.body) ? chunkKnowledge(next.body).length : 0 };
  return next;
}

export function seedSchoolCollection001(value = {}, ownerUid = '', now = new Date().toISOString(), modules = []) {
  const state = normalizeSchoolState(value, ownerUid), known = new Set(state.items.map(item => item.id));
  let addedCount = 0;
  for (const module of Array.isArray(modules) ? modules : []) {
    if (!/^(?:M\d{2}|REGRAS)$/.test(String(module?.key || ''))) continue;
    const id = `school001-${module.key.toLowerCase()}`;
    if (known.has(id)) continue;
    const item = createSchoolMaterial({ ...module, id, collectionId: SCHOOL_COLLECTION_ID, moduleKey: module.key }, ownerUid, now);
    item.status = 'active';
    item.processing = { state: 'ready', processedAt: now, chunkCount: chunkKnowledge(item.body).length };
    state.items.push(item); known.add(id); addedCount++;
  }
  return { state, addedCount, collectionId: SCHOOL_COLLECTION_ID };
}

export function chunkKnowledge(text, maxChars = 1200, overlap = 120) {
  const normalized = clean(text).replace(/\s+/g, ' ');
  if (!normalized) return [];
  const chunks = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);
    if (end < normalized.length) {
      const boundary = normalized.lastIndexOf('. ', end);
      if (boundary > start + Math.floor(maxChars * 0.55)) end = boundary + 1;
    }
    chunks.push(normalized.slice(start, end).trim());
    if (end >= normalized.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

const tokens = text => clean(text).toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[\p{L}\p{N}]{3,}/gu) || [];

export function retrieveSchoolKnowledge(state, { query = '', format = '', purpose = 'general', limit = 4 } = {}) {
  const queryTokens = new Set(tokens(`${query} ${format}`));
  const rows = (state?.items || []).filter(item => item.status === 'active' && item.processing?.state === 'ready' && clean(item.body) && !(purpose === 'copy' && item.copyEligible === false));
  const ranked = rows.map(item => {
    const itemAreas = (item.areaIds || []).map(x => clean(x).toLocaleLowerCase('pt-BR'));
    if (format && !itemAreas.some(area => area === format.toLocaleLowerCase('pt-BR') || area === 'conhecimento geral')) return null;
    const itemTokens = new Set(tokens([item.title, item.body, ...(item.tags || []), ...(item.categoryIds || [])].join(' ')));
    let score = 0;
    for (const token of queryTokens) if (itemTokens.has(token)) score++;
    if (format && itemAreas.includes(format.toLocaleLowerCase('pt-BR'))) score += 2;
    if (itemAreas.includes('conhecimento geral')) score += 1;
    return { item, score };
  }).filter(Boolean).filter(row => row.score > 0).sort((a, b) => b.score - a.score || String(b.item.updatedAt).localeCompare(String(a.item.updatedAt)));
  return ranked.slice(0, Math.max(0, limit)).map(({ item, score }) => ({ id: item.id, title: item.title, categoryIds: [...(item.categoryIds || [])], areaIds: [...(item.areaIds || [])], score, chunks: chunkKnowledge(item.body).slice(0, 3) }));
}

export function isSchoolAdmin(user) {
  return String(user?.email || '').trim().toLowerCase() === SCHOOL_OWNER_EMAIL && !!user?.uid;
}

export function devilSchoolMarkup() {
  return `<section class="panel devil-school"><p class="eyebrow">ÁREA EXCLUSIVA DA ADMINISTRADORA</p><h2>Escola da Devil</h2><p class="micro">Conhecimento profissional separado do Segundo Cérebro. Materiais ativos e processados poderão ser recuperados seletivamente pelas funcionalidades compatíveis.</p>
  <form id="devilSchoolForm" class="devil-school-form"><div class="grid2"><label class="field">Título<input name="title" required maxlength="180" placeholder="Nome do ensinamento ou material"></label><label class="field">Tipo de fonte<select name="sourceType"><option value="lesson">Ensinamento</option><option value="methodology">Metodologia</option><option value="transcript">Transcrição de aula</option><option value="example">Exemplo de conteúdo</option><option value="guidance">Orientação ou correção</option><option value="document">Documento ou PDF</option></select></label></div>
  <label class="field">Conteúdo ou transcrição<textarea name="body" rows="8" required placeholder="Escreva ou cole o conhecimento profissional. PDFs e documentos legíveis podem ser anexados abaixo."></textarea></label>
  <div class="grid2"><label class="field">Categorias<select name="categoryIds" multiple size="5" aria-label="Categorias"></select></label><label class="field">Áreas de aplicação<select name="areaIds" multiple size="5" aria-label="Áreas de aplicação"></select></label></div>
  <label class="field">Temas e palavras-chave<input name="tags" placeholder="Separe por vírgula"></label><label class="field">Anexar documentos e PDFs<input name="files" type="file" multiple accept=".pdf,.docx,.txt,.md,.csv,.xlsx,application/pdf,text/plain"></label><p class="micro">A leitura é local. Materiais sem texto extraível podem ser registrados, mas não ficam disponíveis para recuperação até que o texto seja informado.</p>
  <div class="action-row"><button class="button primary" type="submit">Salvar para revisão</button><span id="devilSchoolStatus" class="micro" role="status"></span></div></form>
  <div class="devil-school-toolbar"><label class="field">Buscar materiais<input type="search" data-school-search placeholder="Título, texto ou tema"></label><label class="field">Estado<select data-school-filter><option value="all">Todos</option><option value="draft">Em revisão</option><option value="active">Ativos</option><option value="inactive">Desativados</option></select></label></div><div data-school-list></div>
  <details class="devil-school-taxonomy"><summary>Organizar categorias e áreas</summary><div class="grid2"><form data-school-taxonomy="categories"><label class="field">Nova categoria<input name="value" required maxlength="80"></label><button class="button tiny">Adicionar categoria</button></form><form data-school-taxonomy="areas"><label class="field">Nova área de aplicação<input name="value" required maxlength="80"></label><button class="button tiny">Adicionar área</button></form></div></details><section class="school-carousel-usage"><h3>Diagnósticos administrativos · Carrossel</h3><p class="micro">Modelo, consumo agregado e identificadores de conhecimentos recuperados. O conteúdo das conversas não é incluído.</p><button type="button" class="button tiny" data-school-carousel-usage>Consultar registros</button><div data-school-carousel-usage-list class="micro" role="status"></div></section></section>`;
}

export function mountDevilSchool({ api, app, save, readText, esc }) {
  const $ = selector => document.querySelector(selector);
  if (!document.querySelector('#devilSchoolStyles')) {
    const style = document.createElement('style'); style.id = 'devilSchoolStyles';
    style.textContent = '.devil-school-form,.devil-school-taxonomy{margin-top:18px;padding:18px;border:1px solid var(--line);border-radius:14px;background:var(--panel2)}.devil-school-form select[multiple]{min-height:132px}.devil-school-toolbar{display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:12px;margin:18px 0}.devil-school-card{margin:12px 0;padding:16px;border:1px solid var(--line);border-radius:13px;background:var(--panel)}.devil-school-card header{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.devil-school-card h3{margin:0 0 5px}.devil-school-card textarea{width:100%;box-sizing:border-box}@media(max-width:650px){.devil-school-toolbar{grid-template-columns:1fr}.devil-school-card header{flex-direction:column}}'; document.head.append(style);
  }
  const state = () => { app().devilSchool = normalizeSchoolState(app().devilSchool, api.user?.uid); return app().devilSchool; };
  const renderOptions = () => {
    const school = state(), form = $('#devilSchoolForm');
    if (!form) return;
    for (const [field, values] of [['categoryIds', school.categories], ['areaIds', school.areas]]) {
      const select = form.elements[field], selected = new Set([...select.selectedOptions].map(option => option.value));
      select.replaceChildren(...values.map(value => new Option(value, value, false, selected.has(value))));
    }
  };
  const renderList = () => {
    const box = $('[data-school-list]');
    if (!box) return;
    const school = state(), search = clean($('[data-school-search]')?.value).toLocaleLowerCase('pt-BR'), filter = $('[data-school-filter]')?.value || 'all';
    const items = school.items.filter(item => String(item.ownerUid) === String(api.user?.uid) && (filter === 'all' || (filter === 'inactive' ? item.status === 'inactive' : item.status === filter)) && (!search || `${item.title} ${item.body} ${(item.tags || []).join(' ')}`.toLocaleLowerCase('pt-BR').includes(search)));
    box.innerHTML = items.map(item => `<article class="devil-school-card" data-school-card="${esc(item.id)}"><header><div><h3>${esc(item.title)}</h3><p class="micro">${esc((item.categoryIds || []).join(' · '))} · ${esc((item.areaIds || []).join(' · '))}</p></div><strong>${item.status === 'active' ? 'Ativo' : item.status === 'inactive' ? 'Desativado' : 'Em revisão'}</strong></header><label class="field">Título<input data-school-title value="${esc(item.title)}" maxlength="180"></label><label class="field">Categorias (separadas por vírgula)<input data-school-categories value="${esc((item.categoryIds || []).join(', '))}"></label><label class="field">Áreas de aplicação (separadas por vírgula)<input data-school-areas value="${esc((item.areaIds || []).join(', '))}"></label><label class="field">Temas (separados por vírgula)<input data-school-tags value="${esc((item.tags || []).join(', '))}"></label><label class="field">Conteúdo<textarea data-school-body rows="5">${esc(item.body)}</textarea></label><p class="micro">${item.processing?.state === 'ready' ? `Processado · ${item.processing.chunkCount} trecho(s)` : 'Texto pendente'}${item.attachments?.length ? ` · Anexos: ${item.attachments.map(file => esc(file.name)).join(', ')}` : ''}${item.revisions?.length ? ` · ${item.revisions.length} revisão(ões)` : ''}</p><div class="action-row"><button type="button" class="button tiny" data-school-save="${esc(item.id)}">Salvar edição</button><button type="button" class="button tiny" data-school-toggle="${esc(item.id)}" ${item.status !== 'active' && item.processing?.state !== 'ready' ? 'disabled title="Informe ou extraia o texto antes de ativar"' : ''}>${item.status === 'active' ? 'Desativar' : 'Ativar para consulta'}</button></div></article>`).join('') || '<p class="micro">Nenhum material neste filtro.</p>';
  };
  const rerender = () => { renderOptions(); renderList(); };
  const syncActiveKnowledge = async () => {
    if (!isSchoolAdmin(api.user) || !api.api || !api.user?.getIdToken) return { ok: false, skipped: true };
    const materials = state().items.map(item => ({ id: item.id, title: item.title, status: item.status, processingState: item.processing?.state, text: item.body, categories: item.categoryIds, areas: item.areaIds, tags: item.tags, copyEligible: item.copyEligible !== false, updatedAt: item.updatedAt }));
    const response = await fetch(api.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, credentials: 'omit', body: JSON.stringify({ action: 'devilSchoolKnowledgeSync', requestId: api.uid(), idToken: await api.user.getIdToken(), materials }) });
    const data = await response.json(); if (!response.ok || !data.ok) throw new Error(data.error || 'A sincronização da Escola não foi confirmada.');
    return data;
  };
  let collectionBootstrap = null;
  const seedCollection001 = () => {
    if (!isSchoolAdmin(api.user)) return Promise.resolve(0);
    const present = state().items.filter(item => item.collectionId === SCHOOL_COLLECTION_ID).length;
    if (present >= 18) return Promise.resolve(0);
    if (collectionBootstrap) return collectionBootstrap;
    collectionBootstrap = (async () => {
      const status = $('#devilSchoolStatus'); if (status) status.textContent = 'Carregando a coleção privada da administradora…';
      const response = await fetch(api.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, credentials: 'omit', body: JSON.stringify({ action: 'devilSchoolCollection001', requestId: api.uid(), idToken: await api.user.getIdToken() }) });
      const data = await response.json();
      if (!response.ok || !data.ok || !Array.isArray(data.items) || data.items.length !== 18) throw new Error(data.error || 'A coleção privada não foi confirmada pelo backend.');
      const seeded = seedSchoolCollection001(state(), api.user.uid, new Date().toISOString(), data.items);
      if (seeded.addedCount) { app().devilSchool = seeded.state; save(); await api.syncNow?.(); await syncActiveKnowledge(); renderList(); }
      if (status) status.textContent = seeded.addedCount ? 'Coleção oficial sincronizada e salva na conta.' : 'Coleção oficial já estava salva na conta.';
      return seeded.addedCount;
    })().catch(error => { const status = $('#devilSchoolStatus'); if (status) status.textContent = `Não consegui carregar a coleção privada: ${String(error.message || 'falha de sincronização')}`; throw error; }).finally(() => { collectionBootstrap = null; });
    return collectionBootstrap;
  };
  $('#devilSchoolForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isSchoolAdmin(api.user)) return;
    const form = event.currentTarget, status = $('#devilSchoolStatus'), button = form.querySelector('button[type="submit"]'), files = [...form.elements.files.files];
    button.disabled = true; status.textContent = 'Lendo e salvando material privado…';
    const attachments = [], extracted = []; let materialSaved = false;
    try {
      for (const file of files) {
        const id = api.uid(); await api.putFile(id, file, file.name); attachments.push({ id, name: file.name, mimeType: file.type });
        try { const text = await readText(file); if (text.trim()) extracted.push(`\n\n[${file.name}]\n${text.trim()}`); } catch { /* Mantém o anexo sem afirmar que foi processado. */ }
      }
      const body = `${form.elements.body.value.trim()}${extracted.join('')}`.trim();
      const material = createSchoolMaterial({ title: form.elements.title.value, body, sourceType: form.elements.sourceType.value, categoryIds: [...form.elements.categoryIds.selectedOptions].map(x => x.value), areaIds: [...form.elements.areaIds.selectedOptions].map(x => x.value), tags: form.elements.tags.value.split(','), attachments }, api.user.uid);
      const school = state(); school.items.unshift(material); materialSaved = true; save(); let accountSynced = true; try { await api.syncNow?.(); } catch { accountSynced = false; } form.reset(); renderOptions(); renderList(); status.textContent = accountSynced ? 'Material salvo em revisão. Confira o texto e ative-o para disponibilizar a consulta.' : 'Material salvo neste navegador; a sincronização da conta está pendente. Seus anexos foram preservados.';
    } catch (error) { if (!materialSaved) for (const file of attachments) await api.removeFile(file.id).catch(() => {}); status.textContent = materialSaved ? 'Material salvo localmente, mas a sincronização falhou. Os anexos foram preservados. ' + (error.message || '') : error.message || 'Não foi possível salvar o material.'; }
    finally { button.disabled = false; }
  });
  $('[data-school-search]')?.addEventListener('input', renderList);
  $('[data-school-filter]')?.addEventListener('change', renderList);
  $('[data-school-list]')?.addEventListener('click', async event => {
    const school = state(), saveId = event.target.closest('[data-school-save]')?.dataset.schoolSave, toggleId = event.target.closest('[data-school-toggle]')?.dataset.schoolToggle, id = saveId || toggleId;
    if (!id || !isSchoolAdmin(api.user)) return;
    const index = school.items.findIndex(item => item.id === id && item.ownerUid === api.user.uid); if (index < 0) return;
    if (saveId) { const card = event.target.closest('[data-school-card]'), split = selector => card.querySelector(selector).value.split(',').map(clean).filter(Boolean); school.items[index] = reviseSchoolMaterial(school.items[index], { title: card.querySelector('[data-school-title]').value, body: card.querySelector('[data-school-body]').value, categoryIds: split('[data-school-categories]'), areaIds: split('[data-school-areas]'), tags: split('[data-school-tags]'), status: 'draft' }); }
    else school.items[index] = { ...school.items[index], status: school.items[index].status === 'active' ? 'inactive' : 'active', updatedAt: new Date().toISOString() };
    save(); renderList(); const status = $('#devilSchoolStatus'); if (status) status.textContent = 'Salvando alteração…';
    try { await api.syncNow?.(); await syncActiveKnowledge(); if (status) status.textContent = 'Alteração salva e conhecimento ativo sincronizado.'; }
    catch (error) { if (status) status.textContent = 'Alteração salva na conta; sincronização remota pendente: ' + String(error.message || 'erro'); }
  });
  $('.devil-school-taxonomy')?.addEventListener('submit', event => {
    const form = event.target.closest('form[data-school-taxonomy]'); if (!form || !isSchoolAdmin(api.user)) return;
    event.preventDefault(); const key = form.dataset.schoolTaxonomy, value = clean(form.elements.value.value), school = state();
    if (value && !school[key].includes(value)) school[key].push(value);
    save(); form.reset(); renderOptions();
  });
  $('[data-school-carousel-usage]')?.addEventListener('click', async () => {
    const output = $('[data-school-carousel-usage-list]'); if (!output || !isSchoolAdmin(api.user)) return;
    output.textContent = 'Consultando registros administrativos…';
    try {
      const response = await fetch(api.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, credentials: 'omit', body: JSON.stringify({ action: 'carouselCopyDiagnostics', requestId: api.uid(), idToken: await api.user.getIdToken(), limit: 30 }) });
      const data = await response.json(); if (!response.ok || !data.ok) throw new Error(data.error || 'Não foi possível consultar os diagnósticos.');
      output.innerHTML = (data.items || []).map(item => {
        const components = item.contextBreakdown?.components || {};
        const componentRows = Object.entries(components).map(([name, chars]) => `<tr><th>${esc(name)}</th><td>${esc(chars)}</td><td>${esc(Math.ceil(Number(chars || 0) / 4))}</td></tr>`).join('');
        return `<article class="school-diagnostic"><b>${esc(item.intent || item.mode)} · ${esc(item.model)}</b><br>${esc(item.requestId)} · ${esc(item.completedAt || item.startedAt)} · sessão ${esc(item.sessionId || '—')}<br>Tokens reais: ${esc(item.usage?.input_tokens ?? '—')} entrada / ${esc(item.usage?.output_tokens ?? '—')} saída / ${esc(item.usage?.cached_input_tokens ?? '—')} em cache · chamadas ${esc(item.providerCalls ?? '—')} · tentativas ${esc(item.attempts ?? '—')}<br>Escola: ${esc(item.knowledgeCount || 0)} trechos · ${esc((item.knowledgeIds || []).join(', '))}<br>Segundo Cérebro: ${esc((item.privateRecordIds || []).join(', ') || 'nenhum registro selecionado')}<details><summary>Composição do contexto (caracteres; estimativa aproximada de tokens)</summary><table><thead><tr><th>Componente</th><th>Caracteres</th><th>Tokens estimados</th></tr></thead><tbody>${componentRows}<tr><th>Entrada serializada / instruções / schema</th><td>${esc(item.contextBreakdown?.serializedUserInputChars ?? '—')} / ${esc(item.contextBreakdown?.instructionChars ?? '—')} / ${esc(item.contextBreakdown?.schemaChars ?? '—')}</td><td>${esc(item.contextBreakdown?.estimatedInputTokens ?? '—')}</td></tr></tbody></table></details></article>`;
      }).join('') || 'Nenhuma operação registrada.';
    } catch (error) { output.textContent = String(error.message || 'Falha ao consultar diagnósticos.'); }
  });
  rerender();
  return { get authorized() { return isSchoolAdmin(api.user); }, render: rerender, retrieve: (query, format = 'Carrossel', limit = 4) => isSchoolAdmin(api.user) ? retrieveSchoolKnowledge(state(), { query, format, limit }) : [], sync: syncActiveKnowledge, seedCollection001 };
}
