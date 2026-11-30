const DESIGN_VERSION = 1;
const STORY_W = 1080;
const STORY_H = 1920;

export const STORY_FONT_PRESETS = Object.freeze({
  profile: { label: 'Fonte do perfil', family: '', weight: null, lineHeight: 1.22, letterSpacing: 0 },
  classic: { label: 'Classic \u00b7 inspirada no Instagram', family: 'Arial, Helvetica, sans-serif', weight: 700, lineHeight: 1.16, letterSpacing: 0 },
  modern: { label: 'Modern \u00b7 estilo Story', family: 'Trebuchet MS, Arial, sans-serif', weight: 500, lineHeight: 1.2, letterSpacing: 0 },
  deco: { label: 'Deco \u00b7 inspirada no Instagram', family: 'Manrope, sans-serif', weight: 400, lineHeight: 1.18, letterSpacing: -0.01 },
  typewriter: { label: 'Typewriter \u00b7 estilo Story', family: 'Courier New, monospace', weight: 500, lineHeight: 1.2, letterSpacing: 0 },
  strong: { label: 'Strong \u00b7 estilo Story', family: 'Arial Black, Impact, sans-serif', weight: 700, lineHeight: 1.16, letterSpacing: 0 }
});

export function resolveStoryFont(preset, profileFont = 'Arial, sans-serif') {
  const selected = STORY_FONT_PRESETS[preset] || STORY_FONT_PRESETS.profile;
  return selected.family || profileFont || 'Arial, sans-serif';
}

export function resolveStoryWeight(layer) { const preset=STORY_FONT_PRESETS[layer?.fontPreset]||STORY_FONT_PRESETS.profile; return preset.weight??(Number(layer?.weight)||400); }
export function resolveStoryLineHeight(layer) { return STORY_FONT_PRESETS[layer?.fontPreset]?.lineHeight||1.22; }
export function resolveStoryLetterSpacing(layer) { return Number(STORY_FONT_PRESETS[layer?.fontPreset]?.letterSpacing)||0; }

export function resolveReferenceStoryStyle({reference={},direction={},userPreference=''}={}) {
  const preference=normalize([userPreference,direction?.userPreference,direction?.visualPreference].filter(Boolean).join(' '));
  if(/\bdeco\b/.test(preference))return{fontPreset:'deco',backgroundMode:/fundo|faixa|fundinho/.test(preference)?'adaptive':null,source:'explicit-user-preference'};
  if(/\bclassic\b/.test(preference))return{fontPreset:'classic',backgroundMode:/fundo|faixa|fundinho/.test(preference)?'adaptive':null,source:'explicit-user-preference'};
  if(/fonte do perfil|identidade visual|usar minha fonte|manter minha fonte/.test(preference))return{fontPreset:'profile',backgroundMode:null,source:'explicit-user-preference'};
  const requested=String(direction?.fontPreset||direction?.typographyPreset||reference?.fontPreset||reference?.layoutAnalysis?.fontPreset||'').toLowerCase();
  const requestedBackground=String(direction?.backgroundMode||reference?.backgroundMode||reference?.layoutAnalysis?.backgroundMode||'').toLowerCase();
  if(STORY_FONT_PRESETS[requested]&&requested!=='profile')return{fontPreset:requested,backgroundMode:['adaptive','solid','translucent','none'].includes(requestedBackground)?requestedBackground:null,source:'structured-reference'};
  const description=normalize([reference?.description,reference?.customName,reference?.name,reference?.sourcePlatform,reference?.layoutAnalysis?.summary,reference?.layoutAnalysis?.hierarchy].filter(Boolean).join(' '));
  if(reference?.nativeInstagram===true||reference?.visualMode==='instagram-native'||reference?.sourcePlatform==='instagram')return{fontPreset:reference?.fontPreset==='deco'?'deco':'classic',backgroundMode:reference?.backgroundMode||'adaptive',source:'instagram-native-reference'};
  if(!/instagram|story nativo|nativo do story|tipografia nativa/.test(description))return{fontPreset:'profile',backgroundMode:null,source:'profile-identity'};
  const fontPreset=/classic|letra forte|fonte forte/.test(description)?'classic':/deco|geometrica|arredondada|leve/.test(description)?'deco':'classic';
  const backgroundMode=/fundo por linha|adaptativo por linha|faixa acompanha cada linha|faixas arredondadas/.test(description)?'adaptive':/faixa escura|fundo escuro|faixa clara|fundo claro/.test(description)?'solid':null;
  return{fontPreset,backgroundMode,source:'instagram-native-reference'};
}

export function normalizeStoryNarrativeCopy(copy) {
  const result=structuredClone(copy||{}),closing=String(result.closingLine||'').trim();
  if(!closing||!Array.isArray(result.stories)||!result.stories.length)return result;
  const conversational=/\?\s*$|^(o que|como isso|me diga|me conta|se quiser|quer que eu|podemos|me fala|qual dessas|qual parte|isso faz sentido)/i.test(normalize(closing));
  if(conversational)return result;
  const last=result.stories.at(-1),body=String(last.text||last.copy||'').trim(),norm=normalize(body),end=normalize(closing);
  if(!norm.includes(end)){if(last.text!==undefined||last.copy===undefined)last.text=[body,closing].filter(Boolean).join('\n');else last.copy=[body,closing].filter(Boolean).join('\n')}
  delete result.closingLine;return result;
}

export function measureStoryTextLines(ctx, layer, fontFamily, maxWidth) {
  const paragraphs=String(layer?.text||'').split(/\r?\n/),lines=[],size=Number(layer?.fontSize)||48,spacing=resolveStoryLetterSpacing(layer)*size;
  for(const paragraph of paragraphs){const words=paragraph.split(/\s+/).filter(Boolean);if(!words.length){lines.push([]);continue;}let row=[],width=0;for(const word of words){const mark=(layer?.highlights||[]).find(item=>item.text&&word.toLowerCase().includes(String(item.text).toLowerCase()));ctx.font=canvasFontSpec(mark?(mark.weight||700):resolveStoryWeight(layer),size,fontFamily);const textWidth=ctx.measureText(word).width+Math.max(0,word.length-1)*spacing;let gap=row.length?ctx.measureText(' ').width+spacing:0;if(row.length&&width+gap+textWidth>maxWidth){lines.push(row);row=[];width=0;gap=0;}row.push({word,mark,textWidth,gap});width+=gap+textWidth;}lines.push(row);}
  return lines;
}

