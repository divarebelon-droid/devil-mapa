import { isSchoolAdmin } from './devil-school.mjs';
import { findCarouselHandoffSession } from './devil-carousel-copy.mjs';

const esc = value => { const node = document.createElement('span'); node.textContent = String(value ?? ''); return node.innerHTML; };
const safeProfile = client => ({
  id: String(client?.id || ''), name: String(client?.name || ''),
  profile: { ...(client?.profile || {}) }, branding: { ...(client?.branding || {}) }
});
export function resolvePrivateScriptResources(client, message = '', prior = {}) {
  const profile = client?.profile || {};
  const catalog = [...(client?.products || []), ...(client?.offers || []), ...(client?.services || [])];
  const active = catalog.some(item => item && item.name && /^(ativa|ativo|active)$/i.test(String(item.status || '').trim()))
    || (String(profile.productName || '').trim() && /^(ativa|ativo|active)$/i.test(String(profile.productStatus || '').trim()));
  const confirmedFeatureText = [profile.productDelivery, profile.productFeatures, profile.confirmedFeatures,
    ...catalog.flatMap(item => [item?.delivery, item?.features, item?.confirmedFeatures])]
    .some(value => Array.isArray(value) ? value.some(item => String(item || '').trim()) : String(value || '').trim());
  const explicitFacts = /\bfatos\s+confirmados\s*:/i.test(String(message || ''))
    && String(message).split(/\bfatos\s+confirmados\s*:/i).slice(1).some(value => value.trim().length >= 20);
  const status = { ...(prior || {}) };
  if (active) status['profile.active_offer'] = true;
  if (confirmedFeatureText || explicitFacts) status['profile.confirmed_features'] = true;
  return status;
}
const secondBrainFor = (app, clientId) => (app.brain || []).filter(row => row.clientId === clientId).map(row => ({
  knowledgeSummary: row.knowledgeSummary || row.text || '',
  routineItems: (row.routineItems || []).map(({ title, text }) => ({ title, text })),
  backstageItems: (row.backstageItems || []).map(({ title, text, summary }) => ({ title, text, summary })),
  storyItems: (row.storyItems || []).map(({ title, text }) => ({ title, text })),
  entries: (row.entries || []).map(entry => String(entry))
}));

