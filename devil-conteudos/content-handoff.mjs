const normalise = value => String(value || '').normalize('NFKC').replace(/\s+/g, ' ').trim().replace(/[.!?…]+$/u, '').toLocaleLowerCase('pt-BR');

export function normaliseStorySource(source, { profileId, userId } = {}) {
  if (!source || source.format !== 'stories') return null;
  if (!profileId || String(source.profileId || '') !== String(profileId)) return null;
  if (!userId || String(source.userId || '') !== String(userId)) return null;
  const episode = source.episode;
  if (!Array.isArray(episode?.stories) || !episode.stories.length) return null;
  if (episode.stories.some(story => !String(story?.text || story?.copy || '').trim())) return null;
  return {
    ...structuredClone(source),
    taskId: String(source.taskId || source.sourceContentSessionId || ''),
    sourceContentSessionId: String(source.sourceContentSessionId || ''),
    profileId: String(profileId),
    userId: String(userId),
    format: 'stories',
    title: String(source.title || episode.theme || 'Stories'),
    objective: String(source.objective || episode.objective || ''),
    episode: structuredClone(episode)
  };
}

export function contentHandoffKey({ userId, profileId, taskId, sourceContentSessionId, strategySessionId = '' } = {}) {
  const parts = [userId, profileId, taskId || sourceContentSessionId, sourceContentSessionId, strategySessionId].map(value => String(value || '').trim());
  return parts.every(Boolean) ? parts.join('::') : '';
}

export function findExistingHandoffSession(sessions = {}, { handoffKey, userId, profileId } = {}) {
  if (!handoffKey || !userId || !profileId) return null;
  return Object.values(sessions || {}).find(item => item?.sourceHandoffKey === handoffKey
    && String(item.userId || '') === String(userId)
    && String(item.profileId || '') === String(profileId)
    && Array.isArray(item.episode?.stories)
    && item.episode.stories.length) || null;
}

const HANDOFF_DIAGNOSTICS_KEY = 'devil.admin.handoff-diagnostics.v2';
const HANDOFF_DIAGNOSTIC_ADMIN = 'divarebel.on@gmail.com';
const HANDOFF_BACKEND_VERSION = 'v176';
const HANDOFF_SAFE_DETAIL_KEYS = new Set([
  'ok', 'reason', 'format', 'hasCopy', 'storyCount', 'profileMatch', 'userMatch', 'taskMatch',
  'viewVisible', 'chatVisible', 'composerReady', 'strategyLoaded', 'backendCall', 'backendMs',
  'backendVersion', 'backendHttpStatus', 'errorName', 'errorCode', 'errorMessage',
  'destinationSessionId', 'activeView', 'copyPreserved', 'sourceContentSessionId', 'strategySessionId',
  'moduleReady', 'moduleName', 'moduleVersion', 'moduleState', 'sessionPersisted', 'navigationReturned',
  'profileIdentified', 'taskIdentified', 'strategyIdentified', 'requestId', 'runtimeVersion', 'attempt'
]);

