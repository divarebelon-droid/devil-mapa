import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesignState,applyDesignPatch,layoutStories,rankDesignPhotos,createZip,completedRetryReply,selectDesignGenerationId,STORY_FONT_PRESETS,resolveStoryFont,resolveTextBandColor,canvasFontSpec,readableTextColor,applyStoryFontPreset,applyTextBackground,splitTextLayer,positionSplitTextLayers,createOverlayImage,suggestTextLayerY,resolveReferenceStoryStyle,normalizeStoryNarrativeCopy,resolveStoryWeight,resolveStoryLineHeight,measureStoryTextLines} from './stories-design.mjs';
import {recoverOrphanedStoriesRequest,shouldRenderStoriesRetry,clearAnsweredStoriesRetry} from './stories-copy.js';

test('snapshot design preserves copy and session identity',()=>{
 const copy={sequenceId:'SEQ_X',stories:[{id:'s1',text:'Copy aprovada',point:'Ponto real'}]};
 const design=createDesignState(copy,'session-original');copy.stories[0].text='alterada fora do design';
 assert.equal(design.contentSessionId,'session-original');assert.equal(design.frozenCopy.stories[0].text,'Copy aprovada');
});

test('patch changes only approved visual fields on the named story layer',()=>{
 const state={stories:[{layers:[{id:'text',fontSize:48,x:50,y:50,color:'#ffffff'}]},{layers:[{id:'text',fontSize:52,x:45,y:40,color:'#ffffff'}]}]};
 assert.equal(applyDesignPatch(state,{storyIndex:0,layerId:'text',changes:{fontSize:60,x:110,text:'nope',assetId:'foreign'}}),true);
 assert.equal(state.stories[0].layers[0].fontSize,60);assert.equal(state.stories[0].layers[0].x,95);assert.equal(state.stories[1].layers[0].fontSize,52);assert.equal(state.stories[0].layers[0].assetId,undefined);
});

test('layout retains all approved stories and rejects photo ids outside the profile allowlist',()=>{
 const copy={stories:[{text:'A',point:'A'},{text:'B',point:'B'}]},direction={layouts:[{},{}],photoAssignments:[{storyIndex:0,assetId:'foreign'},{storyIndex:1,assetId:'own'}]};
 const result=layoutStories(copy,direction,{},new Set(['own']));assert.equal(result.length,2);assert.equal(result[0].originalText,'A');assert.equal(result[0].photoAssetId,'');assert.equal(result[1].photoAssetId,'own');
});

test('photo ranking keeps the most relevant profile assets and enforces the context limit',()=>{
 const assets=Array.from({length:40},(_,index)=>({id:'photo-'+index,name:index===31?'Bastidor reunião consultoria':'Foto '+index,photoDescription:index===31?'mesa de reunião e planejamento estratégico':'retrato em fundo neutro',photoTags:index===31?['consultoria','reunião']:[]}));
 const ranked=rankDesignPhotos(assets,[{point:'Bastidor',headline:'Consultoria',text:'Reunião de planejamento'}],'',24);
 assert.equal(ranked.length,24);assert.equal(ranked[0].id,'photo-31');
});

test('visual layer metadata carries reference background mode without changing copy',()=>{
 const copy={stories:[{id:'s1',headline:'Abertura',text:'Copy aprovada',point:'Ponto de partida'}]};
 const result=layoutStories(copy,{layouts:[{backgroundMode:'translucent',boxPadding:8}]},{primary:'#ffffff'});
 assert.equal(result[0].layers[1].backgroundMode,'translucent');assert.equal(result[0].layers[1].boxPadding,8);assert.equal(result[0].originalText,'Copy aprovada');
});

