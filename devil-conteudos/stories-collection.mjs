export const DEVIL_STORIES_COLLECTION_01 = Object.freeze({
  id: 'DEVIL_STORIES_COLLECTION_01',
  title: 'DEVIL STORIES — COLLECTION 01',
  format: 'stories',
  width: 1080,
  height: 1920,
  safeArea: Object.freeze({ top: 8, bottom: 12, left: 8, right: 8 }),
  templates: Object.freeze([
    Object.freeze({
      id: 'DS_001', name: 'Lifestyle', description: 'Fotografia em tela cheia, blocos naturais e conversa próxima.',
      photoMode: 'full-bleed', variants: Object.freeze(['lifestyle-overlay'])
    }),
    Object.freeze({
      id: 'DS_002', name: 'Editorial', description: 'Margens de revista, fotografia inserida e hierarquia sofisticada.',
      photoMode: 'editorial-frame', variants: Object.freeze(['editorial-page'])
    }),
    Object.freeze({
      id: 'DS_003', name: 'Statement', description: 'Tipografia dominante, fundo sólido e espaço negativo.',
      photoMode: 'none', variants: Object.freeze(['statement-left'])
    })
  ])
});

export const DEVIL_STORIES_COLLECTION_RELEASE = Object.freeze({
  adminEmails: Object.freeze(['divarebel.on@gmail.com']),
  profileIds: Object.freeze([]),
  profileNames: Object.freeze(['aline', 'diva rebel', 'diva rebel on']),
  instagramHandles: Object.freeze(['divarebel.on'])
});

