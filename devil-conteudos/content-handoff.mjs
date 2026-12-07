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