test('reference-aware layout uses sequence point and white band without changing approved copy',()=>{
 const copy={stories:[{id:'s1',headline:'',point:'Ponto de Partida',text:'Copy aprovada'}]};
 const result=layoutStories(copy,{layouts:[{headlineY:78,textY:38,backgroundMode:'translucent'}]},{primary:'#d1a8ff',secondary:'#241a33',text:'#fff8f1'},null,'Título centralizado na parte superior. A frase fica em uma faixa branca.');
 assert.equal(result[0].layers[0].text,'Ponto de Partida');
 assert.equal(result[0].layers[0].y,16);
 assert.equal(result[0].layers[1].backgroundMode,'solid');
 assert.equal(result[0].layers[1].backgroundColor,'#fff8f1');
 assert.equal(result[0].layers[1].color,'#241a33');
 assert.equal(result[0].originalText,'Copy aprovada');
 assert.equal(copy.stories[0].text,'Copy aprovada');
});

test('generated text layer stays inside horizontal safe margins',()=>{
 const copy={stories:[{text:'Copy',point:'Ponto'}]};
 const result=layoutStories(copy,{layouts:[{textX:90,textWidth:88}]},{},null,'');
 assert.equal(result[0].layers.at(-1).x,52);
});

test('ZIP writes an ordered archive with proper local and central signatures',async()=>{
 const blob=createZip([{name:'story-01.txt',bytes:new TextEncoder().encode('primeira')},{name:'story-02.txt',bytes:new TextEncoder().encode('segunda')}]);const bytes=new Uint8Array(await blob.arrayBuffer());const view=new DataView(bytes.buffer);assert.equal(view.getUint32(0,true),0x04034b50);assert.equal(view.getUint32(bytes.length-22,true),0x06054b50);assert.equal(view.getUint16(bytes.length-14,true),2);
});

test('retry recognizes a completed answer only for the latest matching user message',()=>{
 const messages=[{role:'user',content:'Montar'},{role:'assistant',content:'Pronto'},{role:'user',content:'Montar'}];
 assert.equal(completedRetryReply(messages,'Montar'),null);
 messages.push({role:'assistant',content:'Pronto sem nova chamada'});
 assert.equal(completedRetryReply(messages,'Montar').content,'Pronto sem nova chamada');
});

test('design retry reuses its generation id while an explicit regeneration gets a new one',()=>{
 const design={generationId:'generation-original',generationPending:false};let next=0;
 assert.equal(selectDesignGenerationId(design,{retry:true,createId:()=>`new-${++next}`}), 'generation-original');
 assert.equal(design.generationPending,true);assert.equal(next,0);
 assert.equal(selectDesignGenerationId(design,{force:true,createId:()=>`new-${++next}`}), 'new-1');
 assert.equal(design.generationPending,true);
});

test('font presets preserve the profile default and can target all stories or one story',()=>{
 const stories=[{layers:[{id:'headline',fontPreset:'profile'},{id:'text',fontPreset:'profile'}]},{layers:[{id:'text',fontPreset:'profile'}]}];
 assert.equal(resolveStoryFont('profile','Brand Sans'),'Brand Sans');assert.equal(resolveStoryFont('classic','Brand Sans'),STORY_FONT_PRESETS.classic.family);
 assert.equal(applyStoryFontPreset(stories,'classic'),3);assert.ok(stories.every(story=>story.layers.every(layer=>layer.fontPreset==='classic')));
 assert.equal(applyStoryFontPreset(stories,'deco',{storyIndex:1}),1);assert.equal(stories[0].layers[0].fontPreset,'classic');assert.equal(stories[1].layers[0].fontPreset,'deco');
});

