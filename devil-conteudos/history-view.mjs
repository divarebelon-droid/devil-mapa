const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export function classifyHistoryFormat(item={}){
 const kind=String(item.kind||'').toLowerCase();
 if(kind==='strategy')return'strategy';
 if(kind==='analysis')return'analysis';
 if(kind==='sos')return'sos';
 const raw=normalize(item.format||item.episode?.format||item.episode?.contentFormat||item.episode?.type||'stories');
 if(/story|stories/.test(raw))return'stories';
 if(/reel|video curto/.test(raw))return'reel';
 if(/carrossel|carousel/.test(raw))return'carousel';
 if(/estatico|static|post/.test(raw))return'static';
 return'other';
}

export function historyMatchesFilter(item,filter='all'){
 return filter==='all'||classifyHistoryFormat(item)===filter;
}

export function historyPeriod(dateValue,now=new Date()){
 const date=new Date(dateValue||0),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),day=new Date(date.getFullYear(),date.getMonth(),date.getDate()),delta=Math.floor((today-day)/86400000);
 if(delta===0)return'Hoje';
 if(delta===1)return'Ontem';
 if(delta>=2&&delta<7)return'\u00daltimos 7 dias';
 if(date.getFullYear()===now.getFullYear()&&date.getMonth()===now.getMonth())return'Este m\u00eas';
 return'Anteriores';
}

export function historyStatusLabel(item={}){
 const raw=String(item.status||item.episode?.status||'');
 const design=String(item.design?.status||item.episode?.design?.status||'');
 if(['completed','exported','finalized','approved'].includes(raw)||design==='approved')return'Finalizado';
 if(['ready_for_design'].includes(raw))return'Pronto para design';
 if(['designing','editing'].includes(raw)||design==='ready')return'Design em edi\u00e7\u00e3o';
 if(['copy_approved','copy_review'].includes(raw))return'Copy em revis\u00e3o';
 if(['in_progress','draft_copy','request_pending'].includes(raw))return'Em conversa';
 return'';
}

export function compactHistorySummary(value,maxLength=220){
 const text=String(value||'').replace(/\s+/g,' ').trim();
 if(text.length<=maxLength)return text;
 const boundary=text.lastIndexOf(' ',maxLength-1);
 return text.slice(0,boundary>maxLength*.72?boundary:maxLength).trimEnd()+'\u2026';
}

const firstUserText=session=>(session?.messages||[]).find(message=>message?.role==='user')?.content||'';
const episodeForSession=session=>session?.episode||session?.finalCopy||session?.design?.frozenCopy||null;
const stableSessionId=(session,key)=>String(session?.contentSessionId||session?.id||session?.sessionId||key||'');

/** Build/update history pointers for canonical conversations without copying their message arrays. */
export function indexCanonicalHistory({history=[],storySessions={},strategySessions={},clients=[],exclusions=[],userId='',now=new Date().toISOString()}={}){
 const excluded=(exclusions||[]).map(item=>item&&typeof item==='object'?item:{id:String(item)});
 const rows=(Array.isArray(history)?history:[]).filter(row=>!excluded.some(item=>String(item.clientId||item.profileId||'')===String(row.clientId||'')&&(!item.kind||item.kind===row.kind)&&(String(item.id||'')===String(row.id||'')||String(item.sessionId||item.contentSessionId||'')===String(row.sessionId||row.contentSessionId||'')))).map(item=>({...item})),owned=new Map((clients||[]).map(client=>[String(client.id),client]));
 const isExcluded=(kind,profileId,sessionId,id)=>excluded.some(item=>String(item.clientId||item.profileId||'')===profileId&&(!item.kind||item.kind===kind)&&(String(item.sessionId||item.contentSessionId||'')===sessionId||String(item.id||'')===id));
 const findRow=(kind,profileId,sessionId,episodeId='')=>rows.find(row=>row.kind===kind&&String(row.clientId||'')===profileId&&(
   String(row.contentSessionId||'')===sessionId||String(row.sessionId||'')===sessionId||String(row.id||'')===sessionId||!!episodeId&&String(row.episode?.id||'')===episodeId
 ));
 const upsert=(kind,profileId,key,session)=>{
  const client=owned.get(profileId);if(!client||!session||session.userId&&String(session.userId)!==String(userId)||session.profileId&&String(session.profileId)!==profileId)return;
  const sessionId=stableSessionId(session,key);if(!sessionId)return;
  const episode=episodeForSession(session),messages=Array.isArray(session.messages)?session.messages:[];
  if(kind==='content'&&!episode&&!messages.length)return;
  if(kind==='strategy'&&!messages.length)return;
  const id=String(episode?.id||`session-${kind}-${profileId}-${sessionId}`);if(isExcluded(kind,profileId,sessionId,id))return;const old=findRow(kind,profileId,sessionId,String(episode?.id||''));
  const first=firstUserText(session),last=[...messages].reverse().find(message=>message?.role==='assistant');
  const title=String(kind==='content'?(episode?.theme||episode?.title||session.creationBrief?.topic||session.creationBrief?.goal||first):(session.title||session.goal||first)|| (kind==='content'?'Stories':'Estratégia')).replace(/\s+/g,' ').trim().slice(0,180);
  const summary=String(kind==='content'?(episode?.objective||episode?.brief?.goal||session.creationBrief?.goal||first):(last?.analysis?.summary||last?.content||session.summary||first)).replace(/\s+/g,' ').trim().slice(0,1800);
  const row={...(old||{}),id:old?.id||id,kind,title:old?.customTitle?old.title:title,customTitle:!!old?.customTitle,summary,requestText:String(session.creationBrief?.goal||session.goal||first).slice(0,1500),clientId:profileId,profileName:client.name||old?.profileName||'',sessionId,contentSessionId:sessionId,format:kind==='content'?'stories':'strategy',createdAt:old?.createdAt||session.createdAt||episode?.createdAt||now,updatedAt:session.updatedAt||episode?.updatedAt||session.createdAt||old?.updatedAt||old?.createdAt||now,status:session.status||episode?.status||old?.status||'',sequenceId:session.sequenceId||episode?.sequenceId||old?.sequenceId||'',hasDesign:!!(session.design||episode?.design||episode?.status==='ready_for_design'),sourceStrategyId:session.sourceStrategyId||old?.sourceStrategyId||'',linkedContentSessionId:session.linkedContentSessionId||old?.linkedContentSessionId||''};
  const at=old?rows.indexOf(old):-1;if(at>=0)rows[at]=row;else rows.push(row);
 };
 for(const [profileId,sessions]of Object.entries(storySessions||{}))for(const [key,session]of Object.entries(sessions||{}))upsert('content',String(profileId),key,session);
 for(const [profileId,sessions]of Object.entries(strategySessions||{}))for(const [key,session]of Object.entries(sessions||{}))upsert('strategy',String(profileId),key,session);
 return rows;
}
