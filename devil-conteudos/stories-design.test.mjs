import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createDesignState,applyDesignPatch,layoutStories,rankDesignPhotos,createZip,completedRetryReply,selectDesignGenerationId,fetchDesignJson,STORY_FONT_PRESETS,resolveStoryFont,resolveTextBandColor,canvasFontSpec,readableTextColor,applyStoryFontPreset,applyTextBackground,splitTextLayer,positionSplitTextLayers,createOverlayImage,suggestTextLayerY,resolveReferenceStoryStyle,normalizeStoryNarrativeCopy,resolveStoryWeight,resolveStoryLineHeight,measureStoryTextLines,repairLegacyEncodingForDisplay,resolveStoryOverlayStops} from './stories-design.mjs';
import {STUDIO_NETWORKS,STUDIO_FORMAT_AVAILABILITY,isStudioFormatAvailable} from './studio-navigation.mjs';
import {recoverOrphanedStoriesRequest,shouldRenderStoriesRetry,clearAnsweredStoriesRetry,resolveStoryHistorySessionId,hydrateStoryHistorySession,ensureSavedStoryCopyMessage,createStoryHistoryBaseSession,attachStoryHistoryCopyForReview} from './stories-copy.js';
import {findEncodingProblems} from './encoding-check.mjs';
import {rankRelevantKnowledge,selectProfileKnowledge,mergeConversationLocalState,calculateScenario,buildStrategyHistoryBase,canApproveKnowledge,saveKnowledgeRevision,mergeStrategyAttachmentResults,findLinkedContentSession,normalizeStrategyAnalysis,normalizeStrategyContentFormat,validateStrategyFileLimits,splitKnowledgeChunks,prepareKnowledgeSyncItems,collectStrategyUsageRows} from './strategy-intelligence.mjs';
import {classifyHistoryFormat,historyMatchesFilter,historyPeriod,historyStatusLabel,compactHistorySummary,indexCanonicalHistory} from './history-view.mjs';
import {DEVIL_STORIES_COLLECTION_01,composeOfficialStory,getOfficialStoryTemplate,recommendOfficialStoryTemplate,storyTemplateThumbnail,isDevilStoriesCollectionEnabled} from './stories-collection.mjs';
import {contentHandoffKey,normaliseStorySource,recoverLegacyStorySource} from './content-handoff.mjs';

test('content handoff validates ownership and preserves the complete Stories copy',()=>{
 const episode={theme:'Tarefa real',objective:'Demonstrar um resultado',sequenceId:'SEQ_013',stories:[{point:'Ponto de Partida',text:'Copy aprovada 1'},{point:'Decisão',text:'Copy aprovada 2'}]};
 const source={taskId:'task-1',sourceContentSessionId:'story-1',userId:'user-1',profileId:'profile-1',format:'stories',title:'Tarefa real',objective:episode.objective,episode};
 const valid=normaliseStorySource(source,{profileId:'profile-1',userId:'user-1'});
 assert.equal(valid.episode.stories.length,2);assert.equal(valid.episode.sequenceId,'SEQ_013');assert.notEqual(valid.episode,episode);
 assert.equal(normaliseStorySource(source,{profileId:'profile-2',userId:'user-1'}),null);
 assert.equal(normaliseStorySource({...source,episode:{...episode,stories:[{text:' '}] }},{profileId:'profile-1',userId:'user-1'}),null);
 assert.equal(contentHandoffKey({userId:'user-1',profileId:'profile-1',taskId:'task-1',sourceContentSessionId:'story-1',strategySessionId:'strategy-1'}),'user-1::profile-1::task-1::story-1::strategy-1');
});

test('legacy strategy handoff recovers only a complete matching task copy for the same profile',()=>{
 const episode={theme:'Tarefa real',objective:'Demonstrar um resultado',sequenceId:'SEQ_013',stories:[{text:'Primeiro texto'},{text:'Segundo texto'}]};
 const strategySession={id:'strategy-1',userId:'user-1',profileId:'profile-1',messages:[{role:'user',content:'Quero trabalhar esta tarefa do Painel: Tarefa real.\n\nObjetivo: Demonstrar um resultado.\n\nFormato: Stories.\n\nCopy atual:\nPrimeiro texto\n\nSegundo texto'}]};
 const recovered=recoverLegacyStorySource({strategySession,storySessions:{one:{id:'story-1',userId:'user-1',profileId:'profile-1',type:'stories',status:'ready_for_design',episode}},history:[{kind:'content',clientId:'profile-1',contentSessionId:'story-1',id:'task-1'}],profileId:'profile-1',userId:'user-1'});
 assert.equal(recovered.taskId,'task-1');assert.equal(recovered.sourceContentSessionId,'story-1');assert.equal(recovered.episode.stories.length,2);
 assert.equal(recoverLegacyStorySource({strategySession,storySessions:{one:{id:'story-1',userId:'user-2',profileId:'profile-1',type:'stories',status:'ready_for_design',episode}},profileId:'profile-1',userId:'user-1'}),null);
 assert.equal(recoverLegacyStorySource({strategySession,storySessions:{one:{id:'story-1',userId:'user-1',profileId:'profile-1',type:'stories',status:'draft_copy',episode:{...episode,stories:[]}}},profileId:'profile-1',userId:'user-1'}),null);
});

