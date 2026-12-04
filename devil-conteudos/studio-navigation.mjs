export const STUDIO_NETWORKS = Object.freeze([
  {
    id: 'instagram', name: 'Instagram', icon: 'instagram',
    description: 'Crie conteúdos para conversar, inspirar e se conectar com sua comunidade.',
    formats: [
      ['reel', 'Reels', 'Vídeos curtos com diferentes estruturas e jeitos de contar.'],
      ['carousel', 'Carrossel', 'Uma ideia conduzida por telas que fazem sentido juntas.'],
      ['stories', 'Stories', 'Uma conversa estratégica para construir sua sequência.'],
      ['static', 'Post estático', 'Uma peça direta, com uma mensagem central.'],
      ['live', 'Lives', 'Encontros ao vivo para aprofundar a conversa.'],
    ],
  },
  {
    id: 'tiktok', name: 'TikTok', icon: 'tiktok',
    description: 'Vídeos e conversas rápidas para alcançar novas pessoas.',
    formats: [['videos', 'Vídeos', 'Conteúdos em vídeo para o feed do TikTok.'], ['carousel', 'Carrossel', 'Sequências visuais para apresentar uma ideia.'], ['lives', 'Lives', 'Encontros ao vivo com sua comunidade.']],
  },
  {
    id: 'youtube', name: 'YouTube', icon: 'youtube',
    description: 'Conteúdos para aprofundar ideias e construir sua presença em vídeo.',
    formats: [['long-videos', 'Vídeos longos', 'Conteúdos completos para desenvolver um tema.'], ['shorts', 'Shorts', 'Vídeos curtos para descoberta e alcance.'], ['lives', 'Lives', 'Transmissões para conversar em tempo real.'], ['community', 'Comunidade', 'Publicações para manter a conversa entre vídeos.']],
  },
  {
    id: 'linkedin', name: 'LinkedIn', icon: 'linkedin',
    description: 'Compartilhe conhecimento e fortaleça sua presença profissional.',
    formats: [['publications', 'Publicações', 'Ideias e aprendizados em publicações profissionais.'], ['carousel', 'Carrossel', 'Conteúdos visuais organizados em páginas.'], ['videos', 'Vídeos', 'Conteúdos em vídeo para sua rede profissional.'], ['articles', 'Artigos', 'Textos aprofundados sobre sua área de atuação.']],
  },
]);

export const STUDIO_FORMAT_AVAILABILITY = Object.freeze({
  instagram: Object.freeze({ reel: false, carousel: false, stories: true, static: false, live: false }),
  tiktok: Object.freeze({ videos: false, carousel: false, lives: false }),
  youtube: Object.freeze({ 'long-videos': false, shorts: false, lives: false, community: false }),
  linkedin: Object.freeze({ publications: false, carousel: false, videos: false, articles: false }),
});

export function isStudioFormatAvailable(networkId, formatId) {
  return STUDIO_FORMAT_AVAILABILITY[networkId]?.[formatId] === true;
}