test('Instagram style reference selects native preset unless the person explicitly asks for profile font',()=>{
 const native=resolveReferenceStoryStyle({reference:{nativeInstagram:true,name:'Story referência'}});
 assert.equal(native.source,'instagram-native-reference');assert.equal(native.fontPreset,'classic');assert.equal(native.backgroundMode,'adaptive');
 assert.equal(resolveReferenceStoryStyle({reference:{description:'Story Instagram com letra geométrica Deco'}}).fontPreset,'deco');
 assert.deepEqual(resolveReferenceStoryStyle({reference:{nativeInstagram:true},userPreference:'Quero usar minha fonte da identidade visual'}),{fontPreset:'profile',backgroundMode:null,source:'explicit-user-preference'});
 assert.equal(resolveReferenceStoryStyle({reference:{nativeInstagram:true},userPreference:'Quero fonte Deco'}).fontPreset,'deco');
 const explicitLayout=layoutStories({stories:[{text:'Texto aprovado'}]},{},{},null,{userPreference:'Quero fonte Deco'});
 assert.equal(explicitLayout[0].layers.find(layer=>layer.id==='text').fontPreset,'deco');
});

test('narrative continuation moves into the final visual Story without mutating approved copy or moving a question',()=>{
 const approved={stories:[{id:'s1',text:'Texto aprovado'}],closingLine:'A conversa continua a partir daqui.'};
 const normalized=normalizeStoryNarrativeCopy(approved);
 assert.equal(normalized.stories[0].text,'Texto aprovado\nA conversa continua a partir daqui.');assert.equal(approved.stories[0].text,'Texto aprovado');assert.equal(approved.closingLine,'A conversa continua a partir daqui.');
 const conversational=normalizeStoryNarrativeCopy({...approved,closingLine:'O que você acha?'});assert.equal(conversational.closingLine,'O que você acha?');assert.equal(conversational.stories[0].text,'Texto aprovado');
});

test('Deco and Classic use distinct typography metrics and line wrapping respects the Story width',()=>{
 assert.equal(resolveStoryWeight({fontPreset:'deco',weight:500}),400);assert.equal(resolveStoryWeight({fontPreset:'classic',weight:400}),700);assert.notEqual(resolveStoryLineHeight({fontPreset:'deco'}),resolveStoryLineHeight({fontPreset:'classic'}));
 const ctx={font:'',measureText(value){return{width:String(value).length*10}}};const lines=measureStoryTextLines(ctx,{text:'uma frase visual para leitura',fontSize:20,fontPreset:'classic'},'Arial',85);
 assert.ok(lines.length>1);assert.ok(lines.every(line=>line.reduce((sum,word)=>sum+word.gap+word.textWidth,0)<=85));
});

test('adaptive text background applies globally or to a single Story without touching approved copy',()=>{
 const stories=[{layers:[{id:'a',text:'Texto 1',backgroundMode:'none'}]},{layers:[{id:'b',text:'Texto 2',backgroundMode:'none'}]}];
 assert.equal(applyTextBackground(stories,{mode:'adaptive',color:'#222222'}),2);assert.ok(stories.every(story=>story.layers[0].backgroundMode==='adaptive'));
 assert.equal(applyTextBackground(stories,{mode:'none',storyIndex:1,layerId:'b'}),1);assert.equal(stories[0].layers[0].backgroundMode,'adaptive');assert.equal(stories[1].layers[0].backgroundMode,'none');
});

test('canvas font shorthand preserves multiword family names and fallback lists',()=>{
 assert.equal(canvasFontSpec(700,48,'Arial Black, Impact, sans-serif'),'700 48px "Arial Black", Impact, sans-serif');
 assert.equal(canvasFontSpec(500,14,'Georgia'),'500 14px Georgia');
});

test('text background selects a readable text color for light and dark fills',()=>{
 assert.equal(readableTextColor('#ffffff'),'#1d1b18');
 assert.equal(readableTextColor('#241a33'),'#ffffff');
});

test('text bands validate palette color and support translucent, solid and none modes',()=>{
 const stories=[{layers:[{id:'text',text:'A',backgroundMode:'none'}]},{layers:[{id:'text',text:'B',backgroundMode:'none'}]}];
 assert.equal(applyTextBackground(stories,{mode:'translucent',color:'#241a33',storyIndex:1,layerId:'text'}),1);
 assert.equal(stories[0].layers[0].backgroundMode,'none');assert.equal(stories[1].layers[0].backgroundMode,'translucent');
 assert.equal(resolveTextBandColor('#241a33','translucent'),'rgba(36,26,51,.76)');assert.equal(resolveTextBandColor('#ffffff','solid'),'rgb(255,255,255)');
 assert.equal(applyTextBackground(stories,{mode:'solid',color:'red'}),0);assert.equal(applyTextBackground(stories,{mode:'none'}),2);
});

