import { STUDIO_NETWORKS, isStudioFormatAvailable } from './studio-navigation.mjs';

const PLATFORM_ICONS = {
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.3" y="3.3" width="17.4" height="17.4" rx="5.2"/><circle cx="12" cy="12" r="4.1"/><circle class="icon-fill" cx="17.7" cy="6.5" r="1.1"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.2 3.2v11.2a4.1 4.1 0 1 1-3.2-4V14a1.2 1.2 0 1 0 .7 1.1V3.2h2.5c.4 2.7 2 4.4 4.6 4.8v2.7c-1.8-.2-3.3-.9-4.6-2.1V3.2z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.4" y="5.1" width="19.2" height="13.8" rx="4"/><path class="icon-cut" d="M10 8.7v6.6l5.7-3.3z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 8.6H2.4V21h2.8zM3.8 2.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4M21.6 13.9c0-3.7-2-5.5-4.7-5.5a4.1 4.1 0 0 0-3.7 2v-1.8H10.4V21h2.8v-6.1c0-1.6.3-3.2 2.3-3.2s2 1.9 2 3.3V21h2.9z"/></svg>',
};

const FORMAT_ICONS = { reel: '▶', carousel: '▤', stories: '◉', static: '▣', live: '◉', videos: '▶', lives: '◉', 'long-videos': '▶', shorts: '▹', community: '◎', publications: '▤', articles: '▧' };
const UNAVAILABLE_COPY = {
  title: 'Ainda não disponível',
  message: 'Estou preparando esse formato para você. Em breve, vamos poder criar esse conteúdo juntas.',
  action: 'Entendi',
};

