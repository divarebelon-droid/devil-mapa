import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeStrategySessionMessages,ensureStrategySessionMessages,selectStrategyRecommendation,resolveStrategyContentFormat} from './strategy-intelligence.mjs';

test('resolves Lab handoff format from its linked content when recommendation omits format',()=>{
  const linked={id:'story-1',profileId:'p1',type:'stories',creationBrief:{contentFormat:'stories'}};
  assert.equal(resolveStrategyContentFormat({}, {profileId:'p1'}, linked), 'stories');
  assert.equal(resolveStrategyContentFormat({contentFormat:'Carrossel'}, {profileId:'p1'}, linked), 'carousel');
  assert.equal(resolveStrategyContentFormat({}, {profileId:'p1'}, null), '');
});

test('reconcilia a resposta assíncrona na sessão atual sem duplicar mensagens',()=>{
  const user={id:'u-1',role:'user',requestId:'r-1',content:'análise',createdAt:'2026-12-01T13:00:00.000Z'};
  const cloud={id:'s-1',profileId:'p-1',status:'request_pending',pendingRequestId:'r-1',messages:[user],updatedAt:'2026-12-01T13:00:01.000Z'};
  const stale={id:'s-1',profileId:'p-1',status:'in_progress',pendingRequestId:'',messages:[user,{id:'a-1',role:'assistant',analysis:{summary:'resultado real'},requestId:'r-1',usage:{input_tokens:120},createdAt:'2026-12-01T13:00:03.000Z'}],updatedAt:'2026-12-01T13:00:04.000Z'};
  const merged=mergeStrategySessionMessages(cloud,stale);
  assert.equal(merged.status,'in_progress');
  assert.equal(merged.pendingRequestId,'');
  assert.deepEqual(merged.messages.map(message=>message.id),['u-1','a-1']);
  assert.equal(merged.messages[1].analysis.summary,'resultado real');
  assert.equal(merged.messages[1].usage.input_tokens,120);
});

test('preserva mensagens remotas recentes e mantém uma única cópia por id',()=>{
  const first={id:'u-1',role:'user',content:'primeiro',createdAt:'2026-12-01T13:00:00.000Z'};
  const current={id:'s-1',messages:[first,{id:'u-2',role:'user',content:'continuidade',createdAt:'2026-12-01T13:01:00.000Z'}]};
  const incoming={id:'s-1',messages:[first,{id:'a-1',role:'assistant',content:'resposta',createdAt:'2026-12-01T13:00:30.000Z'}]};
  const merged=mergeStrategySessionMessages(current,incoming);
  assert.deepEqual(merged.messages.map(message=>message.id),['u-1','a-1','u-2']);
  assert.equal(merged.messages.filter(message=>message.id==='u-1').length,1);
});


test('selects the clicked content recommendation instead of the first item',()=>{
  const analysis={recommendations:[{action:'Revisar oferta'},{action:'Publicar Stories',contentTitle:'Natal',contentObjective:'Levar ? aula',contentFormat:'stories'}]};
  assert.equal(selectStrategyRecommendation(analysis,1),analysis.recommendations[1]);
  assert.equal(selectStrategyRecommendation(analysis).contentTitle,'Natal');
});

test('an incoming stale snapshot does not roll back the newer session status',()=>{
  const current={id:'s-1',status:'in_progress',updatedAt:'2026-12-01T13:02:00.000Z',messages:[{id:'u-1',role:'user',createdAt:'2026-12-01T13:00:00.000Z'}]};
  const stale={id:'s-1',status:'request_pending',updatedAt:'2026-12-01T13:01:00.000Z',messages:[{id:'a-1',role:'assistant',content:'saved',createdAt:'2026-12-01T13:00:30.000Z'}]};
  const merged=mergeStrategySessionMessages(current,stale);
  assert.equal(merged.status,'in_progress');
  assert.deepEqual(merged.messages.map(message=>message.id),['u-1','a-1']);
});

test('normaliza sessoes estrategicas sem mensagens antes de gravar o historico',()=>{const source={id:'s-empty',goal:'Nova conversa'};const normalized=ensureStrategySessionMessages(source);assert.deepEqual(normalized.messages,[]);assert.deepEqual(source.messages,[]);assert.deepEqual(ensureStrategySessionMessages({...source,messages:[{id:'m-1',role:'assistant'}]}).messages,[{id:'m-1',role:'assistant'}])});