export function isDevilStoriesCollectionEnabled(user = {}, profile = {}) {
  const email = String(user.email || '').trim().toLowerCase();
  const id = String(profile.id || '').trim();
  const name = String(profile.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const handle = String(profile.instagramHandle || profile.profile?.instagramHandle || '').replace(/^@/, '').trim().toLowerCase();
  const release = DEVIL_STORIES_COLLECTION_RELEASE;
  return release.adminEmails.includes(email) && (release.profileIds.includes(id) || release.profileNames.includes(name) || release.instagramHandles.includes(handle));
}

const clamp = (value, min, max, fallback) => Math.max(min, Math.min(max, Number.isFinite(Number(value)) ? Number(value) : fallback));
const textOf = story => String(story?.text ?? story?.copy ?? '');
const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const profileColor = (brand, key, fallback) => brand?.[key] || brand?.colors?.[key] || fallback;
function relativeLuminance(color) {
  const match=String(color||'').match(/^#([0-9a-f]{6})$/i);if(!match)return 0;
  const channels=[0,2,4].map(index=>parseInt(match[1].slice(index,index+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
}
const lightColor = color => relativeLuminance(color) >= .62;

export function getOfficialStoryTemplate(id) {
  return DEVIL_STORIES_COLLECTION_01.templates.find(template => template.id === id) || null;
}

export function recommendOfficialStoryTemplate(copy, objective = '') {
  const source = norm([objective, copy?.theme, ...(copy?.stories || []).map(story => [story.point, story.headline, story.text, story.visual].join(' '))].join(' '));
  if (/rotina|bastidor|historia pessoal|experiencia|dia a dia|minha historia/.test(source)) return 'DS_001';
  if (/metodo|analise|analise|passo a passo|criterio|explicar|educa|estrategia|compar/.test(source)) return 'DS_002';
  if (/provoc|opinia|nao e|pare de|verdade|frase|mito|crenca/.test(source)) return 'DS_003';
  const first = copy?.stories?.[0] || {};
  if (String(first.headline || '').length <= 48 && String(first.text || '').length <= 100) return 'DS_003';
  return 'DS_002';
}

function fitFontSize(text, widthPct, heightPct, baseSize, minSize) {
  if(!String(text||'').trim())return baseSize;
  let size=baseSize;
  while(size>minSize){
    const approximateCharactersPerLine=Math.max(1,(1080*widthPct/100)/(size*.56));
    const estimatedLines=Math.max(1,Math.ceil(String(text).trim().length/approximateCharactersPerLine));
    if(estimatedLines*size*1.2<=1920*heightPct/100)break;
    size-=2;
  }
  return Math.max(minSize,size);
}

function splitApprovedCopy(headline,body) {
  if(String(headline||'').trim()||String(body||'').trim().length<60)return{headline:String(headline||''),body:String(body||'')};
  const source=String(body||''),target=Math.floor(source.length*.42),min=Math.floor(source.length*.28),max=Math.floor(source.length*.64);
  const punctuation=[...source.matchAll(/[.!?](?:[\u201d\u2019"']?)(?:\s|$)/g)].map(match=>match.index+match[0].length).find(index=>index>=min&&index<=max);
  const boundary=punctuation||source.indexOf(' ',target);
  if(boundary<0||boundary>=source.length)return{headline:source,body:''};
  return{headline:source.slice(0,boundary),body:source.slice(boundary)};
}

function textLayer(id, text, config, color, profileFont) {
  return {
    id, text: String(text || ''), x: config.x, y: config.y, width: config.width,
    fontSize: fitFontSize(text,config.width,config.height||100,config.fontSize,config.minFontSize||config.fontSize), color, align: config.align, weight: config.weight,
    fontPreset: 'profile', fontFamily: profileFont || '',
    backgroundMode: config.backgroundMode || 'none', backgroundColor: config.backgroundColor || '',
    boxPadding: config.padding || 0, highlights: []
  };
}

export function composeOfficialStory(copy, direction, brand = {}, allowedPhotoIds = null, options = {}) {
  const templateId = options.templateId || direction?.recommendedTemplateId || direction?.templateId || recommendOfficialStoryTemplate(copy, options.objective);
  const template = getOfficialStoryTemplate(templateId);
  if (!template) throw new Error('A coleção visual selecionada não existe.');
  const palette = {
    primary: profileColor(brand, 'primary', '#b89b70'),
    secondary: profileColor(brand, 'secondary', '#262322'),
    text: profileColor(brand, 'text', '#f8f5ef'),
    accent: profileColor(brand, 'accent', profileColor(brand, 'primary', '#b89b70')),
    background: profileColor(brand, 'background', '#f6f3ed')
  };
  const darkBand=[palette.secondary,palette.background,palette.primary,palette.accent].find(color=>!lightColor(color))||'#262322';
  const lightBand=[palette.background,palette.primary,palette.accent,palette.text].find(color=>lightColor(color)&&color.toLowerCase()!==darkBand.toLowerCase())||'#f7f4ed';
  const profileFont = brand?.fontFamily || '';
  const photos = new Map((direction?.photoAssignments || []).map(item => [Number(item.storyIndex), String(item.assetId || '')]));
  const assigned = index => {
    const id = photos.get(index) || '';
    return allowedPhotoIds && !allowedPhotoIds.has(id) ? '' : id;
  };
  const stories = Array.isArray(copy?.stories) ? copy.stories : [];
  return stories.map((source, index) => {
    const variant = template.variants[0];
    const originalHeadline=String(source?.headline||''),originalText=textOf(source);
    const {headline,body}=splitApprovedCopy(originalHeadline,originalText);
    let background = palette.background, overlay = 0, photoAssetId = '', overlays = [], decorations = [], layers = [];
    if (templateId === 'DS_001') {
      background = palette.secondary; photoAssetId = assigned(index); overlay = photoAssetId ? .34 : 0;
      layers = [
        textLayer('headline', headline, { x: 50, y: 37, width: 82, height: 12, fontSize: 66, minFontSize: 48, align: 'center', weight: 700, backgroundMode: 'solid', backgroundColor: darkBand, padding: 12 }, readableColor(darkBand), profileFont),
        textLayer('text', body, { x: 50, y: 54, width: 82, height: 19, fontSize: 50, minFontSize: 38, align: 'center', weight: 500, backgroundMode: 'solid', backgroundColor: lightBand, padding: 12 }, readableColor(lightBand), profileFont)
      ].filter(layer => layer.text);
    } else if (templateId === 'DS_002') {
      background = [palette.background,palette.primary,palette.accent].find(lightColor)||'#f6f3ed';
      const photoId = assigned(index);
      if (photoId) overlays = [{ id: `collection-photo-${index + 1}`, assetId: photoId, name: 'Fotografia do perfil', x: 50, y: 47.5, width: 82, height: 31, fit: 'cover', borderRadius: 0, borderColor: palette.accent, borderWidth: 0, shadow: false }];
      layers = [
        textLayer('headline', headline, { x: 50, y: 10, width: 82, height: 19, fontSize: 70, minFontSize: 50, align: 'left', weight: 800, backgroundMode: 'none' }, palette.secondary, profileFont),
        textLayer('text', body, { x: 50, y: 68, width: 82, height: 24, fontSize: 39, minFontSize: 30, align: 'left', weight: 400, backgroundMode: 'none' }, palette.secondary, profileFont)
      ].filter(layer => layer.text).map(layer=>({...layer,color:readableColor(background)}));
      decorations = [{ type: 'rule', x: 9, y: 7, width: 18, height: .32, color: palette.accent, opacity: .9 }];
    } else {
      background = palette.primary;
      const ink = readableColor(background), align = 'left';
      const x = 50, width = 84;
      layers = [
        textLayer('headline', headline, { x, y: 26, width, height: 27, fontSize: 94, minFontSize: 64, align, weight: 900, backgroundMode: 'none' }, ink, profileFont),
        textLayer('text', body, { x, y: 59, width, height: 18, fontSize: 42, minFontSize: 32, align, weight: 400, backgroundMode: 'none' }, ink, profileFont)
      ].filter(layer => layer.text);
      decorations = [{ type: 'rule', x, y: 55, width: 22, height: .28, color: ink, opacity: .56 }];
    }
    return {
      id: String(source?.id || `story-${index + 1}`), order: index + 1,
      point: String(source?.point || ''), originalHeadline, originalText,
      interaction: String(source?.interaction || ''), visualHeadline: headline, visualText: body,
      background, overlay, photoAssetId, photoScale: 1, photoX: 50, photoY: 50,
      overlays, decorations, layers, format: '1080x1920',
      collectionId: DEVIL_STORIES_COLLECTION_01.id, templateId, templateVariant: variant,
      interactionSafeArea: { top: 8, bottom: 12 }
    };
  });
}

export function readableColor(color) {
  return relativeLuminance(color) > .42 ? '#1d1b18' : '#ffffff';
}

export function storyTemplateThumbnail(templateId, brand = {}) {
  const template = getOfficialStoryTemplate(templateId);
  if (!template) return '';
  const primary = profileColor(brand, 'primary', '#b89b70'), secondary = profileColor(brand, 'secondary', '#262322'), text = profileColor(brand, 'text', '#f8f5ef'), paper=profileColor(brand,'background','#f6f3ed');
  const paperColor=[paper,primary,profileColor(brand,'accent',primary)].find(lightColor)||'#f6f3ed';
  const darkBand=[secondary,paper,primary,profileColor(brand,'accent',primary)].find(color=>!lightColor(color))||'#262322';
  const lightBand=[paper,primary,profileColor(brand,'accent',primary),text].find(color=>lightColor(color)&&color.toLowerCase()!==darkBand.toLowerCase())||'#f7f4ed';
  const safe = value => /^#[0-9a-f]{6}$/i.test(String(value)) ? value : '#262322';
  const scenes = {
    DS_001: `<rect width="108" height="192" fill="#77716b"/><path d="M0 95 Q38 52 108 80V192H0Z" fill="#5d5a51"/><rect x="10" y="78" width="88" height="30" rx="5" fill="${safe(darkBand)}"/><rect x="18" y="88" width="72" height="4" rx="2" fill="${safe(readableColor(darkBand))}"/><rect x="20" y="96" width="68" height="3" rx="1.5" fill="${safe(readableColor(darkBand))}" opacity=".7"/><rect x="10" y="117" width="88" height="36" rx="5" fill="${safe(lightBand)}"/><rect x="18" y="128" width="70" height="4" rx="2" fill="${safe(readableColor(lightBand))}"/><rect x="22" y="137" width="62" height="3" rx="1.5" fill="${safe(readableColor(lightBand))}" opacity=".72"/>`,
    DS_002: `<rect width="108" height="192" fill="${safe(paperColor)}"/><rect x="10" y="16" width="25" height="2" fill="${safe(primary)}"/><rect x="10" y="27" width="84" height="7" rx="1" fill="${safe(secondary)}"/><rect x="10" y="37" width="68" height="5" rx="1" fill="${safe(secondary)}"/><rect x="10" y="49" width="88" height="58" fill="#b9aaa0"/><path d="M10 96 Q34 64 54 89 L78 63 L98 85V107H10Z" fill="#8e8178"/><rect x="10" y="117" width="76" height="4" rx="1" fill="${safe(secondary)}"/><rect x="10" y="125" width="80" height="3" rx="1" fill="${safe(secondary)}" opacity=".65"/><rect x="10" y="132" width="72" height="3" rx="1" fill="${safe(secondary)}" opacity=".65"/>`,
    DS_003: `<rect width="108" height="192" fill="${safe(primary)}"/><rect x="9" y="54" width="83" height="14" rx="1" fill="${safe(readableColor(primary))}"/><rect x="9" y="72" width="72" height="14" rx="1" fill="${safe(readableColor(primary))}"/><rect x="9" y="90" width="60" height="14" rx="1" fill="${safe(readableColor(primary))}"/><rect x="9" y="117" width="22" height="2" fill="${safe(readableColor(primary))}" opacity=".65"/><rect x="9" y="127" width="80" height="4" rx="1" fill="${safe(readableColor(primary))}" opacity=".72"/>`
  };
  const scene = scenes[templateId];
  return `<svg viewBox="0 0 108 192" role="img" aria-label="Miniatura ${template.name}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="previewShade" x2="0" y2="1"><stop stop-color="#111" stop-opacity=".04"/><stop offset="1" stop-color="#111" stop-opacity=".22"/></linearGradient></defs>${scene}<rect width="108" height="192" fill="url(#previewShade)"/></svg>`;
}