test('splitting a visual text layer creates an independent second block without touching frozen copy',()=>{
 const layer={id:'text',text:'Primeira frase com contexto. Segunda frase com uma conclusão.',x:50,y:40,width:80,fontSize:48,color:'#fff',highlights:[]};const original=layer.text;
 const second=splitTextLayer(layer,()=> 'text-two');assert.ok(second);assert.equal(second.id,'text-two');assert.equal(layer.text+' '+second.text,original);assert.notEqual(second,layer);assert.equal(second.x,50);assert.ok(second.y>layer.y);
});

test('split placement chooses a free vertical gap instead of overlapping a block at the lower edge',()=>{
 const layers=[{id:'headline',y:16},{id:'text',y:72},{id:'active',y:88}];const nextY=suggestTextLayerY(layers.filter(layer=>layer.id!=='active'));
 assert.ok(nextY>=12&&nextY<=88);assert.notEqual(nextY,88);assert.ok(!layers.filter(layer=>layer.id!=='active').some(layer=>layer.y===nextY));
});

test('overlay image metadata is isolated and has editable position and size defaults',()=>{
 const overlay=createOverlayImage({id:'profile-photo-1',name:'Depoimento.png'},()=> 'overlay-1');
 assert.deepEqual(overlay,{id:'overlay-1',assetId:'profile-photo-1',name:'Depoimento.png',x:50,y:50,width:34,borderRadius:3,borderColor:'#ffffff',borderWidth:0,shadow:true});
 assert.equal(createOverlayImage({name:'sem id'}),null);
});

test('split text blocks are laid out without overlapping and stay inside the Story canvas',()=>{
 for(const y of [72,88]){
  const first={id:'active',text:'Quero saber como você enxerga isso.',fontSize:66,width:88,y,backgroundMode:'translucent',boxPadding:14};
  const story=[{id:'headline',text:'Ponto Intermediário',fontSize:54,width:84,y:16},{id:'other',text:'Este é um bloco independente de texto.',fontSize:48,width:84,y:44},first];
  const candidate=structuredClone(first),second=splitTextLayer(candidate,()=> 'second');
  assert.ok(second);
  const positions=positionSplitTextLayers(story,candidate,second);
  assert.ok(positions.secondY-positions.firstY>=12);
  assert.ok(positions.secondY<=88);
  assert.equal(candidate.y,positions.firstY);
  assert.equal(second.y,positions.secondY);
 }
});

test('new text blocks start in the largest free vertical gap',()=>{
 assert.equal(suggestTextLayerY([{y:16},{y:72}]),44);
 assert.equal(suggestTextLayerY([{y:16},{y:44},{y:72}]),30);
 assert.equal(suggestTextLayerY([]),50);
});

test('interrupted Stories request recovers as same-session retry without replaying message',()=>{const session={id:'session-1',awaitingRevision:true,pendingMessage:'montar',retry:{phase:'design',message:'montar',running:false}};assert.equal(recoverOrphanedStoriesRequest(session),true);assert.equal(session.awaitingRevision,false);assert.equal(session.pendingMessage,'');assert.equal(session.retry.status,'failed');assert.equal(session.retry.message,'montar');assert.equal(session.id,'session-1');assert.equal(recoverOrphanedStoriesRequest(session),false);const running={awaitingRevision:true,retry:{message:'montar',running:true}};assert.equal(recoverOrphanedStoriesRequest(running),false);assert.equal(running.awaitingRevision,true);const inFlight={awaitingRevision:true,retry:{message:'montar',status:'running',running:false}};assert.equal(recoverOrphanedStoriesRequest(inFlight),false);assert.equal(inFlight.awaitingRevision,true);const interruptedDesign={id:'same-session',awaitingRevision:false,pendingMessage:'montar',retry:{phase:'design',message:'montar',status:'failed',running:false},design:{status:'generating',generationId:'same-generation',generationPending:true}};assert.equal(recoverOrphanedStoriesRequest(interruptedDesign),true);assert.equal(interruptedDesign.design.status,'error');assert.equal(interruptedDesign.design.generationId,'same-generation');assert.equal(interruptedDesign.design.generationPending,false)});

