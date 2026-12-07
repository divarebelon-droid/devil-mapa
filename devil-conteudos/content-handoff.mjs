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

const HANDOFF_DIAGNOSTICS_KEY = 'devil.admin.handoff-diagnostics.v1';
const HANDOFF_DIAGNOSTIC_ADMIN = 'divarebel.on@gmail.com';
const HANDOFF_BACKEND_VERSION = 'v176';
const HANDOFF_SAFE_DETAIL_KEYS = new Set([
  'ok', 'reason', 'format', 'hasCopy', 'storyCount', 'profileMatch', 'userMatch', 'taskMatch',
  'viewVisible', 'chatVisible', 'composerReady', 'strategyLoaded', 'backendCall', 'backendMs',
  'backendVersion', 'backendHttpStatus', 'errorName', 'errorCode', 'errorMessage',
  'destinationSessionId', 'activeView', 'copyPreserved', 'sourceContentSessionId', 'strategySessionId'
]);

function safeHandoffError(error) {
  const raw = String(error?.message || error || '').replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/(?:sk|rk)-[A-Za-z0-9_-]{12,}/g, '[redacted]')
    .replace(/\b(?:id_?token|access_?token|auth(?:orization)?|api_?key)\s*[:=]\s*["']?[^"'&\s]+/gi, '[credential]=[redacted]')
    .replace(/\beyJ[A-Za-z0-9_.-]{24,}/g, '[redacted]')
    .replace(/AKfy[A-Za-z0-9_-]{20,}/g, '[redacted]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/https?:\/\/\S+/gi, '[url]');
  return raw.slice(0, 240);
}

function frontendVersion() {
  try {
    const script = [...document.scripts].find(item => /(?:^|\/)enhance\.js(?:\?|$)/.test(item.src));
    return script ? new URL(script.src).searchParams.get('v') || 'unversioned' : 'enhance.js not found';
  } catch { return 'unavailable'; }
}

export function createHandoffDiagnostic({ api, source, taskId = '', profileId = '', sourceContentSessionId = '', strategySessionId = '' } = {}) {
  const admin = String(api?.user?.email || '').trim().toLowerCase() === HANDOFF_DIAGNOSTIC_ADMIN;
  const id = `HF-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const appState = typeof api?.app === 'function' ? api.app() : api?.app || {};
  const entry = {
    id, source: String(source || 'unknown'), startedAt: new Date().toISOString(),
    frontendVersion: frontendVersion(),
    backendVersion: String(appState.backendVersion || appState.scriptVersion || HANDOFF_BACKEND_VERSION),
    taskId: String(taskId || ''), profileId: String(profileId || ''),
    sourceContentSessionId: String(sourceContentSessionId || ''), strategySessionId: String(strategySessionId || ''),
    stages: [], result: 'in_progress'
  };
  const safeDetails = details => Object.fromEntries(Object.entries(details || {})
    .filter(([key]) => HANDOFF_SAFE_DETAIL_KEYS.has(key))
    .map(([key, value]) => [key, key === 'errorMessage' ? safeHandoffError(value) : typeof value === 'string' ? value.slice(0, 240) : value]));
  const persist = () => {
    if (!admin) return;
    try {
      const existing = JSON.parse(localStorage.getItem(HANDOFF_DIAGNOSTICS_KEY) || '[]');
      const rows = Array.isArray(existing) ? existing.filter(item => item?.id !== id) : [];
      rows.unshift(structuredClone(entry));
      localStorage.setItem(HANDOFF_DIAGNOSTICS_KEY, JSON.stringify(rows.slice(0, 12)));
    } catch { /* Diagnostic storage must never block a handoff. */ }
    window.__devilHandoffDiagnosticLatest = structuredClone(entry);
  };
  const stage = (name, details = {}) => {
    if (!admin) return;
    entry.stages.push({ at: new Date().toISOString(), name: String(name || 'unknown'), ...safeDetails(details) });
    persist();
  };
  const finish = (result, error = null) => {
    if (!admin) return entry;
    entry.result = String(result || 'unknown');
    entry.finishedAt = new Date().toISOString();
    if (error) entry.exception = {
      name: String(error?.name || 'Error').slice(0, 80),
      code: String(error?.code || '').slice(0, 80),
      message: safeHandoffError(error)
    };
    persist();
    return structuredClone(entry);
  };
  const show = host => {
    if (!admin || !host) return;
    host.querySelectorAll(`[data-handoff-diagnostic="${id}"]`).forEach(node => node.remove());
    const details = document.createElement('details');
    details.className = 'devil-handoff-diagnostic';
    details.dataset.handoffDiagnostic = id;
    details.style.cssText = 'margin:12px 0;padding:8px 10px;border:1px solid #c9c3b9;border-radius:8px;font:12px/1.45 ui-monospace,monospace;overflow-wrap:anywhere';
    const summary = document.createElement('summary');
    summary.textContent = `Rastreamento técnico do encaminhamento (${id})`;
    const report = document.createElement('pre');
    report.style.cssText = 'white-space:pre-wrap;max-height:320px;overflow:auto;margin:8px 0 0';
    report.textContent = JSON.stringify(entry, null, 2);
    details.append(summary, report);
    host.append(details);
  };
  return { id, enabled: admin, entry, stage, finish, show };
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
    snapshot = {
      ok: viewVisible && chatVisible && composerReady && profileMatch && userMatch && taskMatch && strategyMatch && copyPreserved,
      viewVisible, chatVisible, composerReady, profileMatch, userMatch, taskMatch, strategyLoaded: strategyMatch,
      copyPreserved, storyCount: session?.episode?.stories?.length || 0,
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