export function resolveTextBandColor(color, mode) {
  const match=String(color||'').match(/^#([0-9a-f]{6})$/i);
  if(!match)return mode==='translucent'?'rgba(36,26,51,.76)':(color||'rgba(15,15,15,.92)');
  const value=match[1],r=parseInt(value.slice(0,2),16),g=parseInt(value.slice(2,4),16),b=parseInt(value.slice(4,6),16);
  return mode==='translucent'?`rgba(${r},${g},${b},.76)`:`rgb(${r},${g},${b})`;
}

export function resolveCanvasStoryFont(preset, profileFont, fonts) {
  const desired=resolveStoryFont(preset,profileFont);
  if(preset&&preset!=='profile')return desired;
  return fonts&&!fonts.check(`500 14px "${desired.replace(/"/g,'')}"`)?'Arial':desired;
}

export function canvasFontSpec(weight, size, family) {
  const families=String(family||'Arial, sans-serif').split(',').map(name=>name.trim().replace(/^["']|["']$/g,'')).filter(Boolean).map(name=>/^[a-z-]+$/i.test(name)?name:'"'+name.replace(/"/g,'')+'"');
  return `${Number(weight)||400} ${Number(size)||16}px ${families.join(', ')||'Arial, sans-serif'}`;
}

export function readableTextColor(background) {
  const match=String(background||'').match(/^#([0-9a-f]{6})$/i);
  if(!match)return '#ffffff';
  const channels=[0,2,4].map(index=>parseInt(match[1].slice(index,index+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  const luminance=.2126*channels[0]+.7152*channels[1]+.0722*channels[2];
  return luminance>.42?'#1d1b18':'#ffffff';
}

function estimateSplitLayerHeight(layer) {
  const fontSize=Math.max(12,Number(layer?.fontSize)||48);
  const text=String(layer?.text||'').trim();
  const width=Math.max(20,Math.min(96,Number(layer?.width)||84))*10.8;
  const lineWidth=Math.max(120,width);
  const words=text.split(/\s+/).filter(Boolean);
  let lines=1,current=0;
  for(const word of words){const wordWidth=(word.length+1)*fontSize*.52;if(current&&current+wordWidth>lineWidth){lines++;current=wordWidth}else current+=wordWidth}
  const padding=layer?.backgroundMode&&layer.backgroundMode!=='none'?Number(layer.boxPadding||12)*2.16:0;
  return Math.min(42,lines*fontSize*1.22/19.2+padding/19.2+1.5);
}

export function positionSplitTextLayers(layers, first, second) {
  if(!first||!second)return null;
  const siblings=(layers||[]).filter(layer=>layer?.id!==first.id);
  const firstHeight=estimateSplitLayerHeight(first),secondHeight=estimateSplitLayerHeight(second);
  const originalY=Math.max(12,Math.min(88,Number(first.y)||50));
  const gap=2;
  let best=null;
  for(let firstY=12;firstY<=88-firstHeight-secondHeight-gap;firstY+=1){
    const secondStart=firstY+firstHeight+gap;
    for(let secondY=Math.ceil(secondStart);secondY<=96-secondHeight;secondY+=1){
      let overlap=0;
      for(const sibling of siblings){
        const y=Number(sibling?.y);if(!Number.isFinite(y))continue;
        const end=y+estimateSplitLayerHeight(sibling);
        overlap+=Math.max(0,Math.min(firstY+firstHeight,end)-Math.max(firstY,y));
        overlap+=Math.max(0,Math.min(secondY+secondHeight,end)-Math.max(secondY,y));
      }
      const movement=Math.abs(firstY-originalY)+Math.abs(secondY-Math.min(88,originalY+14));
      const score=overlap*1000+movement+Math.abs((firstY+secondY)/2-62)*.015;
      if(!best||score<best.score)best={firstY,secondY,score};
    }
  }
  if(!best)return null;
  first.y=best.firstY;second.y=best.secondY;
  return {firstY:best.firstY,secondY:best.secondY};
}

export function suggestTextLayerY(layers) {
  const anchors = (layers || []).map(layer => Number(layer?.y)).filter(value => Number.isFinite(value) && value >= 12 && value <= 88);
  const points = [12, ...anchors.sort((a, b) => a - b), 88];
  let largestGap = -1;
  let position = 50;
  for (let index = 0; index < points.length - 1; index++) {
    const gap = points[index + 1] - points[index];
    if (gap > largestGap) {
      largestGap = gap;
      position = (points[index] + points[index + 1]) / 2;
    }
  }
  return Math.round(position);
}

function contrastRatio(first, second) {
  const luminance=color=>{const match=String(color||'').match(/^#([0-9a-f]{6})$/i);if(!match)return 0;const channels=[0,2,4].map(index=>parseInt(match[1].slice(index,index+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]};
  const values=[luminance(first),luminance(second)];return (Math.max(...values)+.05)/(Math.min(...values)+.05);
}

export function applyStoryFontPreset(stories, preset, { storyIndex = null, layerId = null } = {}) {
  if (!STORY_FONT_PRESETS[preset]) return 0;
  let changed = 0;
  for (const [index, story] of (stories || []).entries()) {
    if (storyIndex !== null && index !== storyIndex) continue;
    for (const layer of story.layers || []) {
      if (layerId && layer.id !== layerId) continue;
      layer.fontPreset = preset;
      changed++;
    }
  }
  return changed;
}

export function applyTextBackground(stories, { mode = 'none', color = '', storyIndex = null, layerId = null } = {}) {
  if (!['none', 'solid', 'translucent', 'adaptive'].includes(mode)) return 0;
  if (color && !/^#[0-9a-f]{6}$/i.test(String(color))) return 0;
  let changed = 0;
  for (const [index, story] of (stories || []).entries()) {
    if (storyIndex !== null && index !== storyIndex) continue;
    for (const layer of story.layers || []) {
      if (layerId && layer.id !== layerId) continue;
      layer.backgroundMode = mode;
      layer.backgroundColor = mode === 'none' ? '' : (color || layer.backgroundColor || '#241a33');
      layer.boxPadding = mode === 'none' ? 0 : Math.max(8, Number(layer.boxPadding) || 12);
      changed++;
    }
  }
  return changed;
}

export function splitTextLayer(layer, createId = () => 'text-extra') {
  const value = String(layer?.text || '');
  if (!layer || value.trim().length < 2) return null;
  const sentences = [...value.matchAll(/[.!?…](?:["'”’)]*)\s+/g)];
  const midpoint = Math.floor(value.length / 2);
  const boundaries = sentences.map(match => match.index + match[0].length).filter(index => index > 0 && index < value.length);
  let cut = boundaries.sort((a, b) => Math.abs(a - midpoint) - Math.abs(b - midpoint))[0];
  if (!cut) {
    const spaces = [...value.matchAll(/\s+/g)].map(match => match.index + Math.floor(match[0].length / 2)).filter(index => index > 0 && index < value.length);
    cut = spaces.sort((a, b) => Math.abs(a - midpoint) - Math.abs(b - midpoint))[0];
  }
  if (!cut) return null;
  const firstText = value.slice(0, cut).trimEnd();
  const secondText = value.slice(cut).trimStart();
  if (!firstText || !secondText) return null;
  layer.text = firstText;
  const second = structuredClone(layer);
  second.id = String(createId());
  second.text = secondText;
  second.x = 50;
  second.y = Math.min(88, Math.max(Number(layer.y) + 18, 58));
  second.highlights = [];
  return second;
}

export function createOverlayImage(asset, createId = () => 'overlay-image') {
  if (!asset?.id) return null;
  return { id: String(createId()), assetId: String(asset.id), name: String(asset.name || 'Imagem'), x: 50, y: 50, width: 34, borderRadius: 3, borderColor: '#ffffff', borderWidth: 0, shadow: true };
}

export function createDesignState(copy, sessionId) {
  const frozenCopy = normalizeStoryNarrativeCopy(copy || {});
  return {
    schemaVersion: DESIGN_VERSION,
    status: 'briefing',
    contentSessionId: String(sessionId || ''),
    frozenCopy,
    copyVersionId: String(frozenCopy.versionId || frozenCopy.copyVersionId || frozenCopy.updatedAt || ''),
    originalCopyHash: JSON.stringify(frozenCopy),
    selectedReferenceId: '',
    selectedPhotoDescription: '',
    preferences: '',
    stories: [],
    activeStory: 0,
    activeLayer: 'text',
    undoStack: [],
    redoStack: [],
    versions: [],
    direction: null,
    usage: [],
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function selectDesignGenerationId(design, { force = false, retry = false, createId = () => '' } = {}) {
  if (retry && design?.generationId) {
    design.generationPending = true;
    return design.generationId;
  }
  if (force || !design?.generationId || !design.generationPending) {
    design.generationId = createId();
    design.generationPending = true;
  }
  return design?.generationId || '';
}

export function applyDesignPatch(state, patch) {
  const storyIndex = Number(patch?.storyIndex);
  const story = state?.stories?.[storyIndex];
  if (!story) return false;
  const layer = story.layers?.find(item => item.id === patch.layerId);
  if (!layer) return false;
  const allowed = new Set(['x', 'y', 'width', 'fontSize', 'color', 'align', 'weight', 'highlight', 'fontPreset', 'backgroundMode', 'backgroundColor', 'boxPadding']);
  for (const [key, value] of Object.entries(patch.changes || {})) {
    if (!allowed.has(key)) continue;
    if (key === 'x' || key === 'y') layer[key] = clamp(value, 5, 95, layer[key]);
    else if (key === 'width') layer[key] = clamp(value, 30, 92, layer[key]);
    else if (key === 'fontSize') layer[key] = clamp(value, 24, 112, layer[key]);
    else if (key === 'color' && /^#[0-9a-f]{6}$/i.test(String(value))) layer.color = String(value);
    else if (key === 'align' && ['left', 'center', 'right'].includes(value)) layer.align = value;
    else if (key === 'weight' && [400, 500, 600, 700, 800].includes(Number(value))) layer.weight = Number(value);
    else if (key === 'highlight' && String(value).trim() && String(layer.text||'').toLowerCase().includes(String(value).trim().toLowerCase())) { const text=String(value).trim(),color=String(patch.highlightColor||layer.color); layer.highlights=[...(layer.highlights||[]).filter(item=>String(item.text||'').toLowerCase()!==text.toLowerCase()),{text,color,weight:700}]; }
    else if (key === 'fontPreset' && STORY_FONT_PRESETS[value]) layer.fontPreset = value;
    else if (key === 'backgroundMode' && ['none', 'solid', 'translucent', 'adaptive'].includes(value)) layer.backgroundMode = value;
    else if (key === 'backgroundColor' && /^#[0-9a-f]{6}$/i.test(String(value))) layer.backgroundColor = String(value);
    else if (key === 'boxPadding') layer.boxPadding = clamp(value, 0, 20, layer.boxPadding || 0);
  }
  const storyChanges = patch.storyChanges || {};
  for (const [key, value] of Object.entries(storyChanges)) {
    if (key === 'overlay') story.overlay = clamp(value, 0, .75, story.overlay || 0);
    else if (key === 'background' && /^#[0-9a-f]{6}$/i.test(String(value))) story.background = String(value);
    else if (key === 'photoAssetId' && (!patch.allowedPhotoIds || patch.allowedPhotoIds.includes(String(value)))) story.photoAssetId = String(value);
    else if (key === 'photoX') story.photoX = clamp(value, 0, 100, story.photoX ?? 50);
    else if (key === 'photoY') story.photoY = clamp(value, 0, 100, story.photoY ?? 50);
    else if (key === 'photoScale') story.photoScale = clamp(value, 1, 2.5, story.photoScale || 1);
  }
  return true;
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  Object.values(value).forEach(deepFreeze);
  return value;
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Math.max(min, Math.min(max, Number.isFinite(number) ? number : fallback));
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function esc(value) {
  const node = document.createElement('span');
  node.textContent = String(value ?? '');
  return node.innerHTML;
}

function textOf(story) {
  return String(story?.text ?? story?.copy ?? '');
}

function makeLayer(id, text, layout, defaults) {
  const width = clamp(layout?.[id + 'Width'], 35, 92, defaults.width);
  const safeX = clamp(layout?.[id + 'X'], width / 2 + 4, 96 - width / 2, defaults.x);
  return {
    id, text: String(text || ''),
    x: safeX,
    y: clamp(layout?.[id + 'Y'], 8, 90, defaults.y),
    width,
    fontSize: clamp((layout?.[id + 'Size'] || defaults.fontSize) * 6, 28, 112, defaults.fontSize),
    color: defaults.color, align: ['left', 'center', 'right'].includes(layout?.align) ? layout.align : defaults.align,
    weight: id === 'headline' ? 700 : 500, fontPreset: 'profile',
    backgroundMode: defaults.backgroundMode || 'none', backgroundColor: defaults.backgroundColor || '', boxPadding: clamp(defaults.boxPadding,0,20,0)
  };
}

export function layoutStories(copy, direction, brand, allowedPhotoIds = null, referenceDescription = '') {
  const layouts = Array.isArray(direction?.layouts) ? direction.layouts : [];
  const assignments = new Map((direction?.photoAssignments || []).map(x => [Number(x.storyIndex), String(x.assetId || '')]));
  const primary = brand?.primary || brand?.colors?.primary || '#d6c29b';
  const textColor = brand?.text || brand?.colors?.text || '#f6f3ee';
  const secondary = brand?.secondary || brand?.colors?.secondary || '#292724';
  const reference = typeof referenceDescription === 'string' ? { description: referenceDescription } : (referenceDescription || {});
  const referenceStyle = resolveReferenceStoryStyle({ reference, direction, userPreference: reference.userPreference || '' });
  const referenceText = normalize([reference.description, reference.layoutAnalysis?.summary, reference.layoutAnalysis?.hierarchy].filter(Boolean).join(' '));
  const topPointTitle = /titulo.{0,50}(topo|superior|parte superior)|chamada curta na regiao superior/.test(referenceText);
  const whiteMessageBand = /faixa branca|faixa clara|banda branca/.test(referenceText);
  return (copy?.stories || []).map((source, index) => {
    const rawLayout = layouts[index] || {};
  const resolvedFontPreset = referenceStyle.fontPreset !== 'profile' ? referenceStyle.fontPreset : 'profile';
    const resolvedBackgroundMode = referenceStyle.backgroundMode || rawLayout.backgroundMode || 'none';
    const layout = whiteMessageBand ? {
      ...rawLayout,
      textX: 50,
      textY: rawLayout.textY ?? 40,
      textWidth: Math.min(88, Number(rawLayout.textWidth) || 88),
      headlineX: 50,
      headlineY: 16,
      headlineWidth: 84,
      headlineSize: 9,
      align: 'center',
      backgroundMode: 'solid',
      boxPadding: 14
    } : rawLayout;
    const visualHeadline = String(source.headline || (topPointTitle ? source.point : '') || '');
    return {
      id: String(source.id || 'story-' + (index + 1)),
      order: index + 1,
      point: String(source.point || ''),
      originalHeadline: String(source.headline || ''),
      originalText: textOf(source),
      interaction: String(source.interaction || ''),
      visualHeadline,
      visualText: textOf(source),
      background: brand?.secondary || brand?.colors?.secondary || '#292724',
      photoAssetId: (!allowedPhotoIds || allowedPhotoIds.has(assignments.get(index))) ? assignments.get(index) || '' : '',
      photoScale: 1,
      photoX: 50,
      photoY: 50,
      overlay: 0.32,
      overlays: [],
      layers: [
        {...makeLayer('headline', visualHeadline, layout, {x: 50, y: 16, width: 84, fontSize: 66, color: textColor || primary, align: 'center',backgroundMode:'none',boxPadding:0}),fontPreset:resolvedFontPreset},
        {...makeLayer('text', textOf(source), layout, {x: 50, y: 40, width: 88, fontSize: 54, color: whiteMessageBand ? secondary : textColor, align: 'center',backgroundMode:whiteMessageBand ? 'solid' : resolvedBackgroundMode,backgroundColor:whiteMessageBand ? textColor : (referenceStyle.backgroundMode ? secondary : ''),boxPadding:whiteMessageBand ? 14 : (layout.boxPadding|| (resolvedBackgroundMode==='adaptive'?8:0))}),fontPreset:resolvedFontPreset}
      ].filter((layer, layerIndex) => layer.text || layerIndex === 1),
      format: '1080x1920'
    };
  });
}

export function rankDesignPhotos(items, stories, preferences = '', limit = 24) {
  const words = value => new Set(normalize(value).split(/[^a-z0-9]+/).filter(word => word.length > 2));
  const wanted = words([preferences, ...(stories || []).map(story => [story.point, story.headline, story.text, story.visual].join(' '))].join(' '));
  return (items || []).map((item, index) => {
    const terms = words([item.name, item.photoDescription, item.photoCategory, ...(item.photoTags || [])].join(' '));
    let score = 0; for (const term of terms) if (wanted.has(term)) score += term.length > 6 ? 2 : 1;
    if (preferences && normalize(preferences).includes(normalize(item.name))) score += 100;
    return {item,index,score};
  }).sort((a,b) => b.score-a.score || a.index-b.index).slice(0,Math.max(0,limit)).map(entry=>entry.item);
}

export function completedRetryReply(messages,message){
  let userIndex=-1;
  for(let i=messages.length-1;i>=0;i--){if(messages[i].role==='user'&&messages[i].content===message){userIndex=i;break;}}
  return userIndex<0?null:messages.slice(userIndex+1).find(item=>item.role==='assistant')||null;
}

export function createZip(files) {
  const encoder = new TextEncoder();
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  const crc32 = bytes => { let crc = -1; for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ -1) >>> 0; };
  const chunks = [], central = []; let offset = 0;
  const put16 = (view, at, value) => view.setUint16(at, value, true);
  const put32 = (view, at, value) => view.setUint32(at, value, true);
  for (const file of files) {
    const name = encoder.encode(file.name), body = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes), crc = crc32(body);
    const local = new Uint8Array(30 + name.length + body.length), lv = new DataView(local.buffer);
    put32(lv, 0, 0x04034b50); put16(lv, 4, 20); put16(lv, 6, 0x0800); put16(lv, 8, 0); put32(lv, 14, crc); put32(lv, 18, body.length); put32(lv, 22, body.length); put16(lv, 26, name.length); local.set(name, 30); local.set(body, 30 + name.length); chunks.push(local);
    const record = new Uint8Array(46 + name.length), cv = new DataView(record.buffer);
    put32(cv, 0, 0x02014b50); put16(cv, 4, 20); put16(cv, 6, 20); put16(cv, 8, 0x0800); put16(cv, 10, 0); put32(cv, 16, crc); put32(cv, 20, body.length); put32(cv, 24, body.length); put16(cv, 28, name.length); put32(cv, 42, offset); record.set(name, 46); central.push(record); offset += local.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  put32(ev, 0, 0x06054b50); put16(ev, 8, files.length); put16(ev, 10, files.length); put32(ev, 12, centralSize); put32(ev, 16, offset);
  return new Blob([...chunks, ...central, end], {type: 'application/zip'});
}

export function mountStoriesDesign({api, app, save}) {
  if(!document.querySelector('[data-devil-stories-design-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href='./stories-design.css?v=20261130-design-fidelity-v6';link.dataset.devilStoriesDesignCss='true';document.head.append(link);}
  let currentSessionId = '';
  const state = () => app();
  const client = () => api.activeClient();
  let persistQueue = Promise.resolve();
  const persist = session => {
    if(!session?.design||!session?.id||!session?.profileId)return Promise.resolve(false);
    const profileId=String(session.profileId),sessionId=String(session.id);
    const attachAndSave=()=>{
      const root=state();
      root.storySessions=root.storySessions||{};
      root.storySessions[profileId]=root.storySessions[profileId]||{};
      root.storySessions[profileId][sessionId]=session;
      save();
    };
    session.design.updatedAt=new Date().toISOString();
    session.updatedAt=session.design.updatedAt;
    attachAndSave();
    const task=persistQueue.catch(()=>{}).then(async()=>{
      if(typeof api.syncNow!=='function')return true;
      attachAndSave();
      const expected=String(session.design.updatedAt||'');
      await api.syncNow();
      let saved=state()?.storySessions?.[profileId]?.[sessionId];
      if(String(saved?.design?.updatedAt||'')!==expected){
        attachAndSave();
        await api.syncNow();
        saved=state()?.storySessions?.[profileId]?.[sessionId];
      }
      if(String(saved?.design?.updatedAt||'')!==expected)throw Error('design_persistence_not_confirmed');
      return true;
    });
    persistQueue=task;
    task.catch(error=>{
      const code=String(error?.code||error?.message||'design_persistence_failed').slice(0,100);
      console.error('DEVIL Stories design persistence failed',{profileId,contentSessionId:sessionId,errorCode:code});
      const card=[...document.querySelectorAll('[data-design-editor]')].find(item=>item.dataset.designEditor===sessionId);
      showStatus(card,'Não consegui confirmar o salvamento. Mantenha esta conversa aberta e tente novamente.');
    });
    return task;
  };
  const postDesignPatchViaIframe = async (endpoint, payload, timeoutMs=25000) => {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',signal:controller.signal,body:JSON.stringify(payload)});
      let data;try{data=await response.json()}catch{throw Object.assign(Error('A resposta do ajuste visual veio em formato inválido.'),{status:response.status,errorCode:'invalid_design_response',errorStage:'response_parse'})}
      if(!response.ok)throw Object.assign(Error('O serviço de ajuste visual respondeu com erro HTTP '+response.status+'.'),{status:response.status,errorCode:String(data.error_code||'design_request_failed'),errorStage:String(data.error_stage||'response_received'),technicalError:String(data.error_detail||'').slice(0,240)});
      if(!data||String(data.requestId||'')!==String(payload.requestId||''))throw Object.assign(Error('A resposta do ajuste visual não corresponde à solicitação aberta.'),{status:response.status,errorCode:'design_request_id_mismatch',errorStage:'response_validation'});
      return data;
    }catch(error){
      if(error.name==='AbortError')throw Object.assign(Error('O serviço de ajuste visual excedeu o tempo limite.'),{status:0,errorCode:'design_request_timeout',errorStage:'response_timeout'});
      throw error;
    }finally{clearTimeout(timer)}
  };
  const refs = session => (state().designReferences || []).filter(item => item.clientId === session.profileId && item.format === 'stories' && item.active !== false);
  const photos = session => { const owner=client(); if(String(owner?.id||'')!==String(session?.profileId||''))return []; return (owner?.assets || []).filter(item => item.mimeType?.startsWith('image/') && item.id && String(item.clientId || session.profileId) === session.profileId); };
  const editorAssets = session => [...photos(session), ...(session?.design?.uploadedAssets || []).filter(item => item.clientId === session.profileId && item.mimeType?.startsWith('image/'))];
  const selectedRef = session => refs(session).find(item => item.id === session.design?.selectedReferenceId);
  const referenceAnalysisTasks = new Map();
  const ensureFrozenCopy = session => {if(!session?.design?.frozenCopy)return false;const current=JSON.stringify(session.design.frozenCopy);if(session.design.originalCopyHash&&current!==session.design.originalCopyHash)throw Error('A copy aprovada foi alterada fora da camada visual.');deepFreeze(session.design.frozenCopy);return true;};

  function photoPicker(session, selectedId, onPick, label='Escolher uma foto', openKey='photoPickerOpen') {
    const details=document.createElement('details');details.className='devil-design-photo-picker';
    if(session.design[openKey])details.open=true;
    const summary=document.createElement('summary');summary.textContent=label;details.append(summary);
    const grid=document.createElement('div');grid.className='devil-design-photo-grid';
    const activeStory=session.design.stories?.[session.design.activeStory]||{};
    const assets=rankDesignPhotos(editorAssets(session),[{point:activeStory.point,headline:activeStory.visualHeadline,text:(activeStory.layers||[]).map(layer=>layer.text).join(' ')}],session.design.preferences,48);
    if(!assets.length){const empty=document.createElement('p');empty.className='micro';empty.textContent='Ainda não há imagens disponíveis neste perfil.';grid.append(empty);}
    for(const asset of assets){
      const button=document.createElement('button');button.type='button';button.className='devil-design-photo-option'+(asset.id===selectedId?' is-selected':'');button.setAttribute('aria-label','Selecionar '+String(asset.name||'imagem'));
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.className='devil-design-photo-thumb';
      const name=document.createElement('span');name.className='devil-design-photo-name';name.textContent=String(asset.name||'Imagem');
      const description=document.createElement('small');description.textContent=String(asset.photoDescription||asset.photoCategory||asset.mimeType||'Imagem do perfil').slice(0,90);
      button.append(img,name,description);button.onclick=()=>onPick(asset);
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});grid.append(button);
    }
    details.append(grid);return details;
  }

  function makeTextLayer(text, id, brand, y=70) {
    return {id:String(id),text:String(text||''),x:50,y:clamp(y,8,90,70),width:84,fontSize:48,color:brand?.text||brand?.colors?.text||'#fff8f1',align:'center',weight:500,fontPreset:'profile',backgroundMode:'none',backgroundColor:'',boxPadding:0,highlights:[]};
  }

  async function uploadDesignImage(session,file){
    const owner=client();if(!owner||String(owner.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file?.type))throw Error('Escolha uma imagem PNG, JPG, WEBP ou GIF.');
    if(file.size>12*1024*1024)throw Error('A imagem precisa ter até 12 MB.');
    const id=api.uid();await api.putFile(id,file,file.name);
    session.design.uploadedAssets=Array.isArray(session.design.uploadedAssets)?session.design.uploadedAssets:[];
    session.design.uploadedAssets.push({id,clientId:String(session.profileId),name:String(file.name||'Imagem'),mimeType:file.type,createdAt:new Date().toISOString()});
    persist(session);await api.syncNow?.();return session.design.uploadedAssets.at(-1);
  }

  async function attachAttachments(session,attachments=[]){
    const c=client();if(!c||String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde ao da sessão.');
    const saved=[];
    for(const item of attachments){if(!item?.dataUrl||!/^data:image\/(png|jpeg|webp);base64,/.test(item.dataUrl))continue;let hash=2166136261;for(let i=0;i<item.dataUrl.length;i++)hash=Math.imul(hash^item.dataUrl.charCodeAt(i),16777619);const uploadKey=(hash>>>0).toString(36),name=String(item.name||'foto-do-story.jpg');let asset=(c.assets||[]).find(entry=>entry.designUploadKey===uploadKey);
      if(!asset){const blob=await(await fetch(item.dataUrl)).blob(),id=api.uid();await api.putFile(id,blob,name);asset={id,clientId:String(c.id),name,mimeType:blob.type||'image/jpeg',photoDescription:'',photoTags:[],photoCategory:'',designUploadKey:uploadKey,createdAt:new Date().toISOString()};c.assets=c.assets||[];c.assets.push(asset);save();await api.syncNow();}
      saved.push(asset);if(!asset.designPhotoIndexAttemptedAt){asset.designPhotoIndexAttemptedAt=new Date().toISOString();save();try{const blob=await(await fetch(item.dataUrl)).blob(),file=new File([blob],name,{type:blob.type||'image/jpeg'});await api.indexProfilePhotos?.([{asset,file}]);}catch(error){asset.designPhotoIndexError='A foto foi salva; a descrição visual pode ser preenchida no Cadastro.';console.warn('DEVIL Stories photo indexing failed',{profileId:c.id,assetId:asset.id,error:String(error.message||'photo_index_failed').slice(0,120)});}save();await api.syncNow().catch(()=>{});}
    }
    return saved;
  }

  async function analyzeReference(reference) {
    if (!reference || reference.format !== 'stories') throw Error('Stories reference required.');
    if (reference.layoutAnalysis?.version >= 1) return reference.layoutAnalysis;
    if (referenceAnalysisTasks.has(reference.id)) return referenceAnalysisTasks.get(reference.id);
    const task=(async()=>{
      const owner=client(); if(String(owner?.id||'')!==String(reference.clientId||''))throw Error('Profile mismatch.');
      reference.analysisStatus='analyzing';save();
      try {
        const url=await api.getFileUrl(reference.assetId),blob=await(await fetch(url)).blob(),data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
        reference.analysisRequestId=reference.analysisRequestId||api.uid();const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'analyzeDesign',requestId:reference.analysisRequestId,profileId:String(reference.clientId||''),referenceId:String(reference.id||''),idToken:await api.user.getIdToken(),imageDataUrl:data,context:{analysisType:'design inspiration only',format:'stories',referenceName:reference.customName||reference.name,objective:'Describe composition, photo placement and crop, typography hierarchy, spacing, alignment, color relationships, safe areas and reusable layout logic. Do not copy wording, logo, photos or protected identity.'}})});
        const out=await response.json();if(!response.ok||!out.ok||!out.review)throw Object.assign(Error(out.error||'Reference analysis failed.'),{status:response.status,errorCode:out.error_code||'design_reference_analysis_failed'});
        const review=out.review;reference.layoutAnalysis={version:1,summary:String(review.summary||''),legibility:String(review.legibility||''),hierarchy:String(review.hierarchy||''),contrast:String(review.contrast||''),objectiveFit:String(review.objectiveFit||''),actions:Array.isArray(review.actions)?review.actions.map(String):[],analyzedAt:new Date().toISOString()};reference.analysisRequestId='';
        reference.description=[reference.layoutAnalysis.summary,reference.layoutAnalysis.legibility,reference.layoutAnalysis.hierarchy,reference.layoutAnalysis.contrast,...reference.layoutAnalysis.actions].filter(Boolean).join(' ');reference.analysisStatus='ready';if(out.usage)reference.analysisUsage={model:out.model||'',inputTokens:Number(out.usage.input_tokens||0),outputTokens:Number(out.usage.output_tokens||0),totalTokens:Number(out.usage.total_tokens||0)};save();await api.syncNow();return reference.layoutAnalysis;
      } catch(error) {reference.analysisStatus='error';reference.analysisError=String(error.message||'Visual analysis failed').slice(0,180);save();throw error;}
    })().finally(()=>referenceAnalysisTasks.delete(reference.id));referenceAnalysisTasks.set(reference.id,task);return task;
  }

  function record(session, label) {
    const design = session.design;
    design.undoStack = Array.isArray(design.undoStack) ? design.undoStack : [];
    design.redoStack = [];
    design.undoStack.push({label, stories: structuredClone(design.stories), direction: structuredClone(design.direction)});
    if (design.undoStack.length > 60) design.undoStack.shift();
    design.versions = Array.isArray(design.versions) ? design.versions : [];
    design.versions.push({id: api.uid(), label, at: new Date().toISOString(), stories: structuredClone(design.stories),direction:structuredClone(design.direction)});
    if (design.versions.length > 60) design.versions.shift();
    persist(session);
  }

  function restore(session, from, to) {
    const source = from.pop(); if (!source) return false;
    to.push({label: source.label, stories: structuredClone(session.design.stories), direction: structuredClone(session.design.direction)});
    session.design.stories = structuredClone(source.stories); session.design.direction = structuredClone(source.direction);
    persist(session); renderEditor(session); return true;
  }

  function referenceTiles(session, host) {
    const items = refs(session);
    host.className = 'devil-design-gallery';
    if (!items.length) {
      host.innerHTML = '<p class="devil-design-empty">Ainda não há referências visuais de Stories cadastradas para este perfil. Você pode seguir com a direção visual da marca.</p>';
      return;
    }
    const track = document.createElement('div'); track.className = 'devil-design-gallery-track';
    for (const [index, item] of items.entries()) {
      if (!item.styleNumber) item.styleNumber = index + 1;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'devil-design-style' + (item.id === session.design.selectedReferenceId ? ' is-selected' : ''); card.dataset.designStyle = item.id;
      const thumb = document.createElement('img'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.className = 'devil-design-style-thumb';
      const title = document.createElement('span'); title.textContent = 'Estilo ' + String(item.styleNumber).padStart(2, '0') + (item.customName ? ' — ' + item.customName : (item.name ? ' — ' + item.name : ''));
      card.append(thumb, title); card.onclick = async () => { const active=state().storySessions?.[session.profileId]?.[session.id]||session; active.design.selectedReferenceId=item.id; persist(active); renderBrief(active,host.closest('.stories-design-brief')); try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection sync failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});} const latest=state().storySessions?.[session.profileId]?.[session.id]||active;if(latest.design.selectedReferenceId!==item.id){latest.design.selectedReferenceId=item.id;persist(latest);try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection reconcile failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});}}renderBrief(latest,host.closest('.stories-design-brief')); };
      track.append(card); api.getFileUrl(item.assetId).then(url => { if (url && thumb.isConnected) thumb.src = url; }).catch(() => {});
    }
    host.replaceChildren(track);
    const action = document.createElement('div'); action.className = 'devil-design-gallery-actions';
    const selected = document.createElement('span'); selected.className = 'micro'; selected.textContent = session.design.selectedReferenceId ? 'Estilo escolhido. Você pode complementar no campo de mensagem.' : 'Escolha um estilo ou deixe a Devil selecionar.';
    action.append(selected); host.append(action);
  }

  function renderBrief(session, card) {
    if (!card) return;
    card.replaceChildren(); card.className = 'stories-design-brief';
    const note = document.createElement('p'); note.textContent = 'A copy est\u00e1 congelada e ser\u00e1 aplicada ao design sem reescrita. Escolha uma refer\u00eancia visual abaixo ou deixe a Devil seguir a identidade do seu perfil. Voc\u00ea tamb\u00e9m pode explicar quais fotos e prefer\u00eancias quer usar.';
    const gallery = document.createElement('div'); referenceTiles(session, gallery);
    const questions=document.createElement('p');questions.className='devil-design-briefing-questions';questions.textContent='Me conte de uma vez: quais fotos prefere (ou se posso escolher), o que quer destacar ou evitar e se tem preferência de posição ou composição. Se quiser, escreva “escolhe tudo pra mim”.';
    card.append(note, questions, gallery);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary tiny'; button.textContent = 'Montar meus Stories';
    button.onclick = () => {const input=document.querySelector('#devilConversation');if(!input||typeof window.__devilStoriesSend!=='function')return;input.value='Pode montar meus Stories com as escolhas acima.';input.dispatchEvent(new Event('input',{bubbles:true}));window.__devilStoriesSend();}; card.append(button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent;
  return mode==='translucent'?`rgba(${r},${g},${b},.76)`:`rgb(${r},${g},${b})`;
}

export function resolveCanvasStoryFont(preset, profileFont, fonts) {
  const desired=resolveStoryFont(preset,profileFont);
  if(preset&&preset!=='profile')return desired;
  return fonts&&!fonts.check(`500 14px "${desired.replace(/"/g,'')}"`)?'Arial':desired;
}

export function canvasFontSpec(weight, size, family) {
  const families=String(family||'Arial, sans-serif').split(',').map(name=>name.trim().replace(/^["']|["']$/g,'')).filter(Boolean).map(name=>/^[a-z-]+$/i.test(name)?name:'"'+name.replace(/"/g,'')+'"');
  return `${Number(weight)||400} ${Number(size)||16}px ${families.join(', ')||'Arial, sans-serif'}`;
}

export function readableTextColor(background) {
  const match=String(background||'').match(/^#([0-9a-f]{6})$/i);
  if(!match)return '#ffffff';
  const channels=[0,2,4].map(index=>parseInt(match[1].slice(index,index+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  const luminance=.2126*channels[0]+.7152*channels[1]+.0722*channels[2];
  return luminance>.42?'#1d1b18':'#ffffff';
}

function estimateSplitLayerHeight(layer) {
  const fontSize=Math.max(12,Number(layer?.fontSize)||48);
  const text=String(layer?.text||'').trim();
  const width=Math.max(20,Math.min(96,Number(layer?.width)||84))*10.8;
  const lineWidth=Math.max(120,width);
  const words=text.split(/\s+/).filter(Boolean);
  let lines=1,current=0;
  for(const word of words){const wordWidth=(word.length+1)*fontSize*.52;if(current&&current+wordWidth>lineWidth){lines++;current=wordWidth}else current+=wordWidth}
  const padding=layer?.backgroundMode&&layer.backgroundMode!=='none'?Number(layer.boxPadding||12)*2.16:0;
  return Math.min(42,lines*fontSize*1.22/19.2+padding/19.2+1.5);
}

export function positionSplitTextLayers(layers, first, second) {
  if(!first||!second)return null;
  const siblings=(layers||[]).filter(layer=>layer?.id!==first.id);
  const firstHeight=estimateSplitLayerHeight(first),secondHeight=estimateSplitLayerHeight(second);
  const originalY=Math.max(12,Math.min(88,Number(first.y)||50));
  const gap=2;
  let best=null;
  for(let firstY=12;firstY<=88-firstHeight-secondHeight-gap;firstY+=1){
    const secondStart=firstY+firstHeight+gap;
    for(let secondY=Math.ceil(secondStart);secondY<=96-secondHeight;secondY+=1){
      let overlap=0;
      for(const sibling of siblings){
        const y=Number(sibling?.y);if(!Number.isFinite(y))continue;
        const end=y+estimateSplitLayerHeight(sibling);
        overlap+=Math.max(0,Math.min(firstY+firstHeight,end)-Math.max(firstY,y));
        overlap+=Math.max(0,Math.min(secondY+secondHeight,end)-Math.max(secondY,y));
      }
      const movement=Math.abs(firstY-originalY)+Math.abs(secondY-Math.min(88,originalY+14));
      const score=overlap*1000+movement+Math.abs((firstY+secondY)/2-62)*.015;
      if(!best||score<best.score)best={firstY,secondY,score};
    }
  }
  if(!best)return null;
  first.y=best.firstY;second.y=best.secondY;
  return {firstY:best.firstY,secondY:best.secondY};
}

export function suggestTextLayerY(layers) {
  const anchors = (layers || []).map(layer => Number(layer?.y)).filter(value => Number.isFinite(value) && value >= 12 && value <= 88);
  const points = [12, ...anchors.sort((a, b) => a - b), 88];
  let largestGap = -1;
  let position = 50;
  for (let index = 0; index < points.length - 1; index++) {
    const gap = points[index + 1] - points[index];
    if (gap > largestGap) {
      largestGap = gap;
      position = (points[index] + points[index + 1]) / 2;
    }
  }
  return Math.round(position);
}

function contrastRatio(first, second) {
  const luminance=color=>{const match=String(color||'').match(/^#([0-9a-f]{6})$/i);if(!match)return 0;const channels=[0,2,4].map(index=>parseInt(match[1].slice(index,index+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]};
  const values=[luminance(first),luminance(second)];return (Math.max(...values)+.05)/(Math.min(...values)+.05);
}

export function applyStoryFontPreset(stories, preset, { storyIndex = null, layerId = null } = {}) {
  if (!STORY_FONT_PRESETS[preset]) return 0;
  let changed = 0;
  for (const [index, story] of (stories || []).entries()) {
    if (storyIndex !== null && index !== storyIndex) continue;
    for (const layer of story.layers || []) {
      if (layerId && layer.id !== layerId) continue;
      layer.fontPreset = preset;
      changed++;
    }
  }
  return changed;
}

export function applyTextBackground(stories, { mode = 'none', color = '', storyIndex = null, layerId = null } = {}) {
  if (!['none', 'solid', 'translucent', 'adaptive'].includes(mode)) return 0;
  if (color && !/^#[0-9a-f]{6}$/i.test(String(color))) return 0;
  let changed = 0;
  for (const [index, story] of (stories || []).entries()) {
    if (storyIndex !== null && index !== storyIndex) continue;
    for (const layer of story.layers || []) {
      if (layerId && layer.id !== layerId) continue;
      layer.backgroundMode = mode;
      layer.backgroundColor = mode === 'none' ? '' : (color || layer.backgroundColor || '#241a33');
      layer.boxPadding = mode === 'none' ? 0 : Math.max(8, Number(layer.boxPadding) || 12);
      changed++;
    }
  }
  return changed;
}

export function splitTextLayer(layer, createId = () => 'text-extra') {
  const value = String(layer?.text || '');
  if (!layer || value.trim().length < 2) return null;
  const sentences = [...value.matchAll(/[.!?…](?:["'”’)]*)\s+/g)];
  const midpoint = Math.floor(value.length / 2);
  const boundaries = sentences.map(match => match.index + match[0].length).filter(index => index > 0 && index < value.length);
  let cut = boundaries.sort((a, b) => Math.abs(a - midpoint) - Math.abs(b - midpoint))[0];
  if (!cut) {
    const spaces = [...value.matchAll(/\s+/g)].map(match => match.index + Math.floor(match[0].length / 2)).filter(index => index > 0 && index < value.length);
    cut = spaces.sort((a, b) => Math.abs(a - midpoint) - Math.abs(b - midpoint))[0];
  }
  if (!cut) return null;
  const firstText = value.slice(0, cut).trimEnd();
  const secondText = value.slice(cut).trimStart();
  if (!firstText || !secondText) return null;
  layer.text = firstText;
  const second = structuredClone(layer);
  second.id = String(createId());
  second.text = secondText;
  second.x = 50;
  second.y = Math.min(88, Math.max(Number(layer.y) + 18, 58));
  second.highlights = [];
  return second;
}

export function createOverlayImage(asset, createId = () => 'overlay-image') {
  if (!asset?.id) return null;
  return { id: String(createId()), assetId: String(asset.id), name: String(asset.name || 'Imagem'), x: 50, y: 50, width: 34, borderRadius: 3, borderColor: '#ffffff', borderWidth: 0, shadow: true };
}

export function createDesignState(copy, sessionId) {
  const frozenCopy = normalizeStoryNarrativeCopy(copy || {});
  return {
    schemaVersion: DESIGN_VERSION,
    status: 'briefing',
    contentSessionId: String(sessionId || ''),
    frozenCopy,
    copyVersionId: String(frozenCopy.versionId || frozenCopy.copyVersionId || frozenCopy.updatedAt || ''),
    originalCopyHash: JSON.stringify(frozenCopy),
    selectedReferenceId: '',
    selectedPhotoDescription: '',
    preferences: '',
    stories: [],
    activeStory: 0,
    activeLayer: 'text',
    undoStack: [],
    redoStack: [],
    versions: [],
    direction: null,
    usage: [],
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function selectDesignGenerationId(design, { force = false, retry = false, createId = () => '' } = {}) {
  if (retry && design?.generationId) {
    design.generationPending = true;
    return design.generationId;
  }
  if (force || !design?.generationId || !design.generationPending) {
    design.generationId = createId();
    design.generationPending = true;
  }
  return design?.generationId || '';
}

export function applyDesignPatch(state, patch) {
  const storyIndex = Number(patch?.storyIndex);
  const story = state?.stories?.[storyIndex];
  if (!story) return false;
  const layer = story.layers?.find(item => item.id === patch.layerId);
  if (!layer) return false;
  const allowed = new Set(['x', 'y', 'width', 'fontSize', 'color', 'align', 'weight', 'highlight', 'fontPreset', 'backgroundMode', 'backgroundColor', 'boxPadding']);
  for (const [key, value] of Object.entries(patch.changes || {})) {
    if (!allowed.has(key)) continue;
    if (key === 'x' || key === 'y') layer[key] = clamp(value, 5, 95, layer[key]);
    else if (key === 'width') layer[key] = clamp(value, 30, 92, layer[key]);
    else if (key === 'fontSize') layer[key] = clamp(value, 24, 112, layer[key]);
    else if (key === 'color' && /^#[0-9a-f]{6}$/i.test(String(value))) layer.color = String(value);
    else if (key === 'align' && ['left', 'center', 'right'].includes(value)) layer.align = value;
    else if (key === 'weight' && [400, 500, 600, 700, 800].includes(Number(value))) layer.weight = Number(value);
    else if (key === 'highlight' && String(value).trim() && String(layer.text||'').toLowerCase().includes(String(value).trim().toLowerCase())) { const text=String(value).trim(),color=String(patch.highlightColor||layer.color); layer.highlights=[...(layer.highlights||[]).filter(item=>String(item.text||'').toLowerCase()!==text.toLowerCase()),{text,color,weight:700}]; }
    else if (key === 'fontPreset' && STORY_FONT_PRESETS[value]) layer.fontPreset = value;
    else if (key === 'backgroundMode' && ['none', 'solid', 'translucent', 'adaptive'].includes(value)) layer.backgroundMode = value;
    else if (key === 'backgroundColor' && /^#[0-9a-f]{6}$/i.test(String(value))) layer.backgroundColor = String(value);
    else if (key === 'boxPadding') layer.boxPadding = clamp(value, 0, 20, layer.boxPadding || 0);
  }
  const storyChanges = patch.storyChanges || {};
  for (const [key, value] of Object.entries(storyChanges)) {
    if (key === 'overlay') story.overlay = clamp(value, 0, .75, story.overlay || 0);
    else if (key === 'background' && /^#[0-9a-f]{6}$/i.test(String(value))) story.background = String(value);
    else if (key === 'photoAssetId' && (!patch.allowedPhotoIds || patch.allowedPhotoIds.includes(String(value)))) story.photoAssetId = String(value);
    else if (key === 'photoX') story.photoX = clamp(value, 0, 100, story.photoX ?? 50);
    else if (key === 'photoY') story.photoY = clamp(value, 0, 100, story.photoY ?? 50);
    else if (key === 'photoScale') story.photoScale = clamp(value, 1, 2.5, story.photoScale || 1);
  }
  return true;
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  Object.values(value).forEach(deepFreeze);
  return value;
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Math.max(min, Math.min(max, Number.isFinite(number) ? number : fallback));
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function esc(value) {
  const node = document.createElement('span');
  node.textContent = String(value ?? '');
  return node.innerHTML;
}

function textOf(story) {
  return String(story?.text ?? story?.copy ?? '');
}

function makeLayer(id, text, layout, defaults) {
  const width = clamp(layout?.[id + 'Width'], 35, 92, defaults.width);
  const safeX = clamp(layout?.[id + 'X'], width / 2 + 4, 96 - width / 2, defaults.x);
  return {
    id, text: String(text || ''),
    x: safeX,
    y: clamp(layout?.[id + 'Y'], 8, 90, defaults.y),
    width,
    fontSize: clamp((layout?.[id + 'Size'] || defaults.fontSize) * 6, 28, 112, defaults.fontSize),
    color: defaults.color, align: ['left', 'center', 'right'].includes(layout?.align) ? layout.align : defaults.align,
    weight: id === 'headline' ? 700 : 500, fontPreset: 'profile',
    backgroundMode: defaults.backgroundMode || 'none', backgroundColor: defaults.backgroundColor || '', boxPadding: clamp(defaults.boxPadding,0,20,0)
  };
}

export function layoutStories(copy, direction, brand, allowedPhotoIds = null, referenceDescription = '') {
  const layouts = Array.isArray(direction?.layouts) ? direction.layouts : [];
  const assignments = new Map((direction?.photoAssignments || []).map(x => [Number(x.storyIndex), String(x.assetId || '')]));
  const primary = brand?.primary || brand?.colors?.primary || '#d6c29b';
  const textColor = brand?.text || brand?.colors?.text || '#f6f3ee';
  const secondary = brand?.secondary || brand?.colors?.secondary || '#292724';
  const reference = typeof referenceDescription === 'string' ? { description: referenceDescription } : (referenceDescription || {});
  const referenceStyle = resolveReferenceStoryStyle({ reference, direction, userPreference: reference.userPreference || '' });
  const referenceText = normalize([reference.description, reference.layoutAnalysis?.summary, reference.layoutAnalysis?.hierarchy].filter(Boolean).join(' '));
  const topPointTitle = /titulo.{0,50}(topo|superior|parte superior)|chamada curta na regiao superior/.test(referenceText);
  const whiteMessageBand = /faixa branca|faixa clara|banda branca/.test(referenceText);
  return (copy?.stories || []).map((source, index) => {
    const rawLayout = layouts[index] || {};
  const resolvedFontPreset = referenceStyle.fontPreset !== 'profile' ? referenceStyle.fontPreset : 'profile';
    const resolvedBackgroundMode = referenceStyle.backgroundMode || rawLayout.backgroundMode || 'none';
    const layout = whiteMessageBand ? {
      ...rawLayout,
      textX: 50,
      textY: rawLayout.textY ?? 40,
      textWidth: Math.min(88, Number(rawLayout.textWidth) || 88),
      headlineX: 50,
      headlineY: 16,
      headlineWidth: 84,
      headlineSize: 9,
      align: 'center',
      backgroundMode: 'solid',
      boxPadding: 14
    } : rawLayout;
    const visualHeadline = String(source.headline || (topPointTitle ? source.point : '') || '');
    return {
      id: String(source.id || 'story-' + (index + 1)),
      order: index + 1,
      point: String(source.point || ''),
      originalHeadline: String(source.headline || ''),
      originalText: textOf(source),
      interaction: String(source.interaction || ''),
      visualHeadline,
      visualText: textOf(source),
      background: brand?.secondary || brand?.colors?.secondary || '#292724',
      photoAssetId: (!allowedPhotoIds || allowedPhotoIds.has(assignments.get(index))) ? assignments.get(index) || '' : '',
      photoScale: 1,
      photoX: 50,
      photoY: 50,
      overlay: 0.32,
      overlays: [],
      layers: [
        {...makeLayer('headline', visualHeadline, layout, {x: 50, y: 16, width: 84, fontSize: 66, color: textColor || primary, align: 'center',backgroundMode:'none',boxPadding:0}),fontPreset:resolvedFontPreset},
        {...makeLayer('text', textOf(source), layout, {x: 50, y: 40, width: 88, fontSize: 54, color: whiteMessageBand ? secondary : textColor, align: 'center',backgroundMode:whiteMessageBand ? 'solid' : resolvedBackgroundMode,backgroundColor:whiteMessageBand ? textColor : (referenceStyle.backgroundMode ? secondary : ''),boxPadding:whiteMessageBand ? 14 : (layout.boxPadding|| (resolvedBackgroundMode==='adaptive'?8:0))}),fontPreset:resolvedFontPreset}
      ].filter((layer, layerIndex) => layer.text || layerIndex === 1),
      format: '1080x1920'
    };
  });
}

export function rankDesignPhotos(items, stories, preferences = '', limit = 24) {
  const words = value => new Set(normalize(value).split(/[^a-z0-9]+/).filter(word => word.length > 2));
  const wanted = words([preferences, ...(stories || []).map(story => [story.point, story.headline, story.text, story.visual].join(' '))].join(' '));
  return (items || []).map((item, index) => {
    const terms = words([item.name, item.photoDescription, item.photoCategory, ...(item.photoTags || [])].join(' '));
    let score = 0; for (const term of terms) if (wanted.has(term)) score += term.length > 6 ? 2 : 1;
    if (preferences && normalize(preferences).includes(normalize(item.name))) score += 100;
    return {item,index,score};
  }).sort((a,b) => b.score-a.score || a.index-b.index).slice(0,Math.max(0,limit)).map(entry=>entry.item);
}

export function completedRetryReply(messages,message){
  let userIndex=-1;
  for(let i=messages.length-1;i>=0;i--){if(messages[i].role==='user'&&messages[i].content===message){userIndex=i;break;}}
  return userIndex<0?null:messages.slice(userIndex+1).find(item=>item.role==='assistant')||null;
}

export function createZip(files) {
  const encoder = new TextEncoder();
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  const crc32 = bytes => { let crc = -1; for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ -1) >>> 0; };
  const chunks = [], central = []; let offset = 0;
  const put16 = (view, at, value) => view.setUint16(at, value, true);
  const put32 = (view, at, value) => view.setUint32(at, value, true);
  for (const file of files) {
    const name = encoder.encode(file.name), body = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes), crc = crc32(body);
    const local = new Uint8Array(30 + name.length + body.length), lv = new DataView(local.buffer);
    put32(lv, 0, 0x04034b50); put16(lv, 4, 20); put16(lv, 6, 0x0800); put16(lv, 8, 0); put32(lv, 14, crc); put32(lv, 18, body.length); put32(lv, 22, body.length); put16(lv, 26, name.length); local.set(name, 30); local.set(body, 30 + name.length); chunks.push(local);
    const record = new Uint8Array(46 + name.length), cv = new DataView(record.buffer);
    put32(cv, 0, 0x02014b50); put16(cv, 4, 20); put16(cv, 6, 20); put16(cv, 8, 0x0800); put16(cv, 10, 0); put32(cv, 16, crc); put32(cv, 20, body.length); put32(cv, 24, body.length); put16(cv, 28, name.length); put32(cv, 42, offset); record.set(name, 46); central.push(record); offset += local.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  put32(ev, 0, 0x06054b50); put16(ev, 8, files.length); put16(ev, 10, files.length); put32(ev, 12, centralSize); put32(ev, 16, offset);
  return new Blob([...chunks, ...central, end], {type: 'application/zip'});
}

export function mountStoriesDesign({api, app, save}) {
  if(!document.querySelector('[data-devil-stories-design-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href='./stories-design.css?v=20261130-design-fidelity-v6';link.dataset.devilStoriesDesignCss='true';document.head.append(link);}
  let currentSessionId = '';
  const state = () => app();
  const client = () => api.activeClient();
  let persistQueue = Promise.resolve();
  const persist = session => {
    if(!session?.design||!session?.id||!session?.profileId)return Promise.resolve(false);
    const profileId=String(session.profileId),sessionId=String(session.id);
    const attachAndSave=()=>{
      const root=state();
      root.storySessions=root.storySessions||{};
      root.storySessions[profileId]=root.storySessions[profileId]||{};
      root.storySessions[profileId][sessionId]=session;
      save();
    };
    session.design.updatedAt=new Date().toISOString();
    session.updatedAt=session.design.updatedAt;
    attachAndSave();
    const task=persistQueue.catch(()=>{}).then(async()=>{
      if(typeof api.syncNow!=='function')return true;
      attachAndSave();
      const expected=String(session.design.updatedAt||'');
      await api.syncNow();
      let saved=state()?.storySessions?.[profileId]?.[sessionId];
      if(String(saved?.design?.updatedAt||'')!==expected){
        attachAndSave();
        await api.syncNow();
        saved=state()?.storySessions?.[profileId]?.[sessionId];
      }
      if(String(saved?.design?.updatedAt||'')!==expected)throw Error('design_persistence_not_confirmed');
      return true;
    });
    persistQueue=task;
    task.catch(error=>{
      const code=String(error?.code||error?.message||'design_persistence_failed').slice(0,100);
      console.error('DEVIL Stories design persistence failed',{profileId,contentSessionId:sessionId,errorCode:code});
      const card=[...document.querySelectorAll('[data-design-editor]')].find(item=>item.dataset.designEditor===sessionId);
      showStatus(card,'Não consegui confirmar o salvamento. Mantenha esta conversa aberta e tente novamente.');
    });
    return task;
  };
  const postDesignPatchViaIframe = async (endpoint, payload, timeoutMs=25000) => {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',signal:controller.signal,body:JSON.stringify(payload)});
      let data;try{data=await response.json()}catch{throw Object.assign(Error('A resposta do ajuste visual veio em formato inválido.'),{status:response.status,errorCode:'invalid_design_response',errorStage:'response_parse'})}
      if(!response.ok)throw Object.assign(Error('O serviço de ajuste visual respondeu com erro HTTP '+response.status+'.'),{status:response.status,errorCode:String(data.error_code||'design_request_failed'),errorStage:String(data.error_stage||'response_received'),technicalError:String(data.error_detail||'').slice(0,240)});
      if(!data||String(data.requestId||'')!==String(payload.requestId||''))throw Object.assign(Error('A resposta do ajuste visual não corresponde à solicitação aberta.'),{status:response.status,errorCode:'design_request_id_mismatch',errorStage:'response_validation'});
      return data;
    }catch(error){
      if(error.name==='AbortError')throw Object.assign(Error('O serviço de ajuste visual excedeu o tempo limite.'),{status:0,errorCode:'design_request_timeout',errorStage:'response_timeout'});
      throw error;
    }finally{clearTimeout(timer)}
  };
  const refs = session => (state().designReferences || []).filter(item => item.clientId === session.profileId && item.format === 'stories' && item.active !== false);
  const photos = session => { const owner=client(); if(String(owner?.id||'')!==String(session?.profileId||''))return []; return (owner?.assets || []).filter(item => item.mimeType?.startsWith('image/') && item.id && String(item.clientId || session.profileId) === session.profileId); };
  const editorAssets = session => [...photos(session), ...(session?.design?.uploadedAssets || []).filter(item => item.clientId === session.profileId && item.mimeType?.startsWith('image/'))];
  const selectedRef = session => refs(session).find(item => item.id === session.design?.selectedReferenceId);
  const referenceAnalysisTasks = new Map();
  const ensureFrozenCopy = session => {if(!session?.design?.frozenCopy)return false;const current=JSON.stringify(session.design.frozenCopy);if(session.design.originalCopyHash&&current!==session.design.originalCopyHash)throw Error('A copy aprovada foi alterada fora da camada visual.');deepFreeze(session.design.frozenCopy);return true;};

  function photoPicker(session, selectedId, onPick, label='Escolher uma foto', openKey='photoPickerOpen') {
    const details=document.createElement('details');details.className='devil-design-photo-picker';
    if(session.design[openKey])details.open=true;
    const summary=document.createElement('summary');summary.textContent=label;details.append(summary);
    const grid=document.createElement('div');grid.className='devil-design-photo-grid';
    const activeStory=session.design.stories?.[session.design.activeStory]||{};
    const assets=rankDesignPhotos(editorAssets(session),[{point:activeStory.point,headline:activeStory.visualHeadline,text:(activeStory.layers||[]).map(layer=>layer.text).join(' ')}],session.design.preferences,48);
    if(!assets.length){const empty=document.createElement('p');empty.className='micro';empty.textContent='Ainda não há imagens disponíveis neste perfil.';grid.append(empty);}
    for(const asset of assets){
      const button=document.createElement('button');button.type='button';button.className='devil-design-photo-option'+(asset.id===selectedId?' is-selected':'');button.setAttribute('aria-label','Selecionar '+String(asset.name||'imagem'));
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.className='devil-design-photo-thumb';
      const name=document.createElement('span');name.className='devil-design-photo-name';name.textContent=String(asset.name||'Imagem');
      const description=document.createElement('small');description.textContent=String(asset.photoDescription||asset.photoCategory||asset.mimeType||'Imagem do perfil').slice(0,90);
      button.append(img,name,description);button.onclick=()=>onPick(asset);
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});grid.append(button);
    }
    details.append(grid);return details;
  }

  function makeTextLayer(text, id, brand, y=70) {
    return {id:String(id),text:String(text||''),x:50,y:clamp(y,8,90,70),width:84,fontSize:48,color:brand?.text||brand?.colors?.text||'#fff8f1',align:'center',weight:500,fontPreset:'profile',backgroundMode:'none',backgroundColor:'',boxPadding:0,highlights:[]};
  }

  async function uploadDesignImage(session,file){
    const owner=client();if(!owner||String(owner.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file?.type))throw Error('Escolha uma imagem PNG, JPG, WEBP ou GIF.');
    if(file.size>12*1024*1024)throw Error('A imagem precisa ter até 12 MB.');
    const id=api.uid();await api.putFile(id,file,file.name);
    session.design.uploadedAssets=Array.isArray(session.design.uploadedAssets)?session.design.uploadedAssets:[];
    session.design.uploadedAssets.push({id,clientId:String(session.profileId),name:String(file.name||'Imagem'),mimeType:file.type,createdAt:new Date().toISOString()});
    persist(session);await api.syncNow?.();return session.design.uploadedAssets.at(-1);
  }

  async function attachAttachments(session,attachments=[]){
    const c=client();if(!c||String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde ao da sessão.');
    const saved=[];
    for(const item of attachments){if(!item?.dataUrl||!/^data:image\/(png|jpeg|webp);base64,/.test(item.dataUrl))continue;let hash=2166136261;for(let i=0;i<item.dataUrl.length;i++)hash=Math.imul(hash^item.dataUrl.charCodeAt(i),16777619);const uploadKey=(hash>>>0).toString(36),name=String(item.name||'foto-do-story.jpg');let asset=(c.assets||[]).find(entry=>entry.designUploadKey===uploadKey);
      if(!asset){const blob=await(await fetch(item.dataUrl)).blob(),id=api.uid();await api.putFile(id,blob,name);asset={id,clientId:String(c.id),name,mimeType:blob.type||'image/jpeg',photoDescription:'',photoTags:[],photoCategory:'',designUploadKey:uploadKey,createdAt:new Date().toISOString()};c.assets=c.assets||[];c.assets.push(asset);save();await api.syncNow();}
      saved.push(asset);if(!asset.designPhotoIndexAttemptedAt){asset.designPhotoIndexAttemptedAt=new Date().toISOString();save();try{const blob=await(await fetch(item.dataUrl)).blob(),file=new File([blob],name,{type:blob.type||'image/jpeg'});await api.indexProfilePhotos?.([{asset,file}]);}catch(error){asset.designPhotoIndexError='A foto foi salva; a descrição visual pode ser preenchida no Cadastro.';console.warn('DEVIL Stories photo indexing failed',{profileId:c.id,assetId:asset.id,error:String(error.message||'photo_index_failed').slice(0,120)});}save();await api.syncNow().catch(()=>{});}
    }
    return saved;
  }

  async function analyzeReference(reference) {
    if (!reference || reference.format !== 'stories') throw Error('Stories reference required.');
    if (reference.layoutAnalysis?.version >= 1) return reference.layoutAnalysis;
    if (referenceAnalysisTasks.has(reference.id)) return referenceAnalysisTasks.get(reference.id);
    const task=(async()=>{
      const owner=client(); if(String(owner?.id||'')!==String(reference.clientId||''))throw Error('Profile mismatch.');
      reference.analysisStatus='analyzing';save();
      try {
        const url=await api.getFileUrl(reference.assetId),blob=await(await fetch(url)).blob(),data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
        reference.analysisRequestId=reference.analysisRequestId||api.uid();const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'analyzeDesign',requestId:reference.analysisRequestId,profileId:String(reference.clientId||''),referenceId:String(reference.id||''),idToken:await api.user.getIdToken(),imageDataUrl:data,context:{analysisType:'design inspiration only',format:'stories',referenceName:reference.customName||reference.name,objective:'Describe composition, photo placement and crop, typography hierarchy, spacing, alignment, color relationships, safe areas and reusable layout logic. Do not copy wording, logo, photos or protected identity.'}})});
        const out=await response.json();if(!response.ok||!out.ok||!out.review)throw Object.assign(Error(out.error||'Reference analysis failed.'),{status:response.status,errorCode:out.error_code||'design_reference_analysis_failed'});
        const review=out.review;reference.layoutAnalysis={version:1,summary:String(review.summary||''),legibility:String(review.legibility||''),hierarchy:String(review.hierarchy||''),contrast:String(review.contrast||''),objectiveFit:String(review.objectiveFit||''),actions:Array.isArray(review.actions)?review.actions.map(String):[],analyzedAt:new Date().toISOString()};reference.analysisRequestId='';
        reference.description=[reference.layoutAnalysis.summary,reference.layoutAnalysis.legibility,reference.layoutAnalysis.hierarchy,reference.layoutAnalysis.contrast,...reference.layoutAnalysis.actions].filter(Boolean).join(' ');reference.analysisStatus='ready';if(out.usage)reference.analysisUsage={model:out.model||'',inputTokens:Number(out.usage.input_tokens||0),outputTokens:Number(out.usage.output_tokens||0),totalTokens:Number(out.usage.total_tokens||0)};save();await api.syncNow();return reference.layoutAnalysis;
      } catch(error) {reference.analysisStatus='error';reference.analysisError=String(error.message||'Visual analysis failed').slice(0,180);save();throw error;}
    })().finally(()=>referenceAnalysisTasks.delete(reference.id));referenceAnalysisTasks.set(reference.id,task);return task;
  }

  function record(session, label) {
    const design = session.design;
    design.undoStack = Array.isArray(design.undoStack) ? design.undoStack : [];
    design.redoStack = [];
    design.undoStack.push({label, stories: structuredClone(design.stories), direction: structuredClone(design.direction)});
    if (design.undoStack.length > 60) design.undoStack.shift();
    design.versions = Array.isArray(design.versions) ? design.versions : [];
    design.versions.push({id: api.uid(), label, at: new Date().toISOString(), stories: structuredClone(design.stories),direction:structuredClone(design.direction)});
    if (design.versions.length > 60) design.versions.shift();
    persist(session);
  }

  function restore(session, from, to) {
    const source = from.pop(); if (!source) return false;
    to.push({label: source.label, stories: structuredClone(session.design.stories), direction: structuredClone(session.design.direction)});
    session.design.stories = structuredClone(source.stories); session.design.direction = structuredClone(source.direction);
    persist(session); renderEditor(session); return true;
  }

  function referenceTiles(session, host) {
    const items = refs(session);
    host.className = 'devil-design-gallery';
    if (!items.length) {
      host.innerHTML = '<p class="devil-design-empty">Ainda não há referências visuais de Stories cadastradas para este perfil. Você pode seguir com a direção visual da marca.</p>';
      return;
    }
    const track = document.createElement('div'); track.className = 'devil-design-gallery-track';
    for (const [index, item] of items.entries()) {
      if (!item.styleNumber) item.styleNumber = index + 1;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'devil-design-style' + (item.id === session.design.selectedReferenceId ? ' is-selected' : ''); card.dataset.designStyle = item.id;
      const thumb = document.createElement('img'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.className = 'devil-design-style-thumb';
      const title = document.createElement('span'); title.textContent = 'Estilo ' + String(item.styleNumber).padStart(2, '0') + (item.customName ? ' — ' + item.customName : (item.name ? ' — ' + item.name : ''));
      card.append(thumb, title); card.onclick = async () => { const active=state().storySessions?.[session.profileId]?.[session.id]||session; active.design.selectedReferenceId=item.id; persist(active); renderBrief(active,host.closest('.stories-design-brief')); try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection sync failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});} const latest=state().storySessions?.[session.profileId]?.[session.id]||active;if(latest.design.selectedReferenceId!==item.id){latest.design.selectedReferenceId=item.id;persist(latest);try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection reconcile failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});}}renderBrief(latest,host.closest('.stories-design-brief')); };
      track.append(card); api.getFileUrl(item.assetId).then(url => { if (url && thumb.isConnected) thumb.src = url; }).catch(() => {});
    }
    host.replaceChildren(track);
    const action = document.createElement('div'); action.className = 'devil-design-gallery-actions';
    const selected = document.createElement('span'); selected.className = 'micro'; selected.textContent = session.design.selectedReferenceId ? 'Estilo escolhido. Você pode complementar no campo de mensagem.' : 'Escolha um estilo ou deixe a Devil selecionar.';
    action.append(selected); host.append(action);
  }

  function renderBrief(session, card) {
    if (!card) return;
    card.replaceChildren(); card.className = 'stories-design-brief';
    const note = document.createElement('p'); note.textContent = 'A copy est\u00e1 congelada e ser\u00e1 aplicada ao design sem reescrita. Escolha uma refer\u00eancia visual abaixo ou deixe a Devil seguir a identidade do seu perfil. Voc\u00ea tamb\u00e9m pode explicar quais fotos e prefer\u00eancias quer usar.';
    const gallery = document.createElement('div'); referenceTiles(session, gallery);
    const questions=document.createElement('p');questions.className='devil-design-briefing-questions';questions.textContent='Me conte de uma vez: quais fotos prefere (ou se posso escolher), o que quer destacar ou evitar e se tem preferência de posição ou composição. Se quiser, escreva “escolhe tudo pra mim”.';
    card.append(note, questions, gallery);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary tiny'; button.textContent = 'Montar meus Stories';
    button.onclick = () => {const input=document.querySelector('#devilConversation');if(!input||typeof window.__devilStoriesSend!=='function')return;input.value='Pode montar meus Stories com as escolhas acima.';input.dispatchEvent(new Event('input',{bubbles:true}));window.__devilStoriesSend();}; card.append(button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchanlue.length);
    cut = spaces.sort((a, b) => Math.abs(a - midpoint) - Math.abs(b - midpoint))[0];
  }
  if (!cut) return null;
  const firstText = value.slice(0, cut).trimEnd();
  const secondText = value.slice(cut).trimStart();
  if (!firstText || !secondText) return null;
  layer.text = firstText;
  const second = structuredClone(layer);
  second.id = String(createId());
  second.text = secondText;
  second.x = 50;
  second.y = Math.min(88, Math.max(Number(layer.y) + 18, 58));
  second.highlights = [];
  return second;
}

export function createOverlayImage(asset, createId = () => 'overlay-image') {
  if (!asset?.id) return null;
  return { id: String(createId()), assetId: String(asset.id), name: String(asset.name || 'Imagem'), x: 50, y: 50, width: 34, borderRadius: 3, borderColor: '#ffffff', borderWidth: 0, shadow: true };
}

export function createDesignState(copy, sessionId) {
  const frozenCopy = normalizeStoryNarrativeCopy(copy || {});
  return {
    schemaVersion: DESIGN_VERSION,
    status: 'briefing',
    contentSessionId: String(sessionId || ''),
    frozenCopy,
    copyVersionId: String(frozenCopy.versionId || frozenCopy.copyVersionId || frozenCopy.updatedAt || ''),
    originalCopyHash: JSON.stringify(frozenCopy),
    selectedReferenceId: '',
    selectedPhotoDescription: '',
    preferences: '',
    stories: [],
    activeStory: 0,
    activeLayer: 'text',
    undoStack: [],
    redoStack: [],
    versions: [],
    direction: null,
    usage: [],
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function selectDesignGenerationId(design, { force = false, retry = false, createId = () => '' } = {}) {
  if (retry && design?.generationId) {
    design.generationPending = true;
    return design.generationId;
  }
  if (force || !design?.generationId || !design.generationPending) {
    design.generationId = createId();
    design.generationPending = true;
  }
  return design?.generationId || '';
}

export function applyDesignPatch(state, patch) {
  const storyIndex = Number(patch?.storyIndex);
  const story = state?.stories?.[storyIndex];
  if (!story) return false;
  const layer = story.layers?.find(item => item.id === patch.layerId);
  if (!layer) return false;
  const allowed = new Set(['x', 'y', 'width', 'fontSize', 'color', 'align', 'weight', 'highlight', 'fontPreset', 'backgroundMode', 'backgroundColor', 'boxPadding']);
  for (const [key, value] of Object.entries(patch.changes || {})) {
    if (!allowed.has(key)) continue;
    if (key === 'x' || key === 'y') layer[key] = clamp(value, 5, 95, layer[key]);
    else if (key === 'width') layer[key] = clamp(value, 30, 92, layer[key]);
    else if (key === 'fontSize') layer[key] = clamp(value, 24, 112, layer[key]);
    else if (key === 'color' && /^#[0-9a-f]{6}$/i.test(String(value))) layer.color = String(value);
    else if (key === 'align' && ['left', 'center', 'right'].includes(value)) layer.align = value;
    else if (key === 'weight' && [400, 500, 600, 700, 800].includes(Number(value))) layer.weight = Number(value);
    else if (key === 'highlight' && String(value).trim() && String(layer.text||'').toLowerCase().includes(String(value).trim().toLowerCase())) { const text=String(value).trim(),color=String(patch.highlightColor||layer.color); layer.highlights=[...(layer.highlights||[]).filter(item=>String(item.text||'').toLowerCase()!==text.toLowerCase()),{text,color,weight:700}]; }
    else if (key === 'fontPreset' && STORY_FONT_PRESETS[value]) layer.fontPreset = value;
    else if (key === 'backgroundMode' && ['none', 'solid', 'translucent', 'adaptive'].includes(value)) layer.backgroundMode = value;
    else if (key === 'backgroundColor' && /^#[0-9a-f]{6}$/i.test(String(value))) layer.backgroundColor = String(value);
    else if (key === 'boxPadding') layer.boxPadding = clamp(value, 0, 20, layer.boxPadding || 0);
  }
  const storyChanges = patch.storyChanges || {};
  for (const [key, value] of Object.entries(storyChanges)) {
    if (key === 'overlay') story.overlay = clamp(value, 0, .75, story.overlay || 0);
    else if (key === 'background' && /^#[0-9a-f]{6}$/i.test(String(value))) story.background = String(value);
    else if (key === 'photoAssetId' && (!patch.allowedPhotoIds || patch.allowedPhotoIds.includes(String(value)))) story.photoAssetId = String(value);
    else if (key === 'photoX') story.photoX = clamp(value, 0, 100, story.photoX ?? 50);
    else if (key === 'photoY') story.photoY = clamp(value, 0, 100, story.photoY ?? 50);
    else if (key === 'photoScale') story.photoScale = clamp(value, 1, 2.5, story.photoScale || 1);
  }
  return true;
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  Object.values(value).forEach(deepFreeze);
  return value;
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Math.max(min, Math.min(max, Number.isFinite(number) ? number : fallback));
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function esc(value) {
  const node = document.createElement('span');
  node.textContent = String(value ?? '');
  return node.innerHTML;
}

function textOf(story) {
  return String(story?.text ?? story?.copy ?? '');
}

function makeLayer(id, text, layout, defaults) {
  const width = clamp(layout?.[id + 'Width'], 35, 92, defaults.width);
  const safeX = clamp(layout?.[id + 'X'], width / 2 + 4, 96 - width / 2, defaults.x);
  return {
    id, text: String(text || ''),
    x: safeX,
    y: clamp(layout?.[id + 'Y'], 8, 90, defaults.y),
    width,
    fontSize: clamp((layout?.[id + 'Size'] || defaults.fontSize) * 6, 28, 112, defaults.fontSize),
    color: defaults.color, align: ['left', 'center', 'right'].includes(layout?.align) ? layout.align : defaults.align,
    weight: id === 'headline' ? 700 : 500, fontPreset: 'profile',
    backgroundMode: defaults.backgroundMode || 'none', backgroundColor: defaults.backgroundColor || '', boxPadding: clamp(defaults.boxPadding,0,20,0)
  };
}

export function layoutStories(copy, direction, brand, allowedPhotoIds = null, referenceDescription = '') {
  const layouts = Array.isArray(direction?.layouts) ? direction.layouts : [];
  const assignments = new Map((direction?.photoAssignments || []).map(x => [Number(x.storyIndex), String(x.assetId || '')]));
  const primary = brand?.primary || brand?.colors?.primary || '#d6c29b';
  const textColor = brand?.text || brand?.colors?.text || '#f6f3ee';
  const secondary = brand?.secondary || brand?.colors?.secondary || '#292724';
  const reference = typeof referenceDescription === 'string' ? { description: referenceDescription } : (referenceDescription || {});
  const referenceStyle = resolveReferenceStoryStyle({ reference, direction, userPreference: reference.userPreference || '' });
  const referenceText = normalize([reference.description, reference.layoutAnalysis?.summary, reference.layoutAnalysis?.hierarchy].filter(Boolean).join(' '));
  const topPointTitle = /titulo.{0,50}(topo|superior|parte superior)|chamada curta na regiao superior/.test(referenceText);
  const whiteMessageBand = /faixa branca|faixa clara|banda branca/.test(referenceText);
  return (copy?.stories || []).map((source, index) => {
    const rawLayout = layouts[index] || {};
  const resolvedFontPreset = referenceStyle.fontPreset !== 'profile' ? referenceStyle.fontPreset : 'profile';
    const resolvedBackgroundMode = referenceStyle.backgroundMode || rawLayout.backgroundMode || 'none';
    const layout = whiteMessageBand ? {
      ...rawLayout,
      textX: 50,
      textY: rawLayout.textY ?? 40,
      textWidth: Math.min(88, Number(rawLayout.textWidth) || 88),
      headlineX: 50,
      headlineY: 16,
      headlineWidth: 84,
      headlineSize: 9,
      align: 'center',
      backgroundMode: 'solid',
      boxPadding: 14
    } : rawLayout;
    const visualHeadline = String(source.headline || (topPointTitle ? source.point : '') || '');
    return {
      id: String(source.id || 'story-' + (index + 1)),
      order: index + 1,
      point: String(source.point || ''),
      originalHeadline: String(source.headline || ''),
      originalText: textOf(source),
      interaction: String(source.interaction || ''),
      visualHeadline,
      visualText: textOf(source),
      background: brand?.secondary || brand?.colors?.secondary || '#292724',
      photoAssetId: (!allowedPhotoIds || allowedPhotoIds.has(assignments.get(index))) ? assignments.get(index) || '' : '',
      photoScale: 1,
      photoX: 50,
      photoY: 50,
      overlay: 0.32,
      overlays: [],
      layers: [
        {...makeLayer('headline', visualHeadline, layout, {x: 50, y: 16, width: 84, fontSize: 66, color: textColor || primary, align: 'center',backgroundMode:'none',boxPadding:0}),fontPreset:resolvedFontPreset},
        {...makeLayer('text', textOf(source), layout, {x: 50, y: 40, width: 88, fontSize: 54, color: whiteMessageBand ? secondary : textColor, align: 'center',backgroundMode:whiteMessageBand ? 'solid' : resolvedBackgroundMode,backgroundColor:whiteMessageBand ? textColor : (referenceStyle.backgroundMode ? secondary : ''),boxPadding:whiteMessageBand ? 14 : (layout.boxPadding|| (resolvedBackgroundMode==='adaptive'?8:0))}),fontPreset:resolvedFontPreset}
      ].filter((layer, layerIndex) => layer.text || layerIndex === 1),
      format: '1080x1920'
    };
  });
}

export function rankDesignPhotos(items, stories, preferences = '', limit = 24) {
  const words = value => new Set(normalize(value).split(/[^a-z0-9]+/).filter(word => word.length > 2));
  const wanted = words([preferences, ...(stories || []).map(story => [story.point, story.headline, story.text, story.visual].join(' '))].join(' '));
  return (items || []).map((item, index) => {
    const terms = words([item.name, item.photoDescription, item.photoCategory, ...(item.photoTags || [])].join(' '));
    let score = 0; for (const term of terms) if (wanted.has(term)) score += term.length > 6 ? 2 : 1;
    if (preferences && normalize(preferences).includes(normalize(item.name))) score += 100;
    return {item,index,score};
  }).sort((a,b) => b.score-a.score || a.index-b.index).slice(0,Math.max(0,limit)).map(entry=>entry.item);
}

export function completedRetryReply(messages,message){
  let userIndex=-1;
  for(let i=messages.length-1;i>=0;i--){if(messages[i].role==='user'&&messages[i].content===message){userIndex=i;break;}}
  return userIndex<0?null:messages.slice(userIndex+1).find(item=>item.role==='assistant')||null;
}

export function createZip(files) {
  const encoder = new TextEncoder();
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  const crc32 = bytes => { let crc = -1; for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ -1) >>> 0; };
  const chunks = [], central = []; let offset = 0;
  const put16 = (view, at, value) => view.setUint16(at, value, true);
  const put32 = (view, at, value) => view.setUint32(at, value, true);
  for (const file of files) {
    const name = encoder.encode(file.name), body = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes), crc = crc32(body);
    const local = new Uint8Array(30 + name.length + body.length), lv = new DataView(local.buffer);
    put32(lv, 0, 0x04034b50); put16(lv, 4, 20); put16(lv, 6, 0x0800); put16(lv, 8, 0); put32(lv, 14, crc); put32(lv, 18, body.length); put32(lv, 22, body.length); put16(lv, 26, name.length); local.set(name, 30); local.set(body, 30 + name.length); chunks.push(local);
    const record = new Uint8Array(46 + name.length), cv = new DataView(record.buffer);
    put32(cv, 0, 0x02014b50); put16(cv, 4, 20); put16(cv, 6, 20); put16(cv, 8, 0x0800); put16(cv, 10, 0); put32(cv, 16, crc); put32(cv, 20, body.length); put32(cv, 24, body.length); put16(cv, 28, name.length); put32(cv, 42, offset); record.set(name, 46); central.push(record); offset += local.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  put32(ev, 0, 0x06054b50); put16(ev, 8, files.length); put16(ev, 10, files.length); put32(ev, 12, centralSize); put32(ev, 16, offset);
  return new Blob([...chunks, ...central, end], {type: 'application/zip'});
}

export function mountStoriesDesign({api, app, save}) {
  if(!document.querySelector('[data-devil-stories-design-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href='./stories-design.css?v=20261130-design-fidelity-v6';link.dataset.devilStoriesDesignCss='true';document.head.append(link);}
  let currentSessionId = '';
  const state = () => app();
  const client = () => api.activeClient();
  let persistQueue = Promise.resolve();
  const persist = session => {
    if(!session?.design||!session?.id||!session?.profileId)return Promise.resolve(false);
    const profileId=String(session.profileId),sessionId=String(session.id);
    const attachAndSave=()=>{
      const root=state();
      root.storySessions=root.storySessions||{};
      root.storySessions[profileId]=root.storySessions[profileId]||{};
      root.storySessions[profileId][sessionId]=session;
      save();
    };
    session.design.updatedAt=new Date().toISOString();
    session.updatedAt=session.design.updatedAt;
    attachAndSave();
    const task=persistQueue.catch(()=>{}).then(async()=>{
      if(typeof api.syncNow!=='function')return true;
      attachAndSave();
      const expected=String(session.design.updatedAt||'');
      await api.syncNow();
      let saved=state()?.storySessions?.[profileId]?.[sessionId];
      if(String(saved?.design?.updatedAt||'')!==expected){
        attachAndSave();
        await api.syncNow();
        saved=state()?.storySessions?.[profileId]?.[sessionId];
      }
      if(String(saved?.design?.updatedAt||'')!==expected)throw Error('design_persistence_not_confirmed');
      return true;
    });
    persistQueue=task;
    task.catch(error=>{
      const code=String(error?.code||error?.message||'design_persistence_failed').slice(0,100);
      console.error('DEVIL Stories design persistence failed',{profileId,contentSessionId:sessionId,errorCode:code});
      const card=[...document.querySelectorAll('[data-design-editor]')].find(item=>item.dataset.designEditor===sessionId);
      showStatus(card,'Não consegui confirmar o salvamento. Mantenha esta conversa aberta e tente novamente.');
    });
    return task;
  };
  const postDesignPatchViaIframe = async (endpoint, payload, timeoutMs=25000) => {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',signal:controller.signal,body:JSON.stringify(payload)});
      let data;try{data=await response.json()}catch{throw Object.assign(Error('A resposta do ajuste visual veio em formato inválido.'),{status:response.status,errorCode:'invalid_design_response',errorStage:'response_parse'})}
      if(!response.ok)throw Object.assign(Error('O serviço de ajuste visual respondeu com erro HTTP '+response.status+'.'),{status:response.status,errorCode:String(data.error_code||'design_request_failed'),errorStage:String(data.error_stage||'response_received'),technicalError:String(data.error_detail||'').slice(0,240)});
      if(!data||String(data.requestId||'')!==String(payload.requestId||''))throw Object.assign(Error('A resposta do ajuste visual não corresponde à solicitação aberta.'),{status:response.status,errorCode:'design_request_id_mismatch',errorStage:'response_validation'});
      return data;
    }catch(error){
      if(error.name==='AbortError')throw Object.assign(Error('O serviço de ajuste visual excedeu o tempo limite.'),{status:0,errorCode:'design_request_timeout',errorStage:'response_timeout'});
      throw error;
    }finally{clearTimeout(timer)}
  };
  const refs = session => (state().designReferences || []).filter(item => item.clientId === session.profileId && item.format === 'stories' && item.active !== false);
  const photos = session => { const owner=client(); if(String(owner?.id||'')!==String(session?.profileId||''))return []; return (owner?.assets || []).filter(item => item.mimeType?.startsWith('image/') && item.id && String(item.clientId || session.profileId) === session.profileId); };
  const editorAssets = session => [...photos(session), ...(session?.design?.uploadedAssets || []).filter(item => item.clientId === session.profileId && item.mimeType?.startsWith('image/'))];
  const selectedRef = session => refs(session).find(item => item.id === session.design?.selectedReferenceId);
  const referenceAnalysisTasks = new Map();
  const ensureFrozenCopy = session => {if(!session?.design?.frozenCopy)return false;const current=JSON.stringify(session.design.frozenCopy);if(session.design.originalCopyHash&&current!==session.design.originalCopyHash)throw Error('A copy aprovada foi alterada fora da camada visual.');deepFreeze(session.design.frozenCopy);return true;};

  function photoPicker(session, selectedId, onPick, label='Escolher uma foto', openKey='photoPickerOpen') {
    const details=document.createElement('details');details.className='devil-design-photo-picker';
    if(session.design[openKey])details.open=true;
    const summary=document.createElement('summary');summary.textContent=label;details.append(summary);
    const grid=document.createElement('div');grid.className='devil-design-photo-grid';
    const activeStory=session.design.stories?.[session.design.activeStory]||{};
    const assets=rankDesignPhotos(editorAssets(session),[{point:activeStory.point,headline:activeStory.visualHeadline,text:(activeStory.layers||[]).map(layer=>layer.text).join(' ')}],session.design.preferences,48);
    if(!assets.length){const empty=document.createElement('p');empty.className='micro';empty.textContent='Ainda não há imagens disponíveis neste perfil.';grid.append(empty);}
    for(const asset of assets){
      const button=document.createElement('button');button.type='button';button.className='devil-design-photo-option'+(asset.id===selectedId?' is-selected':'');button.setAttribute('aria-label','Selecionar '+String(asset.name||'imagem'));
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.className='devil-design-photo-thumb';
      const name=document.createElement('span');name.className='devil-design-photo-name';name.textContent=String(asset.name||'Imagem');
      const description=document.createElement('small');description.textContent=String(asset.photoDescription||asset.photoCategory||asset.mimeType||'Imagem do perfil').slice(0,90);
      button.append(img,name,description);button.onclick=()=>onPick(asset);
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});grid.append(button);
    }
    details.append(grid);return details;
  }

  function makeTextLayer(text, id, brand, y=70) {
    return {id:String(id),text:String(text||''),x:50,y:clamp(y,8,90,70),width:84,fontSize:48,color:brand?.text||brand?.colors?.text||'#fff8f1',align:'center',weight:500,fontPreset:'profile',backgroundMode:'none',backgroundColor:'',boxPadding:0,highlights:[]};
  }

  async function uploadDesignImage(session,file){
    const owner=client();if(!owner||String(owner.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file?.type))throw Error('Escolha uma imagem PNG, JPG, WEBP ou GIF.');
    if(file.size>12*1024*1024)throw Error('A imagem precisa ter até 12 MB.');
    const id=api.uid();await api.putFile(id,file,file.name);
    session.design.uploadedAssets=Array.isArray(session.design.uploadedAssets)?session.design.uploadedAssets:[];
    session.design.uploadedAssets.push({id,clientId:String(session.profileId),name:String(file.name||'Imagem'),mimeType:file.type,createdAt:new Date().toISOString()});
    persist(session);await api.syncNow?.();return session.design.uploadedAssets.at(-1);
  }

  async function attachAttachments(session,attachments=[]){
    const c=client();if(!c||String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde ao da sessão.');
    const saved=[];
    for(const item of attachments){if(!item?.dataUrl||!/^data:image\/(png|jpeg|webp);base64,/.test(item.dataUrl))continue;let hash=2166136261;for(let i=0;i<item.dataUrl.length;i++)hash=Math.imul(hash^item.dataUrl.charCodeAt(i),16777619);const uploadKey=(hash>>>0).toString(36),name=String(item.name||'foto-do-story.jpg');let asset=(c.assets||[]).find(entry=>entry.designUploadKey===uploadKey);
      if(!asset){const blob=await(await fetch(item.dataUrl)).blob(),id=api.uid();await api.putFile(id,blob,name);asset={id,clientId:String(c.id),name,mimeType:blob.type||'image/jpeg',photoDescription:'',photoTags:[],photoCategory:'',designUploadKey:uploadKey,createdAt:new Date().toISOString()};c.assets=c.assets||[];c.assets.push(asset);save();await api.syncNow();}
      saved.push(asset);if(!asset.designPhotoIndexAttemptedAt){asset.designPhotoIndexAttemptedAt=new Date().toISOString();save();try{const blob=await(await fetch(item.dataUrl)).blob(),file=new File([blob],name,{type:blob.type||'image/jpeg'});await api.indexProfilePhotos?.([{asset,file}]);}catch(error){asset.designPhotoIndexError='A foto foi salva; a descrição visual pode ser preenchida no Cadastro.';console.warn('DEVIL Stories photo indexing failed',{profileId:c.id,assetId:asset.id,error:String(error.message||'photo_index_failed').slice(0,120)});}save();await api.syncNow().catch(()=>{});}
    }
    return saved;
  }

  async function analyzeReference(reference) {
    if (!reference || reference.format !== 'stories') throw Error('Stories reference required.');
    if (reference.layoutAnalysis?.version >= 1) return reference.layoutAnalysis;
    if (referenceAnalysisTasks.has(reference.id)) return referenceAnalysisTasks.get(reference.id);
    const task=(async()=>{
      const owner=client(); if(String(owner?.id||'')!==String(reference.clientId||''))throw Error('Profile mismatch.');
      reference.analysisStatus='analyzing';save();
      try {
        const url=await api.getFileUrl(reference.assetId),blob=await(await fetch(url)).blob(),data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
        reference.analysisRequestId=reference.analysisRequestId||api.uid();const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'analyzeDesign',requestId:reference.analysisRequestId,profileId:String(reference.clientId||''),referenceId:String(reference.id||''),idToken:await api.user.getIdToken(),imageDataUrl:data,context:{analysisType:'design inspiration only',format:'stories',referenceName:reference.customName||reference.name,objective:'Describe composition, photo placement and crop, typography hierarchy, spacing, alignment, color relationships, safe areas and reusable layout logic. Do not copy wording, logo, photos or protected identity.'}})});
        const out=await response.json();if(!response.ok||!out.ok||!out.review)throw Object.assign(Error(out.error||'Reference analysis failed.'),{status:response.status,errorCode:out.error_code||'design_reference_analysis_failed'});
        const review=out.review;reference.layoutAnalysis={version:1,summary:String(review.summary||''),legibility:String(review.legibility||''),hierarchy:String(review.hierarchy||''),contrast:String(review.contrast||''),objectiveFit:String(review.objectiveFit||''),actions:Array.isArray(review.actions)?review.actions.map(String):[],analyzedAt:new Date().toISOString()};reference.analysisRequestId='';
        reference.description=[reference.layoutAnalysis.summary,reference.layoutAnalysis.legibility,reference.layoutAnalysis.hierarchy,reference.layoutAnalysis.contrast,...reference.layoutAnalysis.actions].filter(Boolean).join(' ');reference.analysisStatus='ready';if(out.usage)reference.analysisUsage={model:out.model||'',inputTokens:Number(out.usage.input_tokens||0),outputTokens:Number(out.usage.output_tokens||0),totalTokens:Number(out.usage.total_tokens||0)};save();await api.syncNow();return reference.layoutAnalysis;
      } catch(error) {reference.analysisStatus='error';reference.analysisError=String(error.message||'Visual analysis failed').slice(0,180);save();throw error;}
    })().finally(()=>referenceAnalysisTasks.delete(reference.id));referenceAnalysisTasks.set(reference.id,task);return task;
  }

  function record(session, label) {
    const design = session.design;
    design.undoStack = Array.isArray(design.undoStack) ? design.undoStack : [];
    design.redoStack = [];
    design.undoStack.push({label, stories: structuredClone(design.stories), direction: structuredClone(design.direction)});
    if (design.undoStack.length > 60) design.undoStack.shift();
    design.versions = Array.isArray(design.versions) ? design.versions : [];
    design.versions.push({id: api.uid(), label, at: new Date().toISOString(), stories: structuredClone(design.stories),direction:structuredClone(design.direction)});
    if (design.versions.length > 60) design.versions.shift();
    persist(session);
  }

  function restore(session, from, to) {
    const source = from.pop(); if (!source) return false;
    to.push({label: source.label, stories: structuredClone(session.design.stories), direction: structuredClone(session.design.direction)});
    session.design.stories = structuredClone(source.stories); session.design.direction = structuredClone(source.direction);
    persist(session); renderEditor(session); return true;
  }

  function referenceTiles(session, host) {
    const items = refs(session);
    host.className = 'devil-design-gallery';
    if (!items.length) {
      host.innerHTML = '<p class="devil-design-empty">Ainda não há referências visuais de Stories cadastradas para este perfil. Você pode seguir com a direção visual da marca.</p>';
      return;
    }
    const track = document.createElement('div'); track.className = 'devil-design-gallery-track';
    for (const [index, item] of items.entries()) {
      if (!item.styleNumber) item.styleNumber = index + 1;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'devil-design-style' + (item.id === session.design.selectedReferenceId ? ' is-selected' : ''); card.dataset.designStyle = item.id;
      const thumb = document.createElement('img'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.className = 'devil-design-style-thumb';
      const title = document.createElement('span'); title.textContent = 'Estilo ' + String(item.styleNumber).padStart(2, '0') + (item.customName ? ' — ' + item.customName : (item.name ? ' — ' + item.name : ''));
      card.append(thumb, title); card.onclick = async () => { const active=state().storySessions?.[session.profileId]?.[session.id]||session; active.design.selectedReferenceId=item.id; persist(active); renderBrief(active,host.closest('.stories-design-brief')); try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection sync failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});} const latest=state().storySessions?.[session.profileId]?.[session.id]||active;if(latest.design.selectedReferenceId!==item.id){latest.design.selectedReferenceId=item.id;persist(latest);try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection reconcile failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});}}renderBrief(latest,host.closest('.stories-design-brief')); };
      track.append(card); api.getFileUrl(item.assetId).then(url => { if (url && thumb.isConnected) thumb.src = url; }).catch(() => {});
    }
    host.replaceChildren(track);
    const action = document.createElement('div'); action.className = 'devil-design-gallery-actions';
    const selected = document.createElement('span'); selected.className = 'micro'; selected.textContent = session.design.selectedReferenceId ? 'Estilo escolhido. Você pode complementar no campo de mensagem.' : 'Escolha um estilo ou deixe a Devil selecionar.';
    action.append(selected); host.append(action);
  }

  function renderBrief(session, card) {
    if (!card) return;
    card.replaceChildren(); card.className = 'stories-design-brief';
    const note = document.createElement('p'); note.textContent = 'A copy est\u00e1 congelada e ser\u00e1 aplicada ao design sem reescrita. Escolha uma refer\u00eancia visual abaixo ou deixe a Devil seguir a identidade do seu perfil. Voc\u00ea tamb\u00e9m pode explicar quais fotos e prefer\u00eancias quer usar.';
    const gallery = document.createElement('div'); referenceTiles(session, gallery);
    const questions=document.createElement('p');questions.className='devil-design-briefing-questions';questions.textContent='Me conte de uma vez: quais fotos prefere (ou se posso escolher), o que quer destacar ou evitar e se tem preferência de posição ou composição. Se quiser, escreva “escolhe tudo pra mim”.';
    card.append(note, questions, gallery);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary tiny'; button.textContent = 'Montar meus Stories';
    button.onclick = () => {const input=document.querySelector('#devilConversation');if(!input||typeof window.__devilStoriesSend!=='function')return;input.value='Pode montar meus Stories com as escolhas acima.';input.dispatchEvent(new Event('input',{bubbles:true}));window.__devilStoriesSend();}; card.append(button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhade || 'none', backgroundColor: defaults.backgroundColor || '', boxPadding: clamp(defaults.boxPadding,0,20,0)
  };
}

export function layoutStories(copy, direction, brand, allowedPhotoIds = null, referenceDescription = '') {
  const layouts = Array.isArray(direction?.layouts) ? direction.layouts : [];
  const assignments = new Map((direction?.photoAssignments || []).map(x => [Number(x.storyIndex), String(x.assetId || '')]));
  const primary = brand?.primary || brand?.colors?.primary || '#d6c29b';
  const textColor = brand?.text || brand?.colors?.text || '#f6f3ee';
  const secondary = brand?.secondary || brand?.colors?.secondary || '#292724';
  const reference = typeof referenceDescription === 'string' ? { description: referenceDescription } : (referenceDescription || {});
  const referenceStyle = resolveReferenceStoryStyle({ reference, direction, userPreference: reference.userPreference || '' });
  const referenceText = normalize([reference.description, reference.layoutAnalysis?.summary, reference.layoutAnalysis?.hierarchy].filter(Boolean).join(' '));
  const topPointTitle = /titulo.{0,50}(topo|superior|parte superior)|chamada curta na regiao superior/.test(referenceText);
  const whiteMessageBand = /faixa branca|faixa clara|banda branca/.test(referenceText);
  return (copy?.stories || []).map((source, index) => {
    const rawLayout = layouts[index] || {};
  const resolvedFontPreset = referenceStyle.fontPreset !== 'profile' ? referenceStyle.fontPreset : 'profile';
    const resolvedBackgroundMode = referenceStyle.backgroundMode || rawLayout.backgroundMode || 'none';
    const layout = whiteMessageBand ? {
      ...rawLayout,
      textX: 50,
      textY: rawLayout.textY ?? 40,
      textWidth: Math.min(88, Number(rawLayout.textWidth) || 88),
      headlineX: 50,
      headlineY: 16,
      headlineWidth: 84,
      headlineSize: 9,
      align: 'center',
      backgroundMode: 'solid',
      boxPadding: 14
    } : rawLayout;
    const visualHeadline = String(source.headline || (topPointTitle ? source.point : '') || '');
    return {
      id: String(source.id || 'story-' + (index + 1)),
      order: index + 1,
      point: String(source.point || ''),
      originalHeadline: String(source.headline || ''),
      originalText: textOf(source),
      interaction: String(source.interaction || ''),
      visualHeadline,
      visualText: textOf(source),
      background: brand?.secondary || brand?.colors?.secondary || '#292724',
      photoAssetId: (!allowedPhotoIds || allowedPhotoIds.has(assignments.get(index))) ? assignments.get(index) || '' : '',
      photoScale: 1,
      photoX: 50,
      photoY: 50,
      overlay: 0.32,
      overlays: [],
      layers: [
        {...makeLayer('headline', visualHeadline, layout, {x: 50, y: 16, width: 84, fontSize: 66, color: textColor || primary, align: 'center',backgroundMode:'none',boxPadding:0}),fontPreset:resolvedFontPreset},
        {...makeLayer('text', textOf(source), layout, {x: 50, y: 40, width: 88, fontSize: 54, color: whiteMessageBand ? secondary : textColor, align: 'center',backgroundMode:whiteMessageBand ? 'solid' : resolvedBackgroundMode,backgroundColor:whiteMessageBand ? textColor : (referenceStyle.backgroundMode ? secondary : ''),boxPadding:whiteMessageBand ? 14 : (layout.boxPadding|| (resolvedBackgroundMode==='adaptive'?8:0))}),fontPreset:resolvedFontPreset}
      ].filter((layer, layerIndex) => layer.text || layerIndex === 1),
      format: '1080x1920'
    };
  });
}

export function rankDesignPhotos(items, stories, preferences = '', limit = 24) {
  const words = value => new Set(normalize(value).split(/[^a-z0-9]+/).filter(word => word.length > 2));
  const wanted = words([preferences, ...(stories || []).map(story => [story.point, story.headline, story.text, story.visual].join(' '))].join(' '));
  return (items || []).map((item, index) => {
    const terms = words([item.name, item.photoDescription, item.photoCategory, ...(item.photoTags || [])].join(' '));
    let score = 0; for (const term of terms) if (wanted.has(term)) score += term.length > 6 ? 2 : 1;
    if (preferences && normalize(preferences).includes(normalize(item.name))) score += 100;
    return {item,index,score};
  }).sort((a,b) => b.score-a.score || a.index-b.index).slice(0,Math.max(0,limit)).map(entry=>entry.item);
}

export function completedRetryReply(messages,message){
  let userIndex=-1;
  for(let i=messages.length-1;i>=0;i--){if(messages[i].role==='user'&&messages[i].content===message){userIndex=i;break;}}
  return userIndex<0?null:messages.slice(userIndex+1).find(item=>item.role==='assistant')||null;
}

export function createZip(files) {
  const encoder = new TextEncoder();
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  const crc32 = bytes => { let crc = -1; for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ -1) >>> 0; };
  const chunks = [], central = []; let offset = 0;
  const put16 = (view, at, value) => view.setUint16(at, value, true);
  const put32 = (view, at, value) => view.setUint32(at, value, true);
  for (const file of files) {
    const name = encoder.encode(file.name), body = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes), crc = crc32(body);
    const local = new Uint8Array(30 + name.length + body.length), lv = new DataView(local.buffer);
    put32(lv, 0, 0x04034b50); put16(lv, 4, 20); put16(lv, 6, 0x0800); put16(lv, 8, 0); put32(lv, 14, crc); put32(lv, 18, body.length); put32(lv, 22, body.length); put16(lv, 26, name.length); local.set(name, 30); local.set(body, 30 + name.length); chunks.push(local);
    const record = new Uint8Array(46 + name.length), cv = new DataView(record.buffer);
    put32(cv, 0, 0x02014b50); put16(cv, 4, 20); put16(cv, 6, 20); put16(cv, 8, 0x0800); put16(cv, 10, 0); put32(cv, 16, crc); put32(cv, 20, body.length); put32(cv, 24, body.length); put16(cv, 28, name.length); put32(cv, 42, offset); record.set(name, 46); central.push(record); offset += local.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  put32(ev, 0, 0x06054b50); put16(ev, 8, files.length); put16(ev, 10, files.length); put32(ev, 12, centralSize); put32(ev, 16, offset);
  return new Blob([...chunks, ...central, end], {type: 'application/zip'});
}

export function mountStoriesDesign({api, app, save}) {
  if(!document.querySelector('[data-devil-stories-design-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href='./stories-design.css?v=20261130-design-fidelity-v6';link.dataset.devilStoriesDesignCss='true';document.head.append(link);}
  let currentSessionId = '';
  const state = () => app();
  const client = () => api.activeClient();
  let persistQueue = Promise.resolve();
  const persist = session => {
    if(!session?.design||!session?.id||!session?.profileId)return Promise.resolve(false);
    const profileId=String(session.profileId),sessionId=String(session.id);
    const attachAndSave=()=>{
      const root=state();
      root.storySessions=root.storySessions||{};
      root.storySessions[profileId]=root.storySessions[profileId]||{};
      root.storySessions[profileId][sessionId]=session;
      save();
    };
    session.design.updatedAt=new Date().toISOString();
    session.updatedAt=session.design.updatedAt;
    attachAndSave();
    const task=persistQueue.catch(()=>{}).then(async()=>{
      if(typeof api.syncNow!=='function')return true;
      attachAndSave();
      const expected=String(session.design.updatedAt||'');
      await api.syncNow();
      let saved=state()?.storySessions?.[profileId]?.[sessionId];
      if(String(saved?.design?.updatedAt||'')!==expected){
        attachAndSave();
        await api.syncNow();
        saved=state()?.storySessions?.[profileId]?.[sessionId];
      }
      if(String(saved?.design?.updatedAt||'')!==expected)throw Error('design_persistence_not_confirmed');
      return true;
    });
    persistQueue=task;
    task.catch(error=>{
      const code=String(error?.code||error?.message||'design_persistence_failed').slice(0,100);
      console.error('DEVIL Stories design persistence failed',{profileId,contentSessionId:sessionId,errorCode:code});
      const card=[...document.querySelectorAll('[data-design-editor]')].find(item=>item.dataset.designEditor===sessionId);
      showStatus(card,'Não consegui confirmar o salvamento. Mantenha esta conversa aberta e tente novamente.');
    });
    return task;
  };
  const postDesignPatchViaIframe = async (endpoint, payload, timeoutMs=25000) => {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',signal:controller.signal,body:JSON.stringify(payload)});
      let data;try{data=await response.json()}catch{throw Object.assign(Error('A resposta do ajuste visual veio em formato inválido.'),{status:response.status,errorCode:'invalid_design_response',errorStage:'response_parse'})}
      if(!response.ok)throw Object.assign(Error('O serviço de ajuste visual respondeu com erro HTTP '+response.status+'.'),{status:response.status,errorCode:String(data.error_code||'design_request_failed'),errorStage:String(data.error_stage||'response_received'),technicalError:String(data.error_detail||'').slice(0,240)});
      if(!data||String(data.requestId||'')!==String(payload.requestId||''))throw Object.assign(Error('A resposta do ajuste visual não corresponde à solicitação aberta.'),{status:response.status,errorCode:'design_request_id_mismatch',errorStage:'response_validation'});
      return data;
    }catch(error){
      if(error.name==='AbortError')throw Object.assign(Error('O serviço de ajuste visual excedeu o tempo limite.'),{status:0,errorCode:'design_request_timeout',errorStage:'response_timeout'});
      throw error;
    }finally{clearTimeout(timer)}
  };
  const refs = session => (state().designReferences || []).filter(item => item.clientId === session.profileId && item.format === 'stories' && item.active !== false);
  const photos = session => { const owner=client(); if(String(owner?.id||'')!==String(session?.profileId||''))return []; return (owner?.assets || []).filter(item => item.mimeType?.startsWith('image/') && item.id && String(item.clientId || session.profileId) === session.profileId); };
  const editorAssets = session => [...photos(session), ...(session?.design?.uploadedAssets || []).filter(item => item.clientId === session.profileId && item.mimeType?.startsWith('image/'))];
  const selectedRef = session => refs(session).find(item => item.id === session.design?.selectedReferenceId);
  const referenceAnalysisTasks = new Map();
  const ensureFrozenCopy = session => {if(!session?.design?.frozenCopy)return false;const current=JSON.stringify(session.design.frozenCopy);if(session.design.originalCopyHash&&current!==session.design.originalCopyHash)throw Error('A copy aprovada foi alterada fora da camada visual.');deepFreeze(session.design.frozenCopy);return true;};

  function photoPicker(session, selectedId, onPick, label='Escolher uma foto', openKey='photoPickerOpen') {
    const details=document.createElement('details');details.className='devil-design-photo-picker';
    if(session.design[openKey])details.open=true;
    const summary=document.createElement('summary');summary.textContent=label;details.append(summary);
    const grid=document.createElement('div');grid.className='devil-design-photo-grid';
    const activeStory=session.design.stories?.[session.design.activeStory]||{};
    const assets=rankDesignPhotos(editorAssets(session),[{point:activeStory.point,headline:activeStory.visualHeadline,text:(activeStory.layers||[]).map(layer=>layer.text).join(' ')}],session.design.preferences,48);
    if(!assets.length){const empty=document.createElement('p');empty.className='micro';empty.textContent='Ainda não há imagens disponíveis neste perfil.';grid.append(empty);}
    for(const asset of assets){
      const button=document.createElement('button');button.type='button';button.className='devil-design-photo-option'+(asset.id===selectedId?' is-selected':'');button.setAttribute('aria-label','Selecionar '+String(asset.name||'imagem'));
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.className='devil-design-photo-thumb';
      const name=document.createElement('span');name.className='devil-design-photo-name';name.textContent=String(asset.name||'Imagem');
      const description=document.createElement('small');description.textContent=String(asset.photoDescription||asset.photoCategory||asset.mimeType||'Imagem do perfil').slice(0,90);
      button.append(img,name,description);button.onclick=()=>onPick(asset);
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});grid.append(button);
    }
    details.append(grid);return details;
  }

  function makeTextLayer(text, id, brand, y=70) {
    return {id:String(id),text:String(text||''),x:50,y:clamp(y,8,90,70),width:84,fontSize:48,color:brand?.text||brand?.colors?.text||'#fff8f1',align:'center',weight:500,fontPreset:'profile',backgroundMode:'none',backgroundColor:'',boxPadding:0,highlights:[]};
  }

  async function uploadDesignImage(session,file){
    const owner=client();if(!owner||String(owner.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file?.type))throw Error('Escolha uma imagem PNG, JPG, WEBP ou GIF.');
    if(file.size>12*1024*1024)throw Error('A imagem precisa ter até 12 MB.');
    const id=api.uid();await api.putFile(id,file,file.name);
    session.design.uploadedAssets=Array.isArray(session.design.uploadedAssets)?session.design.uploadedAssets:[];
    session.design.uploadedAssets.push({id,clientId:String(session.profileId),name:String(file.name||'Imagem'),mimeType:file.type,createdAt:new Date().toISOString()});
    persist(session);await api.syncNow?.();return session.design.uploadedAssets.at(-1);
  }

  async function attachAttachments(session,attachments=[]){
    const c=client();if(!c||String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde ao da sessão.');
    const saved=[];
    for(const item of attachments){if(!item?.dataUrl||!/^data:image\/(png|jpeg|webp);base64,/.test(item.dataUrl))continue;let hash=2166136261;for(let i=0;i<item.dataUrl.length;i++)hash=Math.imul(hash^item.dataUrl.charCodeAt(i),16777619);const uploadKey=(hash>>>0).toString(36),name=String(item.name||'foto-do-story.jpg');let asset=(c.assets||[]).find(entry=>entry.designUploadKey===uploadKey);
      if(!asset){const blob=await(await fetch(item.dataUrl)).blob(),id=api.uid();await api.putFile(id,blob,name);asset={id,clientId:String(c.id),name,mimeType:blob.type||'image/jpeg',photoDescription:'',photoTags:[],photoCategory:'',designUploadKey:uploadKey,createdAt:new Date().toISOString()};c.assets=c.assets||[];c.assets.push(asset);save();await api.syncNow();}
      saved.push(asset);if(!asset.designPhotoIndexAttemptedAt){asset.designPhotoIndexAttemptedAt=new Date().toISOString();save();try{const blob=await(await fetch(item.dataUrl)).blob(),file=new File([blob],name,{type:blob.type||'image/jpeg'});await api.indexProfilePhotos?.([{asset,file}]);}catch(error){asset.designPhotoIndexError='A foto foi salva; a descrição visual pode ser preenchida no Cadastro.';console.warn('DEVIL Stories photo indexing failed',{profileId:c.id,assetId:asset.id,error:String(error.message||'photo_index_failed').slice(0,120)});}save();await api.syncNow().catch(()=>{});}
    }
    return saved;
  }

  async function analyzeReference(reference) {
    if (!reference || reference.format !== 'stories') throw Error('Stories reference required.');
    if (reference.layoutAnalysis?.version >= 1) return reference.layoutAnalysis;
    if (referenceAnalysisTasks.has(reference.id)) return referenceAnalysisTasks.get(reference.id);
    const task=(async()=>{
      const owner=client(); if(String(owner?.id||'')!==String(reference.clientId||''))throw Error('Profile mismatch.');
      reference.analysisStatus='analyzing';save();
      try {
        const url=await api.getFileUrl(reference.assetId),blob=await(await fetch(url)).blob(),data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
        reference.analysisRequestId=reference.analysisRequestId||api.uid();const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'analyzeDesign',requestId:reference.analysisRequestId,profileId:String(reference.clientId||''),referenceId:String(reference.id||''),idToken:await api.user.getIdToken(),imageDataUrl:data,context:{analysisType:'design inspiration only',format:'stories',referenceName:reference.customName||reference.name,objective:'Describe composition, photo placement and crop, typography hierarchy, spacing, alignment, color relationships, safe areas and reusable layout logic. Do not copy wording, logo, photos or protected identity.'}})});
        const out=await response.json();if(!response.ok||!out.ok||!out.review)throw Object.assign(Error(out.error||'Reference analysis failed.'),{status:response.status,errorCode:out.error_code||'design_reference_analysis_failed'});
        const review=out.review;reference.layoutAnalysis={version:1,summary:String(review.summary||''),legibility:String(review.legibility||''),hierarchy:String(review.hierarchy||''),contrast:String(review.contrast||''),objectiveFit:String(review.objectiveFit||''),actions:Array.isArray(review.actions)?review.actions.map(String):[],analyzedAt:new Date().toISOString()};reference.analysisRequestId='';
        reference.description=[reference.layoutAnalysis.summary,reference.layoutAnalysis.legibility,reference.layoutAnalysis.hierarchy,reference.layoutAnalysis.contrast,...reference.layoutAnalysis.actions].filter(Boolean).join(' ');reference.analysisStatus='ready';if(out.usage)reference.analysisUsage={model:out.model||'',inputTokens:Number(out.usage.input_tokens||0),outputTokens:Number(out.usage.output_tokens||0),totalTokens:Number(out.usage.total_tokens||0)};save();await api.syncNow();return reference.layoutAnalysis;
      } catch(error) {reference.analysisStatus='error';reference.analysisError=String(error.message||'Visual analysis failed').slice(0,180);save();throw error;}
    })().finally(()=>referenceAnalysisTasks.delete(reference.id));referenceAnalysisTasks.set(reference.id,task);return task;
  }

  function record(session, label) {
    const design = session.design;
    design.undoStack = Array.isArray(design.undoStack) ? design.undoStack : [];
    design.redoStack = [];
    design.undoStack.push({label, stories: structuredClone(design.stories), direction: structuredClone(design.direction)});
    if (design.undoStack.length > 60) design.undoStack.shift();
    design.versions = Array.isArray(design.versions) ? design.versions : [];
    design.versions.push({id: api.uid(), label, at: new Date().toISOString(), stories: structuredClone(design.stories),direction:structuredClone(design.direction)});
    if (design.versions.length > 60) design.versions.shift();
    persist(session);
  }

  function restore(session, from, to) {
    const source = from.pop(); if (!source) return false;
    to.push({label: source.label, stories: structuredClone(session.design.stories), direction: structuredClone(session.design.direction)});
    session.design.stories = structuredClone(source.stories); session.design.direction = structuredClone(source.direction);
    persist(session); renderEditor(session); return true;
  }

  function referenceTiles(session, host) {
    const items = refs(session);
    host.className = 'devil-design-gallery';
    if (!items.length) {
      host.innerHTML = '<p class="devil-design-empty">Ainda não há referências visuais de Stories cadastradas para este perfil. Você pode seguir com a direção visual da marca.</p>';
      return;
    }
    const track = document.createElement('div'); track.className = 'devil-design-gallery-track';
    for (const [index, item] of items.entries()) {
      if (!item.styleNumber) item.styleNumber = index + 1;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'devil-design-style' + (item.id === session.design.selectedReferenceId ? ' is-selected' : ''); card.dataset.designStyle = item.id;
      const thumb = document.createElement('img'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.className = 'devil-design-style-thumb';
      const title = document.createElement('span'); title.textContent = 'Estilo ' + String(item.styleNumber).padStart(2, '0') + (item.customName ? ' — ' + item.customName : (item.name ? ' — ' + item.name : ''));
      card.append(thumb, title); card.onclick = async () => { const active=state().storySessions?.[session.profileId]?.[session.id]||session; active.design.selectedReferenceId=item.id; persist(active); renderBrief(active,host.closest('.stories-design-brief')); try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection sync failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});} const latest=state().storySessions?.[session.profileId]?.[session.id]||active;if(latest.design.selectedReferenceId!==item.id){latest.design.selectedReferenceId=item.id;persist(latest);try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection reconcile failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});}}renderBrief(latest,host.closest('.stories-design-brief')); };
      track.append(card); api.getFileUrl(item.assetId).then(url => { if (url && thumb.isConnected) thumb.src = url; }).catch(() => {});
    }
    host.replaceChildren(track);
    const action = document.createElement('div'); action.className = 'devil-design-gallery-actions';
    const selected = document.createElement('span'); selected.className = 'micro'; selected.textContent = session.design.selectedReferenceId ? 'Estilo escolhido. Você pode complementar no campo de mensagem.' : 'Escolha um estilo ou deixe a Devil selecionar.';
    action.append(selected); host.append(action);
  }

  function renderBrief(session, card) {
    if (!card) return;
    card.replaceChildren(); card.className = 'stories-design-brief';
    const note = document.createElement('p'); note.textContent = 'A copy est\u00e1 congelada e ser\u00e1 aplicada ao design sem reescrita. Escolha uma refer\u00eancia visual abaixo ou deixe a Devil seguir a identidade do seu perfil. Voc\u00ea tamb\u00e9m pode explicar quais fotos e prefer\u00eancias quer usar.';
    const gallery = document.createElement('div'); referenceTiles(session, gallery);
    const questions=document.createElement('p');questions.className='devil-design-briefing-questions';questions.textContent='Me conte de uma vez: quais fotos prefere (ou se posso escolher), o que quer destacar ou evitar e se tem preferência de posição ou composição. Se quiser, escreva “escolhe tudo pra mim”.';
    card.append(note, questions, gallery);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary tiny'; button.textContent = 'Montar meus Stories';
    button.onclick = () => {const input=document.querySelector('#devilConversation');if(!input||typeof window.__devilStoriesSend!=='function')return;input.value='Pode montar meus Stories com as escolhas acima.';input.dispatchEvent(new Event('input',{bubbles:true}));window.__devilStoriesSend();}; card.append(button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhamento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabely.length); put16(cv, 28, name.length); put32(cv, 42, offset); record.set(name, 46); central.push(record); offset += local.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  put32(ev, 0, 0x06054b50); put16(ev, 8, files.length); put16(ev, 10, files.length); put32(ev, 12, centralSize); put32(ev, 16, offset);
  return new Blob([...chunks, ...central, end], {type: 'application/zip'});
}

export function mountStoriesDesign({api, app, save}) {
  if(!document.querySelector('[data-devil-stories-design-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href='./stories-design.css?v=20261130-design-fidelity-v6';link.dataset.devilStoriesDesignCss='true';document.head.append(link);}
  let currentSessionId = '';
  const state = () => app();
  const client = () => api.activeClient();
  let persistQueue = Promise.resolve();
  const persist = session => {
    if(!session?.design||!session?.id||!session?.profileId)return Promise.resolve(false);
    const profileId=String(session.profileId),sessionId=String(session.id);
    const attachAndSave=()=>{
      const root=state();
      root.storySessions=root.storySessions||{};
      root.storySessions[profileId]=root.storySessions[profileId]||{};
      root.storySessions[profileId][sessionId]=session;
      save();
    };
    session.design.updatedAt=new Date().toISOString();
    session.updatedAt=session.design.updatedAt;
    attachAndSave();
    const task=persistQueue.catch(()=>{}).then(async()=>{
      if(typeof api.syncNow!=='function')return true;
      attachAndSave();
      const expected=String(session.design.updatedAt||'');
      await api.syncNow();
      let saved=state()?.storySessions?.[profileId]?.[sessionId];
      if(String(saved?.design?.updatedAt||'')!==expected){
        attachAndSave();
        await api.syncNow();
        saved=state()?.storySessions?.[profileId]?.[sessionId];
      }
      if(String(saved?.design?.updatedAt||'')!==expected)throw Error('design_persistence_not_confirmed');
      return true;
    });
    persistQueue=task;
    task.catch(error=>{
      const code=String(error?.code||error?.message||'design_persistence_failed').slice(0,100);
      console.error('DEVIL Stories design persistence failed',{profileId,contentSessionId:sessionId,errorCode:code});
      const card=[...document.querySelectorAll('[data-design-editor]')].find(item=>item.dataset.designEditor===sessionId);
      showStatus(card,'Não consegui confirmar o salvamento. Mantenha esta conversa aberta e tente novamente.');
    });
    return task;
  };
  const postDesignPatchViaIframe = async (endpoint, payload, timeoutMs=25000) => {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',signal:controller.signal,body:JSON.stringify(payload)});
      let data;try{data=await response.json()}catch{throw Object.assign(Error('A resposta do ajuste visual veio em formato inválido.'),{status:response.status,errorCode:'invalid_design_response',errorStage:'response_parse'})}
      if(!response.ok)throw Object.assign(Error('O serviço de ajuste visual respondeu com erro HTTP '+response.status+'.'),{status:response.status,errorCode:String(data.error_code||'design_request_failed'),errorStage:String(data.error_stage||'response_received'),technicalError:String(data.error_detail||'').slice(0,240)});
      if(!data||String(data.requestId||'')!==String(payload.requestId||''))throw Object.assign(Error('A resposta do ajuste visual não corresponde à solicitação aberta.'),{status:response.status,errorCode:'design_request_id_mismatch',errorStage:'response_validation'});
      return data;
    }catch(error){
      if(error.name==='AbortError')throw Object.assign(Error('O serviço de ajuste visual excedeu o tempo limite.'),{status:0,errorCode:'design_request_timeout',errorStage:'response_timeout'});
      throw error;
    }finally{clearTimeout(timer)}
  };
  const refs = session => (state().designReferences || []).filter(item => item.clientId === session.profileId && item.format === 'stories' && item.active !== false);
  const photos = session => { const owner=client(); if(String(owner?.id||'')!==String(session?.profileId||''))return []; return (owner?.assets || []).filter(item => item.mimeType?.startsWith('image/') && item.id && String(item.clientId || session.profileId) === session.profileId); };
  const editorAssets = session => [...photos(session), ...(session?.design?.uploadedAssets || []).filter(item => item.clientId === session.profileId && item.mimeType?.startsWith('image/'))];
  const selectedRef = session => refs(session).find(item => item.id === session.design?.selectedReferenceId);
  const referenceAnalysisTasks = new Map();
  const ensureFrozenCopy = session => {if(!session?.design?.frozenCopy)return false;const current=JSON.stringify(session.design.frozenCopy);if(session.design.originalCopyHash&&current!==session.design.originalCopyHash)throw Error('A copy aprovada foi alterada fora da camada visual.');deepFreeze(session.design.frozenCopy);return true;};

  function photoPicker(session, selectedId, onPick, label='Escolher uma foto', openKey='photoPickerOpen') {
    const details=document.createElement('details');details.className='devil-design-photo-picker';
    if(session.design[openKey])details.open=true;
    const summary=document.createElement('summary');summary.textContent=label;details.append(summary);
    const grid=document.createElement('div');grid.className='devil-design-photo-grid';
    const activeStory=session.design.stories?.[session.design.activeStory]||{};
    const assets=rankDesignPhotos(editorAssets(session),[{point:activeStory.point,headline:activeStory.visualHeadline,text:(activeStory.layers||[]).map(layer=>layer.text).join(' ')}],session.design.preferences,48);
    if(!assets.length){const empty=document.createElement('p');empty.className='micro';empty.textContent='Ainda não há imagens disponíveis neste perfil.';grid.append(empty);}
    for(const asset of assets){
      const button=document.createElement('button');button.type='button';button.className='devil-design-photo-option'+(asset.id===selectedId?' is-selected':'');button.setAttribute('aria-label','Selecionar '+String(asset.name||'imagem'));
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.className='devil-design-photo-thumb';
      const name=document.createElement('span');name.className='devil-design-photo-name';name.textContent=String(asset.name||'Imagem');
      const description=document.createElement('small');description.textContent=String(asset.photoDescription||asset.photoCategory||asset.mimeType||'Imagem do perfil').slice(0,90);
      button.append(img,name,description);button.onclick=()=>onPick(asset);
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});grid.append(button);
    }
    details.append(grid);return details;
  }

  function makeTextLayer(text, id, brand, y=70) {
    return {id:String(id),text:String(text||''),x:50,y:clamp(y,8,90,70),width:84,fontSize:48,color:brand?.text||brand?.colors?.text||'#fff8f1',align:'center',weight:500,fontPreset:'profile',backgroundMode:'none',backgroundColor:'',boxPadding:0,highlights:[]};
  }

  async function uploadDesignImage(session,file){
    const owner=client();if(!owner||String(owner.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file?.type))throw Error('Escolha uma imagem PNG, JPG, WEBP ou GIF.');
    if(file.size>12*1024*1024)throw Error('A imagem precisa ter até 12 MB.');
    const id=api.uid();await api.putFile(id,file,file.name);
    session.design.uploadedAssets=Array.isArray(session.design.uploadedAssets)?session.design.uploadedAssets:[];
    session.design.uploadedAssets.push({id,clientId:String(session.profileId),name:String(file.name||'Imagem'),mimeType:file.type,createdAt:new Date().toISOString()});
    persist(session);await api.syncNow?.();return session.design.uploadedAssets.at(-1);
  }

  async function attachAttachments(session,attachments=[]){
    const c=client();if(!c||String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde ao da sessão.');
    const saved=[];
    for(const item of attachments){if(!item?.dataUrl||!/^data:image\/(png|jpeg|webp);base64,/.test(item.dataUrl))continue;let hash=2166136261;for(let i=0;i<item.dataUrl.length;i++)hash=Math.imul(hash^item.dataUrl.charCodeAt(i),16777619);const uploadKey=(hash>>>0).toString(36),name=String(item.name||'foto-do-story.jpg');let asset=(c.assets||[]).find(entry=>entry.designUploadKey===uploadKey);
      if(!asset){const blob=await(await fetch(item.dataUrl)).blob(),id=api.uid();await api.putFile(id,blob,name);asset={id,clientId:String(c.id),name,mimeType:blob.type||'image/jpeg',photoDescription:'',photoTags:[],photoCategory:'',designUploadKey:uploadKey,createdAt:new Date().toISOString()};c.assets=c.assets||[];c.assets.push(asset);save();await api.syncNow();}
      saved.push(asset);if(!asset.designPhotoIndexAttemptedAt){asset.designPhotoIndexAttemptedAt=new Date().toISOString();save();try{const blob=await(await fetch(item.dataUrl)).blob(),file=new File([blob],name,{type:blob.type||'image/jpeg'});await api.indexProfilePhotos?.([{asset,file}]);}catch(error){asset.designPhotoIndexError='A foto foi salva; a descrição visual pode ser preenchida no Cadastro.';console.warn('DEVIL Stories photo indexing failed',{profileId:c.id,assetId:asset.id,error:String(error.message||'photo_index_failed').slice(0,120)});}save();await api.syncNow().catch(()=>{});}
    }
    return saved;
  }

  async function analyzeReference(reference) {
    if (!reference || reference.format !== 'stories') throw Error('Stories reference required.');
    if (reference.layoutAnalysis?.version >= 1) return reference.layoutAnalysis;
    if (referenceAnalysisTasks.has(reference.id)) return referenceAnalysisTasks.get(reference.id);
    const task=(async()=>{
      const owner=client(); if(String(owner?.id||'')!==String(reference.clientId||''))throw Error('Profile mismatch.');
      reference.analysisStatus='analyzing';save();
      try {
        const url=await api.getFileUrl(reference.assetId),blob=await(await fetch(url)).blob(),data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
        reference.analysisRequestId=reference.analysisRequestId||api.uid();const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'analyzeDesign',requestId:reference.analysisRequestId,profileId:String(reference.clientId||''),referenceId:String(reference.id||''),idToken:await api.user.getIdToken(),imageDataUrl:data,context:{analysisType:'design inspiration only',format:'stories',referenceName:reference.customName||reference.name,objective:'Describe composition, photo placement and crop, typography hierarchy, spacing, alignment, color relationships, safe areas and reusable layout logic. Do not copy wording, logo, photos or protected identity.'}})});
        const out=await response.json();if(!response.ok||!out.ok||!out.review)throw Object.assign(Error(out.error||'Reference analysis failed.'),{status:response.status,errorCode:out.error_code||'design_reference_analysis_failed'});
        const review=out.review;reference.layoutAnalysis={version:1,summary:String(review.summary||''),legibility:String(review.legibility||''),hierarchy:String(review.hierarchy||''),contrast:String(review.contrast||''),objectiveFit:String(review.objectiveFit||''),actions:Array.isArray(review.actions)?review.actions.map(String):[],analyzedAt:new Date().toISOString()};reference.analysisRequestId='';
        reference.description=[reference.layoutAnalysis.summary,reference.layoutAnalysis.legibility,reference.layoutAnalysis.hierarchy,reference.layoutAnalysis.contrast,...reference.layoutAnalysis.actions].filter(Boolean).join(' ');reference.analysisStatus='ready';if(out.usage)reference.analysisUsage={model:out.model||'',inputTokens:Number(out.usage.input_tokens||0),outputTokens:Number(out.usage.output_tokens||0),totalTokens:Number(out.usage.total_tokens||0)};save();await api.syncNow();return reference.layoutAnalysis;
      } catch(error) {reference.analysisStatus='error';reference.analysisError=String(error.message||'Visual analysis failed').slice(0,180);save();throw error;}
    })().finally(()=>referenceAnalysisTasks.delete(reference.id));referenceAnalysisTasks.set(reference.id,task);return task;
  }

  function record(session, label) {
    const design = session.design;
    design.undoStack = Array.isArray(design.undoStack) ? design.undoStack : [];
    design.redoStack = [];
    design.undoStack.push({label, stories: structuredClone(design.stories), direction: structuredClone(design.direction)});
    if (design.undoStack.length > 60) design.undoStack.shift();
    design.versions = Array.isArray(design.versions) ? design.versions : [];
    design.versions.push({id: api.uid(), label, at: new Date().toISOString(), stories: structuredClone(design.stories),direction:structuredClone(design.direction)});
    if (design.versions.length > 60) design.versions.shift();
    persist(session);
  }

  function restore(session, from, to) {
    const source = from.pop(); if (!source) return false;
    to.push({label: source.label, stories: structuredClone(session.design.stories), direction: structuredClone(session.design.direction)});
    session.design.stories = structuredClone(source.stories); session.design.direction = structuredClone(source.direction);
    persist(session); renderEditor(session); return true;
  }

  function referenceTiles(session, host) {
    const items = refs(session);
    host.className = 'devil-design-gallery';
    if (!items.length) {
      host.innerHTML = '<p class="devil-design-empty">Ainda não há referências visuais de Stories cadastradas para este perfil. Você pode seguir com a direção visual da marca.</p>';
      return;
    }
    const track = document.createElement('div'); track.className = 'devil-design-gallery-track';
    for (const [index, item] of items.entries()) {
      if (!item.styleNumber) item.styleNumber = index + 1;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'devil-design-style' + (item.id === session.design.selectedReferenceId ? ' is-selected' : ''); card.dataset.designStyle = item.id;
      const thumb = document.createElement('img'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.className = 'devil-design-style-thumb';
      const title = document.createElement('span'); title.textContent = 'Estilo ' + String(item.styleNumber).padStart(2, '0') + (item.customName ? ' — ' + item.customName : (item.name ? ' — ' + item.name : ''));
      card.append(thumb, title); card.onclick = async () => { const active=state().storySessions?.[session.profileId]?.[session.id]||session; active.design.selectedReferenceId=item.id; persist(active); renderBrief(active,host.closest('.stories-design-brief')); try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection sync failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});} const latest=state().storySessions?.[session.profileId]?.[session.id]||active;if(latest.design.selectedReferenceId!==item.id){latest.design.selectedReferenceId=item.id;persist(latest);try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection reconcile failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});}}renderBrief(latest,host.closest('.stories-design-brief')); };
      track.append(card); api.getFileUrl(item.assetId).then(url => { if (url && thumb.isConnected) thumb.src = url; }).catch(() => {});
    }
    host.replaceChildren(track);
    const action = document.createElement('div'); action.className = 'devil-design-gallery-actions';
    const selected = document.createElement('span'); selected.className = 'micro'; selected.textContent = session.design.selectedReferenceId ? 'Estilo escolhido. Você pode complementar no campo de mensagem.' : 'Escolha um estilo ou deixe a Devil selecionar.';
    action.append(selected); host.append(action);
  }

  function renderBrief(session, card) {
    if (!card) return;
    card.replaceChildren(); card.className = 'stories-design-brief';
    const note = document.createElement('p'); note.textContent = 'A copy est\u00e1 congelada e ser\u00e1 aplicada ao design sem reescrita. Escolha uma refer\u00eancia visual abaixo ou deixe a Devil seguir a identidade do seu perfil. Voc\u00ea tamb\u00e9m pode explicar quais fotos e prefer\u00eancias quer usar.';
    const gallery = document.createElement('div'); referenceTiles(session, gallery);
    const questions=document.createElement('p');questions.className='devil-design-briefing-questions';questions.textContent='Me conte de uma vez: quais fotos prefere (ou se posso escolher), o que quer destacar ou evitar e se tem preferência de posição ou composição. Se quiser, escreva “escolhe tudo pra mim”.';
    card.append(note, questions, gallery);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary tiny'; button.textContent = 'Montar meus Stories';
    button.onclick = () => {const input=document.querySelector('#devilConversation');if(!input||typeof window.__devilStoriesSend!=='function')return;input.value='Pode montar meus Stories com as escolhas acima.';input.dispatchEvent(new Event('input',{bubbles:true}));window.__devilStoriesSend();}; card.append(button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhamento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabels = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString(rences,48);
    if(!assets.length){const empty=document.createElement('p');empty.className='micro';empty.textContent='Ainda não há imagens disponíveis neste perfil.';grid.append(empty);}
    for(const asset of assets){
      const button=document.createElement('button');button.type='button';button.className='devil-design-photo-option'+(asset.id===selectedId?' is-selected':'');button.setAttribute('aria-label','Selecionar '+String(asset.name||'imagem'));
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.className='devil-design-photo-thumb';
      const name=document.createElement('span');name.className='devil-design-photo-name';name.textContent=String(asset.name||'Imagem');
      const description=document.createElement('small');description.textContent=String(asset.photoDescription||asset.photoCategory||asset.mimeType||'Imagem do perfil').slice(0,90);
      button.append(img,name,description);button.onclick=()=>onPick(asset);
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});grid.append(button);
    }
    details.append(grid);return details;
  }

  function makeTextLayer(text, id, brand, y=70) {
    return {id:String(id),text:String(text||''),x:50,y:clamp(y,8,90,70),width:84,fontSize:48,color:brand?.text||brand?.colors?.text||'#fff8f1',align:'center',weight:500,fontPreset:'profile',backgroundMode:'none',backgroundColor:'',boxPadding:0,highlights:[]};
  }

  async function uploadDesignImage(session,file){
    const owner=client();if(!owner||String(owner.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file?.type))throw Error('Escolha uma imagem PNG, JPG, WEBP ou GIF.');
    if(file.size>12*1024*1024)throw Error('A imagem precisa ter até 12 MB.');
    const id=api.uid();await api.putFile(id,file,file.name);
    session.design.uploadedAssets=Array.isArray(session.design.uploadedAssets)?session.design.uploadedAssets:[];
    session.design.uploadedAssets.push({id,clientId:String(session.profileId),name:String(file.name||'Imagem'),mimeType:file.type,createdAt:new Date().toISOString()});
    persist(session);await api.syncNow?.();return session.design.uploadedAssets.at(-1);
  }

  async function attachAttachments(session,attachments=[]){
    const c=client();if(!c||String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde ao da sessão.');
    const saved=[];
    for(const item of attachments){if(!item?.dataUrl||!/^data:image\/(png|jpeg|webp);base64,/.test(item.dataUrl))continue;let hash=2166136261;for(let i=0;i<item.dataUrl.length;i++)hash=Math.imul(hash^item.dataUrl.charCodeAt(i),16777619);const uploadKey=(hash>>>0).toString(36),name=String(item.name||'foto-do-story.jpg');let asset=(c.assets||[]).find(entry=>entry.designUploadKey===uploadKey);
      if(!asset){const blob=await(await fetch(item.dataUrl)).blob(),id=api.uid();await api.putFile(id,blob,name);asset={id,clientId:String(c.id),name,mimeType:blob.type||'image/jpeg',photoDescription:'',photoTags:[],photoCategory:'',designUploadKey:uploadKey,createdAt:new Date().toISOString()};c.assets=c.assets||[];c.assets.push(asset);save();await api.syncNow();}
      saved.push(asset);if(!asset.designPhotoIndexAttemptedAt){asset.designPhotoIndexAttemptedAt=new Date().toISOString();save();try{const blob=await(await fetch(item.dataUrl)).blob(),file=new File([blob],name,{type:blob.type||'image/jpeg'});await api.indexProfilePhotos?.([{asset,file}]);}catch(error){asset.designPhotoIndexError='A foto foi salva; a descrição visual pode ser preenchida no Cadastro.';console.warn('DEVIL Stories photo indexing failed',{profileId:c.id,assetId:asset.id,error:String(error.message||'photo_index_failed').slice(0,120)});}save();await api.syncNow().catch(()=>{});}
    }
    return saved;
  }

  async function analyzeReference(reference) {
    if (!reference || reference.format !== 'stories') throw Error('Stories reference required.');
    if (reference.layoutAnalysis?.version >= 1) return reference.layoutAnalysis;
    if (referenceAnalysisTasks.has(reference.id)) return referenceAnalysisTasks.get(reference.id);
    const task=(async()=>{
      const owner=client(); if(String(owner?.id||'')!==String(reference.clientId||''))throw Error('Profile mismatch.');
      reference.analysisStatus='analyzing';save();
      try {
        const url=await api.getFileUrl(reference.assetId),blob=await(await fetch(url)).blob(),data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
        reference.analysisRequestId=reference.analysisRequestId||api.uid();const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'analyzeDesign',requestId:reference.analysisRequestId,profileId:String(reference.clientId||''),referenceId:String(reference.id||''),idToken:await api.user.getIdToken(),imageDataUrl:data,context:{analysisType:'design inspiration only',format:'stories',referenceName:reference.customName||reference.name,objective:'Describe composition, photo placement and crop, typography hierarchy, spacing, alignment, color relationships, safe areas and reusable layout logic. Do not copy wording, logo, photos or protected identity.'}})});
        const out=await response.json();if(!response.ok||!out.ok||!out.review)throw Object.assign(Error(out.error||'Reference analysis failed.'),{status:response.status,errorCode:out.error_code||'design_reference_analysis_failed'});
        const review=out.review;reference.layoutAnalysis={version:1,summary:String(review.summary||''),legibility:String(review.legibility||''),hierarchy:String(review.hierarchy||''),contrast:String(review.contrast||''),objectiveFit:String(review.objectiveFit||''),actions:Array.isArray(review.actions)?review.actions.map(String):[],analyzedAt:new Date().toISOString()};reference.analysisRequestId='';
        reference.description=[reference.layoutAnalysis.summary,reference.layoutAnalysis.legibility,reference.layoutAnalysis.hierarchy,reference.layoutAnalysis.contrast,...reference.layoutAnalysis.actions].filter(Boolean).join(' ');reference.analysisStatus='ready';if(out.usage)reference.analysisUsage={model:out.model||'',inputTokens:Number(out.usage.input_tokens||0),outputTokens:Number(out.usage.output_tokens||0),totalTokens:Number(out.usage.total_tokens||0)};save();await api.syncNow();return reference.layoutAnalysis;
      } catch(error) {reference.analysisStatus='error';reference.analysisError=String(error.message||'Visual analysis failed').slice(0,180);save();throw error;}
    })().finally(()=>referenceAnalysisTasks.delete(reference.id));referenceAnalysisTasks.set(reference.id,task);return task;
  }

  function record(session, label) {
    const design = session.design;
    design.undoStack = Array.isArray(design.undoStack) ? design.undoStack : [];
    design.redoStack = [];
    design.undoStack.push({label, stories: structuredClone(design.stories), direction: structuredClone(design.direction)});
    if (design.undoStack.length > 60) design.undoStack.shift();
    design.versions = Array.isArray(design.versions) ? design.versions : [];
    design.versions.push({id: api.uid(), label, at: new Date().toISOString(), stories: structuredClone(design.stories),direction:structuredClone(design.direction)});
    if (design.versions.length > 60) design.versions.shift();
    persist(session);
  }

  function restore(session, from, to) {
    const source = from.pop(); if (!source) return false;
    to.push({label: source.label, stories: structuredClone(session.design.stories), direction: structuredClone(session.design.direction)});
    session.design.stories = structuredClone(source.stories); session.design.direction = structuredClone(source.direction);
    persist(session); renderEditor(session); return true;
  }

  function referenceTiles(session, host) {
    const items = refs(session);
    host.className = 'devil-design-gallery';
    if (!items.length) {
      host.innerHTML = '<p class="devil-design-empty">Ainda não há referências visuais de Stories cadastradas para este perfil. Você pode seguir com a direção visual da marca.</p>';
      return;
    }
    const track = document.createElement('div'); track.className = 'devil-design-gallery-track';
    for (const [index, item] of items.entries()) {
      if (!item.styleNumber) item.styleNumber = index + 1;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'devil-design-style' + (item.id === session.design.selectedReferenceId ? ' is-selected' : ''); card.dataset.designStyle = item.id;
      const thumb = document.createElement('img'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.className = 'devil-design-style-thumb';
      const title = document.createElement('span'); title.textContent = 'Estilo ' + String(item.styleNumber).padStart(2, '0') + (item.customName ? ' — ' + item.customName : (item.name ? ' — ' + item.name : ''));
      card.append(thumb, title); card.onclick = async () => { const active=state().storySessions?.[session.profileId]?.[session.id]||session; active.design.selectedReferenceId=item.id; persist(active); renderBrief(active,host.closest('.stories-design-brief')); try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection sync failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});} const latest=state().storySessions?.[session.profileId]?.[session.id]||active;if(latest.design.selectedReferenceId!==item.id){latest.design.selectedReferenceId=item.id;persist(latest);try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection reconcile failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});}}renderBrief(latest,host.closest('.stories-design-brief')); };
      track.append(card); api.getFileUrl(item.assetId).then(url => { if (url && thumb.isConnected) thumb.src = url; }).catch(() => {});
    }
    host.replaceChildren(track);
    const action = document.createElement('div'); action.className = 'devil-design-gallery-actions';
    const selected = document.createElement('span'); selected.className = 'micro'; selected.textContent = session.design.selectedReferenceId ? 'Estilo escolhido. Você pode complementar no campo de mensagem.' : 'Escolha um estilo ou deixe a Devil selecionar.';
    action.append(selected); host.append(action);
  }

  function renderBrief(session, card) {
    if (!card) return;
    card.replaceChildren(); card.className = 'stories-design-brief';
    const note = document.createElement('p'); note.textContent = 'A copy est\u00e1 congelada e ser\u00e1 aplicada ao design sem reescrita. Escolha uma refer\u00eancia visual abaixo ou deixe a Devil seguir a identidade do seu perfil. Voc\u00ea tamb\u00e9m pode explicar quais fotos e prefer\u00eancias quer usar.';
    const gallery = document.createElement('div'); referenceTiles(session, gallery);
    const questions=document.createElement('p');questions.className='devil-design-briefing-questions';questions.textContent='Me conte de uma vez: quais fotos prefere (ou se posso escolher), o que quer destacar ou evitar e se tem preferência de posição ou composição. Se quiser, escreva “escolhe tudo pra mim”.';
    card.append(note, questions, gallery);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary tiny'; button.textContent = 'Montar meus Stories';
    button.onclick = () => {const input=document.querySelector('#devilConversation');if(!input||typeof window.__devilStoriesSend!=='function')return;input.value='Pode montar meus Stories com as escolhas acima.';input.dispatchEvent(new Event('input',{bubbles:true}));window.__devilStoriesSend();}; card.append(button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhamento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabels = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString();persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))p(String):[],analyzedAt:new Date().toISOString()};reference.analysisRequestId='';
        reference.description=[reference.layoutAnalysis.summary,reference.layoutAnalysis.legibility,reference.layoutAnalysis.hierarchy,reference.layoutAnalysis.contrast,...reference.layoutAnalysis.actions].filter(Boolean).join(' ');reference.analysisStatus='ready';if(out.usage)reference.analysisUsage={model:out.model||'',inputTokens:Number(out.usage.input_tokens||0),outputTokens:Number(out.usage.output_tokens||0),totalTokens:Number(out.usage.total_tokens||0)};save();await api.syncNow();return reference.layoutAnalysis;
      } catch(error) {reference.analysisStatus='error';reference.analysisError=String(error.message||'Visual analysis failed').slice(0,180);save();throw error;}
    })().finally(()=>referenceAnalysisTasks.delete(reference.id));referenceAnalysisTasks.set(reference.id,task);return task;
  }

  function record(session, label) {
    const design = session.design;
    design.undoStack = Array.isArray(design.undoStack) ? design.undoStack : [];
    design.redoStack = [];
    design.undoStack.push({label, stories: structuredClone(design.stories), direction: structuredClone(design.direction)});
    if (design.undoStack.length > 60) design.undoStack.shift();
    design.versions = Array.isArray(design.versions) ? design.versions : [];
    design.versions.push({id: api.uid(), label, at: new Date().toISOString(), stories: structuredClone(design.stories),direction:structuredClone(design.direction)});
    if (design.versions.length > 60) design.versions.shift();
    persist(session);
  }

  function restore(session, from, to) {
    const source = from.pop(); if (!source) return false;
    to.push({label: source.label, stories: structuredClone(session.design.stories), direction: structuredClone(session.design.direction)});
    session.design.stories = structuredClone(source.stories); session.design.direction = structuredClone(source.direction);
    persist(session); renderEditor(session); return true;
  }

  function referenceTiles(session, host) {
    const items = refs(session);
    host.className = 'devil-design-gallery';
    if (!items.length) {
      host.innerHTML = '<p class="devil-design-empty">Ainda não há referências visuais de Stories cadastradas para este perfil. Você pode seguir com a direção visual da marca.</p>';
      return;
    }
    const track = document.createElement('div'); track.className = 'devil-design-gallery-track';
    for (const [index, item] of items.entries()) {
      if (!item.styleNumber) item.styleNumber = index + 1;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'devil-design-style' + (item.id === session.design.selectedReferenceId ? ' is-selected' : ''); card.dataset.designStyle = item.id;
      const thumb = document.createElement('img'); thumb.alt = ''; thumb.loading = 'lazy'; thumb.className = 'devil-design-style-thumb';
      const title = document.createElement('span'); title.textContent = 'Estilo ' + String(item.styleNumber).padStart(2, '0') + (item.customName ? ' — ' + item.customName : (item.name ? ' — ' + item.name : ''));
      card.append(thumb, title); card.onclick = async () => { const active=state().storySessions?.[session.profileId]?.[session.id]||session; active.design.selectedReferenceId=item.id; persist(active); renderBrief(active,host.closest('.stories-design-brief')); try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection sync failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});} const latest=state().storySessions?.[session.profileId]?.[session.id]||active;if(latest.design.selectedReferenceId!==item.id){latest.design.selectedReferenceId=item.id;persist(latest);try{await api.syncNow?.();}catch(error){console.warn('DEVIL Stories style selection reconcile failed',{contentSessionId:session.id,error:String(error.message||'sync_failed').slice(0,120)});}}renderBrief(latest,host.closest('.stories-design-brief')); };
      track.append(card); api.getFileUrl(item.assetId).then(url => { if (url && thumb.isConnected) thumb.src = url; }).catch(() => {});
    }
    host.replaceChildren(track);
    const action = document.createElement('div'); action.className = 'devil-design-gallery-actions';
    const selected = document.createElement('span'); selected.className = 'micro'; selected.textContent = session.design.selectedReferenceId ? 'Estilo escolhido. Você pode complementar no campo de mensagem.' : 'Escolha um estilo ou deixe a Devil selecionar.';
    action.append(selected); host.append(action);
  }

  function renderBrief(session, card) {
    if (!card) return;
    card.replaceChildren(); card.className = 'stories-design-brief';
    const note = document.createElement('p'); note.textContent = 'A copy est\u00e1 congelada e ser\u00e1 aplicada ao design sem reescrita. Escolha uma refer\u00eancia visual abaixo ou deixe a Devil seguir a identidade do seu perfil. Voc\u00ea tamb\u00e9m pode explicar quais fotos e prefer\u00eancias quer usar.';
    const gallery = document.createElement('div'); referenceTiles(session, gallery);
    const questions=document.createElement('p');questions.className='devil-design-briefing-questions';questions.textContent='Me conte de uma vez: quais fotos prefere (ou se posso escolher), o que quer destacar ou evitar e se tem preferência de posição ou composição. Se quiser, escreva “escolhe tudo pra mim”.';
    card.append(note, questions, gallery);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary tiny'; button.textContent = 'Montar meus Stories';
    button.onclick = () => {const input=document.querySelector('#devilConversation');if(!input||typeof window.__devilStoriesSend!=='function')return;input.value='Pode montar meus Stories com as escolhas acima.';input.dispatchEvent(new Event('input',{bubbles:true}));window.__devilStoriesSend();}; card.append(button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhamento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabels = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString();persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='button);
  }

  function buildEditorCard(session) {
    const card = document.createElement('section'); card.className = 'devil-design-editor';
    const d = session.design;
    d.stories = Array.isArray(d.stories) ? d.stories : [];
    d.undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];
    d.redoStack = Array.isArray(d.redoStack) ? d.redoStack : [];
    d.versions = Array.isArray(d.versions) ? d.versions : [];
    d.usage = Array.isArray(d.usage) ? d.usage : [];
    const story = d.stories[d.activeStory] || d.stories[0];
    const top = document.createElement('header'); top.className = 'devil-design-toolbar';
    const title = document.createElement('strong'); title.textContent = 'Design dos Stories';
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'button tiny'; undo.dataset.designUndo = 'true'; undo.textContent = 'Desfazer'; undo.disabled = !d.undoStack.length; undo.onclick = () => restore(session, d.undoStack, d.redoStack);
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'button tiny'; redo.dataset.designRedo = 'true'; redo.textContent = 'Refazer'; redo.disabled = !d.redoStack.length; redo.onclick = () => restore(session, d.redoStack, d.undoStack);
    const zip = document.createElement('button'); zip.type = 'button'; zip.className = 'button primary tiny'; zip.textContent = 'Baixar sequência'; zip.onclick = () => exportSequence(session).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; os arquivos foram exportados com uma substituta legível.')}).catch(() => showStatus(card, 'Não consegui preparar o arquivo. O design continua salvo.'));
    const finish=document.createElement('button');finish.type='button';finish.className='button tiny';finish.textContent=session.status==='completed'?'Design finalizado':'Finalizar design';finish.disabled=session.status==='completed';finish.onclick=async()=>{session.status='completed';d.status='completed';session.designCompletedAt=new Date().toISOString();persist(session);await api.syncNow();renderEditor(session);};
    top.append(title, undo, redo, zip, finish); card.append(top);
    const versionRow=document.createElement('div');versionRow.className='devil-design-version';const version=document.createElement('select');version.setAttribute('aria-label','Versões salvas');version.add(new Option('Versões salvas',''));(d.versions||[]).forEach((item,index)=>version.add(new Option((index+1)+'. '+item.label+' · '+new Date(item.at).toLocaleString('pt-BR'),item.id)));const restoreVersion=document.createElement('button');restoreVersion.type='button';restoreVersion.className='button tiny';restoreVersion.textContent='Restaurar versão';restoreVersion.disabled=true;version.onchange=()=>{restoreVersion.disabled=!version.value};restoreVersion.onclick=()=>{const item=d.versions.find(entry=>entry.id===version.value);if(!item)return;const current={stories:structuredClone(d.stories),direction:structuredClone(d.direction)};d.undoStack.push({label:'Antes de restaurar versão',...current});d.redoStack=[];d.stories=structuredClone(item.stories);d.direction=structuredClone(item.direction);persist(session);renderEditor(session);};versionRow.append(version,restoreVersion);card.append(versionRow);
    if(d.status==='generating'||d.status==='error'){const progress=document.createElement('p');progress.className='devil-design-progress';progress.setAttribute('aria-live','polite');progress.textContent=d.status==='generating'?'A Devil está organizando a direção visual e montando seus Stories…':'A etapa visual teve uma falha. Seu progresso continua salvo; use “Tentar novamente” na conversa.';card.append(progress);if(d.status==='generating')return card;}
    if (!story) return card;
    const nav = document.createElement('div'); nav.className = 'devil-design-story-nav';
    d.stories.forEach((part, index) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'button tiny' + (index === d.activeStory ? ' is-active' : ''); b.textContent = 'Story ' + (index + 1); b.onclick = () => { d.activeStory = index; persist(session); renderEditor(session); }; nav.append(b); });
    card.append(nav);
    const workspace = document.createElement('div'); workspace.className = 'devil-design-workspace';
    const stage = document.createElement('div'); stage.className = 'devil-design-stage'; stage.dataset.storyIndex = String(d.activeStory); stage.style.backgroundColor = story.background || '#292724'; stage.style.setProperty('--story-overlay', String(story.overlay ?? .32));
    const photo = editorAssets(session).find(item => item.id === story.photoAssetId);
    if (photo) api.getFileUrl(photo.id).then(url => { if (!url||!stage.isConnected)return;stage.style.setProperty('--story-photo', 'url("' + url.replace(/"/g, '%22') + '")');const image=new Image();image.onload=()=>{if(!stage.isConnected)return;const rect=stage.getBoundingClientRect(),scale=Math.max(rect.width/image.naturalWidth,rect.height/image.naturalHeight)*(story.photoScale||1);stage.style.backgroundPosition='center, '+(story.photoX??50)+'% '+(story.photoY??50)+'%';stage.style.backgroundSize='cover, '+Math.round(image.naturalWidth*scale)+'px '+Math.round(image.naturalHeight*scale)+'px';};image.src=url; }).catch(() => {});
    for (const layer of story.layers) {
      const item = document.createElement('div'); item.className = 'devil-design-layer' + (d.activeLayer === layer.id ? ' is-selected' : ''); item.dataset.layerId = layer.id; item.dataset.bg=layer.backgroundMode||'none'; item.style.setProperty('--layer-padding',(Number(layer.boxPadding||0)/10)+'cqw');
      item.contentEditable = 'true'; item.spellcheck = false; item.textContent = layer.text;
      Object.assign(item.style, {left: layer.x + '%', top: layer.y + '%', width: layer.width + '%', color: layer.color, backgroundColor:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhamento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabels = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString();persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=Stri'?resolveTextBandColor(layer.backgroundColor||'#241a33',layer.backgroundMode):'', fontSize: (layer.fontSize / 10) + 'cqw', fontWeight: String(resolveStoryWeight(layer)), lineHeight:String(resolveStoryLineHeight(layer)), letterSpacing:resolveStoryLetterSpacing(layer)+'em', textAlign: layer.align,fontFamily:resolveStoryFont(layer.fontPreset,client()?.branding?.fontFamily||'inherit'),padding:layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'?`${Number(layer.boxPadding||8)/10}cqw`:layer.backgroundMode==='adaptive'?'0':'3px 5px',zIndex:'2'});
      applyHighlights(item,layer);
      item.onclick = () => { d.activeLayer = layer.id; renderEditor(session); };
      item.onblur = () => {
        const editedText = item.innerText.replace(/\r\n/g, '\n');
        if (editedText !== layer.text) {
          record(session, 'Texto visual editado');
          layer.text = editedText;
          applyHighlights(item, layer);
          persist(session);
          const undoButton = card.querySelector('[data-design-undo]');
          const redoButton = card.querySelector('[data-design-redo]');
          if (undoButton) undoButton.disabled = false;
          if (redoButton) redoButton.disabled = true;
        }
      };
      stage.append(item);
      const move = document.createElement('button');
      move.type = 'button'; move.className = 'devil-design-layer-move'; move.textContent = '⠿';
      move.title = 'Mover este bloco de texto'; move.setAttribute('aria-label', 'Mover ' + (layer.id === 'headline' ? 'título' : 'texto'));
      move.hidden = d.activeLayer !== layer.id;
      const placeMoveHandle = () => { move.style.left = clamp(layer.x + layer.width / 2, 3, 97, layer.x) + '%'; move.style.top = clamp(layer.y - 4, 2, 96, layer.y) + '%'; };
      placeMoveHandle();
      let drag = null;
      move.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); d.activeLayer = layer.id; drag = {x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,recorded:false}; move.setPointerCapture(event.pointerId); };
      move.onpointermove = event => {
        if (!drag) return;
        const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
        if(!drag.recorded&&Math.hypot(dx,dy)>2){record(session,'Posição do texto alterada');drag.recorded=true;}
        if(!drag.recorded)return;
        const rect=stage.getBoundingClientRect();layer.x=clamp(drag.left+dx*100/rect.width,5,95,drag.left);layer.y=clamp(drag.top+dy*100/rect.height,8,90,drag.top);
        item.style.left=layer.x+'%';item.style.top=layer.y+'%';placeMoveHandle();
      };
      const finishDrag = () => {if(!drag)return;const changed=drag.recorded;drag=null;if(changed){persist(session);renderEditor(session);}};
      move.onpointerup=finishDrag;move.onpointercancel=finishDrag;
      stage.append(move);
    }
    for(const overlay of (story.overlays||[])){
      const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;
      const img=document.createElement('img');img.className='devil-design-overlay-image';img.alt=asset.name||overlay.name||'Imagem sobreposta';img.draggable=false;img.dataset.overlayId=overlay.id;
      Object.assign(img.style,{left:(overlay.x??50)+'%',top:(overlay.y??50)+'%',width:(overlay.width??34)+'%',borderRadius:(overlay.borderRadius??3)+'%',border:(Number(overlay.borderWidth||0)?`${overlay.borderWidth}px solid ${overlay.borderColor||'#fff'}`:'none'),boxShadow:overlay.shadow?'0 8px 24px rgba(0,0,0,.28)':'none'});
      img.onclick=()=>{d.activeOverlay=overlay.id;renderEditor(session)};
      api.getFileUrl(asset.id).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{});stage.append(img);
      if(d.activeOverlay===overlay.id){const move=document.createElement('button');move.type='button';move.className='devil-design-layer-move devil-design-overlay-move';move.textContent='?';move.setAttribute('aria-label','Mover imagem sobreposta');move.style.left=(overlay.x??50)+'%';move.style.top=(overlay.y??50)+'%';let drag=null;move.onpointerdown=e=>{e.preventDefault();record(session,'Imagem extra reposicionada');drag={x:e.clientX,y:e.clientY,left:overlay.x??50,top:overlay.y??50};move.setPointerCapture(e.pointerId)};move.onpointermove=e=>{if(!drag)return;const rect=stage.getBoundingClientRect();overlay.x=clamp(drag.left+(e.clientX-drag.x)*100/rect.width,5,95,drag.left);overlay.y=clamp(drag.top+(e.clientY-drag.y)*100/rect.height,5,95,drag.top);img.style.left=overlay.x+'%';img.style.top=overlay.y+'%';move.style.left=overlay.x+'%';move.style.top=overlay.y+'%'};move.onpointerup=()=>{if(!drag)return;drag=null;persist(session);renderEditor(session)};stage.append(move)}
    }
    const safe = document.createElement('div'); safe.className = 'devil-design-safe-note'; safe.textContent = 'Área livre para adicionar a figurinha nativa do Instagram'; stage.append(safe);
    const download = document.createElement('button'); download.type='button'; download.className='button tiny devil-design-single'; download.textContent='Baixar este Story'; download.onclick=()=>exportOne(session,story).then(()=>{if(d.fontWarning)showStatus(card,'A fonte “'+d.fontWarning+'” não está disponível neste navegador; o PNG foi exportado com uma substituta legível.')}).catch(()=>showStatus(card,'Não consegui exportar este Story. O design continua salvo.'));
    workspace.append(stage);
    const controls = document.createElement('div'); controls.className='devil-design-controls';
    const active = story.layers.find(layer=>layer.id===d.activeLayer) || story.layers.at(-1);
    const layerActions=document.createElement('div');layerActions.className='devil-design-layer-actions';
    const layerSelect=document.createElement('select');layerSelect.setAttribute('aria-label','Bloco de texto selecionado');story.layers.forEach((layer,index)=>layerSelect.add(new Option(`Bloco ${index+1} · ${String(layer.text||'').slice(0,28)}`,layer.id)));layerSelect.value=active.id;layerSelect.onchange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhamento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabels = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString();persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=String(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistange=()=>{d.activeLayer=layerSelect.value;renderEditor(session)};
    const layerButton=(label,action,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='button tiny';button.textContent=label;button.disabled=disabled;button.onclick=action;return button};
    layerActions.append(layerSelect,layerButton('Adicionar bloco',()=>mutate(session,'Bloco de texto adicionado',()=>{const layer=makeTextLayer('Novo texto',api.uid(),client()?.branding,suggestTextLayerY(story.layers));story.layers.push(layer);d.activeLayer=layer.id})),layerButton('Duplicar bloco',()=>mutate(session,'Bloco de texto duplicado',()=>{const next=structuredClone(active);next.id=api.uid();next.y=Math.min(88,Number(active.y)+12);story.layers.push(next);d.activeLayer=next.id})),layerButton('Dividir texto',()=>{const candidate=structuredClone(active),second=splitTextLayer(candidate,api.uid);if(!second){showStatus(card,'Esse texto é curto demais para dividir automaticamente. Adicione um bloco para escrever o complemento.');return}positionSplitTextLayers(story.layers,candidate,second);mutate(session,'Texto dividido em blocos',()=>{active.text=candidate.text;active.y=candidate.y;const index=story.layers.indexOf(active);story.layers.splice(index+1,0,second);d.activeLayer=second.id})},String(active.text||'').trim().length<12),layerButton('Remover bloco',()=>mutate(session,'Bloco de texto removido',()=>{if(story.layers.length>1){story.layers=story.layers.filter(layer=>layer.id!==active.id);d.activeLayer=story.layers.at(-1).id}}),story.layers.length<2));controls.append(layerActions);
    const globalControls=document.createElement('div');globalControls.className='devil-design-global-controls';
    const globalFont=document.createElement('select');globalFont.setAttribute('aria-label','Fonte para todos os Stories');for(const [key,value] of Object.entries(STORY_FONT_PRESETS))globalFont.add(new Option(value.label,key));globalFont.value=d.globalFontPreset||'profile';
    const applyFont=layerButton('Aplicar a todos',()=>mutate(session,'Fonte aplicada a todos os Stories',()=>{d.globalFontPreset=globalFont.value;applyStoryFontPreset(d.stories,globalFont.value)}));
    const globalBg=document.createElement('select');globalBg.setAttribute('aria-label','Fundo do texto para todos');[['none','Sem fundo'],['solid','Faixa sólida'],['translucent','Faixa translúcida'],['adaptive','Faixa adaptativa por linha']].forEach(([value,label])=>globalBg.add(new Option(label,value)));
    const globalBgColor=document.createElement('input');globalBgColor.type='color';globalBgColor.setAttribute('aria-label','Cor do fundo global');globalBgColor.value=active.backgroundColor||client()?.branding?.secondary||'#241a33';
    const applyBg=layerButton('Aplicar fundo a todos',()=>mutate(session,'Fundo aplicado a todos os Stories',()=>{applyTextBackground(d.stories,{mode:globalBg.value,color:globalBgColor.value});if(globalBg.value!=='none')for(const part of d.stories)for(const layer of part.layers||[])if(contrastRatio(globalBgColor.value,layer.color)<4.5)layer.color=readableTextColor(globalBgColor.value)}));
    const fontLabel=document.createElement('span');fontLabel.className='devil-design-control-label';fontLabel.textContent='Fonte global';const bandLabel=document.createElement('span');bandLabel.className='devil-design-control-label';bandLabel.textContent='Fundo global';
    globalControls.append(fontLabel,globalFont,applyFont,bandLabel,globalBg,globalBgColor,applyBg);controls.append(globalControls);
    controls.append(field('Texto visual', 'textarea', active.text, value => mutate(session,'Texto visual editado',()=>active.text=value)));
    controls.append(field('Fonte deste bloco','select',active.fontPreset||'profile',value=>mutate(session,'Fonte do bloco alterada',()=>active.fontPreset=value),Object.keys(STORY_FONT_PRESETS),Object.values(STORY_FONT_PRESETS).map(item=>item.label)));
    controls.append(field('Fundo deste bloco','select',active.backgroundMode||'none',value=>mutate(session,'Fundo do texto alterado',()=>{active.backgroundMode=value;active.backgroundColor=value==='none'?'':(active.backgroundColor||client()?.branding?.secondary||'#241a33');active.boxPadding=value==='none'?0:(value==='adaptive'?8:12)}),['none','solid','translucent','adaptive'],['Sem fundo','Faixa sólida','Faixa translúcida','Faixa adaptativa por linha']));
    controls.append(field('Cor do fundo do texto','color',active.backgroundColor||client()?.branding?.secondary||'#241a33',value=>mutate(session,'Cor do fundo do texto alterada',()=>{active.backgroundColor=value;if(active.backgroundMode==='none')active.backgroundMode='solid';if(contrastRatio(value,active.color)<4.5)active.color=readableTextColor(value)})));
    controls.append(range('Tamanho da fonte',28,112,active.fontSize,value=>mutate(session,'Tamanho da fonte alterado',()=>active.fontSize=value)));
    controls.append(range('Posição horizontal',5,95,active.x,value=>mutate(session,'Posição horizontal alterada',()=>active.x=value)));
    controls.append(range('Posição vertical',8,90,active.y,value=>mutate(session,'Posição vertical alterada',()=>active.y=value)));
    controls.append(field('Cor do texto','color',active.color,value=>mutate(session,'Cor do texto alterada',()=>active.color=value)));
    controls.append(field('Palavras em destaque (separe por vírgula)','text',(active.highlights||[]).map(item=>item.text).join(', '),value=>mutate(session,'Palavras destacadas alteradas',()=>{const brandColor=client()?.branding?.primary||client()?.branding?.colors?.primary||'#d6c29b',old=new Map((active.highlights||[]).map(item=>[String(item.text).toLowerCase(),item]));active.highlights=value.split(',').map(item=>item.trim()).filter(Boolean).map(text=>({...old.get(text.toLowerCase()),text,color:old.get(text.toLowerCase())?.color||brandColor,weight:old.get(text.toLowerCase())?.weight||700}))})));
    controls.append(field('Alinhamento','select',active.align,value=>mutate(session,'Alinhamento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabels = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString();persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=String(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistant',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();bumento alterado',()=>active.align=value),['left','center','right']));
    controls.append(range('Largura do bloco',30,92,active.width,value=>mutate(session,'Largura do bloco alterada',()=>active.width=value)));
    controls.append(field('Cor do fundo','color',story.background,value=>mutate(session,'Cor do fundo alterada',()=>story.background=value)));
    controls.append(field('Peso da fonte','select',String(active.weight),value=>mutate(session,'Peso da fonte alterado',()=>active.weight=Number(value)),['400','500','600','700','800'],['Regular','Médio','Semibold','Negrito','Extra negrito']));
    const photoControl=photoPicker(session,story.photoAssetId||'',asset=>mutate(session,'Fotografia alterada',()=>story.photoAssetId=asset.id),'Trocar fotografia deste Story');controls.append(photoControl);
    const overlayActions=document.createElement('div');overlayActions.className='devil-design-overlay-actions';
    const overlaySelect=document.createElement('select');overlaySelect.setAttribute('aria-label','Imagem sobreposta selecionada');overlaySelect.add(new Option('Selecionar imagem sobreposta',''));(story.overlays||[]).forEach((item,index)=>overlaySelect.add(new Option(`${index+1}. ${item.name||'Imagem'}`,item.id)));overlaySelect.value=d.activeOverlay||'';overlaySelect.onchange=()=>{d.activeOverlay=overlaySelect.value;renderEditor(session)};
    const addOverlay=layerButton('Adicionar imagem',()=>{fileInput.click()});
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='image/png,image/jpeg,image/webp,image/gif';fileInput.hidden=true;fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;try{const asset=await uploadDesignImage(session,file);mutate(session,activeOverlay?'Imagem sobreposta trocada':'Imagem sobreposta adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}})}catch(error){showStatus(card,error.message||'Não consegui adicionar essa imagem.')}finally{fileInput.value=''}};
    const profileOverlay=layerButton('Escolher da galeria',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker){picker.open=!picker.open;session.design.overlayPickerOpen=picker.open;picker.scrollIntoView({block:'nearest'});}});
    overlayActions.append(overlaySelect,addOverlay,profileOverlay,fileInput);controls.append(overlayActions);
    const activeOverlay=(story.overlays||[]).find(item=>item.id===d.activeOverlay);
    if(activeOverlay){controls.append(range('Largura da imagem extra',10,85,activeOverlay.width,value=>mutate(session,'Tamanho da imagem extra alterado',()=>activeOverlay.width=value)));controls.append(range('Posição horizontal da imagem extra',5,95,activeOverlay.x,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.x=value)));controls.append(range('Posição vertical da imagem extra',5,95,activeOverlay.y,value=>mutate(session,'Posição da imagem extra alterada',()=>activeOverlay.y=value)));controls.append(range('Arredondamento da imagem',0,20,activeOverlay.borderRadius,value=>mutate(session,'Borda da imagem extra alterada',()=>activeOverlay.borderRadius=value)));controls.append(field('Cor da borda','color',activeOverlay.borderColor||'#ffffff',value=>mutate(session,'Cor da borda alterada',()=>{activeOverlay.borderColor=value;activeOverlay.borderWidth=2})));controls.append(layerButton(activeOverlay.shadow?'Remover sombra':'Adicionar sombra',()=>mutate(session,'Sombra da imagem alterada',()=>activeOverlay.shadow=!activeOverlay.shadow)));controls.append(layerButton('Trocar imagem extra',()=>{const picker=controls.querySelector('.devil-design-overlay-picker');if(picker)picker.open=!picker.open}));controls.append(layerButton('Remover imagem extra',()=>mutate(session,'Imagem extra removida',()=>{story.overlays=story.overlays.filter(item=>item.id!==activeOverlay.id);d.activeOverlay=''})));}
    const overlayPicker=photoPicker(session,activeOverlay?.assetId||'',asset=>mutate(session,activeOverlay?'Imagem extra trocada':'Imagem extra adicionada',()=>{story.overlays=Array.isArray(story.overlays)?story.overlays:[];if(activeOverlay)activeOverlay.assetId=asset.id;else{const overlay=createOverlayImage(asset,api.uid);story.overlays.push(overlay);d.activeOverlay=overlay.id}}),activeOverlay?'Escolher outra imagem para sobrepor':'Escolher imagem do perfil para sobrepor','overlayPickerOpen');overlayPicker.classList.add('devil-design-overlay-picker');controls.append(overlayPicker);
    controls.append(range('Enquadramento horizontal da foto',0,100,story.photoX??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoX=value)));
    controls.append(range('Enquadramento vertical da foto',0,100,story.photoY??50,value=>mutate(session,'Enquadramento da foto alterado',()=>story.photoY=value)));
    controls.append(range('Zoom da foto',100,250,Math.round((story.photoScale||1)*100),value=>mutate(session,'Zoom da foto alterado',()=>story.photoScale=value/100)));
    controls.append(range('Intensidade da sobreposição',0,75,Math.round((story.overlay||0)*100),value=>mutate(session,'Sobreposição alterada',()=>story.overlay=value/100)));
    controls.append(download); workspace.append(controls); card.append(workspace);
    if (story.interaction) { const interaction=document.createElement('aside'); interaction.className='devil-design-interaction-note'; interaction.innerHTML='<b>Interação para inserir no Instagram</b><p>'+esc(story.interaction)+'</p><small>O arquivo mantém este espaço livre; adicione a figurinha nativa ao publicar.</small>'; card.append(interaction); }
    const status=document.createElement('p'); status.className='devil-design-status'; status.setAttribute('aria-live','polite'); card.append(status);
    return card;
  }

  function field(labelText, type, value, changed, options = [], optionLabels = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString();persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=String(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistant',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();button.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

s = []) {
    const wrap = document.createElement('label'); wrap.className='devil-design-field'; const label=document.createElement('span');label.textContent=labelText;wrap.append(label);
    const input=document.createElement(type==='textarea'?'textarea':'input'); if(type==='select'){const select=document.createElement('select');options.forEach((option,index)=>select.add(new Option(optionLabels[index]||option||'Sem fotografia',option)));select.value=value;select.onchange=()=>changed(select.value);wrap.append(select);return wrap;}
    if(type!=='textarea')input.type=type==='color'?'color':'text'; if(type==='textarea')input.rows=4;input.value=value;input.onchange=()=>changed(input.value);wrap.append(input);return wrap;
  }
  function range(labelText,min,max,value,changed){const wrap=document.createElement('label');wrap.className='devil-design-field';const label=document.createElement('span');label.textContent=labelText+' · '+value;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=value;input.oninput=()=>{label.textContent=labelText+' · '+input.value;};input.onchange=()=>changed(Number(input.value));wrap.append(label,input);return wrap;}
  function mutate(session,label,fn){record(session,label);fn();persist(session);renderEditor(session);}
  function showStatus(card,text){const el=card?.querySelector('.devil-design-status');if(el)el.textContent=text;}
  function applyHighlights(node,layer){node.replaceChildren();const run=document.createElement('span');run.className='devil-design-text-run';if(layer.backgroundMode==='adaptive'){run.style.backgroundColor=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');run.style.padding='.12em .28em';run.style.borderRadius='.32em';}const value=String(layer.text||''),marks=(layer.highlights||[]).filter(mark=>mark.text).sort((a,b)=>b.text.length-a.text.length);if(!marks.length){run.textContent=value;node.append(run);return;}const escaped=marks.map(mark=>mark.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');if(!escaped){run.textContent=value;node.append(run);return;}const regex=new RegExp('('+escaped+')','gi');let start=0;for(const match of value.matchAll(regex)){if(match.index>start)run.append(document.createTextNode(value.slice(start,match.index)));const mark=marks.find(item=>item.text.toLowerCase()===match[0].toLowerCase()),span=document.createElement('span');span.className='devil-design-highlight';span.textContent=match[0];span.style.color=mark.color||layer.color;span.style.fontWeight=String(mark.weight||700);run.append(span);start=match.index+match[0].length;}if(start<value.length)run.append(document.createTextNode(value.slice(start)));node.append(run);}

  function renderEditor(session) {
    const log=document.querySelector('#storiesChatLog');
    if (!log) return;
    const existing=[...log.querySelectorAll('[data-design-editor]')].filter(item=>item.dataset.designEditor===session.id);
    const old=existing.shift();
    if (old) {const card=buildEditorCard(session);card.dataset.designEditor=session.id;old.replaceWith(card);existing.forEach(item=>item.remove());}
    else {const card=buildEditorCard(session);card.dataset.designEditor=session.id;log.append(card);}
  }

  function renderMessage(message, session, host) {
    if (!session?.design) return;
    if (message.designComponent === 'briefing') renderBrief(session, host);
    else if (message.designComponent === 'editor') {
      const latestEditorMessage=(session.messages||[]).filter(item=>item.designComponent==='editor').at(-1);
      if(latestEditorMessage&&(latestEditorMessage.id||latestEditorMessage) !== (message.id||message))return;
      const card=buildEditorCard(session);card.dataset.designEditor=session.id;host.append(card);
    }
  }

  function begin(session) {
    if (session.design?.contentSessionId === (session.contentSessionId || session.id)) return;
    session.design=createDesignState(session.finalCopy || session.episode, session.contentSessionId || session.id);
    session.design.briefMessageId=api.uid();
    session.messages.push({id:session.design.briefMessageId,role:'assistant',content:'Perfeito. Agora vou transformar esta sequência em peças visuais, mantendo a copy exatamente como foi aprovada. Escolha um estilo abaixo, conte quais fotos quer usar ou diga “escolhe tudo pra mim”.',designComponent:'briefing'});
    persist(session);
  }

  async function start(session, requestText='', options={}) {
    const d=session.design, c=client(); if(!d||!c||d.contentSessionId!==String(session.contentSessionId||session.id))throw Error('Esta etapa de design não corresponde à conversa aberta.');ensureFrozenCopy(session);
    if(String(c.id)!==String(session.profileId))throw Error('O perfil ativo não corresponde a esta criação.');
    d.stories=Array.isArray(d.stories)?d.stories:[];d.undoStack=Array.isArray(d.undoStack)?d.undoStack:[];d.redoStack=Array.isArray(d.redoStack)?d.redoStack:[];d.versions=Array.isArray(d.versions)?d.versions:[];d.usage=Array.isArray(d.usage)?d.usage:[];
    if(d.status==='generating')return;
    if(d.direction && d.stories.length&&!options.force){d.status='ready';renderEditor(session);return;}
    let reference=selectedRef(session);
    if(!reference&&refs(session).length){const terms=normalize([session.creationBrief?.goal,session.theme,...(d.frozenCopy?.stories||[]).map(x=>[x.point,x.visual].join(' '))].join(' ')).split(/[^a-z0-9]+/).filter(x=>x.length>3);reference=refs(session).map((item,index)=>({item,index,score:normalize([item.customName,item.name,item.description].join(' ')).split(/[^a-z0-9]+/).reduce((sum,word)=>sum+(terms.includes(word)?1:0),0)})).sort((a,b)=>b.score-a.score||a.index-b.index)[0]?.item||null;if(reference)d.selectedReferenceId=reference.id;}
    d.status='generating';d.lastError='';d.failedStage='design_initialization';
    try {
      selectDesignGenerationId(d,{force:!!options.force,retry:!!options.retry,createId:api.uid});d.startedAt=new Date().toISOString();persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=String(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistant',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();button.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

);persist(session);renderEditor(session);
      d.failedStage='reference_loading';
      const analysisWasAlreadyPending=reference?.analysisStatus==='analyzing'&&!reference.analysisRequestId;if(reference&&!String(reference.description||'').trim()&&!reference.layoutAnalysis?.version&&!analysisWasAlreadyPending){try{await analyzeReference(reference)}catch(error){console.warn('DEVIL Stories reference analysis skipped; selected image will guide the layout',{profile_id:String(session.profileId||''),reference_id:String(reference.id||''),error_code:String(error.errorCode||'reference_analysis_failed')})}}
      d.failedStage='reference_image_loading';
      let images=[];
      if(reference){const loaded=await api.loadDesignReferenceImages(c,'stories',reference.customName||reference.name||'',reference.id);images=loaded.filter(item=>item.id===reference.id).slice(0,1);if(!images.length)throw Error('Não consegui carregar a referência escolhida.');}
      const photoLibrary=rankDesignPhotos(photos(session),d.frozenCopy?.stories||[],[d.preferences,requestText].filter(Boolean).join(' '),24).map(item=>({assetId:String(item.id),name:String(item.name||'').slice(0,180),description:String(item.photoDescription||'').slice(0,600),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,12):[],category:String(item.photoCategory||'').slice(0,100)}));
      const input={client:{id:String(c.id),name:c.name,profile:c.profile||{}},brandIdentity:{colors:c.branding||{},instagramHandle:c.profile?.instagramHandle||''},contentFormat:'stories',storyCount:d.frozenCopy?.stories?.length||0,objective:String(session.creationBrief?.goal||session.objective||d.frozenCopy?.objective||''),stories:(d.frozenCopy?.stories||[]).map(item=>({id:item.id,headline:item.headline||'',text:textOf(item),point:item.point||'',interaction:item.interaction||'',visual:item.visual||''})),photoLibrary,designReferenceImages:images,designPreferences:String([d.preferences,requestText].filter(Boolean).join('\n').slice(0,1200)),requestId:d.generationId};
      const profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}};
      d.failedStage='generation_request';
      const response=await fetch(api.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action:'generateDesign',requestId:d.generationId,idToken:await api.user.getIdToken(),profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input})});
      d.failedStage='generation_response_parse';
      const result=await response.json();if(!response.ok||!result.ok||!result.design)throw Object.assign(Error(result.error||'Não consegui montar os designs.'),{status:response.status,errorCode:result.error_code||'design_generation_failed'});
      if(reference&&result.design.referenceName&&result.design.referenceName!==reference.name&&result.design.referenceName!==reference.customName)throw Error('A proposta retornou uma referência diferente da que você escolheu.');
    d.failedStage='layout_build';
    const allowedPhotoIds=new Set(photos(session).map(item=>String(item.id)));const designs=layoutStories(d.frozenCopy,result.design,c.branding||{},allowedPhotoIds,reference?{...reference,userPreference:d.preferences||''}:{userPreference:d.preferences||''}).map(story=>({...story,photoAssetId:allowedPhotoIds.has(story.photoAssetId)?story.photoAssetId:''}));if(designs.length!==(d.frozenCopy?.stories||[]).length)throw Error('A proposta não corresponde à quantidade de Stories da copy aprovada.');
      d.failedStage='design_persist';
      d.direction=structuredClone(result.design);d.stories=designs;d.generationPending=false;d.status='ready';d.completedAt=new Date().toISOString();d.reference={id:reference?.id||'',name:reference?.customName||reference?.name||'Direção da marca',styleNumber:reference?.styleNumber||null};d.versions=Array.isArray(d.versions)?d.versions:[];d.versions.push({id:api.uid(),label:'Primeira composição',at:new Date().toISOString(),stories:structuredClone(designs),direction:structuredClone(result.design)});
      if(result.usage)d.usage.push({generationId:d.generationId,stage:'stories_design_direction',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),at:new Date().toISOString()});
      session.messages.push({id:api.uid(),role:'assistant',content:'Montei os Stories com a referência e a identidade do seu perfil. A copy aprovada continua preservada; você pode editar cada peça aqui ou me pedir um ajuste pelo mesmo campo de mensagem.',designComponent:'editor'});
      d.failedStage='';persist(session);renderEditor(session);await api.syncNow();
    } catch(error){d.status='error';d.generationPending=false;d.lastError=String(error.message||'Falha ao montar o design').slice(0,200);d.failedStage=d.failedStage||'design_direction';persist(session);await api.syncNow().catch(()=>{});throw error;}
  }

  function interpret(session, message) {
    const text=normalize(message), d=session.design;
    if(/o que voce acha|voce acha|sua opiniao|ficou bom|o que achou/.test(text))return {kind:'opinion'};
    if(/refaz/.test(text))return {kind:'redo'};
    if(/desfaz|volta como estava|restaura/.test(text))return {kind:'undo'};
    if(/tenta novamente|monta novamente/.test(text))return {kind:'regenerate'};
    const n=text.match(/story\s*(\d+)/);const index=n?Number(n[1])-1:d.activeStory;
    if(/estilo\s*(\d+)/.test(text))return {kind:'style',number:Number(text.match(/estilo\s*(\d+)/)[1]),request:message};
    if(/escolhe tudo|pode escolher|pode criar|pode montar|monta|cria os designs|gera o design/.test(text))return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=String(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistant',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();button.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

return {kind:'generate',request:message};
    if(!d.stories.length)return {kind:'preference',request:message};
    if(/divid|dois blocos|dois bloco|em cima.*embaixo|em cima.*em baixo/.test(text))return {kind:'split',index};
    if(/fonte|classic|deco|typewriter|maquina de escrever/.test(text)){
      let preset='classic';if(/fonte do perfil|volta.*fonte original/.test(text))preset='profile';else if(/deco|serif/.test(text))preset='deco';else if(/typewriter|maquina de escrever|datilograf/.test(text))preset='typewriter';else if(/modern|moderna/.test(text))preset='modern';else if(/strong|forte|impact/.test(text))preset='strong';
      return {kind:'font',preset,global:/todos|todas|sequencia toda|sequencia inteira|global/.test(text),index};
    }
    if(/fundinho|faixa|fundo.*texto|fundo.*frase/.test(text))return {kind:'textBackground',mode:/remove|sem fundo|desativ/.test(text)?'none':/solido|opaco/.test(text)?'solid':'translucent',global:/todos|todas|sequencia toda|global/.test(text),index};
    if(/print|depoimento|sobrepor|imagem extra|adicionar imagem/.test(text))return {kind:'overlay',index};
    if(/mostra.*foto|miniatura|galeria/.test(text))return {kind:'showPhotos',index};
    if(/foto|fotografia|imagem/.test(text))return {kind:'photo',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|em todos os stories/.test(text),request:message};
    if(/aumenta.*fonte|aumenta.*letra|texto maior/.test(text))return {kind:'patch',index,property:'fontSize',delta:8};
    if(/diminui.*fonte|diminui.*letra|texto menor/.test(text))return {kind:'patch',index,property:'fontSize',delta:-8};
    if(/centraliza/.test(text))return {kind:'patch',index,property:'align',value:'center'};
    if(/mais para baixo|desce/.test(text))return {kind:'patch',index,property:'y',delta:4};
    if(/mais para cima|sobe/.test(text))return {kind:'patch',index,property:'y',delta:-4};
    if(/destaca|destaque/.test(text)&&/(cor|identidade|marca|principal)/.test(text))return {kind:'aiPatch',index,allowGlobal:false,request:message};
if(/destaque|destaca/.test(text))return {kind:'highlight',index,target:message.match(/(?:\bpalavra\s+|\bdestaca(?:r)?\s+(?:a\s+)?(?:palavra\s+)?)([\p{L}\p{N}]+)/iu)?.[1]||''};
    if(/deixa|deixe|faz|faca|troca|muda|ajusta|melhora|melhor|mais sofisticad|mais clean|mais minimal|mais leve|mais elegante|mais respiro|composicao|composição|cor|fonte|posicao|posição|realca|realça|destaca|usa a mesma foto|varia as fotos/.test(text))return {kind:'aiPatch',index,allowGlobal:/todos os stories|a sequencia toda|a sequência toda|em todas as telas|globalmente/.test(text),request:message};
    return {kind:'chat'};
  }

  async function requestVisualPatch(session,requestText,targetStoryIndex,allowGlobal=false){
    const d=session.design,c=client();ensureFrozenCopy(session);
    if(!d.pendingPatch||d.pendingPatch.message!==requestText)d.pendingPatch={requestId:api.uid(),message:requestText};
    const requestId=d.pendingPatch.requestId,profileContext={profileId:String(c.id),client:{id:String(c.id),name:c.name,profile:c.profile||{},products:c.products||[],services:c.services||[],offers:c.offers||[]}},photoLibrary=photos(session).map(item=>({assetId:String(item.id),name:String(item.name||''),description:String(item.photoDescription||'').slice(0,500),tags:Array.isArray(item.photoTags)?item.photoTags.slice(0,10):[],category:String(item.photoCategory||'')}));
    const input={storyCount:d.stories.length,targetStoryIndex,allowGlobal,userRequest:requestText,brandIdentity:{colors:c.branding||{},fontFamily:c.branding?.fontFamily||''},photoLibrary,stories:d.stories.map(story=>({id:story.id,order:story.order,originalHeadline:story.originalHeadline,originalText:story.originalText,visualHeadline:story.visualHeadline,visualText:story.visualText,layers:story.layers.map(layer=>({id:layer.id,text:layer.text,x:layer.x,y:layer.y,width:layer.width,fontSize:layer.fontSize,color:layer.color,align:layer.align,weight:layer.weight})),background:story.background,overlay:story.overlay,photoAssetId:story.photoAssetId,photoX:story.photoX,photoY:story.photoY,photoScale:story.photoScale}))};
    d.patchTrace='requesting';persist(session);
    let response,result;try{const idToken=await api.user.getIdToken();d.patchTrace='iframe_submitting';persist(session);result=await postDesignPatchViaIframe(api.api,{action:'storiesDesignPatch',requestId,idToken,profileId:String(c.id),profileContext,contentSessionId:String(session.contentSessionId||session.id),sessionStatus:'ready_for_design',selectedSequenceId:String(session.sequenceId||d.frozenCopy?.sequenceId||''),episode:structuredClone(d.frozenCopy),input},25000);d.patchTrace='iframe_response_received';persist(session);response={ok:result.ok===true,status:200}}catch(error){d.lastError=String(error.message||'Falha no transporte do ajuste.').slice(0,240);d.patchTrace='iframe_failed';persist(session);throw error}if(!response.ok||!result.ok||!Array.isArray(result.patches)){d.lastError=String(result.error_detail||result.error||'Falha sem detalhe retornado.').slice(0,240);d.patchTrace='response_rejected';persist(session);throw Object.assign(Error(result.error||'Não consegui interpretar esse ajuste visual.'),{status:response.status,errorCode:result.error_code||'design_patch_failed',errorStage:String(result.error_stage||''),technicalError:String(result.error_detail||'').slice(0,240)});}
    const allowedPhotos=photos(session).map(item=>String(item.id)),palette=[c.branding?.primary,c.branding?.secondary,c.branding?.text,c.branding?.accent,c.branding?.background].flatMap(value=>Array.isArray(value)?value:[value]).filter(value=>/^#[0-9a-f]{6}$/i.test(String(value||''))).map(String),plan=[];
    for(const patch of result.patches){if(!Number.isInteger(patch.storyIndex)||patch.storyIndex<0||patch.storyIndex>=d.stories.length||(!allowGlobal&&targetStoryIndex>=0&&patch.storyIndex!==targetStoryIndex))throw Error('A alteração ultrapassou o Story solicitado.');if(patch.property==='photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=String(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistant',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();button.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

photoAssetId'&&patch.value&&!allowedPhotos.includes(String(patch.value)))throw Error('A foto sugerida não pertence ao perfil atual.');if(['color','background'].includes(patch.property)&&palette.length&&!palette.includes(String(patch.value)))throw Error('A cor sugerida não pertence à identidade visual cadastrada.');const layerId=patch.layerId==='story'?'story':patch.layerId,story=d.stories[patch.storyIndex];if(layerId==='story'){if(!['overlay','background','photoAssetId','photoX','photoY','photoScale'].includes(patch.property))throw Error('A alteração solicitada não é visual.');plan.push({storyIndex:patch.storyIndex,layerId:'story',storyChanges:{[patch.property]:patch.property==='photoAssetId'||patch.property==='background'?String(patch.value):Number(patch.value)}})}else{const layer=story.layers.find(item=>item.id===layerId);if(!layer||!['fontSize','x','y','width','color','align','weight','highlight'].includes(patch.property))throw Error('A alteração solicitada não é compatível com a camada visual.');plan.push({storyIndex:patch.storyIndex,layerId,highlightColor:c.branding?.primary||c.branding?.colors?.primary||'#d1a8ff',changes:{[patch.property]:['color','align','highlight'].includes(patch.property)?String(patch.value):Number(patch.value)}})}}
    record(session,'Ajuste visual por conversa');for(const patch of plan)applyDesignPatch(d,{...patch,allowedPhotoIds:allowedPhotos});d.completedPatch={message:requestText,summary:String(result.summary||'Ajuste visual aplicado.')};d.pendingPatch=null;if(result.usage)d.usage.push({generationId:requestId,stage:'stories_design_patch',model:result.model||result.usage.model||'',inputTokens:Number(result.usage.input_tokens||0),cachedInputTokens:Number(result.usage.cached_input_tokens||0),outputTokens:Number(result.usage.output_tokens||0),totalTokens:Number(result.usage.total_tokens||0),requestId,retry:false,at:new Date().toISOString()});persist(session);renderEditor(session);return result.summary||'Ajustei a composição visual mantendo a copy aprovada.';
  }

  async function handleMessage(session, message, options={}) {
    const d=session.design, intent=interpret(session,message);if(session.retry?.message===message&&d.completedPatch?.message===message)return d.completedPatch.summary;
    if(intent.kind==='aiPatch')return requestVisualPatch(session,intent.request,intent.index,intent.allowGlobal);
    if(intent.kind==='redo') {if(restore(session,d.redoStack,d.undoStack))return 'Refiz a última alteração visual.';return 'Ainda não há uma alteração para refazer.';}
    if(intent.kind==='font'){record(session,'Preset de fonte alterado pela conversa');if(intent.global){d.globalFontPreset=intent.preset;applyStoryFontPreset(d.stories,intent.preset)}else applyStoryFontPreset(d.stories,intent.preset,{storyIndex:intent.index,layerId:d.activeStory===intent.index?d.activeLayer:null});persist(session);renderEditor(session);return intent.global?'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' em todos os Stories.':'Apliquei o preset '+STORY_FONT_PRESETS[intent.preset].label+' somente ao Story '+(intent.index+1)+'.'}
    if(intent.kind==='textBackground'){const c=client()?.branding||{},color=c.secondary||c.colors?.secondary||'#241a33';record(session,'Fundo de texto alterado pela conversa');applyTextBackground(d.stories,{mode:intent.mode,color,storyIndex:intent.global?null:intent.index,layerId:intent.global||d.activeStory!==intent.index?null:d.activeLayer});if(intent.mode!=='none'){const targetStories=intent.global?d.stories:[d.stories[intent.index]];for(const part of targetStories)for(const layer of part?.layers||[])if(contrastRatio(color,layer.color)<4.5)layer.color=readableTextColor(color)}persist(session);renderEditor(session);return intent.mode==='none'?'Removi o fundo do texto conforme pediu.':'Apliquei uma faixa '+(intent.mode==='solid'?'sólida':'translúcida')+' com a cor da identidade visual '+(intent.global?'em todos os Stories.':'no Story '+(intent.index+1)+'.')}
    if(intent.kind==='split'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>d.activeStory===intent.index&&item.id===d.activeLayer)||story.layers.find(item=>item.id==='text')||story.layers.at(-1),candidate=structuredClone(layer),second=splitTextLayer(candidate,api.uid);if(!second)return 'Esse bloco é curto demais para dividir com segurança. Você pode adicionar outro bloco e escrever o complemento.';record(session,'Texto dividido em blocos pela conversa');layer.text=candidate.text;if(/em cima.*embaixo|em cima.*em baixo/.test(normalize(message))){layer.y=24;second.y=68}else{positionSplitTextLayers(story.layers,candidate,second);layer.y=candidate.y}story.layers.splice(story.layers.indexOf(layer)+1,0,second);d.activeStory=intent.index;d.activeLayer=second.id;persist(session);renderEditor(session);return 'Dividi o texto em dois blocos independentes no Story '+(intent.index+1)+'. A copy aprovada permanece intacta.'}
    if(intent.kind==='showPhotos'){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria de miniaturas no painel do editor. Escolha visualmente a foto do perfil para este Story.'}
    if(intent.kind==='overlay'){d.activeStory=intent.index;session.design.overlayPickerOpen=true;persist(session);renderEditor(session);return 'Selecione “Adicionar imagem” para enviar um print ou escolha uma imagem da galeria para sobrepor neste Story. A imagem fica vinculada somente a esta sessão de design.'}
    if(intent.kind==='opinion'){const match=normalize(message).match(/story\s*(\d+)/),index=match?Number(match[1])-1:d.activeStory,story=d.stories[index];if(!story)return 'Ainda não montei a prévia visual. Quando ela estiver pronta, posso comentar qualquer Story sem alterar nada.';const textLayer=story.layers.find(layer=>layer.id==='text'),photo=photos(session).find(item=>item.id===story.photoAssetId),length=String(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistant',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();button.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

ng(textLayer?.text||'').length,reason=d.direction?.designReview||'';return 'No Story '+(index+1)+', '+(photo?'a foto de '+photo.name+' dá contexto visual':'o fundo está limpo')+' e o texto ocupa '+(length>260?'bastante espaço, então vale conferir o respiro':'um volume que tende a ficar confortável de ler')+'. '+(reason?reason+' ':'')+'Não alterei o design. Se quiser, posso aplicar um ajuste específico.';}
    if(intent.kind==='chat') return 'Entendi. O que você quer ajustar no visual? Posso mexer em um Story específico ou na sequência toda, mantendo a copy original guardada.';
    if(intent.kind==='preference'){d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);return 'Anotei suas preferências. Quando estiver pronta, escolha um estilo ou me diga “pode montar” para eu criar as peças.';}
    if(intent.kind==='style') {const ref=refs(session).find(item=>Number(item.styleNumber)===intent.number);if(!ref)return 'Não encontrei esse número entre os estilos de Stories deste perfil. Escolha um dos estilos exibidos ou deixe que eu selecione.';if(d.direction&&d.stories.length){record(session,'Direção visual alterada');d.direction=null;d.stories=[];d.generationId=api.uid();d.generationPending=false;d.status='briefing';}d.selectedReferenceId=ref.id;d.preferences=[d.preferences,message].filter(Boolean).join('\n').slice(0,1200);persist(session);if(/escolhe tudo|pode montar|pode criar|pode escolher|escolhe as fotos|escolhe a foto|gera|cria os designs|monta os stories/.test(normalize(message))){await start(session,message);return 'Apliquei o Estilo '+String(ref.styleNumber).padStart(2,'0')+' e montei os visuais, mantendo a copy aprovada.';}return 'Anotei o Estilo '+String(ref.styleNumber).padStart(2,'0')+'. Você pode complementar as preferências no campo ou dizer “pode montar” quando quiser iniciar.';}
    if(intent.kind==='generate'||intent.kind==='regenerate') {if(d.status==='error'&&d.direction&&d.stories.length&&!d.generationPending){d.status='ready';persist(session);renderEditor(session);return 'Os Stories visuais j\u00e1 estavam montados; preservei o resultado e n\u00e3o gerei novamente.';}if(intent.request&&!d.preferences.includes(intent.request))d.preferences=[d.preferences,intent.request].filter(Boolean).join('\n').slice(0,1200);await start(session,intent.request||'',{force:intent.kind==='regenerate'||(!!d.direction&&!d.generationPending),retry:!!options.retry});return 'Os Stories visuais est\u00e3o prontos. Voc\u00ea pode selecionar uma pe\u00e7a, editar manualmente ou me pedir um ajuste pontual.';}
    if(intent.kind==='undo') {if(restore(session,d.undoStack,d.redoStack))return 'Desfiz a última alteração visual.';return 'Ainda não há uma alteração visual para desfazer.';}
    if(intent.kind==='patch') {const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id===d.activeLayer)||story.layers.at(-1);record(session,'Ajuste visual pedido na conversa');if(intent.property==='fontSize')layer.fontSize=clamp(layer.fontSize+intent.delta,28,112,layer.fontSize);if(intent.property==='y')layer.y=clamp(layer.y+intent.delta,8,90,layer.y);if(intent.property==='align')layer.align='center';persist(session);renderEditor(session);return 'Ajustei somente o Story '+(intent.index+1)+' e preservei a copy e os outros Stories.';}
    if(intent.kind==='highlight'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const layer=story.layers.find(item=>item.id==='text');const target=intent.target;if(!target||!layer.text.toLowerCase().includes(target.toLowerCase()))return 'Não encontrei essa palavra no texto visual selecionado. Me diga qual palavra quer destacar.';record(session,'Palavra destacada');layer.highlights=[...(layer.highlights||[]),{text:target,color:client()?.branding?.primary||'#d6c29b',weight:700}];persist(session);renderEditor(session);return 'Marquei “'+target+'” para destaque no Story '+(intent.index+1)+'.';}
    if(intent.kind==='photo'){const story=d.stories[intent.index];if(!story)return 'Não localizei esse Story no design atual.';const query=normalize(message.replace(/story\s*\d+/,'').replace(/foto|fotografia|imagem|troca|quero|aquela|minha|do|da|no|na|por|uma|para|me|mostra|com|miniatura/g,' ')).trim(),matches=photos(session).map(item=>({item,score:normalize([item.name,item.photoDescription,item.photoCategory,...(item.photoTags||[])].join(' ')).split(/\s+/).filter(word=>word.length>2&&query.includes(word)).length})).sort((a,b)=>b.score-a.score);if(!query||!matches.length||matches[0].score===0){d.activeStory=intent.index;session.design.photoPickerOpen=true;persist(session);renderEditor(session);return 'Abri a galeria com miniaturas. Escolha visualmente a foto para o Story '+(intent.index+1)+'.';}record(session,'Fotografia trocada');const targets=intent.allowGlobal?d.stories:[story];targets.forEach(part=>part.photoAssetId=matches[0].item.id);persist(session);renderEditor(session);return intent.allowGlobal?'Apliquei a foto compatível em toda a sequência. Você pode variar cada Story nos controles.':'Troquei a foto do Story '+(intent.index+1)+' pela que mais corresponde à sua descrição.';}
  }

  async function handleSend(session,message){
    if(session.retry?.running){
      const existing=completedRetryReply(session.messages,message);
      if(existing){session.awaitingRevision=false;session.retry=null;session.pendingMessage='';persist(session);Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));return existing.content||'';}
    }
    const retry=!!(session.retry?.phase==='design'&&session.retry?.running===true&&session.retry?.status==='running');
    const result=await handleMessage(session,message,{retry});
    session.messages.push({id:api.uid(),role:'assistant',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();button.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

t',content:result});session.awaitingRevision=false;session.retry=null;session.pendingMessage='';if(session.design.completedPatch)session.design.completedPatch=null;persist(session);
    Promise.resolve().then(()=>api.syncNow?.()).catch(error=>console.warn('DEVIL Stories sync deferred',{contentSessionId:session.id,errorCode:String(error.errorCode||'sync_failed')}));
    return result;
  }

  async function rasterize(session,story){
    ensureFrozenCopy(session);if(document.fonts?.ready)await document.fonts.ready;
    const canvas=document.createElement('canvas');canvas.width=STORY_W;canvas.height=STORY_H;const ctx=canvas.getContext('2d');
    ctx.fillStyle=story.background||'#292724';ctx.fillRect(0,0,STORY_W,STORY_H);
    const photo=editorAssets(session).find(item=>item.id===story.photoAssetId);
    if(photo){const blob=await api.loadProfileAssetFile(photo),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const scale=Math.max(STORY_W/image.width,STORY_H/image.height)*(story.photoScale||1),width=image.width*scale,height=image.height*scale;ctx.drawImage(image,(STORY_W-width)*(story.photoX??50)/100,(STORY_H-height)*(story.photoY??50)/100,width,height);}finally{URL.revokeObjectURL(url)}}
    const shade=ctx.createLinearGradient(0,0,0,STORY_H);shade.addColorStop(0,'rgba(0,0,0,'+Math.min(.8,story.overlay||0)+')');shade.addColorStop(1,'rgba(0,0,0,'+Math.min(.86,(story.overlay||0)+.2)+')');ctx.fillStyle=shade;ctx.fillRect(0,0,STORY_W,STORY_H);
    for(const overlay of story.overlays||[]){const asset=editorAssets(session).find(item=>String(item.id)===String(overlay.assetId));if(!asset)continue;const blob=await api.loadProfileAssetFile(asset),url=URL.createObjectURL(blob),image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const width=STORY_W*Number(overlay.width||34)/100,height=width*image.height/image.width,cx=STORY_W*Number(overlay.x??50)/100,cy=STORY_H*Number(overlay.y??50)/100,radius=Math.min(width,height)*Number(overlay.borderRadius||0)/100;ctx.save();if(overlay.shadow){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=28;ctx.shadowOffsetY=12}ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.clip();ctx.drawImage(image,cx-width/2,cy-height/2,width,height);ctx.restore();if(Number(overlay.borderWidth||0)>0){ctx.save();ctx.strokeStyle=overlay.borderColor||'#fff';ctx.lineWidth=Number(overlay.borderWidth);ctx.beginPath();ctx.roundRect(cx-width/2,cy-height/2,width,height,radius);ctx.stroke();ctx.restore()}}finally{URL.revokeObjectURL(url)}}
    for(const layer of story.layers){
      const center=STORY_W*layer.x/100,width=STORY_W*layer.width/100,align=layer.align||'center';
      const profileFont=client()?.branding?.fontFamily||getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g,'')||'Arial';
      const requested=resolveStoryFont(layer.fontPreset,profileFont),font=resolveCanvasStoryFont(layer.fontPreset,profileFont,document.fonts);if(font!==requested)session.design.fontWarning=requested;
      const lines=measureStoryTextLines(ctx,layer,font,width),lineHeight=layer.fontSize*resolveStoryLineHeight(layer),padding=Number(layer.boxPadding||8)*1.08;
      ctx.save();ctx.textBaseline='top';ctx.letterSpacing=(resolveStoryLetterSpacing(layer)*layer.fontSize)+'px';
      if(layer.backgroundMode==='solid'||layer.backgroundMode==='translucent'){const height=lines.length*lineHeight+2*padding;ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#0f0f0f',layer.backgroundMode);ctx.beginPath();ctx.roundRect(center-width/2,STORY_H*layer.y/100-padding,width,height,Math.min(18,padding));ctx.fill();}
      let y=STORY_H*layer.y/100;
      for(const line of lines){const lineWidth=line.reduce((sum,item)=>sum+item.gap+item.textWidth,0),visibleWidth=Math.max(0,lineWidth-(line.at(-1)?.gap||0));let x=align==='left'?center-width/2:align==='right'?center+width/2-visibleWidth:center-visibleWidth/2;
        if(layer.backgroundMode==='adaptive'&&visibleWidth){ctx.fillStyle=resolveTextBandColor(layer.backgroundColor||'#241a33','solid');const inset=padding||layer.fontSize*.14;ctx.beginPath();ctx.roundRect(x-inset,y-inset,visibleWidth+2*inset,lineHeight+2*inset,Math.min(layer.fontSize*.36,inset+4));ctx.fill();}
        for(const item of line){ctx.font=canvasFontSpec(item.mark?(item.mark.weight||700):resolveStoryWeight(layer),layer.fontSize,font);ctx.fillStyle=item.mark?.color||layer.color;ctx.fillText(item.word,x,y);x+=item.textWidth+item.gap;}y+=lineHeight;
      }ctx.restore();
    }
    return canvas;
  }
  async function exportOne(session,story){const canvas=await rasterize(session,story);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(blob,'story-'+String(story.order).padStart(2,'0')+'.png');}
  async function exportSequence(session){const files=[];for(const story of session.design.stories){const canvas=await rasterize(session,story),blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));files.push({name:'story-'+String(story.order).padStart(2,'0')+'.png',bytes:new Uint8Array(await blob.arrayBuffer())});if(story.interaction)files.push({name:'story-'+String(story.order).padStart(2,'0')+'-interacao.txt',bytes:new TextEncoder().encode('Adicionar no Instagram como figurinha nativa:\n\n'+story.interaction+'\n')});}download(createZip(files),'devil-stories.zip');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}

  document.addEventListener('click',async event=>{const button=event.target.closest('[data-design-analyze]');if(!button)return;const reference=(state().designReferences||[]).find(item=>item.id===button.dataset.designAnalyze);if(!reference||reference.format!=='stories')return;event.preventDefault();event.stopImmediatePropagation();button.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

tton.disabled=true;const status=document.querySelector('#designBankStatus');if(status)status.textContent='A Devil está lendo a referência visual...';try{await analyzeReference(reference);if(status)status.textContent='Leitura visual salva para este estilo.';}catch(error){if(status)status.textContent=error.message||'Não consegui analisar esta referência.';}finally{button.disabled=false;}},true);
  window.addEventListener('devil-design-reference-added',event=>{const reference=(state().designReferences||[]).find(item=>item.id===event.detail?.referenceId);if(!reference||reference.format!=='stories')return;analyzeReference(reference).catch(error=>{const status=document.querySelector('#designBankStatus');if(status)status.textContent=error.message||'Não consegui analisar a nova referência.';});});

  window.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='z')return;const target=event.target;if(target?.matches?.('textarea,input,[contenteditable="true"]'))return;const session=state().storySessions?.[client()?.id]?.[currentSessionId];if(!session?.design?.stories?.length)return;event.preventDefault();restore(session,event.shiftKey?session.design.redoStack:session.design.undoStack,event.shiftKey?session.design.undoStack:session.design.redoStack);});

  return {
    begin,
    render(session){currentSessionId=session?.id||'';},
    renderMessage,
    renderEditor,
    handleSend,
    attachAttachments,
    analyzeReference,
    normalizeStoryNarrativeCopy
  };
}