const strategyBackendSource=[new URL('../../../../DEVIL_STORIES/copy-api/Code.gs',import.meta.url),new URL('../../DEVIL_STORIES/copy-api/Code.gs',import.meta.url)].find(url=>existsSync(url));
test('studio navigation exposes all networks and enables only Instagram Stories',()=>{
 assert.deepEqual(STUDIO_NETWORKS.map(item=>item.id),['instagram','tiktok','youtube','linkedin']);
 assert.deepEqual(STUDIO_NETWORKS.map(item=>item.formats.length),[5,3,4,4]);
 assert.equal(isStudioFormatAvailable('instagram','stories'),true);
 assert.equal(Object.values(STUDIO_FORMAT_AVAILABILITY).flatMap(formats=>Object.values(formats)).filter(Boolean).length,1);
 assert.equal(isStudioFormatAvailable('instagram','carousel'),false);
 assert.equal(isStudioFormatAvailable('tiktok','videos'),false);
 assert.equal(isStudioFormatAvailable('youtube','shorts'),false);
 assert.equal(isStudioFormatAvailable('linkedin','articles'),false);
});
test('Stories preview and PNG share the same background-overlay stops',()=>{
 const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} should be close to ${expected}`);
 close(resolveStoryOverlayStops(undefined).top,.112);close(resolveStoryOverlayStops(undefined).bottom,.32);
 close(resolveStoryOverlayStops(.5).top,.175);close(resolveStoryOverlayStops(.5).bottom,.5);
 assert.deepEqual(resolveStoryOverlayStops(0),{top:0,bottom:0});
 close(resolveStoryOverlayStops(1).top,.2625);close(resolveStoryOverlayStops(1).bottom,.75);
});
test('strategy backend keeps owner-only material analysis and allows only profile-bound strategy routes',{skip:!existsSync(strategyBackendSource)},()=>{
 const source=readFileSync(strategyBackendSource,'utf8');
 assert.match(source,/request\.action==='analyzeMaterial'[\s\S]{0,100}analysisRequestOnce_\(request,analyzeMaterial_\)/);
 assert.match(source,/request\.action==='processStrategicKnowledgeMedia'[\s\S]{0,140}analysisRequestOnce_\(request,processStrategicKnowledgeMedia_\)/);
 assert.match(source,/function processStrategicKnowledgeMedia_\(request\)[\s\S]{0,100}verifyCopyUser_\(request\.idToken\)/);
 assert.match(source,/Nunca revele nomes, identificadores[\s\S]{0,220}preserve a privacidade do perfil analisado/);
 assert.match(source,/request\.action==='strategyAnalyze'[\s\S]{0,120}analysisRequestOnce_\(request,strategyAnalyze_,verifyStrategyUser_\)/);
 assert.match(source,/request\.action==='analysisFollowup'[\s\S]{0,120}analysisRequestOnce_\(request,analysisFollowup_,verifyStrategyUser_\)/);
 assert.match(source,/const user=\(verifyUser\|\|verifyCopyUser_\)\(request\.idToken\)/);
 assert.match(source,/context\.profileId\|\|''\)!==String\(user\.clientId\|\|''\)/);
 assert.match(source,/request\.profileId\|\|''\)\!==String\(user\.clientId\|\|''\)/);
 assert.match(source,/strategicKnowledgeRelevant_\(text,5\)/);
 assert.match(source,/portalRequireOwner_\(user\);result=strategicKnowledgeSync_\(request\)/);
 assert.match(source,/const STRATEGY_AI_CONFIG = Object\.freeze\(\{model:'gpt-6-luna',analysisReasoning:'low'/);
 assert.match(source,/function strategyOpenAIResponse_\(user,request,stage,makeResponse\)[\s\S]*?if\(saved\)[\s\S]*?return\{status:cached.status,body:JSON.parse\(cached.text\|\|'\{\}'\)\}/);
 assert.match(source,/cache\.put\(cacheKey,JSON\.stringify\(\{status:status,text:text\}\),21600\)/);
});

test('approved strategic knowledge sync chunks long records without loss and ignores unapproved items',()=>{
 const original=('Aula estratégica sobre posicionamento, diferenciação e pesquisa. ').repeat(45),items=prepareKnowledgeSyncItems([{id:'material-1',title:'Aula',status:'approved',active:true,text:original,tags:['posicionamento']},{id:'material-2',title:'Pendente',status:'pending',active:true,text:'não sincronizar'}]);
 assert.ok(items.length>1);assert.ok(items.every(item=>item.text.length<=600&&item.sourceId==='material-1'));
 assert.equal(items.map(item=>item.text).join(' ').replace(/\s+/g,' ').trim(),original.replace(/\s+/g,' ').trim());
 assert.equal(new Set(items.map(item=>item.id)).size,items.length);
 assert.throws(()=>prepareKnowledgeSyncItems([{id:'huge',status:'approved',active:true,text:'x'.repeat(1000)}],{chunkSize:120,maxChunks:3}),/limite seguro/);
 assert.deepEqual(splitKnowledgeChunks(''),[]);
});

test('strategy usage includes media extraction and isolates records by owner',()=>{
 const usage={input_tokens:1400,cached_input_tokens:200,output_tokens:180,total_tokens:1580};
 const rows=collectStrategyUsageRows({p1:{s1:{userId:'owner-1',messages:[{role:'assistant',usage:{input_tokens:20},stage:'analysis'}]},s2:{userId:'owner-2',messages:[{role:'assistant',usage:{input_tokens:900},stage:'analysis'}]}}},[{ownerUid:'owner-1',title:'Aula',processingLog:[{stage:'knowledgeExtract',model:'gpt-6-luna',usage,requestId:'req-1'}]},{ownerUid:'owner-2',title:'Privado',processingLog:[{stage:'knowledgeExtract',usage:{input_tokens:500},requestId:'req-2'}]}],'owner-1');
 assert.equal(rows.length,2);assert.ok(rows.some(row=>row.message.requestId==='req-1'&&row.session.goal==='Biblioteca: Aula'));assert.ok(!rows.some(row=>row.message.requestId==='req-2'));assert.equal(rows.find(row=>row.message.requestId==='req-1').message.usage.total_tokens,1580);
});

test('media extraction snapshots the previous library version before updating review fields',()=>{
 const item={id:'kb-media',title:'Campanha base',area:'Vendas',tags:['Natal'],text:'Base original',conditions:'Original',limitations:'Não prometer',evidenceLevel:'case',status:'approved',active:true,createdAt:'2026-11-20',updatedAt:'2026-11-20',files:[]};
 const asset={id:'img-1',name:'quadro.png',kind:'image',processingStatus:'pending'};item.files.push(asset);
 const empty={id:'kb-empty',title:'Sem extração',text:'Versão intacta',versions:[],files:[]};
 assert.throws(()=>mergeStrategyAttachmentResults(empty,{id:'img-2',name:'vazio.png',kind:'image'},{summary:'',keyPoints:[]}),/não trouxe conteúdo/);
 assert.equal(empty.versions.length,0);assert.equal(empty.text,'Versão intacta');
 mergeStrategyAttachmentResults(item,asset,{summary:'Plano em três etapas.',keyPoints:['Organizar calendário'],tags:['campanha'],conditions:'Usar em dezembro',limitations:'Amostra pequena',evidenceLevel:'uncertain'},{now:'2026-12-01'});
 assert.equal(item.versions.length,1);assert.equal(item.versions[0].text,'Base original');assert.equal(item.versions[0].conditions,'Original');assert.equal(item.versions[0].status,'approved');assert.match(item.text,/Plano em três etapas/);assert.equal(item.status,'pending');assert.equal(asset.processingStatus,'processed');assert.equal(item.processingStatus,'text_ready');assert.ok(item.tags.includes('campanha'));
});

test('encoding audit catches mojibake and question-mark replacement inside Portuguese words',()=>{
 assert.deepEqual(findEncodingProblems('Anexar \u00e1udio e concluir grava\u00e7\u00e3o.','enhance.js'),[]);
 assert.ok(findEncodingProblems('Concluir grava??o.','enhance.js').length);
 assert.deepEqual(findEncodingProblems('Anexar \u00e1udio e concluir grava\u00e7\u00e3o.','enhance.js'),[]);
});

test('snapshot design preserves copy and session identity',()=>{
 const copy={sequenceId:'SEQ_X',stories:[{id:'s1',text:'Copy aprovada',point:'Ponto real'}]};
 const design=createDesignState(copy,'session-original');copy.stories[0].text='alterada fora do design';
 assert.equal(design.contentSessionId,'session-original');assert.equal(design.frozenCopy.stories[0].text,'Copy aprovada');
});

test('design request timeout aborts the browser request without an automatic retry',async()=>{
 let attempts=0,aborted=false;
 const pending=fetchDesignJson('/design',{requestId:'design-request-1234567890'},{timeoutMs:5,fetchImpl:(_url,options)=>{attempts++;return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>{aborted=true;reject(new DOMException('Aborted','AbortError'))},{once:true}))}});
 await assert.rejects(pending,error=>error.errorCode==='design_request_timeout'&&error.errorStage==='response_timeout'&&error.requestId==='design-request-1234567890');
 assert.equal(attempts,1);assert.equal(aborted,true);
});

test('retrying an uncertain design keeps its original idempotency key',()=>{
 const design={generationId:'design-request-1234567890',generationPending:false};let created=0;
 assert.equal(selectDesignGenerationId(design,{retry:true,createId:()=>{created++;return 'new-design-request'}}),'design-request-1234567890');
 assert.equal(created,0);assert.equal(design.generationPending,true);
});

test('legacy encoding repair is display-only and handles single and double mojibake',()=>{
 const stored='Demonstra\u00c3\u00a7\u00c3\u00a3o \u00b7 voc\u00c3\u00aa';
 assert.equal(repairLegacyEncodingForDisplay(stored),'Demonstra\u00e7\u00e3o \u00b7 voc\u00ea');
 assert.equal(repairLegacyEncodingForDisplay('CRIA\u00c3\u2021\u00c3O'),'CRIA\u00c7\u00c3O');
 assert.equal(stored,'Demonstra\u00c3\u00a7\u00c3\u00a3o \u00b7 voc\u00c3\u00aa');
 assert.equal(repairLegacyEncodingForDisplay('Stories prontos'),'Stories prontos');
});

test('general history resolves a saved Stories session by contentSessionId',()=>{
 const episode={id:'episode-1',contentSessionId:'session-1',clientId:'profile-1',sequenceId:'SEQ_013',stories:[{text:'Copy persistida'}]};
 assert.equal(resolveStoryHistorySessionId(episode,{'session-1':{id:'session-1'}}),'session-1');
 assert.equal(resolveStoryHistorySessionId({...episode,contentSessionId:''},{'session-1':{id:'session-1',episode:{id:'episode-1'}}}),'session-1');
});

test('opening history hydrates a missing episode without replacing existing conversation or session identity',()=>{
 const episode={id:'episode-1',contentSessionId:'session-1',sequenceId:'SEQ_013',clientId:'profile-1',stories:[{text:'Copy aprovada'}]};
 const original={id:'session-1',contentSessionId:'session-1',profileId:'profile-1',userId:'user-1',messages:[{id:'m1',role:'user',content:'Pedido original'}],creationBrief:{goal:'Objetivo original'},sequenceId:'SEQ_013'};
 const restored=hydrateStoryHistorySession(original,episode,'profile-1','user-1');
 assert.equal(restored.id,'session-1');assert.equal(restored.contentSessionId,'session-1');assert.equal(restored.sequenceId,'SEQ_013');
 assert.deepEqual(restored.messages,original.messages);assert.deepEqual(restored.creationBrief,original.creationBrief);assert.equal(restored.episode.stories[0].text,'Copy aprovada');
 assert.equal(original.episode,undefined);assert.equal(original.messages.length,1);
});

test('opening a saved Stories design preserves the same session, editor layers and versions',()=>{
 const session={id:'design-session',contentSessionId:'design-session',userId:'u1',profileId:'p1',sequenceId:'SEQ_013',status:'ready_for_design',messages:[{id:'m1',role:'user',content:'Pedido original'}],versions:[{id:'v1',copy:{stories:[{text:'versÃ£o anterior'}]}}],design:{id:'d1',contentSessionId:'design-session',layers:[{id:'layer-1',text:'texto editado',fontPreset:'deco',x:15}],history:[{id:'edit-1'}],frozenCopy:{contentSessionId:'design-session',sequenceId:'SEQ_013',stories:[{id:'s1',text:'Copy preservada'}]}}};
 const restored=hydrateStoryHistorySession(session,session.design.frozenCopy,'p1','u1');
 assert.equal(restored.id,'design-session');assert.equal(restored.sequenceId,'SEQ_013');assert.equal(restored.design.layers[0].text,'texto editado');assert.equal(restored.design.history[0].id,'edit-1');assert.equal(restored.versions[0].id,'v1');assert.equal(restored.episode.stories[0].text,'Copy preservada');
});

test('using a Stories history item as a base creates an isolated new session without carrying the old sequence or design',()=>{
 const source={id:'session-old',contentSessionId:'session-old',profileId:'profile-1',userId:'user-1',sequenceId:'SEQ_013',status:'ready_for_design',creationBrief:{goal:'Divulgar consultoria',topic:'Bastidores'},episode:{id:'ep-old',sequenceId:'SEQ_013',theme:'Bastidores',objective:'Divulgar consultoria',cta:'Acesse o link',stories:[{point:'Ponto de partida',text:'Copy aprovada'}]},design:{contentSessionId:'session-old',status:'ready'}};
 const base=createStoryHistoryBaseSession(source,{id:'session-new',userId:'user-1',profileId:'profile-1',now:'2026-11-30T12:00:00.000Z'});
 assert.equal(base.contentSessionId,'session-new');assert.equal(base.sequenceId,null);assert.equal(base.selectedStoryId,'');assert.equal(base.episode,null);assert.equal(base.finalCopy,null);assert.equal(base.design,null);assert.equal(base.creationBrief.goal,'Divulgar consultoria');assert.match(base.messages[0].content,/Copy aprovada/);assert.equal(source.contentSessionId,'session-old');assert.equal(source.design.status,'ready');
});

test('Panel Stories handoff keeps the copy and sequence structured for review in the new session',()=>{
 const sourceEpisode={id:'ep-original',contentSessionId:'session-original',clientId:'profile-1',sequenceId:'SEQ_030',theme:'Perguntas que todo mundo envia',objective:'Responder dúvidas de prospecção',cta:'Responda à enquete',stories:[{id:'s1',point:'Ponto de partida',text:'Copy original 1',interaction:'Enquete'}, {id:'s2',point:'Ponto de decisão',text:'Copy original 2'}]};
 const source={id:'session-original',contentSessionId:'session-original',profileId:'profile-1',userId:'user-1',type:'stories',carryCopyForReview:true,episode:sourceEpisode};
 const base=createStoryHistoryBaseSession(source,{id:'session-new',userId:'user-1',profileId:'profile-1'});
 assert.equal(attachStoryHistoryCopyForReview(base,source.episode,'profile-1'),true);
 assert.equal(base.status,'copy_review');assert.equal(base.sequenceId,'SEQ_030');assert.equal(base.selectedSequenceId,'SEQ_030');assert.equal(base.episode.stories.length,2);assert.equal(base.episode.stories[0].text,'Copy original 1');assert.equal(base.episode.contentSessionId,'session-new');assert.equal(base.episode.clientId,'profile-1');assert.equal(base.creationBrief.desired_story_count,2);assert.equal(base.historyBase.carryCopyForReview,true);assert.equal(base.finalCopy,null);assert.equal(base.design,null);assert.equal(sourceEpisode.contentSessionId,'session-original');assert.equal(sourceEpisode.sequenceId,'SEQ_030');
});

test('legacy history summary remains usable as a base without inventing a saved conversation',()=>{
 const base=createStoryHistoryBaseSession({id:'legacy-1',profileId:'profile-1',userId:'user-1',title:'Plano de Natal',requestText:'Bastidores da campanha',summary:'Resumo salvo sem mensagens antigas.'},{id:'new-1',userId:'user-1',profileId:'profile-1'});
 assert.equal(base.sequenceId,null);assert.equal(base.episode,null);assert.match(base.messages[0].content,/Resumo salvo sem mensagens antigas/);assert.equal(base.historyBase.sourceContentSessionId,'legacy-1');
});

test('strategic retrieval ranks only knowledge relevant to the selected request',()=>{
 const rows=[{id:'routine',category:'Rotina',text:'Atendimentos individuais e rotina de avaliaÃ§Ã£o'},{id:'sales',category:'Caso',text:'Campanha de venda e funil de conversÃ£o'},{id:'unrelated',category:'HistÃ³ria',text:'Viagem de fÃ©rias e receitas'}];
 assert.deepEqual(rankRelevantKnowledge(rows,'avaliaÃ§Ã£o atendimento processo',{limit:2}).map(x=>x.id),['routine']);
});

test('strategic retrieval isolates one profile and only approved active library entries',()=>{
 const rows=[{profileId:'p1',routineItems:[{id:'private',title:'Processo de atendimento',text:'Atendimento e avaliaÃ§Ã£o'}]},{profileId:'p2',routineItems:[{id:'other',title:'Processo de atendimento',text:'Atendimento e avaliaÃ§Ã£o'}]}];
 const library=[{id:'approved',status:'approved',active:true,title:'Processo de atendimento',text:'AvaliaÃ§Ã£o e rotina'},{id:'pending',status:'pending',active:true,title:'Processo de atendimento',text:'AvaliaÃ§Ã£o e rotina'}];
 const selected=selectProfileKnowledge(rows,'p1',library,'processo atendimento avaliaÃ§Ã£o');
 assert.deepEqual(selected.secondBrain.map(item=>item.id),['private']);assert.deepEqual(selected.strategicKnowledge.map(item=>item.id),['approved']);
});

test('Stories and strategy sessions survive the cloud and local account merge',()=>{
 const cloud={storySessions:{p1:{old:{id:'old',design:{id:'saved-design'}}}},activeStorySessionIdByProfile:{p1:'old'},strategySessions:{p1:{s1:{id:'s1'}}},activeStrategySessionIdByProfile:{p1:'s1'},historyExclusions:[{id:'hidden',clientId:'p1'}],strategyHistory:[{id:'h1',summary:'saved'}],strategicIntelligence:[{id:'k1',status:'approved'}]};
 const local={storySessions:{p1:{new:{id:'new',sequenceId:'SEQ_013'}}},activeStorySessionIdByProfile:{p1:'new'},strategySessions:{p1:{s2:{id:'s2',messages:[{content:'draft'}]}}},activeStrategySessionIdByProfile:{p1:'s2'},historyExclusions:[{id:'other-hidden',clientId:'p2'}],strategyHistory:[{id:'h2',summary:'local'}],strategicIntelligence:[{id:'k2',status:'pending'}]};
 const merged=mergeConversationLocalState(cloud,local);
 assert.equal(merged.storySessions.p1.old.design.id,'saved-design');assert.equal(merged.storySessions.p1.new.sequenceId,'SEQ_013');assert.equal(merged.activeStorySessionIdByProfile.p1,'new');assert.equal(merged.strategySessions.p1.s1.id,'s1');assert.equal(merged.strategySessions.p1.s2.messages[0].content,'draft');assert.equal(merged.activeStrategySessionIdByProfile.p1,'s2');assert.deepEqual(merged.historyExclusions.map(x=>x.id),['hidden','other-hidden']);assert.deepEqual(merged.strategyHistory.map(x=>x.id),['h1','h2']);assert.deepEqual(merged.strategicIntelligence.map(x=>x.id),['k1','k2']);
});

test('conversation cloud merge keeps the latest saved design and ignores an invalid local active pointer',()=>{
 const cloud={storySessions:{p1:{s1:{id:'s1',updatedAt:'2026-11-30T12:00:00Z',design:{id:'design-latest',stories:[{id:'story-1',text:'saved'}]},versions:[{id:'v2'}]}}},activeStorySessionIdByProfile:{p1:'s1'},strategySessions:{p1:{q1:{id:'q1',updatedAt:'2026-11-30T12:00:00Z',messages:[{content:'latest'}]}}},activeStrategySessionIdByProfile:{p1:'q1'}};
 const local={storySessions:{p1:{s1:{id:'s1',updatedAt:'2026-11-29T12:00:00Z',design:{id:'stale-design'}}}},activeStorySessionIdByProfile:{p1:'missing'},strategySessions:{p1:{q1:{id:'q1',updatedAt:'2026-11-29T12:00:00Z',messages:[{content:'stale'}]}}},activeStrategySessionIdByProfile:{p1:'missing'}};
 const merged=mergeConversationLocalState(cloud,local);
 assert.equal(merged.storySessions.p1.s1.design.id,'design-latest');assert.equal(merged.storySessions.p1.s1.versions[0].id,'v2');assert.equal(merged.activeStorySessionIdByProfile.p1,'s1');assert.equal(merged.strategySessions.p1.q1.messages[0].content,'latest');assert.equal(merged.activeStrategySessionIdByProfile.p1,'q1');
});

test('profile memory retrieval selects relevant records within each category without mixing profiles',()=>{
 const brain=[{profileId:'p1',knowledgeSummary:'Campanha e processo de atendimento',routineItems:[{id:'r1',title:'Rotina de atendimento',text:'AvaliaÃ§Ã£o de clientes'}],backstageItems:[{id:'b1',title:'Bastidores de campanha',text:'Processo e estratÃ©gia'}],storyItems:[{id:'h1',title:'HistÃ³rias de atendimento',text:'ExperiÃªncia de clientes'}]},{profileId:'p2',backstageItems:[{id:'private',title:'Campanha e atendimento',text:'Processo de estratÃ©gia'}]}];
 const selected=selectProfileKnowledge(brain,'p1',[],'campanha processo atendimento estratÃ©gia');
 assert.deepEqual(selected.secondBrain.map(item=>item.id||item.category),['O que a Devil sabe','r1','b1','h1']);assert.ok(!selected.secondBrain.some(item=>item.id==='private'));
});

test('scenario simulator calculates only from supplied inputs and clamps invalid rates',()=>{
 assert.deepEqual(calculateScenario({base:1000,currentRate:2,targetRate:3}),{base:1000,currentRate:2,targetRate:3,current:20,projected:30,difference:10});
 assert.equal(calculateScenario({base:100,currentRate:140,targetRate:-2}).currentRate,100);
});

test('strategy history base creates a new independent conversation with source context',()=>{
 const source={id:'strategy-old',goal:'Avaliar campanha',summary:'Os leads caem apÃ³s o clique.'};
 const base=buildStrategyHistoryBase(source,{id:'strategy-new',userId:'u1',profileId:'p1'});
 assert.equal(base.sessionId,'strategy-new');assert.equal(base.messages.length,1);assert.match(base.messages[0].content,/Os leads caem/);assert.equal(source.id,'strategy-old');
});

test('restored copy becomes one idempotent assistant message without changing story text',()=>{
 const episode={id:'episode-1',contentSessionId:'session-1',sequenceId:'SEQ_013',stories:[{point:'Abertura',text:'Texto aprovado sem alteraÃ§Ãµes'}],cta:'Acesse a aula'};
 const session={id:'session-1',messages:[{id:'user-1',role:'user',content:'Meu pedido original'}]};
 assert.equal(ensureSavedStoryCopyMessage(session,episode),true);assert.equal(ensureSavedStoryCopyMessage(session,episode),false);
 assert.equal(session.messages.length,2);assert.equal(session.messages[1].id,'history-copy-episode-1');
 assert.equal(JSON.parse(session.messages[1].content).stories[0].text,'Texto aprovado sem alteraÃ§Ãµes');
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

test('top-level CTA is placed as its own final Story layer without changing approved copy',()=>{
 const copy={cta:'Toque no link e preencha seu nome para pedir a consultoria.',stories:[{id:'s1',text:'Abertura',point:'Ponto inicial'},{id:'s2',text:'Fechamento com contexto.\nSe fizer sentido, o link estÃ¡ aqui.',point:'DecisÃ£o'}]};
 const reference={nativeInstagram:true,fontPreset:'classic',backgroundMode:'adaptive'};
 const result=layoutStories(copy,{layouts:[{},{}]},{text:'#fff',secondary:'#211e1b'},null,reference);
 const last=result.at(-1),cta=last.layers.find(layer=>layer.id==='cta');
 assert.ok(cta);assert.equal(cta.text,copy.cta);assert.equal(cta.fontPreset,'classic');assert.equal(cta.backgroundMode,'adaptive');
 assert.equal(last.layers.find(layer=>layer.id==='text').text,copy.stories.at(-1).text);assert.equal(last.originalText,copy.stories.at(-1).text);assert.equal(copy.stories.at(-1).text,'Fechamento com contexto.\nSe fizer sentido, o link estÃ¡ aqui.');
 assert.ok(cta.y>last.layers.find(layer=>layer.id==='text').y);assert.equal(result.length,2);
});

test('CTA already present in the final Story is not duplicated',()=>{
 const copy={cta:'Toque no link para continuar.',stories:[{id:'s1',text:'Abertura'},{id:'s2',text:'Fechamento. Toque no link para continuar.'}]};
 const result=layoutStories(copy,{layouts:[{},{}]},{},null,{nativeInstagram:true});
 assert.equal(result.at(-1).layers.some(layer=>layer.id==='cta'),false);
});

test('photo ranking keeps the most relevant profile assets and enforces the context limit',()=>{
 const assets=Array.from({length:40},(_,index)=>({id:'photo-'+index,name:index===31?'Bastidor reuniÃ£o consultoria':'Foto '+index,photoDescription:index===31?'mesa de reuniÃ£o e planejamento estratÃ©gico':'retrato em fundo neutro',photoTags:index===31?['consultoria','reuniÃ£o']:[]}));
 const ranked=rankDesignPhotos(assets,[{point:'Bastidor',headline:'Consultoria',text:'ReuniÃ£o de planejamento'}],'',24);
 assert.equal(ranked.length,24);assert.equal(ranked[0].id,'photo-31');
});

test('visual layer metadata carries reference background mode without changing copy',()=>{
 const copy={stories:[{id:'s1',headline:'Abertura',text:'Copy aprovada',point:'Ponto de partida'}]};
 const result=layoutStories(copy,{layouts:[{backgroundMode:'translucent',boxPadding:8}]},{primary:'#ffffff'});
 assert.equal(result[0].layers[1].backgroundMode,'translucent');assert.equal(result[0].layers[1].boxPadding,8);assert.equal(result[0].originalText,'Copy aprovada');
});

test('reference-aware layout uses sequence point and white band without changing approved copy',()=>{
 const copy={stories:[{id:'s1',headline:'',point:'Ponto de Partida',text:'Copy aprovada'}]};
 const result=layoutStories(copy,{layouts:[{headlineY:78,textY:38,backgroundMode:'translucent'}]},{primary:'#d1a8ff',secondary:'#241a33',text:'#fff8f1'},null,'T\u00edtulo centralizado na parte superior. A frase fica em uma faixa branca.');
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
 const native=resolveReferenceStoryStyle({reference:{nativeInstagram:true,name:'Story referÃªncia'}});
 assert.equal(native.source,'instagram-native-reference');assert.equal(native.fontPreset,'classic');assert.equal(native.backgroundMode,'adaptive');
 assert.equal(resolveReferenceStoryStyle({reference:{description:'Story Instagram com letra geomÃ©trica Deco'}}).fontPreset,'deco');
 assert.deepEqual(resolveReferenceStoryStyle({reference:{nativeInstagram:true},userPreference:'Quero usar minha fonte da identidade visual'}),{fontPreset:'profile',backgroundMode:null,source:'explicit-user-preference'});
 assert.equal(resolveReferenceStoryStyle({reference:{nativeInstagram:true},userPreference:'Quero fonte Deco'}).fontPreset,'deco');
 const explicitLayout=layoutStories({stories:[{text:'Texto aprovado'}]},{},{},null,{userPreference:'Quero fonte Deco'});
 assert.equal(explicitLayout[0].layers.find(layer=>layer.id==='text').fontPreset,'deco');
});

test('narrative continuation moves into the final visual Story without mutating approved copy or moving a question',()=>{
 const approved={stories:[{id:'s1',text:'Texto aprovado'}],closingLine:'A conversa continua a partir daqui.'};
 const normalized=normalizeStoryNarrativeCopy(approved);
 assert.equal(normalized.stories[0].text,'Texto aprovado\nA conversa continua a partir daqui.');assert.equal(approved.stories[0].text,'Texto aprovado');assert.equal(approved.closingLine,'A conversa continua a partir daqui.');
 const conversational=normalizeStoryNarrativeCopy({...approved,closingLine:'O que vocÃª acha?'});assert.equal(conversational.closingLine,'O que vocÃª acha?');assert.equal(conversational.stories[0].text,'Texto aprovado');
});

test('Deco and Classic use distinct typography metrics and line wrapping respects the Story width',()=>{
 assert.equal(resolveStoryWeight({fontPreset:'deco',weight:500}),400);assert.equal(resolveStoryWeight({fontPreset:'classic',weight:400}),700);assert.notEqual(resolveStoryLineHeight({fontPreset:'deco'}),resolveStoryLineHeight({fontPreset:'classic'}));
 const ctx={font:'',measureText(value){return{width:String(value).length*10}}};const lines=measureStoryTextLines(ctx,{text:'uma frase visual para leitura',fontSize:20,fontPreset:'classic'},'Arial',85);
 assert.ok(lines.length>1);assert.ok(lines.every(line=>line.reduce((sum,word)=>sum+word.gap+word.textWidth,0)<=85));
 const native={font:'',letterSpacing:'-2px',measureText(value){const text=String(value);return{width:text.length*10+Math.max(0,text.length-1)*-2}}};const measured=measureStoryTextLines(native,{text:'uma frase',fontSize:20,fontPreset:'deco'},'Manrope',200);
 assert.equal(measured[0][0].textWidth,26);assert.equal(measured[0][1].gap,10);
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
 const layer={id:'text',text:'Primeira frase com contexto. Segunda frase com uma conclusÃ£o.',x:50,y:40,width:80,fontSize:48,color:'#fff',highlights:[]};const original=layer.text;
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
  const first={id:'active',text:'Quero saber como vocÃª enxerga isso.',fontSize:66,width:88,y,backgroundMode:'translucent',boxPadding:14};
  const story=[{id:'headline',text:'Ponto IntermediÃ¡rio',fontSize:54,width:84,y:16},{id:'other',text:'Este Ã© um bloco independente de texto.',fontSize:48,width:84,y:44},first];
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

test('knowledge review blocks unprocessed media and approval requires usable reviewed text',()=>{
 assert.equal(canApproveKnowledge({title:'Aula',text:'',processingStatus:'visual_processing_pending'}),false);
 assert.equal(canApproveKnowledge({title:'Aula',text:'Notas revisadas',processingStatus:'text_ready'}),true);
 assert.equal(canApproveKnowledge({title:'',text:'Notas',processingStatus:'text_ready'}),false);
});

test('knowledge edits preserve a prior revision and return the item to review',()=>{
 const item={id:'kb-1',title:'Método inicial',area:'Vendas',tags:['funil'],text:'Primeira versão',status:'approved',createdAt:'2026-11-01'};
 saveKnowledgeRevision(item,{title:'Método atualizado',area:'Conversão',tags:'funil, leads',text:'Versão revisada',now:'2026-11-30'});
 assert.equal(item.versions.length,1);assert.equal(item.versions[0].text,'Primeira versão');assert.equal(item.title,'Método atualizado');assert.deepEqual(item.tags,['funil','leads']);assert.equal(item.status,'pending');
});

test('strategic links resolve only to the same profile session',()=>{
 const source={profileId:'profile-a',contentSessionId:'story-1'};
 const stories={ 'profile-a':{'story-1':{id:'story-1',profileId:'profile-a'}},'profile-b':{'story-1':{id:'story-1',profileId:'profile-b'}}};
 assert.equal(findLinkedContentSession(source,stories).profileId,'profile-a');
 assert.equal(findLinkedContentSession({...source,profileId:'profile-c'},stories),null);
});

test('history filters formats and groups dates without exposing raw workflow states',()=>{
 assert.equal(classifyHistoryFormat({kind:'content',format:'stories'}),'stories');
 assert.equal(classifyHistoryFormat({kind:'content',format:'Carrossel'}),'carousel');
 assert.equal(historyMatchesFilter({kind:'strategy'},'strategy'),true);
 assert.equal(historyMatchesFilter({kind:'content',format:'stories'},'reel'),false);
 const now=new Date(2026,11,1,12);
 assert.equal(historyPeriod(new Date(2026,11,1,8),now),'Hoje');
 assert.equal(historyPeriod(new Date(2026,10,30,8),now),'Ontem');
 assert.equal(historyPeriod(new Date(2026,10,27,8),now),'Últimos 7 dias');
 assert.equal(historyPeriod(new Date(2026,11,2,8),new Date(2026,11,10,12)),'Este mês');
 assert.equal(historyStatusLabel({status:'ready_for_design'}),'Pronto para design');
 assert.equal(historyStatusLabel({status:'request_pending'}),'Em conversa');
 assert.equal(historyStatusLabel({status:'private_internal_status'}),'');
 assert.ok(compactHistorySummary('palavra '.repeat(80),80).length<=81);
});

test('canonical history indexes saved designs and restores the existing row without duplicating it',()=>{
 const old=[{id:'legacy-row',kind:'content',clientId:'p1',contentSessionId:'stories-1',title:'My renamed work',customTitle:true,summary:'old summary',createdAt:'2026-11-29T10:00:00Z'}];
 const story={id:'stories-1',contentSessionId:'stories-1',profileId:'p1',userId:'u1',createdAt:'2026-11-29T10:00:00Z',updatedAt:'2026-12-01T10:00:00Z',status:'ready_for_design',sequenceId:'SEQ_013',creationBrief:{goal:'Campanha natalina'},messages:[{role:'user',content:'Pedido original'}],design:{id:'design-1',layers:[{id:'text-1'}],frozenCopy:{id:'copy-1',stories:[{text:'A copy continua na sessão canônica.'}]}}};
 const result=indexCanonicalHistory({history:old,storySessions:{p1:{'stories-1':story}},strategySessions:{},clients:[{id:'p1',name:'Diva'}],userId:'u1'});
 assert.equal(result.length,1);assert.equal(result[0].id,'legacy-row');assert.equal(result[0].title,'My renamed work');assert.equal(result[0].contentSessionId,'stories-1');assert.equal(result[0].sequenceId,'SEQ_013');assert.equal(result[0].hasDesign,true);assert.equal(result[0].summary,'Campanha natalina');assert.equal(result[0].episode,undefined);
});

test('canonical history indexes existing design sessions and strategy conversations only for owned profiles',()=>{
 const result=indexCanonicalHistory({history:[],storySessions:{p1:{design:{id:'design',profileId:'p1',userId:'u1',design:{frozenCopy:{sequenceId:'SEQ_006',stories:[{text:'Copy'}]}}},foreign:{id:'foreign',profileId:'p1',userId:'u2',messages:[{role:'user',content:'Private'}]}}},strategySessions:{p1:{strategy:{id:'strategy',profileId:'p1',userId:'u1',goal:'Diagnóstico',messages:[{role:'user',content:'Analisar funil'}]}}},clients:[{id:'p1',name:'Diva'}],userId:'u1'});
 assert.deepEqual(result.map(row=>row.kind).sort(),['content','strategy']);assert.ok(result.every(row=>row.clientId==='p1'));assert.ok(!result.some(row=>row.sessionId==='foreign'));assert.ok(result.some(row=>row.sessionId==='design'&&row.hasDesign));
});

test('history exclusions persist by canonical profile and session without deleting the saved work',()=>{
 const storySessions={p1:{s1:{id:'s1',profileId:'p1',userId:'u1',messages:[{role:'user',content:'Saved'}],design:{id:'d1'}}}};
 const hidden=[{id:'legacy-row',kind:'content',clientId:'p1',contentSessionId:'s1'}];
 assert.deepEqual(indexCanonicalHistory({history:hidden,storySessions,clients:[{id:'p1'}],exclusions:[{id:'legacy-row',kind:'content',clientId:'p1',sessionId:'s1'}],userId:'u1'}),[]);
 assert.ok(storySessions.p1.s1.design);assert.equal(storySessions.p1.s1.messages[0].content,'Saved');
});

test('linked Stories session takes precedence over a strategy conversation contentSessionId',()=>{
 const strategy={profileId:'profile-a',contentSessionId:'strategy-1',linkedContentSessionId:'story-1'};
 const stories={'profile-a':{'strategy-1':{id:'strategy-1',profileId:'profile-a',type:'stories'},'story-1':{id:'story-1',profileId:'profile-a',type:'stories'}},'profile-b':{'story-1':{id:'story-1',profileId:'profile-b',type:'stories'}}};
 assert.equal(findLinkedContentSession(strategy,stories).id,'story-1');
 assert.equal(findLinkedContentSession({...strategy,profileId:'profile-b'},stories).id,'story-1');
 assert.equal(findLinkedContentSession({...strategy,profileId:'profile-c'},stories),null);
});

test('strategy analysis normalization bounds output and keeps absent metrics empty',()=>{
 const result=normalizeStrategyAnalysis({summary:'Leitura',metrics:[{label:'Leads',value:12,source:'Meta'}],recommendations:[{action:'Criar Stories',storyCount:42,priority:'alta',contentFormat:'stories'}],questions:['Dado faltante']});
 assert.equal(result.metrics[0].value,'12');assert.equal(result.recommendations[0].storyCount,20);assert.equal(result.recommendations[0].contentFormat,'stories');assert.equal(result.questions[0],'Dado faltante');
 assert.deepEqual(normalizeStrategyAnalysis({}).metrics,[]);
});

test('strategy attachments validate the documented per-type and combined size limits',()=>{
 assert.equal(validateStrategyFileLimits([...Array(30)].map(()=>({kind:'image',size:1000}))).ok,true);
 assert.equal(validateStrategyFileLimits([...Array(31)].map(()=>({kind:'image',size:1}))).code,'too_many_images');
 assert.equal(validateStrategyFileLimits([...Array(11)].map(()=>({kind:'video',size:1}))).code,'too_many_videos');
 assert.equal(validateStrategyFileLimits([{kind:'video',size:81*1024*1024}]).code,'video_size_exceeded');
 assert.equal(validateStrategyFileLimits([{kind:'document',size:251*1024*1024}]).code,'total_size_exceeded');
});



test('strategy recommendations route to supported Studio formats without changing Stories',()=>{assert.equal(normalizeStrategyContentFormat('Stories'), 'stories');assert.equal(normalizeStrategyContentFormat('Roteiro de Reels'),'reel');assert.equal(normalizeStrategyContentFormat('Carrossel'),'carousel');assert.equal(normalizeStrategyContentFormat('Post estático'),'static');assert.equal(normalizeStrategyContentFormat('Aula ao vivo'),'live');assert.equal(normalizeStrategyContentFormat('Formato indefinido'),'')});

test('official Stories collection exposes three independent 9:16 composition matrices',()=>{
 assert.equal(DEVIL_STORIES_COLLECTION_01.id,'DEVIL_STORIES_COLLECTION_01');assert.equal(DEVIL_STORIES_COLLECTION_01.width,1080);assert.equal(DEVIL_STORIES_COLLECTION_01.height,1920);
 assert.deepEqual(DEVIL_STORIES_COLLECTION_01.templates.map(item=>item.id),['DS_001','DS_002','DS_003']);
 assert.ok(DEVIL_STORIES_COLLECTION_01.templates.every(item=>item.variants.length===1));
 assert.equal(getOfficialStoryTemplate('DS_001').photoMode,'full-bleed');assert.equal(getOfficialStoryTemplate('DS_002').photoMode,'editorial-frame');assert.equal(getOfficialStoryTemplate('DS_003').photoMode,'none');
});

test('manual official model locks composition and preserves approved copy and interactions',()=>{
 const copy={sequenceId:'SEQ_APPROVED',theme:'Backstage',stories:[{id:'s1',headline:'Headline approved',text:'Approved text stays exactly the same.',point:'Start',interaction:'Native poll'},{id:'s2',headline:'',text:'This conclusion also stays intact.',point:'Decision'}]};
 const before=structuredClone(copy),direction={templateId:'DS_003',photoAssignments:[{storyIndex:0,assetId:'other-profile-photo'}]};
 const stories=composeOfficialStory(copy,direction,{primary:'#3a2854',secondary:'#241a33',text:'#fff7ee',fontFamily:'Satoshi'},new Set(['profile-photo']),{templateId:'DS_001'});
 assert.equal(stories.length,2);assert.ok(stories.every(item=>item.templateId==='DS_001'));assert.deepEqual(stories.map(item=>item.templateVariant),['lifestyle-overlay','lifestyle-overlay']);
 assert.deepEqual(stories.map(item=>[item.originalHeadline,item.originalText]),copy.stories.map(item=>[item.headline,item.text]));assert.deepEqual(copy,before);
 assert.equal(stories[0].interaction,'Native poll');assert.equal(stories[0].layers[0].backgroundMode,'solid');assert.equal(stories[0].layers[0].backgroundColor,'#241a33');assert.equal(stories[0].layers[1].backgroundColor,'#f6f3ed');
 assert.equal(stories[0].photoAssetId,'');assert.equal(stories[0].collectionId,'DEVIL_STORIES_COLLECTION_01');
});

test('Editorial uses a cropped profile photo frame and Statement stays typographic',()=>{
 const copy={theme:'Analysis',stories:[{id:'s1',headline:'Read the signals in context',text:'A metric gains meaning when you observe the full journey.',point:'Upper point'},{id:'s2',headline:'A clear opinion',text:'A short statement to open the discussion.',point:'Provocative point'}]};
 const photos=new Set(['profile-photo']);const editorial=composeOfficialStory(copy,{photoAssignments:[{storyIndex:0,assetId:'profile-photo'}]},{primary:'#d8bd8b',secondary:'#24222b',background:'#faf8f2',text:'#17151a'},photos,{templateId:'DS_002'});
 assert.equal(editorial[0].templateId,'DS_002');assert.equal(editorial[0].overlays[0].fit,'cover');assert.ok(editorial[0].overlays[0].height>0);assert.equal(editorial[0].background,'#faf8f2');
 const statement=composeOfficialStory(copy,{photoAssignments:[{storyIndex:0,assetId:'profile-photo'}]},{primary:'#562c72',text:'#fff'},photos,{templateId:'DS_003'});
 assert.equal(statement[0].photoAssetId,'');assert.equal(statement[0].overlays.length,0);assert.equal(statement[0].background,'#562c72');assert.ok(statement[0].decorations.some(item=>item.type==='rule'));
});

test('official template layer and photo coordinates stay inside the 9:16 canvas across variants',()=>{
 const copy={stories:Array.from({length:9},(_,index)=>({id:`s${index+1}`,headline:'Gancho aprovado',text:'Texto aprovado para validar margens e posição.'}))};
 for(const templateId of ['DS_001','DS_002','DS_003']){
  const stories=composeOfficialStory(copy,{photoAssignments:copy.stories.map((_,storyIndex)=>({storyIndex,assetId:'profile-photo'}))},{primary:'#d1a8ff',secondary:'#241a33',background:'#fff8f1',text:'#fff8f1'},new Set(['profile-photo']),{templateId});
  for(const story of stories){for(const layer of story.layers){assert.ok(layer.x-layer.width/2>=0,`${templateId}/${layer.id} starts left of canvas`);assert.ok(layer.x+layer.width/2<=100,`${templateId}/${layer.id} ends right of canvas`)}for(const photo of story.overlays){assert.ok(photo.x-photo.width/2>=0&&photo.y-photo.height/2>=0);assert.ok(photo.x+photo.width/2<=100,`${templateId} photo ends right of canvas`);assert.ok(photo.y+photo.height/2<=100,`${templateId} photo ends below canvas`)}}
 }
});

test('official proportions remain fixed and long type shrinks without changing approved copy',()=>{
 const phrase='An approved statement headline with enough words to make the type fitting rule engage without replacing the text';
 const copy={stories:[{id:'s1',headline:phrase,text:phrase}]};
 const statement=composeOfficialStory(copy,{}, {primary:'#d1a8ff',secondary:'#241a33',text:'#fff8f1'},new Set(),{templateId:'DS_003'})[0];
 assert.equal(statement.templateVariant,'statement-left');assert.equal(statement.layers[0].x,50);assert.equal(statement.layers[0].width,84);assert.ok(statement.layers[0].fontSize<94);assert.ok(statement.layers[0].fontSize>=64);assert.equal(statement.layers[0].text,phrase);assert.equal(statement.layers[1].text,phrase);
 const editorial=composeOfficialStory(copy,{photoAssignments:[{storyIndex:0,assetId:'profile-photo'}]},{background:'#fff8f1',secondary:'#241a33'},new Set(['profile-photo']),{templateId:'DS_002'})[0];
 assert.equal(editorial.templateVariant,'editorial-page');assert.equal(editorial.overlays[0].x,50);assert.equal(editorial.overlays[0].y,47.5);assert.equal(editorial.overlays[0].width,82);assert.equal(editorial.overlays[0].height,31);assert.ok(editorial.layers.every(layer=>layer.x===50&&layer.width===82));
});

test('visual copy splitting preserves every approved character and adds no label text',()=>{
 const text='A client asks about prospecting. I answer with the exact approved copy, split across the title and supporting block without adding a phrase.';
 for(const templateId of ['DS_001','DS_002','DS_003']){
  const story=composeOfficialStory({stories:[{id:'s1',text}]},{},{primary:'#d1a8ff',secondary:'#241a33',background:'#fff8f1',text:'#fff8f1'},new Set(),{templateId})[0];
  assert.equal(story.layers.map(layer=>layer.text).join(''),text);assert.equal(story.originalText,text);assert.ok(!story.layers.some(layer=>/Story 1|Lifestyle|Editorial|Statement|DS_00/.test(layer.text)));
 }
});

test('automatic collection recommendation is deterministic and miniatures are real SVGs',()=>{
 assert.equal(recommendOfficialStoryTemplate({theme:'Rotina de bastidores',stories:[{text:'Um dia real de trabalho'}]}),'DS_001');
 assert.equal(recommendOfficialStoryTemplate({theme:'Metodo de analise e estrategia',stories:[{text:'Veja como funciona'}]}),'DS_002');
 assert.equal(recommendOfficialStoryTemplate({theme:'Opiniao provocativa',stories:[{text:'Pare de repetir isso.'}]}),'DS_003');
 for(const template of DEVIL_STORIES_COLLECTION_01.templates){const svg=storyTemplateThumbnail(template.id,{primary:'#563176',secondary:'#19151e',text:'#fff'});assert.match(svg,/^<svg/);assert.match(svg,/viewBox="0 0 108 192"/)}assert.match(storyTemplateThumbnail('DS_002',{primary:'#563176'}),/#563176/);assert.match(storyTemplateThumbnail('DS_003',{primary:'#563176'}),/#563176/)
});


test('official Stories backend contract is strict, profile-photo scoped and bypasses inspiration refs',()=>{
 if(!strategyBackendSource)return;
 const source=readFileSync(strategyBackendSource,'utf8');
 assert.match(source,/collection=input\.contentFormat==='stories'[\s\S]{0,180}DEVIL_STORIES_COLLECTION_01/);
 assert.match(source,/recommendedTemplateId:\{type:'string',enum:selectedTemplate==='auto'\?allowedTemplates:\[selectedTemplate\]\}/);
 assert.match(source,/if\(collection\)\{if\(allowedTemplates\.indexOf\(String\(result\.recommendedTemplateId/);
 assert.match(source,/refs=collection\?\[\]/);
 assert.match(source,/Never mix profiles/);
 assert.match(source,/Do not refer to, request, load, or infer any design-bank inspiration images/);
 assert.match(source,/photoAssignments:\{type:'array',minItems:stories\.length,maxItems:stories\.length/);
 assert.match(source,/design:collection\?\{recommendedTemplateId:String\(result\.recommendedTemplateId\)/);
});
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.dirname(fileURLToPath(import.meta.url));

test('main Stories generation uses official models and never loads inspiration references',()=>{
 const source=readFileSync(path.join(root,'stories-design.mjs'),'utf8');
 const start=source.slice(source.indexOf('  async function start('),source.indexOf('  function interpret('));
 assert.match(start,/officialCollection/);assert.match(start,/selectedTemplateId/);assert.match(start,/composeOfficialStory/);
 assert.doesNotMatch(start,/analyzeReference\(|loadDesignReferenceImages|designReferenceImages/);
 assert.match(source,/dataset\.storyTemplate/);assert.match(source,/storyTemplateThumbnail/);
});

test('manual Statement sends no photo assignments and localizes the known backend photo rejection',()=>{
 const source=readFileSync(path.join(root,'stories-design.mjs'),'utf8');
 const start=source.slice(source.indexOf('  async function start('),source.indexOf('  function interpret('));
 assert.match(start,/manualTemplateId==='DS_003'\?\[\]/);
 assert.match(start,/d\.technicalError=String\(error\.message/);
 assert.match(start,/d\.lastError=userDesignError\(error\)/);
 assert.match(source,/function userDesignError\(error\)/);
 assert.match(source,/invalid or cross-profile photo assignment/i);
});

test('editorial photo crop and collection rules are rasterized using the same 1080x1920 canvas',()=>{
 const source=readFileSync(path.join(root,'stories-design.mjs'),'utf8');
 const stage=source.slice(source.indexOf('  function buildEditorCard('),source.indexOf('  function renderEditor('));
 const raster=source.slice(source.indexOf('  async function rasterize('),source.indexOf('  async function exportOne('));
 assert.match(stage,/objectFit:overlay\.fit==='cover'\?'cover':'contain'/);
 assert.match(stage,/devil-design-decoration/);
 assert.match(raster,/canvas\.width=STORY_W;canvas\.height=STORY_H/);
 assert.match(raster,/overlay\.fit==='cover'&&overlay\.height/);
 assert.match(raster,/story\.decorations\|\|\[\]/);
 assert.match(raster,/ctx\.drawImage\(image,sx,sy,sw,sh,cx-width\/2,cy-height\/2,width,height\)/);
});

test('official Stories collection is limited to the administrative Aline profile',()=>{
 assert.equal(isDevilStoriesCollectionEnabled({email:'divarebel.on@gmail.com'},{id:'aline-1',name:'Aline'}),true);
 assert.equal(isDevilStoriesCollectionEnabled({email:'divarebel.on@gmail.com'},{id:'customer-1',name:'Cliente Teste'}),false);
 assert.equal(isDevilStoriesCollectionEnabled({email:'cliente@example.com'},{id:'aline-1',name:'Aline'}),false);
 assert.equal(isDevilStoriesCollectionEnabled({email:'divarebel.on@gmail.com'},{id:'customer-2',profile:{instagramHandle:'@divarebel.on'}}),true);
});

test('Design bank menu entry is removed while History and legacy design stay available',()=>{
 const enhance=readFileSync(path.join(root,'enhance.js'),'utf8');
 assert.doesNotMatch(enhance,/nav\.insertAdjacentHTML\('beforeend','<button data-view="designBank"/);
 assert.match(enhance,/\['BIBLIOTECA',\['history'\]\]/);
 assert.match(enhance,/if\(v==='designBank'\)/);
 assert.match(enhance,/stories-design-legacy\.mjs/);
 assert.match(enhance,/isDevilStoriesCollectionEnabled\(api\.user,profile\|\|\{\}\)/);
});

