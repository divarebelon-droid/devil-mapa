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

export function contentBoardKey(item) {
  return `${String(item?.clientId || '')}::${String(item?.id || item?.sessionId || '')}`;
}

export function statusFromContentChecklist(checks = {}) {
  if (checks.published) return 'published';
  if (checks.designDone) return 'ready';
  if (checks.produced) return 'review';
  if (checks.copyReviewed) return 'in-progress';
  return 'to-produce';
}

function sessionFor(item, state) {
  const sessions = state?.storySessions?.[item?.clientId] || {};
  const id = String(item?.sessionId || item?.contentSessionId || '');
  return (id && sessions[id]) || Object.values(sessions).find((session) => String(session?.id || '') === id) || null;
}

function episodeFor(item, state) {
  const session = sessionFor(item, state);
  return item?.episode || session?.episode || session?.finalCopy || session?.design?.frozenCopy || null;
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
  return ({ stories: 'Stories', reel: 'Reels', carousel: 'Carrossel', static: 'Post estático', live: 'Live' })[format] || 'Conteúdo';
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.valueOf()) ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date) : '';
}

function storyCopy(episode, fallback, esc) {
  const stories = Array.isArray(episode?.stories) ? episode.stories : [];
  if (!stories.length) return `<p class="content-board-copy-fallback">${esc(fallback || 'O roteiro ainda não está disponível neste registro.')}</p>`;
  return stories.map((story, index) => `<article class="content-board-story"><p class="eyebrow">${esc(story.point || `Parte ${index + 1}`)}</p>${story.headline ? `<h4>${esc(story.headline)}</h4>` : ''}<p>${esc(story.text || '')}</p>${story.interaction?.question ? `<small>Interação: ${esc(story.interaction.question)}</small>` : ''}</article>`).join('');
}