let mounted = false;
let resolveCreationHubReady;
window.__devilCreationHubReady = new Promise(resolve => { resolveCreationHubReady = resolve; });
window.__devilCreationHubState = 'waiting-for-studio-dom';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function mount() {
  if (mounted) return true;
  const chat = document.querySelector('#devilChat.devil-chat') || document.querySelector('#devilChat');
  const conversation = chat?.querySelector('#storiesConversation');
  const formatSelect = document.querySelector('#contentFormat');
  if (!chat || !conversation || !formatSelect) return false;
  mounted = true;

  const hub = document.createElement('section');
  hub.id = 'storiesCreationHub';
  hub.className = 'stories-creation-hub';
  hub.setAttribute('aria-label', 'Escolha uma rede social e o formato do conteúdo');
  hub.innerHTML = `
    <div class="creation-hub-screen" data-creation-screen="networks">
      <div class="creation-hub-orbit" aria-hidden="true"></div>
      <p class="creation-hub-kicker">ESTÚDIO CRIATIVO · DIVA REBEL</p>
      <h1>E aí, Diva! Devil na área. Qual é a sua ideia para hoje?</h1>
      <p class="creation-hub-intro">Escolha uma rede social. Depois, a gente define o formato juntas.</p>
      <div class="creation-format-grid creation-network-grid">${STUDIO_NETWORKS.map(network => `<button type="button" class="creation-format-card creation-network-card" data-network="${network.id}"><span class="creation-format-icon creation-network-icon creation-network-icon-${network.icon}">${PLATFORM_ICONS[network.icon]}</span><span class="creation-format-name">${network.name}</span><span class="creation-format-copy">${network.description}</span><span class="creation-format-link">Escolher formato <b aria-hidden="true">↗</b></span></button>`).join('')}</div>
      <div class="creation-hub-foot"><span class="creation-hub-live-dot"></span>Seu perfil e sua identidade já estão conectados</div>
    </div>
    <div class="creation-hub-screen" data-creation-screen="formats" hidden>
      <button type="button" class="creation-back" data-creation-back="networks"><span aria-hidden="true">←</span> Redes sociais</button>
      <p class="creation-hub-kicker" id="creation-network-kicker"></p>
      <h1 id="creation-network-title"></h1>
      <p class="creation-hub-intro" id="creation-network-intro"></p>
      <div class="creation-format-grid creation-social-format-grid" id="creation-network-formats"></div>
    </div>
    <div class="creation-hub-screen" data-creation-screen="types" hidden>
      <button type="button" class="creation-back" data-creation-back="formats"><span aria-hidden="true">←</span> <span id="creation-types-back-label">Formatos</span></button>
      <p class="creation-hub-kicker" id="creation-types-kicker"></p>
      <h1 id="creation-types-title"></h1>
      <p class="creation-hub-intro" id="creation-types-intro"></p>
      <button type="button" class="creation-direct-conversation" id="creationTypesDirectChat" hidden>Não sei por onde começar. Conversar com a Devil</button>
      <div class="creation-private-stories" id="creationPrivateStories" hidden>
        <label class="field">Etapa estratégica<select id="creationPrivateStoriesStage"><option value="">Selecione a etapa</option><option value="Descoberta">Descoberta</option><option value="Consideração">Consideração</option><option value="Decisão">Decisão</option><option value="Fidelização">Fidelização</option></select></label>
        <button type="button" class="button primary" id="creationPrivateStoriesStart">Criar com roteiro oficial (validação administrativa)</button>
      </div>
      <div class="creation-stage-grid creation-type-grid" id="creation-types-grid"></div>
    </div>
    <dialog class="creation-unavailable-dialog" aria-labelledby="creation-unavailable-title" aria-describedby="creation-unavailable-message">
      <div class="creation-unavailable-mark" aria-hidden="true">✦</div>
      <h2 id="creation-unavailable-title">${UNAVAILABLE_COPY.title}</h2>
      <p id="creation-unavailable-message">${UNAVAILABLE_COPY.message}</p>
      <form method="dialog"><button type="submit" class="button primary">${UNAVAILABLE_COPY.action}</button></form>
    </dialog>`;
  conversation.before(hub);

  const chatNav = document.createElement('div');
  chatNav.className = 'creation-chat-nav';
  chatNav.hidden = true;
  chatNav.innerHTML = '<button type="button" class="creation-back" data-chat-back><span aria-hidden="true">←</span> Voltar às estruturas</button>';
  conversation.before(chatNav);

  const dialog = hub.querySelector('.creation-unavailable-dialog');
  const view = document.querySelector('#view-studio');
  const chatRoot = conversation.closest('.devil-chat');
  let screen = 'networks';
  let activeNetwork = 'instagram';
  let choosingFormat = false;

  const show = next => {
    screen = next;
    const hubMode = ['networks', 'formats', 'types'].includes(next);
    view?.classList.toggle('creation-hub-active', hubMode);
    chatRoot?.classList.toggle('stories-conversation-mode', hubMode || formatSelect.value === 'stories');
    hub.hidden = !hubMode;
    chatNav.hidden = next !== 'chat';
    conversation.hidden = next !== 'chat';
    hub.querySelectorAll('[data-creation-screen]').forEach(element => { element.hidden = element.dataset.creationScreen !== next; });
    if (next === 'chat') {
      conversation.scrollIntoView({ block: 'start', behavior: 'smooth' });
      document.querySelector('#devilConversation')?.focus({ preventScroll: true });
    }
  };

  const networkById = id => STUDIO_NETWORKS.find(network => network.id === id);
  const adminCarouselAllowed = () => String(window.devilContents?.user?.email || '').trim().toLowerCase() === 'divarebel.on@gmail.com';
  const formatAvailable = (networkId, formatId) => isStudioFormatAvailable(networkId, formatId) || (networkId === 'instagram' && formatId === 'carousel' && adminCarouselAllowed());
  const setFormat = value => {
    if (value !== 'stories' || !isStudioFormatAvailable('instagram', value)) return false;
    formatSelect.value = value;
    choosingFormat = true;
    formatSelect.dispatchEvent(new Event('change', { bubbles: true }));
    choosingFormat = false;
    return true;
  };

  const openUnavailable = () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else window.alert(UNAVAILABLE_COPY.title + '\n\n' + UNAVAILABLE_COPY.message);
  };

  const renderNetworkFormats = networkId => {
    const network = networkById(networkId);
    if (!network) return;
    activeNetwork = network.id;
    hub.querySelector('#creation-network-kicker').textContent = 'ESTÚDIO CRIATIVO · ' + network.name.toUpperCase();
    hub.querySelector('#creation-network-title').textContent = 'O que vamos criar para o ' + network.name + '?';
    hub.querySelector('#creation-network-intro').textContent = 'Escolha um formato para ver o que já está disponível.';
    const list = hub.querySelector('#creation-network-formats');
    list.replaceChildren();
    network.formats.forEach(([id, name, description]) => {
      const available = formatAvailable(network.id, id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'creation-format-card creation-social-format-card' + (available ? ' creation-format-featured' : ' creation-format-unavailable');
      card.dataset.socialFormat = id;
      card.dataset.available = String(available);
      card.setAttribute('aria-label', name + (available ? '' : ', Em breve'));
      const icon = document.createElement('span'); icon.className = 'creation-format-icon'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = FORMAT_ICONS[id] || '✦';
      const title = document.createElement('span'); title.className = 'creation-format-name'; title.textContent = name;
      const detail = document.createElement('span'); detail.className = 'creation-format-copy'; detail.textContent = description;
      const link = document.createElement('span'); link.className = 'creation-format-link';
      const label = document.createElement('span'); label.textContent = available ? 'Escolher estrutura' : 'Em breve';
      const arrow = document.createElement('b'); arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = available ? '↗' : '·';
      link.append(label, arrow); card.append(icon, title, detail, link); list.append(card);
    });
    show('formats');
  };

  const describeType = option => {
    const label = String(option.textContent || option.value).trim();
    const parts = label.split(' — ');
    return { value: option.value, title: parts[0], description: parts.slice(1).join(' — ') };
  };

  const renderTypes = format => {
    const source = Array.from(document.querySelector('#feedFormat')?.options || []).filter(option => option.value);
    const kicker = hub.querySelector('#creation-types-kicker');
    const names = { stories: 'STORIES · SUA ESTRUTURA' };
    kicker.textContent = names[format] || 'ESTRUTURA DO CONTEÚDO';
    hub.querySelector('#creation-types-title').textContent = 'Como você quer começar?';
    hub.querySelector('#creation-types-intro').textContent = 'Se já tiver uma preferência, escolha abaixo. Se não, conte sua ideia para a Devil e ela conduz o caminho.';
    hub.querySelector('#creation-types-back-label').textContent = networkById(activeNetwork)?.name || 'Instagram';
    hub.querySelector('#creationTypesDirectChat').hidden = format !== 'stories';
    const privateStories=hub.querySelector('#creationPrivateStories');
    privateStories.hidden = format !== 'stories' || String(window.devilContents?.user?.email || '').trim().toLowerCase() !== 'divarebel.on@gmail.com';
    const grid = hub.querySelector('#creation-types-grid'); grid.replaceChildren();
    source.forEach((option, index) => {
      const type = describeType(option), button = document.createElement('button');
      button.type = 'button'; button.className = 'creation-stage-card'; button.dataset.creationType = type.value;
      button.setAttribute('aria-label', `${type.title}${type.description ? ': ' + type.description : ''}`);
      const number = document.createElement('span'); number.className = 'creation-stage-index'; number.textContent = String(index + 1).padStart(2, '0');
      const heading = document.createElement('span'); heading.className = 'creation-stage-title'; heading.textContent = type.title;
      const detail = document.createElement('span'); detail.className = 'creation-stage-copy'; detail.textContent = type.description;
      const arrow = document.createElement('span'); arrow.className = 'creation-stage-arrow'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '↗';
      button.append(number, heading, detail, arrow); grid.append(button);
    });
  };

  const openStoriesStructures = () => {
    if (!setFormat('stories')) return;
    renderTypes('stories');
    show('types');
  };

  const setComposerStarter = type => {
    const composer = document.querySelector('#devilConversation');
    if (!composer) return;
    composer.value = `Quero criar Stories com a estrutura “${type}”. `;
    composer.dispatchEvent(new Event('input', { bubbles: true }));
    composer.focus({ preventScroll: true });
    composer.setSelectionRange(composer.value.length, composer.value.length);
  };

  window.devilCreationHub = window.devilCreationHub || {};
  window.devilCreationHub.openStoriesChat = () => {
    // A previously opened Carousel studio owns a view-level class that hides
    // Stories. Clear that presentation state before routing into Stories.
    window.devilCarouselCopy?.deactivate?.();
    if (!setFormat('stories')) return false;
    show('chat');
    return true;
  };
  window.__devilCreationHubState = 'ready';
  resolveCreationHubReady(window.devilCreationHub);
  window.dispatchEvent(new CustomEvent('devil:creation-hub-ready'));

  hub.addEventListener('click', event => {
    const networkCard = event.target.closest('[data-network]');
    if (networkCard) { renderNetworkFormats(networkCard.dataset.network); return; }
    const formatCard = event.target.closest('[data-social-format]');
    if (formatCard) {
      if (formatCard.dataset.available !== 'true' || !formatAvailable(activeNetwork, formatCard.dataset.socialFormat)) { openUnavailable(); return; }
      if (activeNetwork === 'instagram' && formatCard.dataset.socialFormat === 'carousel') { if (!window.devilCarouselCopy?.open()) openUnavailable(); return; }
      if (activeNetwork === 'instagram' && formatCard.dataset.socialFormat === 'stories') openStoriesStructures();
      return;
    }
    const back = event.target.closest('[data-creation-back]');
    if (back) { if (back.dataset.creationBack === 'networks') show('networks'); else renderNetworkFormats(activeNetwork); return; }
    if (event.target.closest('#creationTypesDirectChat')) {
      const feedFormat = document.querySelector('#feedFormat'); if (feedFormat) feedFormat.value = '';
      window.devilCreationHub.openStoriesChat();
      if (feedFormat) feedFormat.value = '';
      return;
    }
    if (event.target.closest('#creationPrivateStoriesStart')) {
      const stage=hub.querySelector('#creationPrivateStoriesStage').value;
      if (!stage) { openUnavailable(); return; }
      if (!window.devilStories?.openPrivateScriptCreator?.({stage})) { openUnavailable(); return; }
      return;
    }
    if (event.target.closest('[data-chat-back]')) { renderTypes('stories'); return show('types'); }
    const typeCard = event.target.closest('[data-creation-type]');
    if (!typeCard || activeNetwork !== 'instagram' || !isStudioFormatAvailable(activeNetwork, 'stories')) return;
    const feedFormat = document.querySelector('#feedFormat'); if (feedFormat) feedFormat.value = typeCard.dataset.creationType;
    setComposerStarter(typeCard.dataset.creationType);
    show('chat');
  });

  dialog?.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

  formatSelect.addEventListener('change', () => {
    if (choosingFormat) return;
    if (formatSelect.value && formatSelect.value !== 'stories') {
      formatSelect.value = 'stories';
      openUnavailable();
      return;
    }
    if (formatSelect.value === 'stories' && screen !== 'chat' && screen !== 'types') openStoriesStructures();
  }, true);

  document.addEventListener('click', event => {
    const generate = event.target.closest('#generateBtn');
    if (generate && (screen !== 'chat' || formatSelect.value !== 'stories' || !isStudioFormatAvailable('instagram', formatSelect.value))) {
      event.preventDefault(); event.stopImmediatePropagation(); openUnavailable(); return;
    }
    if (event.target.closest('#storiesNewSession')) {
      setTimeout(() => { activeNetwork = 'instagram'; renderTypes('stories'); show('types'); }, 0);
      return;
    }
    if (!event.target.closest('button[data-view="studio"]')) return;
    activeNetwork = 'instagram';
    formatSelect.value = '';
    choosingFormat = true; formatSelect.dispatchEvent(new Event('change', { bubbles: true })); choosingFormat = false;
    setTimeout(() => { if (!view?.hidden) show('networks'); }, 30);
  }, true);

  const guardLegacyAvailability = () => {
    const selected = formatSelect.value;
    if (!selected || selected === 'stories') return;
    formatSelect.value = 'stories';
    openUnavailable();
  };
  formatSelect.addEventListener('input', guardLegacyAvailability, true);

  window.addEventListener('devil:data-ready', () => setTimeout(() => {
    if (!view?.hidden && formatSelect.value === '' && screen !== 'chat') show('networks');
  }, 0));

  show('networks');
  return true;
}

function ensureCreationHubReady(timeoutMs = 15000) {
  if (mount()) return Promise.resolve(window.devilCreationHub);
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error = null) => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      clearTimeout(timer);
      if (error) reject(error); else resolve(window.devilCreationHub);
    };
    const observer = new MutationObserver(() => { if (mount()) finish(); });
    const timer = setTimeout(() => finish(Object.assign(new Error('Creation hub DOM readiness timeout'), { code: 'creation_hub_dom_timeout' })), Math.max(1000, Number(timeoutMs) || 15000));
    window.__devilCreationHubState = 'waiting-for-studio-dom';
    observer.observe(document.documentElement, { childList: true, subtree: true });
    if (mount()) finish();
  });
}

window.__devilEnsureCreationHubReady = ensureCreationHubReady;
const mountObserver = new MutationObserver(() => { if (mount()) mountObserver.disconnect(); });
if (!mount()) mountObserver.observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener('devil:data-ready', () => { if (mount()) mountObserver.disconnect(); });