test('hides a stale retry when its accepted user message already has a Devil response',()=>{
 const session={awaitingRevision:false,pendingMessage:'',retry:{message:'okay',status:'failed',running:false},messages:[{role:'user',content:'okay'},{role:'assistant',content:'Entendi.'}]};
 assert.equal(shouldRenderStoriesRetry(session,false),false);
 assert.equal(clearAnsweredStoriesRetry(session),true);
 assert.equal(session.retry,null);
 assert.equal(session.pendingMessage,'');
 const pending={awaitingRevision:true,retry:{message:'pergunta',status:'failed',running:false},messages:[{role:'user',content:'pergunta'}]};
 assert.equal(shouldRenderStoriesRetry(pending,true),false);
 assert.equal(clearAnsweredStoriesRetry(pending),false);
});


:'text',fontPreset:'profile'}]}];
 assert.equal(resolveStoryFont('profile','Brand Sans'),'Brand Sans');assert.equal(resolveStoryFont('classic','Brand Sans'),STORY_FONT_PRESETS.classic.family);
 assert.equal(applyStoryFontPreset(stories,'classic'),3);assert.ok(stories.every(story=>story.layers.every(layer=>layer.fontPreset==='classic')));
 assert.equal(applyStoryFontPreset(stories,'deco',{storyIndex:1}),1);assert.equal(stories[0].layers[0].fontPreset,'classic');assert.equal(stories[1].layers[0].fontPreset,'deco');
});

test('Instagram style reference selects native preset unless the person explicitly asks for profile font',()=>{
 const native=resolveReferenceStoryStyle({reference:{nativeInstagram:true,name:'Story referência'}});
 assert.equal(native.source,'instagram-native-reference');assert.equal(native.fontPreset,'classic');assert.equal(native.backgroundMode,'adaptive');
 assert.equal(resolveReferenceStoryStyle({reference:{description:'Story Instagram com letra geométrica Deco'}}).fontPreset,'deco');
 assert.deepEqual(resolveReferenceStoryStyle({reference:{nativeInstagram:true},userPreference:'Quero usar minha fonte da identidade visual'}),{fontPreset:'profile',backgroundMode:null,source:'explicit-user-preference'});
 assert.equal(resolveReferenceStoryStyle({reference:{nativeInstagram:true},userPreference:'Quero fonte Deco'}).fontPreset,'deco');
 const explicitLayout=layoutStories({stories:[{text:'Texto aprovado'}]},{},{},null,{userPreference:'Quero fonte Deco'});
 assert.equal(explicitLayout[0].layers.find(layer=>layer.id==='text').fontPreset,'deco');
});

test('narrative continuation moves into the final visual Story without mutating approved copy or moving a question',()=>{
 const approved={stories:[{id:'s1',text:'Texto aprovado'}],closingLine:'A conversa continua a partir daqui.'};
 const normalized=normalizeStoryNarrativeCopy(approved);
 assert.equal(normalized.stories[0].text,'Texto aprovado\nA conversa continua a partir daqui.');assert.equal(approved.stories[0].text,'Texto aprovado');assert.equal(approved.closingLine,'A conversa continua a partir daqui.');
 const conversational=normalizeStoryNarrativeCopy({...approved,closingLine:'O que você acha?'});assert.equal(conversational.closingLine,'O que você acha?');assert.equal(conversational.stories[0].text,'Texto aprovado');
});