export function mountContentPanel({ api, app, save, $, esc }) {
  const root = $('#contentBoard');
  const summary = $('#contentBoardSummary');
  const dialog = $('#contentBoardDialog');
  const detail = $('#contentBoardDetail');
  if (!root || !summary || !dialog || !detail) return;

  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./content-panel.css?v=20261206-content-panel-v1', import.meta.url).href;
  document.head.append(style);

  let selectedId = '';

  function metadata(item) {
    const key = contentBoardKey(item);
    const board = app().contentBoardMeta;
    return board && typeof board === 'object' ? board[key] || {} : {};
  }

  function currentRows() {
    const profile = api.activeClient();
    return { profile, items: profile ? visibleContent(app(), profile.id) : [] };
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
    if (dialog.open && selectedId === item.id) openDetail(item.id);
  }

  function seriesFor(item, episode) {
    const seriesId = episode?.seriesId || episode?.brief?.seriesId || metadata(item).seriesId || '';
    return (app().series || []).find((series) => series.id === seriesId && series.clientId === item.clientId) || null;
  }

  function renderCard(item) {
    const state = app();
    const episode = episodeFor(item, state);
    const status = statusFor(item);
    const checks = metadata(item).checks || {};
    const done = STEP_CHECKS.filter(([key]) => checks[key]).length;
    const objective = episode?.objective || item.requestText || '';
    const format = episode?.brief?.contentFormat || item.format || 'stories';
    return `<button class="content-board-card" type="button" draggable="true" data-board-open="${esc(item.id)}" data-board-item="${esc(item.id)}" aria-label="Abrir ${esc(item.title || episode?.theme || 'conteúdo')}">
      <span class="content-board-card-top"><span class="content-board-format">${esc(formatLabel(format))}</span><span class="content-board-date">${esc(formatDate(item.updatedAt || item.createdAt))}</span></span>
      <strong>${esc(item.title || episode?.theme || 'Conteúdo sem título')}</strong>
      <span class="content-board-card-objective">${esc(objective || 'Objetivo ainda não registrado.')}</span>
      <span class="content-board-card-footer"><span>${done}/${STEP_CHECKS.length} etapas</span><span class="content-board-open-label">Abrir tarefa →</span></span>
    </button>`;
  }

  function render() {
    const { profile, items } = currentRows();
    if (!profile) {
      summary.innerHTML = '<p class="content-board-empty">Entre e selecione um perfil para ver as criações vinculadas a ele.</p>';
      root.innerHTML = '';
      return;
    }
    if (!items.length) {
      summary.innerHTML = `<span class="content-board-profile">Perfil: <strong>${esc(profile.name || profile.profile?.instagramHandle || 'Selecionado')}</strong></span><span>Meta: 5 conteúdos por semana</span>`;
      root.innerHTML = '<div class="content-board-empty content-board-no-items"><strong>Seu painel está pronto para receber criações.</strong><p>Quando você salvar uma copy no Estúdio, ela aparece aqui com o objetivo e o roteiro organizados para produção.</p><button type="button" class="button primary" data-content-board-studio>Começar no Estúdio</button></div>';
      root.querySelector('[data-content-board-studio]')?.addEventListener('click', () => $('[data-view="studio"]')?.click());
      return;
    }
    const totals = STATUS_COLUMNS.map((column) => [column, items.filter((item) => statusFor(item) === column.id).length]);
    const completed = totals.find(([column]) => column.id === 'published')?.[1] || 0;
    summary.innerHTML = `<span class="content-board-profile">Perfil: <strong>${esc(profile.name || profile.profile?.instagramHandle || 'Selecionado')}</strong></span><span>${items.length} ${items.length === 1 ? 'criação salva' : 'criações salvas'}</span><span>${completed} ${completed === 1 ? 'publicada' : 'publicadas'}</span>`;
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
        const item = currentRows().items.find((row) => row.id === id);
        if (item && STATUS_COLUMNS.some((entry) => entry.id === column.dataset.boardStatus)) persist(item, { status: column.dataset.boardStatus });
      });
    });
    root.querySelectorAll('[data-board-open]').forEach((button) => button.addEventListener('click', () => openDetail(button.dataset.boardOpen)));
  }

  function openDetail(id) {
    const item = currentRows().items.find((row) => row.id === id);
    if (!item) return;
    selectedId = id;
    const episode = episodeFor(item, app());
    const meta = metadata(item);
    const series = seriesFor(item, episode);
    const checks = meta.checks || {};
    const format = episode?.brief?.contentFormat || item.format || 'stories';
    detail.innerHTML = `<header class="content-board-detail-head"><div><p class="eyebrow">${esc(formatLabel(format))} · ${esc(item.profileName || api.activeClient()?.name || 'Perfil selecionado')}</p><h2 id="contentBoardDialogTitle">${esc(item.title || episode?.theme || 'Conteúdo')}</h2></div><button type="button" class="button tiny" data-board-close aria-label="Fechar tarefa">Fechar</button></header>
      <div class="content-board-detail-layout"><main class="content-board-detail-main">
        <section><p class="eyebrow">OBJETIVO DA CRIAÇÃO</p><p>${esc(episode?.objective || item.requestText || 'Não registrado nesta criação.')}</p></section>
        <section><p class="eyebrow">ESTRATÉGIA E CONTEXTO</p><p>${series ? `Série/campanha: <strong>${esc(series.name || series.title || 'Série ativa')}</strong>` : item.sourceStrategyId ? 'Criação vinculada a uma estratégia salva.' : 'Sem vínculo com uma série ou campanha registrada.'}</p>${episode?.brief?.theme ? `<p>Tema: ${esc(episode.brief.theme)}</p>` : ''}</section>
        <section><p class="eyebrow">ROTEIRO SALVO</p><div class="content-board-copy">${storyCopy(episode, item.summary, esc)}</div></section>
      </main><aside class="content-board-detail-side"><label class="field"><span>Etapa de produção</span><select data-board-status-select>${STATUS_COLUMNS.map((column) => `<option value="${column.id}"${statusFor(item) === column.id ? ' selected' : ''}>${column.label}</option>`).join('')}</select></label><section class="content-board-checklist"><p class="eyebrow">CHECKLIST</p>${STEP_CHECKS.map(([key, label]) => `<label><input type="checkbox" data-board-check="${key}"${checks[key] ? ' checked' : ''}><span>${label}</span></label>`).join('')}</section><p class="micro">A etapa e o checklist são salvos junto aos dados desta conta e não alteram a copy original.</p><button type="button" class="button" data-board-history>Ver no Histórico</button></aside></div>`;
    if (!dialog.open) dialog.showModal();
    detail.querySelector('[data-board-close]')?.addEventListener('click', () => dialog.close());
    detail.querySelector('[data-board-status-select]')?.addEventListener('change', (event) => persist(item, { status: event.target.value }));
    detail.querySelectorAll('[data-board-check]').forEach((input) => input.addEventListener('change', () => {
      const checks = { ...(metadata(item).checks || {}), [input.dataset.boardCheck]: input.checked };
      persist(item, { checks, status: statusFromContentChecklist(checks) });
    }));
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
