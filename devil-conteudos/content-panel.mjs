import { contentHandoffFingerprint, contentHandoffKey, createHandoffDiagnostic, ensureStoriesModulesReady, nextHandoffOperation, waitForStoriesStudio } from './content-handoff.mjs?v=20261208-no-trace-v4';

const STATUS_COLUMNS = [
  { id: 'to-produce', label: 'Para produzir', color: 'sage' },
  { id: 'in-progress', label: 'Em produção', color: 'amber' },
  { id: 'review', label: 'Em revisão', color: 'violet' },
  { id: 'ready', label: 'Pronto', color: 'blue' },
  { id: 'published', label: 'Publicado', color: 'green' },
];

const STEP_CHECKS = [
  ['copyReviewed', 'Copy revisada'],
  ['produced', 'Gravação / produção'],
  ['designDone', 'Design concluído'],
  ['published', 'Publicado'],
];

export function contentBoardStatusLabel(status) {
  return STATUS_COLUMNS.find((column) => column.id === status)?.label || STATUS_COLUMNS[0].label;
}

export function contentBoardItemId(item) {
  return String(item?.id || item?.sessionId || item?.contentSessionId || '');
}

export function contentBoardKey(item) {
  return `${String(item?.clientId || '')}::${contentBoardItemId(item)}`;
}

/** Build a Carousel-only handoff. Legacy seven-point Story rows are never mapped to slides. */
export function buildCarouselPanelHandoff(item, episode, meta = {}) {
  const sourceCopy = Array.isArray(episode?.slides) && episode.slides.length
    ? { slides: episode.slides.map((slide, index) => ({
        ...slide,
        ...(meta.copyEdits?.slides?.[index] || {}),
      })), caption: episode.caption || '', cta: episode.cta || '' }
    : (Array.isArray(meta.copyEdits?.slides) && meta.copyEdits.slides.length
      ? { slides: meta.copyEdits.slides.map(slide => ({ ...slide })), caption: episode?.caption || '', cta: episode?.cta || '' }
      : (() => { const text = [meta.copyText, episode?.copy, episode?.caption, episode?.text, episode?.body, item?.copy, item?.text, item?.summary].map(value => String(value || '').trim()).find(Boolean); return text ? { text } : null; })());
  const taskId = String(item?.id || item?.sessionId || item?.contentSessionId || '');
  const objective = String(episode?.objective || item?.requestText || '').trim();
  const rawBrief = episode?.brief && typeof episode.brief === 'object' ? episode.brief : {};
  const brief = Object.fromEntries(Object.entries(rawBrief).filter(([key]) => /theme|topic|contentformat|stage|audience|contentgoal|objective|offer|cta|product|positioning/i.test(key)));
  return {
    source: 'content-panel', format: 'carousel', profileId: String(item?.clientId || ''), taskId,
    sourceContentSessionId: String(item?.sessionId || item?.contentSessionId || ''),
    topic: String(episode?.theme || item?.title || '').trim(), objective,
    stage: String(episode?.stage || episode?.journeyStage || episode?.brief?.stage || ''),
    strategicContext: String(episode?.strategicContext || episode?.strategy || item?.strategy || ''),
    sourceCopy,
    originalContext: {
      title: String(item?.title || ''),
      requestText: String(item?.requestText || ''),
      brief: { ...brief, contentFormat: 'carousel' },
      source: 'Painel de Conteúdo',
      copyState: sourceCopy ? 'copy-received' : 'brief-only',
    },
  };
}

export function statusFromContentChecklist(checks = {}) {
  if (checks.published) return 'published';
  if (checks.designDone) return 'ready';
  if (checks.produced) return 'review';
  if (checks.copyReviewed) return 'in-progress';
  return 'to-produce';
}

export function countContentBoardStatuses(items = [], statusOf = () => 'to-produce') {
  return Object.fromEntries(STATUS_COLUMNS.map((column) => [column.id, items.filter((item) => statusOf(item) === column.id).length]));
}