test('Deco and Classic use distinct typography metrics and line wrapping respects the Story width',()=>{
 assert.equal(resolveStoryWeight({fontPreset:'deco',weight:500}),400);assert.equal(resolveStoryWeight({fontPreset:'classic',weight:400}),700);assert.notEqual(resolveStoryLineHeight({fontPreset:'deco'}),resolveStoryLineHeight({fontPreset:'classic'}));
 const ctx={font:'',measureText(value){return{width:String(value).length*10}}};const lines=measureStoryTextLines(ctx,{text:'uma frase visual para leitura',fontSize:20,fontPreset:'classic'},'Arial',85);
 assert.ok(lines.length>1);assert.ok(lines.every(line=>line.reduce((sum,word)=>sum+word.gap+word.textWidth,0)<=85));
});

test('adaptive text background applies globally or to a single Story without touching approved copy',()=>{
 const stories=[{layers:[{id:'a',text:'Texto 1',backgroundMode:'none'}]},{layers:[{id:'b',text:'Texto 2',backgroundMode:'none'}]}];
 assert.equal(applyTextBackground(stories,{mode:'adaptive',color:'#222222'}),2);assert.ok(stories.every(story=>story.layers[0].backgroundMode==='adaptive'));
 assert.equal(applyTextBackground(stories,{mode:'none',storyIndex:1,layerId:'b'}),1);assert.equal(stories[0].layers[0].backgroundMode,'adaptive');assert.equal(stories[1].layers[0].backgroundMode,'none');
});

test('canvas font shorthand preserves multiword family names and fallback lists',()=>{
 assert.equal(canvasFontSpec(700,48,'Arial Black, Impact, sans-serif'),'700 48px "Arial Black", Impact, sans-serif');
 assert.equal(canvasFontSpec(500,14,'Georgia'),'500 14px Georgia');
});

test('text background selects a readable text color for light and dark fills',()=>{
 assert.equal(readableTextColor('#ffffff'),'#1d1b18');
 assert.equal(readableTextColor('#241a33'),'#ffffff');
});

test('text bands validate palette color and support translucent, solid and none modes',()=>{
 const stories=[{layers:[{id:'text',text:'A',backgroundMode:'none'}]},{layers:[{id:'text',text:'B',backgroundMode:'none'}]}];
 assert.equal(applyTextBackground(stories,{mode:'translucent',color:'#241a33',storyIndex:1,layerId:'text'}),1);
 assert.equal(stories[0].layers[0].backgroundMode,'none');assert.equal(stories[1].layers[0].backgroundMode,'translucent');
 assert.equal(resolveTextBandColor('#241a33','translucent'),'rgba(36,26,51,.76)');assert.equal(resolveTextBandColor('#ffffff','solid'),'rgb(255,255,255)');
 assert.equal(applyTextBackground(stories,{mode:'solid',color:'red'}),0);assert.equal(applyTextBackground(stories,{mode:'none'}),2);
});

test('splitting a visual text layer creates an independent second block without touching frozen copy',()=>{
 const layer={id:'text',text:'Primeira frase com contexto. Segunda frase com uma conclusão.',x:50,y:40,width:80,fontSize:48,color:'#fff',highlights:[]};const original=layer.text;
 const second=splitTextLayer(layer,()=> 'text-two');assert.ok(second);assert.equal(second.id,'text-two');assert.equal(layer.text+' '+second.text,original);assert.notEqual(second,layer);assert.equal(second.x,50);assert.ok(second.y>layer.y);
});

test('split placement chooses a free vertical gap instead of overlapping a block at the lower edge',()=>{
 const layers=[{id:'headline',y:16},{id:'text',y:72},{id:'active',y:88}];const nextY=suggestTextLayerY(layers.filter(layer=>layer.id!=='active'));
 assert.ok(nextY>=12&&nextY<=88);assert.notEqual(nextY,88);assert.ok(!layers.filter(layer=>layer.id!=='active').some(layer=>layer.y===nextY));
});