function safeHandoffError(error) {
  const raw = String(error?.message || error || '').replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/(?:sk|rk)-[A-Za-z0-9_-]{12,}/g, '[redacted]')
    .replace(/\b(?:id_?token|access_?token|auth(?:orization)?|api_?key)\s*[:=]\s*["']?[^"'&\s]+/gi, '[credential]=[redacted]')
    .replace(/\beyJ[A-Za-z0-9_.-]{24,}/g, '[redacted]')
    .replace(/AKfy[A-Za-z0-9_-]{20,}/g, '[redacted]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/https?:\/\/\S+/gi, '[url]');
  const approved = new Set(['Stories bootstrap unavailable','Stories modules readiness timeout','Stories module contract incomplete','Authenticated user is not ready','Firebase state sync returned false','Stories session was not present after cloud persistence','Stories chat navigation did not open']);
  return approved.has(raw) ? raw : '[exception message withheld; use error code and sanitized stack]';
}

function safeStack(error) {
  return String(error?.stack || '').split('\n').slice(0, 8).map(line => {
    const match = line.trim().match(/^(?:at\s+)?(?:(.*?)\s+\()?(.+?):(\d+):(\d+)\)?$/);
    if (!match) return '';
    const file = String(match[2] || '').replace(/^.*[\\/]/, '').replace(/[?#].*$/, '').slice(0, 100);
    return [match[1] ? String(match[1]).slice(0, 80) : '', file, match[3] || '', match[4] || ''].filter(Boolean).join('@');
  }).filter(Boolean);
}

function frontendVersion() {
  try {
    const script = [...document.scripts].find(item => /(?:^|\/)enhance\.js(?:\?|$)/.test(item.src));
    return script ? new URL(script.src).searchParams.get('v') || 'unversioned' : 'enhance.js not found';
  } catch { return 'unavailable'; }
}

function moduleVersions() {
  try {
    return Object.fromEntries([...document.scripts].map(item => item.src)
      .filter(src => /(?:portal|enhance|creation-hub)\.js(?:\?|$)/.test(src))
      .map(src => { const url = new URL(src); return [url.pathname.split('/').at(-1), url.searchParams.get('v') || 'unversioned']; }));
  } catch { return {}; }
}

export function createHandoffDiagnostic({ api, source, taskId = '', profileId = '', sourceContentSessionId = '', strategySessionId = '' } = {}) {
  const admin = String(api?.user?.email || '').trim().toLowerCase() === HANDOFF_DIAGNOSTIC_ADMIN;
  const id = `HF-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const appState = typeof api?.app === 'function' ? api.app() : api?.app || {};
  const entry = {
    id, source: String(source || 'unknown'), startedAt: new Date().toISOString(),
    frontendVersion: frontendVersion(), frontendModules: moduleVersions(),
    moduleVersions: { storiesCopy: 'not-yet-initialized', creationHub: String(window.__devilCreationHubState || 'not-yet-initialized'), ...(window.__devilStoriesModuleVersions || {}), contentHandoff: '20261207-handoff-diagnostics-v5' },
    backendVersion: { state: 'Firebase Realtime Database SDK 13.1.0', copyApi: String(appState.backendVersion || appState.scriptVersion || `${HANDOFF_BACKEND_VERSION} configured; not called by handoff`) },
    taskId: String(taskId || ''), profileId: String(profileId || ''),
    sourceContentSessionId: String(sourceContentSessionId || ''), strategySessionId: String(strategySessionId || ''),
    stages: [], result: 'in_progress', persistence: 'pending'
  };
  const safeDetails = details => Object.fromEntries(Object.entries(details || {})
    .filter(([key]) => HANDOFF_SAFE_DETAIL_KEYS.has(key))
    .map(([key, value]) => [key, key === 'errorMessage' ? safeHandoffError(value) : typeof value === 'string' ? value.slice(0, 240) : value]));
  let persistenceQueue = Promise.resolve();
  const persistenceFailure = error => {
    const message = String(error?.message || error || '');
    const knownCode = message.match(/\b(?:PERMISSION_DENIED|NETWORK_ERROR|DISCONNECTED|UNAVAILABLE|OPERATION_FAILED|diagnostic_[a-z_]+)\b/i)?.[0] || '';
    const code = String(error?.code || knownCode || error?.name || 'diagnostic_store_failed').slice(0, 80);
    entry.persistence = 'local_only_remote_failed';
    entry.persistenceErrorCode = code;
    entry.persistenceException = { name: String(error?.name || 'Error').slice(0, 80), code, message: safeHandoffError(error), stack: safeStack(error) };
    const now = Date.now(), previous = entry._lastStageAt || Date.parse(entry.startedAt);
    entry.stages.push({ at: new Date(now).toISOString(), elapsedMs: Math.max(0, now - previous), name: 'diagnostic_persistence_failed', errorName: entry.persistenceException.name, errorCode: code, errorMessage: entry.persistenceException.message });
    entry._lastStageAt = now;
    if (entry.stages.length > 32) entry.stages = entry.stages.slice(-32);
    persistLocal();
  };
  const persistLocal = () => {
    if (!admin) return;
    try {
      const existing = JSON.parse(localStorage.getItem(HANDOFF_DIAGNOSTICS_KEY) || '[]');
      const rows = Array.isArray(existing) ? existing.filter(item => item?.id !== id) : [];
      rows.unshift(structuredClone(entry));
      localStorage.setItem(HANDOFF_DIAGNOSTICS_KEY, JSON.stringify(rows.slice(0, 12)));
    } catch { /* Diagnostic storage must never block a handoff. */ }
    window.__devilHandoffDiagnosticLatest = structuredClone(entry);
  };
  const persist = (final = false) => {
    if (!admin) return;
    persistLocal();
    const write = api?.persistAdminHandoffDiagnostic;
    if (typeof write !== 'function') { entry.persistence = 'local_only_api_unavailable'; persistLocal(); return; }
    const snapshot = structuredClone(entry);
    persistenceQueue = persistenceQueue.catch(() => {}).then(() => write(snapshot)).then(() => {
      entry.persistence = 'local_and_remote'; persistLocal();
      return final ? write(structuredClone(entry)) : undefined;
    }).catch(async error => {
      persistenceFailure(error);
      if (final) {
        try {
          await write(structuredClone(entry));
          entry.persistence = 'local_and_remote';
          delete entry.persistenceException;
          persistLocal();
        } catch (retryError) { persistenceFailure(retryError); }
      }
    });
  };
  const stage = (name, details = {}) => {
    if (!admin) return;
    const now = Date.now(), previous = entry._lastStageAt || Date.parse(entry.startedAt);
    entry.stages.push({ at: new Date(now).toISOString(), elapsedMs: Math.max(0, now - previous), name: String(name || 'unknown'), ...safeDetails(details) });
    entry._lastStageAt = now;
    if (entry.stages.length > 32) entry.stages = entry.stages.slice(-32);
    persist();
  };
  const finish = (result, error = null) => {
    if (!admin) return entry;
    entry.result = String(result || 'unknown');
    entry.finishedAt = new Date().toISOString();
    if (error) entry.exception = {
      name: String(error?.name || 'Error').slice(0, 80),
      code: String(error?.code || '').slice(0, 80),
      message: safeHandoffError(error), stack: safeStack(error)
    };
    delete entry._lastStageAt;
    entry.durationMs = Math.max(0, Date.parse(entry.finishedAt) - Date.parse(entry.startedAt));
    persist(true);
    return structuredClone(entry);
  };
  const identify = details => {
    if (!admin) return;
    for (const key of ['taskId', 'profileId', 'sourceContentSessionId', 'strategySessionId']) if (details?.[key]) entry[key] = String(details[key]).slice(0, 160);
    persist();
  };
  const flush = () => persistenceQueue.catch(() => false);
  const show = host => {
    if (!admin || !host) return;
    host.querySelectorAll(`[data-handoff-diagnostic="${id}"]`).forEach(node => node.remove());
    const details = document.createElement('details');
    details.className = 'devil-handoff-diagnostic';
    details.dataset.handoffDiagnostic = id;
    details.style.cssText = 'margin:12px 0;padding:8px 10px;border:1px solid #c9c3b9;border-radius:8px;font:12px/1.45 ui-monospace,monospace;overflow-wrap:anywhere';
    const summary = document.createElement('summary');
    summary.textContent = `Rastreamento do encaminhamento (${id}) · ${entry.frontendVersion}`;
    const report = document.createElement('pre');
    report.style.cssText = 'white-space:pre-wrap;max-height:320px;overflow:auto;margin:8px 0 0';
    report.textContent = JSON.stringify(entry, null, 2);
    const recent = document.createElement('button');
    recent.type = 'button'; recent.className = 'button tiny'; recent.textContent = 'Carregar registros persistidos';
    recent.onclick = async () => { recent.disabled = true; try { const rows = await api?.loadAdminHandoffDiagnostics?.(); report.textContent = JSON.stringify(rows || [], null, 2); } catch (error) { report.textContent = JSON.stringify({ errorCode: String(error?.code || error?.name || 'diagnostic_read_failed') }, null, 2); } finally { recent.disabled = false; } };
    const controlled = document.createElement('button');
    controlled.type = 'button'; controlled.className = 'button tiny'; controlled.textContent = 'Registrar falha controlada';
    controlled.onclick = async () => {
      controlled.disabled = true;
      const test = createHandoffDiagnostic({ api, source: 'controlled-diagnostic-failure-test' });
      const error = Object.assign(new Error('Controlled diagnostic failure test'), { code: 'controlled_test_failure' });
      test.stage('controlled_test_started', { ok: true, runtimeVersion: test.entry.frontendVersion });
      test.stage('controlled_failure_injected', { ok: false, errorName: error.name, errorCode: error.code, errorMessage: error.message });
      test.finish('controlled_failure_recorded', error);
      await test.flush();
      report.textContent = JSON.stringify({ controlledFailureDiagnosticId: test.id, persistence: test.entry.persistence, exception: test.entry.exception, persistenceException: test.entry.persistenceException || null, stages: test.entry.stages }, null, 2);
      controlled.disabled = false;
    };
    details.append(summary, recent, controlled, report);
    host.append(details);
  };
  return { id, enabled: admin, entry, stage, identify, finish, flush, show };
}

export async function ensureStoriesModulesReady({ diagnostic, timeoutMs = 15000 } = {}) {
  const started = performance.now();
  diagnostic?.stage('stories_modules_wait_started', { moduleName: 'stories-copy + creation-hub', moduleState: String(window.__devilStoriesModuleState || 'unknown') });
  const loader = window.__devilEnsureStoriesReady;
  if (typeof loader !== 'function') {
    const error = Object.assign(new Error('Stories bootstrap unavailable'), { code: 'stories_bootstrap_unavailable' });
    diagnostic?.stage('stories_bootstrap_missing', { moduleReady: false, moduleName: 'enhance.js bootstrap', errorName: error.name, errorCode: error.code });
    throw error;
  }
  let stories;
  let timeoutId;
  try {
    stories = await Promise.race([
      loader(),
      new Promise((_, reject) => { timeoutId = setTimeout(() => reject(Object.assign(new Error('Stories modules readiness timeout'), { code: 'stories_modules_timeout' })), Math.max(1000, Number(timeoutMs) || 15000)); })
    ]);
  } catch (error) {
    diagnostic?.stage('stories_modules_wait_failed', { moduleReady: false, moduleState: String(window.__devilStoriesModuleState || 'failed'), errorName: String(error?.name || 'Error'), errorCode: String(error?.code || 'stories_module_load_failed'), errorMessage: safeHandoffError(error) });
    throw error;
  } finally { clearTimeout(timeoutId); }
  const ensureHub = window.__devilEnsureCreationHubReady;
  if (typeof ensureHub === 'function') {
    diagnostic?.stage('creation_hub_readiness_wait_started', { moduleName: 'creation-hub DOM mount', moduleState: String(window.__devilCreationHubState || 'unknown') });
    let hubTimeout;
    try {
      const hub = await Promise.race([
        ensureHub(timeoutMs),
        new Promise((_, reject) => { hubTimeout = setTimeout(() => reject(Object.assign(new Error('Creation hub readiness timeout'), { code: 'creation_hub_readiness_timeout' })), Math.max(1000, Number(timeoutMs) || 15000)); })
      ]);
      if (hub && !window.devilCreationHub) window.devilCreationHub = hub;
      diagnostic?.stage('creation_hub_readiness_confirmed', { moduleReady: !!hub, moduleState: String(window.__devilCreationHubState || 'unknown') });
    } catch (error) {
      diagnostic?.stage('creation_hub_readiness_failed', { moduleReady: false, moduleState: String(window.__devilCreationHubState || 'failed'), errorName: String(error?.name || 'Error'), errorCode: String(error?.code || 'creation_hub_readiness_failed'), errorMessage: safeHandoffError(error) });
      throw error;
    } finally { clearTimeout(hubTimeout); }
  }
  const ready = ['startHistoryBase', 'startFromStrategy'].every(key => typeof stories?.[key] === 'function')
    && typeof window.devilCreationHub?.openStoriesChat === 'function';
  diagnostic?.stage(ready ? 'stories_modules_ready' : 'stories_modules_incomplete', {
    moduleReady: ready, moduleName: 'stories-copy + creation-hub', moduleState: ready ? 'ready' : String(window.__devilStoriesModuleState || 'incomplete'),
    moduleVersion: 'stories-copy:20261207-handoff-diagnostics-v3; creation-hub:20261204-social-navigation-v2', backendMs: Math.round(performance.now() - started)
  });
  if (!ready) throw Object.assign(new Error('Stories module contract incomplete'), { code: 'stories_module_contract_incomplete' });
  return stories;
}

export async function waitForStoriesStudio({ api, profileId, userId, sessionId, taskId = '', strategySessionId = '', expectedStoryTexts = null, timeoutMs = 6000 } = {}) {
  const deadline = Date.now() + Math.max(0, Number(timeoutMs) || 0);
  let snapshot = null;
  do {
    const state = typeof api?.app === 'function' ? api.app() : api?.app || {};
    const session = state.storySessions?.[profileId]?.[sessionId];
    const view = document.querySelector('#view-studio');
    const conversation = document.querySelector('#storiesConversation');
    const storyLog = document.querySelector('#storiesChatLog');
    const composer = document.querySelector('#devilConversation');
    const viewVisible = !!view && !view.hidden && view.classList.contains('active') && view.getClientRects().length > 0;
    const chatVisible = !!conversation && !conversation.hidden && conversation.getClientRects().length > 0
      && !!storyLog && !storyLog.hidden && storyLog.getClientRects().length > 0;
    const composerReady = !!composer && !composer.disabled && composer.getClientRects().length > 0;
    const profileMatch = !!session && String(session.profileId || '') === String(profileId || '');
    const userMatch = !!session && String(session.userId || '') === String(userId || '');
    const taskMatch = !taskId || String(session?.sourceTaskId || '') === String(taskId);
    const strategyMatch = !strategySessionId || String(session?.sourceStrategyId || '') === String(strategySessionId);
    const storyTexts = Array.isArray(session?.episode?.stories) ? session.episode.stories.map(story => String(story?.text || story?.copy || '')) : [];
    const copyPreserved = storyTexts.length > 0 && storyTexts.every(text => text.trim())
      && (!Array.isArray(expectedStoryTexts) || (expectedStoryTexts.length === storyTexts.length && expectedStoryTexts.every((text, index) => String(text || '') === storyTexts[index])));
    const renderedText = String(storyLog?.textContent || '').replace(/\s+/g, ' ').trim();
    const conversationCopyPresent = copyPreserved && storyTexts.every(text => renderedText.includes(String(text || '').replace(/\s+/g, ' ').trim()));
    const strategyContextPresent = !strategySessionId || (String(session?.strategyContext || '').trim().length > 0
      && (session?.messages || []).some(message => String(message?.sourceStrategyId || '') === String(strategySessionId)));
    snapshot = {
      ok: viewVisible && chatVisible && composerReady && profileMatch && userMatch && taskMatch && strategyMatch && copyPreserved && conversationCopyPresent && strategyContextPresent,
      viewVisible, chatVisible, composerReady, profileMatch, userMatch, taskMatch, strategyLoaded: strategyMatch,
      copyPreserved, conversationCopyPresent, strategyContextPresent, storyCount: session?.episode?.stories?.length || 0,
      destinationSessionId: String(session?.id || sessionId || ''),
      activeView: document.querySelector('.view.active')?.id || ''
    };
    if (snapshot.ok || Date.now() >= deadline) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  } while (Date.now() <= deadline);
  return snapshot || { ok: false, reason: 'studio_readiness_not_checked' };
}

export function recoverLegacyStorySource({ strategySession, storySessions = {}, history = [], profileId, userId } = {}) {
  if (!strategySession || !profileId || !userId) return null;
  if (String(strategySession.profileId || '') !== String(profileId) || String(strategySession.userId || '') !== String(userId)) return null;
  const firstUser = (strategySession.messages || []).find(message => message?.role === 'user' && String(message.content || '').includes('Copy atual:'));
  const prompt = String(firstUser?.content || '');
  const title = prompt.match(/^Quero trabalhar esta tarefa do Painel:\s*([^\n]+)/m)?.[1]?.trim() || '';
  const objective = prompt.match(/^Objetivo:\s*([^\n]+)/m)?.[1]?.trim() || '';
  const format = prompt.match(/^Formato:\s*([^\n]+)/m)?.[1]?.trim() || '';
  const copy = prompt.match(/^Copy atual:\s*([\s\S]+)$/m)?.[1] || '';
  if (!title || !objective || !/^stories?$/i.test(normalise(format)) || !copy.trim()) return null;

  const candidates = Object.values(storySessions || {})
    .filter(session => String(session?.profileId || '') === String(profileId)
      && String(session?.userId || '') === String(userId)
      && session?.type === 'stories'
      && normalise(session?.episode?.theme || session?.creationBrief?.topic) === normalise(title)
      && normalise(session?.episode?.objective || session?.creationBrief?.goal) === normalise(objective)
      && Array.isArray(session?.episode?.stories)
      && session.episode.stories.length
      && session.episode.stories.every(story => {
        const text = String(story?.text || story?.copy || '').trim();
        return text && normalise(copy).includes(normalise(text));
      }))
    .sort((a, b) => {
      const rank = session => ['ready_for_design', 'copy_approved', 'completed'].includes(session.status) ? 2 : session.status === 'copy_review' ? 1 : 0;
      return rank(b) - rank(a) || Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0);
    });
  const candidate = candidates[0];
  if (!candidate) return null;
  const historyRow = (history || []).find(item => item?.kind === 'content'
    && String(item.clientId || '') === String(profileId)
    && String(item.contentSessionId || item.sessionId || '') === String(candidate.id));
  return {
    taskId: String(historyRow?.id || candidate.id),
    sourceContentSessionId: String(candidate.id),
    userId: String(userId),
    profileId: String(profileId),
    format: 'stories',
    title: String(candidate.episode.theme || title),
    objective: String(candidate.episode.objective || objective),
    episode: structuredClone(candidate.episode),
    recoveredFromSavedTask: true
  };
}