export function mountCarouselCopyStudio({ api, app, save, syncNow, historyRecord }) {
  const studio = document.querySelector('#view-studio');
  if (!studio) return null;
  const node = document.createElement('section');
  node.id = 'devilCarouselCopyStudio'; node.className = 'panel carousel-copy-studio'; node.hidden = true;
  node.innerHTML = `<div class="carousel-copy-head"><button class="button tiny" type="button" data-carousel-back>Voltar aos formatos</button><p class="eyebrow">DEVIL CARROSSEL · COPY</p><h2>Vamos criar seu Carrossel</h2><p class="micro">A conversa usa conhecimentos profissionais ativos e o contexto do perfil. O design de Carrossel ainda não está disponível.</p></div>
    <label class="field">Perfil<select data-carousel-profile></select></label>
    <label class="field">Etapa estrat\u00e9gica<select data-carousel-stage><option value="">Selecione a etapa</option><option value="Descoberta">Descoberta</option><option value="Considera\u00e7\u00e3o">Considera\u00e7\u00e3o</option><option value="Decis\u00e3o">Decis\u00e3o</option><option value="Fideliza\u00e7\u00e3o">Fideliza\u00e7\u00e3o</option></select></label>
    <div class="carousel-copy-thread" data-carousel-thread role="log" aria-live="polite"></div>
    <label class="field">Converse com a Devil<textarea data-carousel-input rows="3" placeholder="Conte o que você quer criar ou peça uma revisão da copy."></textarea></label>
    <div class="action-row"><button class="button primary" type="button" data-carousel-send>Enviar</button><button class="button" type="button" data-carousel-approve hidden>Aprovar esta copy</button></div>
    <p class="micro" data-carousel-status role="status"></p>`;
  document.querySelector('.work')?.prepend(node);
  if (!document.querySelector('#carouselCopyStyles')) {
    const style = document.createElement('style'); style.id = 'carouselCopyStyles';
    style.textContent = `#view-studio.carousel-copy-active .studio-hero,#view-studio.carousel-copy-active .studio-creation-modes,#view-studio.carousel-copy-active .layout>.brief,#view-studio.carousel-copy-active #devilChat,#view-studio.carousel-copy-active #storiesCreationHub{display:none!important}#view-studio.carousel-copy-active .carousel-copy-studio{display:block!important;max-width:980px;margin:0 auto}.carousel-copy-thread{display:grid;gap:14px;margin:22px 0}.carousel-copy-message{padding:15px;border:1px solid var(--line);border-radius:12px;background:var(--panel2);white-space:pre-wrap;line-height:1.65}.carousel-copy-message.user{margin-left:12%;background:var(--panel)}.carousel-copy-message h3{margin:12px 0 5px}.carousel-copy-slide{padding:12px 0;border-bottom:1px solid var(--line)}.carousel-copy-slide:last-child{border:0}.carousel-copy-thread [hidden]{display:none!important}`;
    document.head.append(style);
  }
  const $ = selector => node.querySelector(selector);
  const isAdmin = () => isSchoolAdmin(api.user);
  const state = () => { app().carouselCopySessions = app().carouselCopySessions || {}; return app().carouselCopySessions; };
  let currentSessionId = '';
  const sessionList = () => Object.values(state()).filter(item => item && item.uid === api.user?.uid);
  const profileOptions = () => {
    const select = $('[data-carousel-profile]'), prior = select.value, clients = app().clients || [];
    select.replaceChildren(...clients.map(client => new Option(client.name, client.id)));
    select.value = clients.some(client => client.id === prior) ? prior : (api.activeClient()?.id || clients[0]?.id || '');
  };
  const activeSession = () => state()[currentSessionId];
  const formatMessage = message => {
    if (message.role === 'user') return `<article class="carousel-copy-message user">${esc(message.content)}</article>`;
    const payload = message.payload;
    if (!payload) return `<article class="carousel-copy-message">${esc(message.content || '')}</article>`;
    const slides = Array.isArray(payload.slides) ? payload.slides : [];
    return `<article class="carousel-copy-message"><p>${esc(payload.reply || '')}</p>${slides.map((slide, index) => `<section class="carousel-copy-slide"><small>Slide ${index + 1}</small><h3>${esc(slide.headline || '')}</h3><p>${esc(slide.body || slide.text || '')}</p></section>`).join('')}${payload.caption ? `<h3>Legenda</h3><p>${esc(payload.caption)}</p>` : ''}${payload.cta ? `<h3>CTA</h3><p>${esc(payload.cta)}</p>` : ''}${payload.rationale ? `<p><strong>Recomendação:</strong> ${esc(payload.rationale)}</p>` : ''}</article>`;
  };
  const render = () => {
    const thread = $('[data-carousel-thread]'), session = activeSession();
    const sourceContext = session?.source === 'content-panel' && session.originalContext
      ? `<article class="carousel-copy-message"><strong>${esc(session.originalContext.title || 'Tarefa do Painel')}</strong><p>${esc(session.objective || session.originalContext.requestText || 'Objetivo não registrado.')}</p><p>${session.slides?.length || session.sourceCopy?.text ? 'A copy existente foi recebida para revisão.' : 'Briefing recebido; a copy ainda precisa ser desenvolvida.'}</p>${session.sourceCopy?.text ? `<p>${esc(session.sourceCopy.text)}</p>` : ''}${session.strategy ? `<p><strong>Contexto estratégico:</strong> ${esc(typeof session.strategy === 'string' ? session.strategy : JSON.stringify(session.strategy))}</p>` : ''}</article>` : '';
    const importedCopy = session?.slides?.length && !(session.messages || []).length
      ? formatMessage({ role: 'assistant', payload: { reply: 'Copy recebida do Painel para revisão.', slides: session.slides, caption: session.caption, cta: session.cta } }) : '';
    thread.innerHTML = session ? `${sourceContext}${importedCopy}${(session.messages || []).map(formatMessage).join('')}` : '<p class="micro">Inicie uma conversa para gerar a copy. Nenhum design será aberto.</p>';
    thread.scrollTop = thread.scrollHeight;
    const approve = $('[data-carousel-approve]');
    approve.hidden = !session || !Array.isArray(session.slides) || session.slides.length === 0 || session.copyStatus === 'approved';
  };
  const open = ({ sessionId = '', profileId = '', handoff = null } = {}) => {
    if (!isAdmin()) return false;
    api.setView('studio');
    profileOptions();
    if (profileId && [...$('[data-carousel-profile]').options].some(option => option.value === profileId)) $('[data-carousel-profile]').value = profileId;
    let session = sessionId ? state()[sessionId] : null;
    if (handoff) {
      if (handoff.format !== 'carousel' || !handoff.taskId || !handoff.profileId || String(handoff.profileId) !== String(profileId)) return false;
      session = findCarouselHandoffSession(state(), handoff, api.user?.uid);
      if (!session) {
        const profile = (app().clients || []).find(client => String(client.id) === String(handoff.profileId));
        if (!profile) return false;
        const sourceCopy = handoff.sourceCopy && (Array.isArray(handoff.sourceCopy.slides) || typeof handoff.sourceCopy.text === 'string') ? structuredClone(handoff.sourceCopy) : null;
        session = {
          id: api.uid(), uid: api.user.uid, profileId: String(handoff.profileId), format: 'carousel', source: 'content-panel',
          taskId: String(handoff.taskId), sourceContentSessionId: String(handoff.sourceContentSessionId || ''),
          objective: String(handoff.objective || handoff.topic || ''), topic: String(handoff.topic || ''), stage: String(handoff.stage || ''),
          strategy: handoff.strategicContext || null, originalContext: handoff.originalContext || {}, sourceCopy,
          slides: sourceCopy?.slides ? structuredClone(sourceCopy.slides) : [], caption: String(sourceCopy?.caption || ''), cta: String(sourceCopy?.cta || ''),
          profileSnapshot: safeProfile(profile), messages: [], copyStatus: 'in_review', revision: 0,
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
        };
        currentSessionId = session.id; state()[session.id] = session; save();
        void syncNow?.();
      }
    }
    if (session && session.uid !== api.user?.uid) return false;
    currentSessionId = session?.id || '';
    $('[data-carousel-stage]').value = session?.stage || handoff?.stage || '';
    studio.classList.add('carousel-copy-active'); node.hidden = false; render();
    node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  };
  const deactivate = () => { node.hidden = true; studio.classList.remove('carousel-copy-active'); };
  const close = () => { deactivate(); window.devilCreationHub?.showNetworks?.(); };
  const persist = async () => { save(); await syncNow?.(); };
  const post = async (session, mode, message, requestId) => {
    const profile = (app().clients || []).find(client => client.id === session.profileId);
    if (!profile) throw new Error('Selecione um perfil cadastrado antes de criar.');
    const action = mode === 'create' ? 'carouselScriptLibraryGenerate' : 'carouselScriptLibraryRevise';
    const profileContext = { profileId: String(profile.id), client: safeProfile(profile), secondBrain: secondBrainFor(app(), profile.id), timezone: profile.timezone || profile.profile?.timezone || 'America/Sao_Paulo' };
    const sessionPayload = { id: session.id, uid: session.uid, profileId: session.profileId, format: 'carousel', source: session.source || 'studio', taskId: session.taskId || '', objective: session.objective || '', topic: session.topic || '', stage: session.stage || '', strategy: session.strategy || null, originalContext: session.originalContext || null, sourceCopy: session.sourceCopy || null, slides: session.slides || [], caption: session.caption || '', cta: session.cta || '', copyStatus: session.copyStatus || 'in_review' };
    const response = await fetch(api.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, credentials: 'omit', body: JSON.stringify({
      action, requestId, idToken: await api.user.getIdToken(), format: 'carousel', source: session.source || 'studio', profileId: session.profileId,
      contentSessionId: session.id, session: sessionPayload, profileContext,
      creationBrief: { strategic_stage: session.stage, goal: session.objective || message, topic: session.topic || session.objective || message, offer_or_product: session.profileSnapshot?.profile?.offers || '' },
      message, resourceStatus: resolvePrivateScriptResources(profile, message, session.resourceStatus), originalContext: session.originalContext || null, sourceCopy: session.sourceCopy || null
    }) });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || 'N\u00e3o foi poss\u00edvel concluir a copy. A conversa foi preservada.');
    return data;
  };
  $('[data-carousel-send]').addEventListener('click', async () => {
    if (!isAdmin()) return;
    const input = $('[data-carousel-input]'), prompt = input.value.trim(), status = $('[data-carousel-status]'), button = $('[data-carousel-send]');
    if (!prompt) return;
    button.disabled = true; status.textContent = 'A Devil está trabalhando na copy…';
    try {
      await syncNow?.();
      const schoolSync = await window.devilSchoolAdmin?.sync?.();
      if (schoolSync && !schoolSync.ok) throw new Error('Não foi possível confirmar a Escola da Devil no backend; a geração não foi enviada.');
      let session = activeSession();
      if (!session) {
        const profile = (app().clients || []).find(client => client.id === $('[data-carousel-profile]').value);
        if (!profile) throw new Error('Selecione um perfil cadastrado antes de criar.');
        session = { id: api.uid(), uid: api.user.uid, profileId: profile.id, format: 'carousel', source: 'studio', objective: prompt, stage: '', slides: [], caption: '', cta: '', messages: [], copyStatus: 'in_review', revision: 0, createdAt: new Date().toISOString() };
        currentSessionId = session.id; state()[session.id] = session;
      }
      const mode = session.slides?.length ? 'revise' : 'create';
      if (mode === 'create') { const chosenStage = $('[data-carousel-stage]').value; if (!chosenStage) throw new Error('Selecione a etapa estrat\u00e9gica antes de criar o Carrossel.'); session.stage = chosenStage; }
      const requestId = api.uid();
      const sessionId = session.id;
      session.messages.push({ role: 'user', content: prompt, createdAt: new Date().toISOString() });
      if (!session.slides?.length) session.objective = prompt;
      input.value = ''; render(); await persist();
      // saveCloud() replaces the global app object with the committed Firebase
      // snapshot. Rebind after every awaited persistence/network boundary so a
      // reply is never appended to a detached session object.
      session = state()[sessionId] || session;
      const result = await post(session, mode, prompt, requestId);
      session = state()[sessionId] || session;
      if (result.slides) session.slides = result.slides;
      if (result.caption !== undefined) session.caption = result.caption;
      if (result.cta !== undefined) session.cta = result.cta;
      if (result.stage) session.stage = result.stage;
      session.messages.push({ role: 'assistant', content: result.reply || '', payload: { ...result, reply: result.reply || '' }, createdAt: new Date().toISOString(), requestId });
      session.copyStatus = 'in_review'; session.revision += mode === 'revise' ? 1 : 0; session.updatedAt = new Date().toISOString();
      await persist(); historyRecord?.({ id: session.id, kind: 'carousel-copy', title: session.objective.slice(0, 100), summary: (session.slides || []).map(slide => `${slide.headline}\n${slide.body || slide.text}`).join('\n').slice(0, 1600), requestText: session.objective, clientId: session.profileId, sessionId: session.id, format: 'Carrossel', status: session.copyStatus });
      status.textContent = 'Resposta recebida e salva no Histórico. O Design de Carrossel ainda não está disponível.'; render();
    } catch (error) { status.textContent = String(error?.message || 'Não foi possível concluir a solicitação. A conversa permanece salva.'); }
    finally { button.disabled = false; }
  });
  $('[data-carousel-approve]').addEventListener('click', async () => {
    const session = activeSession(); if (!session || !session.slides?.length) return;
    session.copyStatus = 'approved'; session.approvedAt = new Date().toISOString(); session.updatedAt = session.approvedAt;
    await persist(); historyRecord?.({ id: session.id, kind: 'carousel-copy', title: session.objective.slice(0, 100), summary: session.slides.map(slide => `${slide.headline}\n${slide.body || slide.text}`).join('\n').slice(0, 1600), requestText: session.objective, clientId: session.profileId, sessionId: session.id, format: 'Carrossel', status: 'approved' });
    $('[data-carousel-status]').textContent = 'Copy aprovada e salva. A etapa de Design ainda não está disponível.'; render();
  });
  $('[data-carousel-profile]').addEventListener('change', () => { app().activeClientId = $('[data-carousel-profile]').value; save(); });
  $('[data-carousel-stage]').addEventListener('change', () => { const session = activeSession(); if (!session) return; session.stage = $('[data-carousel-stage]').value; session.updatedAt = new Date().toISOString(); void persist(); });
  $('[data-carousel-back]').addEventListener('click', close);
  window.devilCarouselCopy = { open, close, deactivate, openSavedSession: ({ sessionId, profileId }) => open({ sessionId, profileId }), sessions: sessionList };
  profileOptions(); render();
  return { open, render, close };
}