test('overlay image metadata is isolated and has editable position and size defaults',()=>{
 const overlay=createOverlayImage({id:'profile-photo-1',name:'Depoimento.png'},()=> 'overlay-1');
 assert.deepEqual(overlay,{id:'overlay-1',assetId:'profile-photo-1',name:'Depoimento.png',x:50,y:50,width:34,borderRadius:3,borderColor:'#ffffff',borderWidth:0,shadow:true});
 assert.equal(createOverlayImage({name:'sem id'}),null);
});

test('split text blocks are laid out without overlapping and stay inside the Story canvas',()=>{
 for(const y of [72,88]){
  const first={id:'active',text:'Quero saber como você enxerga isso.',fontSize:66,width:88,y,backgroundMode:'translucent',boxPadding:14};
  const story=[{id:'headline',text:'Ponto Intermediário',fontSize:54,width:84,y:16},{id:'other',text:'Este é um bloco independente de texto.',fontSize:48,width:84,y:44},first];
  const candidate=structuredClone(first),second=splitTextLayer(candidate,()=> 'second');
  assert.ok(second);
  const positions=positionSplitTextLayers(story,candidate,second);
  assert.ok(positions.secondY-positions.firstY>=12);
  assert.ok(positions.secondY<=88);
  assert.equal(candidate.y,positions.firstY);
  assert.equal(second.y,positions.secondY);
 }
});

test('new text blocks start in the largest free vertical gap',()=>{
 assert.equal(suggestTextLayerY([{y:16},{y:72}]),44);
 assert.equal(suggestTextLayerY([{y:16},{y:44},{y:72}]),30);
 assert.equal(suggestTextLayerY([]),50);
});

test('interrupted Stories request recovers as same-session retry without replaying message',()=>{const session={id:'session-1',awaitingRevision:true,pendingMessage:'montar',retry:{phase:'design',message:'montar',running:false}};assert.equal(recoverOrphanedStoriesRequest(session),true);assert.equal(session.awaitingRevision,false);assert.equal(session.pendingMessage,'');assert.equal(session.retry.status,'failed');assert.equal(session.retry.message,'montar');assert.equal(session.id,'session-1');assert.equal(recoverOrphanedStoriesRequest(session),false);const running={awaitingRevision:true,retry:{message:'montar',running:true}};assert.equal(recoverOrphanedStoriesRequest(running),false);assert.equal(running.awaitingRevision,true);const inFlight={awaitingRevision:true,retry:{message:'montar',status:'running',running:false}};assert.equal(recoverOrphanedStoriesRequest(inFlight),false);assert.equal(inFlight.awaitingRevision,true);const interruptedDesign={id:'same-session',awaitingRevision:false,pendingMessage:'montar',retry:{phase:'design',message:'montar',status:'failed',running:false},design:{status:'generating',generationId:'same-generation',generationPending:true}};assert.equal(recoverOrphanedStoriesRequest(interruptedDesign),true);assert.equal(interruptedDesign.design.status,'error');assert.equal(interruptedDesign.design.generationId,'same-generation');assert.equal(interruptedDesign.design.generationPending,false)});

test('hides a stale retry when its accepted user message already has a Devil response',()=>{
 const session={awaitingRevision:false,pendingMessage:'',retry:{message:'okay',status:'failed',running:false},messages:[{role:'user',content:'okay'},{role:'assistant',content:'Entendi.'}]};
 assert.equal(shouldRenderStoriesRetry(session,false),false);
 assert.equal(clearAnsweredStoriesRetry(session),true);
 assert.equal(session.retry,null);
 assert.equal(session.pendingMessage,'');
 const pending={awaitingRevision:true,retry:{message:'pergunta',status:'failed',running:false},messages:[{role:'user',content:'pergunta'}]};
 assert.equal(shouldRenderStoriesRetry(pending,true),false);
 assert.equal(clearAnsweredStoriesRetry(pending),false);
});


