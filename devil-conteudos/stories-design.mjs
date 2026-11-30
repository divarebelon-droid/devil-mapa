const DESIGN_VERSION = 1;
const STORY_W = 1080;
const STORY_H = 1920;

export function repairLegacyEncodingForDisplay(value) {
  let text = String(value ?? '');
  const windows1252 = {'€':0x80,'‚':0x82,'ƒ':0x83,'„':0x84,'…':0x85,'†':0x86,'‡':0x87,'ˆ':0x88,'‰':0x89,'Š':0x8a,'‹':0x8b,'Œ':0x8c,'Ž':0x8e,'‘':0x91,'’':0x92,'“':0x93,'”':0x94,'•':0x95,'–':0x96,'—':0x97,'˜':0x98,'™':0x99,'š':0x9a,'›':0x9b,'œ':0x9c,'ž':0x9e,'Ÿ':0x9f};
  for (let pass = 0; pass < 3; pass++) {
    const repaired = text.replace(/(?:Ã[\u00a0-\u00ff\u0192\u2010-\u203f]|Â[\u00a0-\u00ff\u0192\u2010-\u203f]|â€[™œž“”‘’])/g, token => {
      try {
        const bytes=[...token].map(char=>{const code=char.charCodeAt(0);if(code<=0xff)return code;if(windows1252[char]!==undefined)return windows1252[char];throw Error('not a Windows-1252 byte')});
        return new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes));
      } catch { return token; }
    });
    if (repaired === text) break;
    text = repaired;
  }
  return text;
}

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
  const paragraphs=repairLegacyEncodingForDisplay(layer?.text||'').split(/\r?\n/),lines=[],size=Number(layer?.fontSize)||48,spacing=resolveStoryLetterSpacing(layer)*size,marks=(layer?.highlights||[]).map(mark=>({...mark,text:repairLegacyEncodingForDisplay(mark.text)}));
  for(const paragraph of paragraphs){const words=paragraph.split(/\s+/).filter(Boolean);if(!words.length){lines.push([]);continue;}let row=[],width=0;for(const word of words){const mark=marks.find(item=>item.text&&word.toLowerCase().includes(String(item.text).toLowerCase()));ctx.font=canvasFontSpec(mark?(mark.weight||700):resolveStoryWeight(layer),size,fontFamily);const textWidth=ctx.measureText(word).width+Math.max(0,word.length-1)*spacing;let gap=row.length?ctx.measureText(' ').width+spacing:0;if(row.length&&width+gap+textWidth>maxWidth){lines.push(row);row=[];width=0;gap=0;}row.push({word,mark,textWidth,gap});width+=gap+textWidth;}lines.push(row);}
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
    else if (key === '