export function resolveContentBoardSession(item, state) {
  const sessions = state?.storySessions?.[item?.clientId] || {};
  const rows = Object.values(sessions);
  const ids = [item?.sessionId, item?.contentSessionId, item?.storySessionId, item?.linkedContentSessionId].map((value) => String(value || '')).filter(Boolean);
  return rows.find((session) => ids.includes(String(session?.id || session?.contentSessionId || '')))
    || rows.find((session) => [session?.episode?.id, session?.finalCopy?.id, session?.design?.frozenCopy?.id].some((id) => String(id || '') === String(item?.id || '')))
    || null;
}

export function resolveContentBoardEpisode(item, state) {
  const session = resolveContentBoardSession(item, state);
  const candidates = [session?.episode, session?.finalCopy, session?.design?.frozenCopy, item?.episode].filter(Boolean);
  return candidates.find((episode) => Array.isArray(episode?.stories) && episode.stories.length)
    || candidates.find((episode) => Array.isArray(episode?.slides) && episode.slides.length)
    || candidates[0]
    || null;
}

export function classifyContentBoardFormat(item, episode, session) {
  const raw = [episode?.brief?.contentFormat, episode?.contentFormat, episode?.format, session?.type,
    item?.contentFormat, item?.format, item?.type, item?.kind]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  if (/stor(y|ies)/.test(raw)) return 'stories';
  if (/reel|short.?video/.test(raw)) return 'reel';
  if (/carousel|carrossel|slide/.test(raw)) return 'carousel';
  if (/static|post/.test(raw)) return 'static';
  if (/live/.test(raw)) return 'live';
  if (Array.isArray(episode?.slides)) return 'carousel';
  if (episode?.script || episode?.roteiro) return 'reel';
  if (Array.isArray(episode?.stories) && (session?.type === 'stories' || item?.type === 'stories' || item?.kind === 'stories')) return 'stories';
  const legacy = String(item?.format || '').toLowerCase();
  if (/reel|carousel|carrossel|static|post|live/.test(legacy)) return /reel/.test(legacy) ? 'reel' : /carousel|carrossel/.test(legacy) ? 'carousel' : /live/.test(legacy) ? 'live' : 'static';
  return 'unknown';
}

function visibleContent(state, clientId) {
  const history = Array.isArray(state?.history) ? state.history : [];
  const rows = history.filter((item) => item?.kind === 'content' && String(item.clientId || '') === String(clientId || ''));
  const unique = new Map();
  for (const item of rows) {
    const key = `${item.clientId}::${item.sessionId || item.contentSessionId || item.id}`;
    const current = unique.get(key);
    if (!current || Date.parse(item.updatedAt || item.createdAt || 0) >= Date.parse(current.updatedAt || current.createdAt || 0)) unique.set(key, item);
  }
  return [...unique.values()].sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

function formatLabel(format) {
  return ({ stories: 'Stories', reel: 'Reels', carousel: 'Carrossel', static: 'Post estático', live: 'Live', unknown: 'Formato a identificar' })[format] || 'Conteúdo';
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.valueOf()) ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date) : '';
}

function copyBlocks(episode, format = '') {
  const stories = format === 'carousel' ? [] : (Array.isArray(episode?.stories) ? episode.stories : []);
  if (stories.length) return { key: 'stories', rows: stories.map((row, index) => ({ label: row.point || `Story ${index + 1}`, headline: row.headline || '', text: row.text || row.copy || '', interaction: row.interaction?.question || '' })) };
  const slides = Array.isArray(episode?.slides) ? episode.slides : [];
  if (slides.length) return { key: 'slides', rows: slides.map((row, index) => ({ label: row.point || row.title || `Slide ${index + 1}`, headline: row.headline || row.title || '', text: row.text || row.body || row.copy || '', interaction: '' })) };
  const parts = format === 'carousel' ? [] : (Array.isArray(episode?.parts) ? episode.parts : []);
  if (parts.length) return { key: 'parts', rows: parts.map((row, index) => ({ label: row.point || row.title || `Parte ${index + 1}`, headline: row.headline || row.title || '', text: row.text || row.body || row.copy || '', interaction: '' })) };
  return { key: 'text', rows: [] };
}