ng'},()=> 'overlay-1');
 assert.deepEqual(overlay,{id:'overlay-1',assetId:'profile-photo-1',name:'Depoimento.png',x:50,y:50,width:34,borderRadius:3,borderColor:'#ffffff',borderWidth:0,shadow:true});
 assert.equal(createOverlayImage({name:'sem id'}),null);
});

test('split text blocks are laid out without overlapping and stay inside the Story canvas',()=>{
 for(const y of [72,88]){
  const first={id:'active',text:'Quero saber como você enxerga isso.',fontSize:66,width:88,y,backgroundMode:'translucent',boxPadding:14};
  const story=[{id:'headline',text:'Ponto Intermediário',fontSize:54,width:84,y:16},{id:'other',text:'Este é um bloco independente de texto.',fontSize:48,width:84,y:44},first];
  const candidate=structuredClone(first),second=splitTextLayer(candidate,()=> 'second');
  assert.ok(second);
  const positions=positionSplitTextLayers(story,candidate,second);
  assert.ok(positions.secondY-positions.firstY>=12);
  assert.ok(positions.secondY<=88);
  assert.equal(candidate.y,positions.firstY);
  assert.equal(second.y,positions.secondY);
 }
});

test('new text blocks start in the largest free vertical gap',()=>{
 assert.equal(suggestTextLayerY([{y:16},{y:72}]),44);
 assert.equal(suggestTextLayerY([{y:16},{y:44},{y:72}]),30);
 assert.equal(suggestTextLayerY([]),50);
});

test('interrupted Stories request recovers as same-session retry without replaying message',()=>{const session={id:'session-1',awaitingRevision:true,pendingMessage:'montar',retry:{phase:'design',message:'montar',running:false}};assert.equal(recoverOrphanedStoriesRequest(session),true);assert.equal(session.awaitingRevision,false);assert.equal(session.pendingMessage,'');assert.equal(session.retry.status,'failed');assert.equal(session.retry.message,'montar');assert.equal(session.id,'session-1');assert.equal(recoverOrphanedStoriesRequest(session),false);const running={awaitingRevision:true,retry:{message:'montar',running:true}};assert.equal(recoverOrphanedStoriesRequest(running),false);assert.equal(running.awaitingRevision,true);const inFlight={awaitingRevision:true,retry:{message:'montar',status:'running',running:false}};assert.equal(recoverOrphanedStoriesRequest(inFlight),false);assert.equal(inFlight.awaitingRevision,true);const interruptedDesign={id:'same-session',awaitingRevision:false,pendingMessage:'montar',retry:{phase:'design',message:'montar',status:'failed',running:false},design:{status:'generating',generationId:'same-generation',generationPending:true}};assert.equal(recoverOrphanedStoriesRequest(interruptedDesign),true);assert.equal(interruptedDesign.design.status,'error');assert.equal(interruptedDesign.design.generationId,'same-generation');assert.equal(interruptedDesign.design.generationPending,false)});

test('hides a stale retry when its accepted user message already has a Devil response',()=>{
 const session={awaitingRevision:false,pendingMessage:'',retry:{message:'okay',status:'failed',running:false},messages:[{role:'user',content:'okay'},{role:'assistant',content:'Entendi.'}]};
 assert.equal(shouldRenderStoriesRetry(session,false),false);
 assert.equal(clearAnsweredStoriesRetry(session),true);
 assert.equal(session.retry,null);
 assert.equal(session.pendingMessage,'');
 const pending={awaitingRevision:true,retry:{message:'pergunta',status:'failed',running:false},messages:[{role:'user',content:'pergunta'}]};
 assert.equal(shouldRenderStoriesRetry(pending,true),false);
 assert.equal(clearAnsweredStoriesRetry(pending),false);
});