function fallbackCopy(item, episode) {
  const objective = String(episode?.objective || item?.requestText || '').trim();
  const title = String(item?.title || episode?.theme || '').trim();
  return [episode?.script, episode?.roteiro, episode?.caption, episode?.copy, episode?.text, episode?.body, item?.copy, item?.caption, item?.script, item?.text, item?.summary]
    .map((value) => String(value || '').trim())
    .find((value) => value && value !== objective && value !== title) || '';
}

export function hasContentBoardCopy(item, episode, meta = {}) {
  const blocks = copyBlocks(episode);
  if (blocks.rows.some((row) => String(row.text || '').trim())) return true;
  const fields = [episode?.script, episode?.roteiro, episode?.caption, episode?.copy, episode?.text, episode?.body,
    item?.copy, item?.caption, item?.script, item?.text, meta.copyText];
  return fields.some((value) => String(value || '').trim());
}

export function selectContentBoardExamples(items = [], state = {}) {
  const chosen = new Map();
  const changed = [];
  for (const item of items) {
    const episode = resolveContentBoardEpisode(item, state);
    const session = resolveContentBoardSession(item, state);
    const format = classifyContentBoardFormat(item, episode, session);
    const meta = state?.contentBoardMeta?.[contentBoardKey(item)] || {};
    if (!hasContentBoardCopy(item, episode, meta)) continue;
    const hasProgress = !!(meta.status || meta.copyText || meta.copyEdits || Object.keys(meta.checks || {}).length);
    if (hasProgress) { changed.push(item); continue; }
    if (!['stories', 'reel', 'carousel', 'static'].includes(format)) continue;
    const current = chosen.get(format);
    if (!current || Date.parse(item.updatedAt || item.createdAt || 0) > Date.parse(current.updatedAt || current.createdAt || 0)) chosen.set(format, item);
  }
  return [...new Map([...chosen.values(), ...changed].map(item => [contentBoardKey(item), item])).values()]
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

function episodeWithEdits(item, episode, meta, api, format = '') {
  const copy = episode ? structuredClone(episode) : { id: item.id || api.uid(), clientId: item.clientId, theme: item.title || 'Nova criação', objective: item.requestText || '', brief: {} };
  const blocks = copyBlocks(copy, format), edits = meta.copyEdits || {};
  if (blocks.rows.length && Array.isArray(edits[blocks.key])) {
    copy[blocks.key] = copy[blocks.key].map((row, index) => ({ ...row, ...edits[blocks.key][index] }));
  } else if (!blocks.rows.length && typeof meta.copyText === 'string') {
    const field = ['script', 'roteiro', 'caption', 'copy', 'text', 'body'].find((key) => typeof copy[key] === 'string') || 'caption';
    copy[field] = meta.copyText;
  }
  return copy;
}

export function mountContentPanel({ api, app, save, $, esc }) {
  const root = $('#contentBoard');
  const summary = $('#contentBoardSummary');
  const dialog = $('#contentBoardDialog');
  const detail = $('#contentBoardDetail');
  if (!root || !summary || !dialog || !detail) return;

  document.querySelector('.content-board-cadence')?.remove();

  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./content-panel.css?v=20261207-kanban-card-open-v1', import.meta.url).href;
  document.head.append(style);

  let selectedId = '';

  function metadata(item) {
    const key = contentBoardKey(item);
    const board = app().contentBoardMeta;
    return board && typeof board === 'object' ? board[key] || {} : {};
  }

  function currentRows() {
    const profile = api.activeClient();
    const state = app();
    return { profile, items: profile ? selectContentBoardExamples(visibleContent(state, profile.id), state) : [] };
  }

  function statusFor(item) {
    const value = metadata(item).status;
    return STATUS_COLUMNS.some((column) => column.id === value) ? value : 'to-produce';
  }

  function persist(item, patch) {
    const state = app();
    state.contentBoardMeta = state.contentBoardMeta && typeof state.contentBoardMeta === 'object' ? state.contentBoardMeta : {};
    const key = contentBoardKey(item);
    state.contentBoardMeta[key] = { ...state.contentBoardMeta[key], ...patch, updatedAt: new Date().toISOString() };
    save();
    render();
    if (dialog.open && selectedId === contentBoardItemId(item)) openDetail(selectedId);
  }

  function seriesFor(item, episode) {
    const seriesId = episode?.seriesId || episode?.brief?.seriesId || metadata(item).seriesId || '';
    return (app().series || []).find((series) => series.id === seriesId && series.clientId === item.clientId) || null;
  }

  function summaryMarkup(profile, items) {
    const counts = countContentBoardStatuses(items, statusFor);
    const chips = STATUS_COLUMNS.map((column) => `<span class="content-board-stat content-board-stat-${column.color}"><i></i>${esc(column.label)}: <strong>${counts[column.id]}</strong></span>`).join('');
    return `<span class="content-board-profile">Perfil: <strong>${esc(profile.name || profile.profile?.instagramHandle || 'Selecionado')}</strong></span><span class="content-board-stat">${items.length} ${items.length === 1 ? 'criação salva' : 'criações salvas'}</span>${chips}`;
  }

  function renderCopyEditor(item, episode, meta, format = '') {
    const blocks = copyBlocks(episode, format);
    if (blocks.rows.length) {
      const edits = Array.isArray(meta.copyEdits?.[blocks.key]) ? meta.copyEdits[blocks.key] : [];
      return blocks.rows.map((row, index) => {
        const current = { ...row, ...(edits[index] || {}) };
        return `<article class="content-board-edit-block" data-copy-row="${index}"><p class="eyebrow">${esc(current.label)}</p>${current.headline ? `<label class="field"><span>Gancho / título</span><input data-copy-headline value="${esc(current.headline)}"></label>` : ''}<label class="field"><span>Copy</span><textarea data-copy-text rows="5">${esc(current.text)}</textarea></label>${current.interaction ? `<small>Interação sugerida: ${esc(current.interaction)}</small>` : ''}</article>`;
      }).join('');
    }
    const text = typeof meta.copyText === 'string' ? meta.copyText : fallbackCopy(item, episode);
    return `${text ? '' : '<p class="content-board-copy-missing">Ainda não encontrei um roteiro salvo nesta tarefa. Você pode escrever a copy aqui ou abrir a tarefa no Estúdio.</p>'}<label class="field"><span>Texto do conteúdo</span><textarea data-copy-text rows="10" placeholder="Escreva ou ajuste o conteúdo aqui...">${esc(text)}</textarea></label>`;
  }

  function contentText(item, episode, meta, format = '') {
    const blocks = copyBlocks(episode, format);
    if (blocks.rows.length) {
      const edits = Array.isArray(meta.copyEdits?.[blocks.key]) ? meta.copyEdits[blocks.key] : [];
      return blocks.rows.map((row, index) => {
        const current = { ...row, ...(edits[index] || {}) };
        return [current.label, current.headline, current.text].filter(Boolean).join('\n');
      }).join('\n\n');
    }
    return typeof meta.copyText === 'string' ? meta.copyText : fallbackCopy(item, episode);
  }

  async function openInStudio(item, episode, meta) {
    const session = resolveContentBoardSession(item, app());
    const format = classifyContentBoardFormat(item, episode, session);
    const draft = episodeWithEdits(item, episode, meta, api, format);
    draft.clientId = item.clientId;
    if (format === 'stories') {
      const taskId=String(item.id||item.sessionId||item.contentSessionId||''),sourceContentSessionId=String(session?.id||item.sessionId||item.contentSessionId||''),diagnostic=createHandoffDiagnostic({api,source:'content-panel-to-stories-studio',taskId,profileId:String(item.clientId||''),sourceContentSessionId});
      const state=app();state.contentBoardMeta=state.contentBoardMeta&&typeof state.contentBoardMeta==='object'?state.contentBoardMeta:{};const metaKey=contentBoardKey(item);const operation=nextHandoffOperation(state.contentBoardMeta[metaKey]?.storiesStudioHandoff,{sourceFingerprint:contentHandoffFingerprint({userId:api.user?.uid,profileId:String(item.clientId||''),taskId,sourceContentSessionId,sourceText:JSON.stringify({objective:draft.objective,stories:draft.stories||[]})}),uid:api.uid});state.contentBoardMeta[metaKey]={...(state.contentBoardMeta[metaKey]||{}),storiesStudioHandoff:operation};save();
      diagnostic.stage('handoff_operation_identified',{requestId:operation.id,attempt:operation.attempts});
      diagnostic.stage('click_event_received',{format,hasCopy:Array.isArray(draft?.stories)&&draft.stories.length>0,storyCount:draft?.stories?.length||0,runtimeVersion:diagnostic.entry.frontendVersion});
      diagnostic.identify({taskId,profileId:String(item.clientId||''),sourceContentSessionId});
      diagnostic.stage('panel_source_identified',{profileIdentified:!!item.clientId,taskIdentified:!!taskId,sourceContentSessionId,hasCopy:Array.isArray(draft?.stories)&&draft.stories.length>0,storyCount:draft?.stories?.length||0});
      dialog.close();
      const sourceSession={...(session||{}),id:sourceContentSessionId||taskId,userId:String(api.user?.uid||session?.userId||''),profileId:String(item.clientId),sourceTaskId:taskId,sourceContentSessionId,format:'stories',type:'stories',episode:draft,carryCopyForReview:true,title:item.title||draft.theme||'Stories',requestText:item.requestText||draft.objective||''};
      sourceSession.handoffKey=contentHandoffKey({userId:sourceSession.userId,profileId:sourceSession.profileId,taskId:sourceSession.sourceTaskId,sourceContentSessionId:sourceSession.sourceContentSessionId,operationId:operation.id});
      diagnostic.stage('handoff_payload_validated',{format:sourceSession.format,profileMatch:!!api.user&&!!sourceSession.profileId, userMatch:!!api.user&&String(sourceSession.userId)===String(api.user.uid),hasCopy:Array.isArray(draft?.stories)&&draft.stories.length>0,storyCount:draft?.stories?.length||0,taskIdentified:!!taskId});
      let opened=false,readiness={ok:false,reason:'handoff_not_started'},failure=null;
      try{
        const stories=await ensureStoriesModulesReady({api,diagnostic});
        diagnostic.stage('handoff_request_sent',{ok:true,moduleReady:true,moduleName:'stories-copy.startHistoryBase',format:'stories'});
        opened=!!(await stories.startHistoryBase({sourceSession,profileId:item.clientId,diagnostic}));
        diagnostic.stage('handoff_response_received',{ok:opened,backendCall:'firebase state sync in startHistoryBase'});
        const activeId=String(api.app?.activeStorySessionIdByProfile?.[String(item.clientId||'')]||'');
        readiness=opened?await waitForStoriesStudio({api,profileId:String(item.clientId||''),userId:String(api.user?.uid||''),sessionId:activeId,taskId,sourceContentSessionId,expectedStoryTexts:draft?.stories?.map(story=>String(story?.text||story?.copy||''))||null}):{ok:false,reason:'shared_handoff_returned_false',activeView:document.querySelector('.view.active')?.id||''};
        diagnostic.stage('visible_destination_verified',readiness);
        opened=!!opened&&!!readiness.ok;
        diagnostic.stage(opened?'handoff_interface_rendered':'handoff_interface_not_ready',{ok:opened,navigationReturned:!!readiness.viewVisible,sessionPersisted:!!api.app?.storySessions?.[String(item.clientId||'')]?.[activeId],destinationSessionId:activeId,activeView:readiness.activeView||''});
      }catch(error){failure=error;diagnostic.stage('handoff_exception',{ok:false,errorName:String(error?.name||'Error'),errorCode:String(error?.code||'handoff_failed'),errorMessage:String(error?.message||'Falha ao abrir Stories')});}
      if(!opened){let status=detail.querySelector('[data-board-action-status]');if(!status){status=document.createElement('p');status.className='content-board-action-status';status.dataset.boardActionStatus='';status.setAttribute('role','status');status.setAttribute('aria-live','polite');detail.append(status)}status.textContent='Não foi possível abrir o Estúdio. A tarefa e a copy continuam salvas; tente novamente pelo botão Abrir no Estúdio.';if(!dialog.open)dialog.showModal();diagnostic.finish('failed',failure);await diagnostic.flush()}
      else{diagnostic.finish('opened');await diagnostic.flush()}
      operation.status=opened?'opened':'failed';operation.updatedAt=new Date().toISOString();state.contentBoardMeta[metaKey]={...(state.contentBoardMeta[metaKey]||{}),storiesStudioHandoff:operation};save();
      return;
    }
    if (format === 'carousel') {
      const handoff = buildCarouselPanelHandoff(item, draft, meta);
      const opened = window.devilCarouselCopy?.open({ profileId: String(item.clientId || ''), handoff });
      if (opened) dialog.close();
      else {
        const status = detail.querySelector('[data-board-action-status]') || document.createElement('p');
        status.className = 'content-board-action-status'; status.dataset.boardActionStatus = '';
        status.setAttribute('role', 'status'); status.textContent = 'Não consegui abrir esta tarefa no módulo de Carrossel. A tarefa original continua salva.';
        if (!status.isConnected) detail.append(status);
      }
      return;
    }
    if (format !== 'unknown') {
      draft.brief = { ...(draft.brief || {}), contentFormat: format };
      const selector = $('#contentFormat');
      if (selector) selector.value = format;
    }
    dialog.close();
    api.openEpisode(draft);
  }

  function openInStrategy(item, episode, meta) {
    const session = resolveContentBoardSession(item, app());
    const format = classifyContentBoardFormat(item, episode, session);
    const draft = episodeWithEdits(item, episode, meta, api, format);
    draft.clientId = String(item.clientId || '');
    const context = [
      `Quero trabalhar esta tarefa do Painel: ${item.title || episode?.theme || 'Conteúdo'}.`,
      `Objetivo: ${episode?.objective || item.requestText || 'não registrado'}.`,
      `Formato: ${formatLabel(classifyContentBoardFormat(item, episode, session))}.`,
      contentText(item, episode, meta, format) ? `Copy atual:\n${contentText(item, episode, meta, format)}` : 'A copy ainda precisa ser escrita.'
    ].join('\n\n');
    const sourceContent = format === 'stories' && Array.isArray(draft.stories) && draft.stories.length
      ? {
          taskId: String(item.id || item.sessionId || item.contentSessionId || ''),
          sourceContentSessionId: String(session?.id || item.sessionId || item.contentSessionId || ''),
          userId: String(api.user?.uid || session?.userId || ''),
          profileId: String(item.clientId || ''),
          format: 'stories',
          title: String(item.title || draft.theme || 'Stories'),
          objective: String(draft.objective || item.requestText || ''),
          episode: draft,
        }
      : null;
    dialog.close();
    const opened = window.devilStrategist?.startTaskConversation?.({ profileId: item.clientId, prompt: context, title: item.title || episode?.theme || 'Conteúdo', sourceContent });
    if (!opened) {
      const status = $('#saveStatus');
      if (status) status.textContent = 'Não consegui abrir uma conversa estratégica nova. A tarefa continua salva no painel.';
    }
  }

  function renderCard(item) {
    const state = app();
    const episode = resolveContentBoardEpisode(item, state);
    const itemId = contentBoardItemId(item);
    const status = statusFor(item);
    const checks = metadata(item).checks || {};
    const done = STEP_CHECKS.filter(([key]) => checks[key]).length;
    const objective = episode?.objective || item.requestText || '';
    const format = classifyContentBoardFormat(item, episode, resolveContentBoardSession(item, state));
    return `<div class="content-board-card-shell">
      <button class="content-board-card" type="button" data-board-open="${esc(itemId)}" aria-label="Abrir ${esc(item.title || episode?.theme || 'conteúdo')}">
      <span class="content-board-card-top"><span class="content-board-format">${esc(formatLabel(format))}</span><span class="content-board-date">${esc(formatDate(item.updatedAt || item.createdAt))}</span></span>
      <strong>${esc(item.title || episode?.theme || 'Conteúdo sem título')}</strong>
      <span class="content-board-card-objective">${esc(objective || 'Objetivo ainda não registrado.')}</span>
      <span class="content-board-card-footer"><span>${done}/${STEP_CHECKS.length} etapas</span><span class="content-board-open-label">Abrir tarefa →</span></span>
      </button>
      <span class="content-board-drag-handle" draggable="true" data-board-item="${esc(itemId)}" title="Arraste para mover de etapa" aria-hidden="true">⠿</span>
    </div>`;
  }

  function render() {
    const { profile, items } = currentRows();
    if (!profile) {
      summary.innerHTML = '<p class="content-board-empty">Entre e selecione um perfil para ver as criações vinculadas a ele.</p>';
      root.innerHTML = '';
      return;
    }
    if (!items.length) {
      summary.innerHTML = summaryMarkup(profile, items);
      root.innerHTML = '<div class="content-board-empty content-board-no-items"><strong>Seu painel está pronto para receber criações.</strong><p>Quando você salvar uma copy no Estúdio, ela aparece aqui com o objetivo e o roteiro organizados para produção.</p><button type="button" class="button primary" data-content-board-studio>Começar no Estúdio</button></div>';
      root.querySelector('[data-content-board-studio]')?.addEventListener('click', () => $('[data-view="studio"]')?.click());
      return;
    }
    summary.innerHTML = summaryMarkup(profile, items);
    root.innerHTML = STATUS_COLUMNS.map((column) => {
      const rows = items.filter((item) => statusFor(item) === column.id);
      return `<section class="content-board-column content-board-column-${column.color}" data-board-status="${column.id}" aria-label="${column.label}, ${rows.length} tarefas">
        <header><span class="content-board-status-dot"></span><h3>${column.label}</h3><span class="content-board-column-count">${rows.length}</span></header>
        <div class="content-board-column-cards">${rows.length ? rows.map(renderCard).join('') : '<p class="content-board-empty-column">Solte um cartão aqui</p>'}</div>
      </section>`;
    }).join('');
    root.querySelectorAll('[data-board-item]').forEach((card) => {
      card.addEventListener('dragstart', (event) => {
        event.dataTransfer?.setData('text/plain', card.dataset.boardItem || '');
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      });
    });
    root.querySelectorAll('[data-board-status]').forEach((column) => {
      column.addEventListener('dragover', (event) => { event.preventDefault(); column.classList.add('is-drop-target'); });
      column.addEventListener('dragleave', () => column.classList.remove('is-drop-target'));
      column.addEventListener('drop', (event) => {
        event.preventDefault();
        column.classList.remove('is-drop-target');
        const id = event.dataTransfer?.getData('text/plain');
        const item = currentRows().items.find((row) => contentBoardItemId(row) === id);
        if (item && STATUS_COLUMNS.some((entry) => entry.id === column.dataset.boardStatus)) persist(item, { status: column.dataset.boardStatus });
      });
    });
    root.querySelectorAll('[data-board-open]').forEach((button) => {
      button.addEventListener('click', () => openDetail(button.dataset.boardOpen));
    });
  }

  function openDetail(id) {
    const item = currentRows().items.find((row) => contentBoardItemId(row) === id);
    if (!item) return;
    selectedId = id;
    const episode = resolveContentBoardEpisode(item, app());
    const session = resolveContentBoardSession(item, app());
    const meta = metadata(item);
    const series = seriesFor(item, episode);
    const checks = meta.checks || {};
    const format = classifyContentBoardFormat(item, episode, session);
    detail.innerHTML = `<header class="content-board-detail-head"><div><p class="eyebrow">${esc(formatLabel(format))} · ${esc(item.profileName || api.activeClient()?.name || 'Perfil selecionado')}</p><h2 id="contentBoardDialogTitle">${esc(item.title || episode?.theme || 'Conteúdo')}</h2></div><button type="button" class="button tiny" data-board-close aria-label="Fechar tarefa">Fechar</button></header>
      <div class="content-board-detail-layout"><main class="content-board-detail-main">
        <section><p class="eyebrow">OBJETIVO DA CRIAÇÃO</p><p>${esc(episode?.objective || item.requestText || 'Não registrado nesta criação.')}</p></section>
        <section><p class="eyebrow">ESTRATÉGIA E CONTEXTO</p><p>${series ? `Série/campanha: <strong>${esc(series.name || series.title || 'Série ativa')}</strong>` : item.sourceStrategyId ? 'Criação vinculada a uma estratégia salva.' : 'Sem vínculo com uma série ou campanha registrada.'}</p>${episode?.brief?.theme ? `<p>Tema: ${esc(episode.brief.theme)}</p>` : ''}</section>
        <section><p class="eyebrow">ROTEIRO / COPY DO CONTEÚDO</p><div class="content-board-copy">${renderCopyEditor(item, episode, meta, format)}</div><button type="button" class="button primary" data-board-save-copy>Salvar copy</button></section>
      </main><aside class="content-board-detail-side"><label class="field"><span>Etapa de produção</span><select data-board-status-select>${STATUS_COLUMNS.map((column) => `<option value="${column.id}"${statusFor(item) === column.id ? ' selected' : ''}>${column.label}</option>`).join('')}</select></label><section class="content-board-checklist"><p class="eyebrow">CHECKLIST</p>${STEP_CHECKS.map(([key, label]) => `<label><input type="checkbox" data-board-check="${key}"${checks[key] ? ' checked' : ''}><span>${label}</span></label>`).join('')}</section><p class="micro">A copy editada fica salva nesta tarefa. Você pode continuar o trabalho em qualquer um dos dois ambientes.</p><button type="button" class="button" data-board-strategy>Abrir no Laboratório de Estratégias</button><button type="button" class="button primary" data-board-studio>Abrir no Estúdio</button><button type="button" class="button" data-board-history>Ver no Histórico</button></aside></div>`;
    if (!dialog.open) dialog.showModal();
    detail.querySelector('[data-board-close]')?.addEventListener('click', () => dialog.close());
    detail.querySelector('[data-board-status-select]')?.addEventListener('change', (event) => persist(item, { status: event.target.value }));
    detail.querySelectorAll('[data-board-check]').forEach((input) => input.addEventListener('change', () => {
      const checks = { ...(metadata(item).checks || {}), [input.dataset.boardCheck]: input.checked };
      persist(item, { checks, status: statusFromContentChecklist(checks) });
    }));
    detail.querySelector('[data-board-save-copy]')?.addEventListener('click', () => {
      const blocks = copyBlocks(episode, format);
      if (blocks.rows.length) {
        const copyEdits = { ...(metadata(item).copyEdits || {}), [blocks.key]: [...detail.querySelectorAll('[data-copy-row]')].map((row, index) => ({
          ...(row.querySelector('[data-copy-headline]') ? { headline: row.querySelector('[data-copy-headline]').value } : {}),
          text: row.querySelector('[data-copy-text]')?.value || ''
        })) };
        persist(item, { copyEdits });
      } else {
        persist(item, { copyText: detail.querySelector('[data-copy-text]')?.value || '' });
      }
    });
    detail.querySelector('[data-board-studio]')?.addEventListener('click', () => openInStudio(item, episode, metadata(item)));
    detail.querySelector('[data-board-strategy]')?.addEventListener('click', () => openInStrategy(item, episode, metadata(item)));
    detail.querySelector('[data-board-history]')?.addEventListener('click', () => { dialog.close(); $('[data-view="history"]')?.click(); });
  }

  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  $('[data-content-board-studio]')?.addEventListener('click', () => $('[data-view="studio"]')?.click());
  document.querySelector('.sidebar .nav')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-view="contentPanel"]');
    if (!button) return;
    window.setTimeout(() => { $('#pageTitle').textContent = 'Painel de Conteúdo'; render(); }, 0);
  });
  $('#clientSelect')?.addEventListener('change', render);
  window.addEventListener('devil:data-ready', render);
  window.addEventListener('devil:content-generated', render);
  window.addEventListener('devil:design-approved', render);
  render();
}



