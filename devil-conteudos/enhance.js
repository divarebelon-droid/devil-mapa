const $ = s => document.querySelector(s);
const esc = v => { const n=document.createElement('span'); n.textContent=String(v||''); return n.innerHTML };
const wait = setInterval(() => { if (window.devilContents) { clearInterval(wait); init(); } }, 50);

function init(){
  const api=window.devilContents, nav=$('.sidebar .nav'), main=$('.main');
  if(!api||!nav||!main)return;
  const app=()=>api.app;
  const save=()=>api.save();
  const ensure=()=>{const a=app();a.series=Array.isArray(a.series)?a.series:[];for(const k of ['templates','brain','history','sosHistory','analysisHistory','instagramIdeas','designReferences','approvals','adminRepertoire'])if(!Array.isArray(a[k]))a[k]=[];a.settings=a.settings&&typeof a.settings==='object'?a.settings:{};};
  let instagramSeedLoadedUid='',ideasSelectedId='',brainSelectedTab='knowledge',ideaStatusFilter='all',ideaSearch='';
  ensure();

  function selectedStoryFor(client){
    const select=$('#selectedStoryHistory'),id=client?.id||api.activeClient()?.id||'',brain=(app().brain||[]).find(x=>x.clientId===id);
    if(!select||!id||select.dataset.clientId!==id||select.value==='none')return{mode:'none',clientId:id};
    const [kind,...rest]=select.value.split(':'),itemId=rest.join(':'),map={history:'storyItems',routine:'routineItems',backstage:'backstageItems'},field=map[kind],items=brain?.[field]||[],item=items.find((x,i)=>String(x.id||kind+'-'+i)===itemId);
    return item?{mode:kind,clientId:id,title:String(item.title||'Momento sem título'),text:String(item.text||''),summary:item.summary?summaryPlain(item.summary):'',source:kind==='routine'?'Rotina':kind==='backstage'?'Bastidores':'História'}:{mode:'none',clientId:id};
  }
  function syncStoryPicker(reset=false){
    const select=$('#selectedStoryHistory'),client=api.activeClient(),id=client?.id||$('#clientSelect')?.value||'';
    if(!select)return;
    const previous=select.value,brain=(app().brain||[]).find(x=>x.clientId===id);
    const groups=[['Rotina','routine',brain?.routineItems||[]],['Bastidores','backstage',brain?.backstageItems||[]],['Histórias','history',brain?.storyItems||[]]];
    select.replaceChildren(new Option('Sem momento específico — não usar relato salvo','none'));
    for(const [label,kind,items] of groups){if(!items.length)continue;const group=document.createElement('optgroup');group.label=label;items.forEach((item,index)=>group.append(new Option(item.title||label+' '+(index+1),kind+':'+String(item.id||kind+'-'+index))));select.append(group)}
    select.dataset.clientId=id;
    const values=[...select.options].map(option=>option.value);
    if(reset||!values.includes(previous))select.value='none';else select.value=previous;
    const help=$('#storyHistoryHelp');
    if(help){const count=groups.reduce((total,group)=>total+group[2].length,0);help.textContent=count?'Escolha um momento salvo em Rotina, Bastidores ou Histórias. A Devil usa apenas o material selecionado e deste perfil.':'Não encontrei momentos sincronizados neste perfil. Confira o Segundo cérebro ou atualize a Devil e tente novamente.';}
  }
  function renderManualCopy(ep){
    const box=$('#manualCopyReview'),parts=$('#manualCopyParts');
    if(!box||!parts||!ep)return;
    $('#manualCopyTheme').textContent=ep.theme||'Revise a copy antes de avançar';
    $('#manualCopyObjective').value=ep.objective||'';
    $('#manualCopyCaption').value=ep.caption||'';
    parts.replaceChildren(...(ep.stories||[]).map((part,index)=>{
      const details=document.createElement('details');details.className='manual-copy-part';details.open=index===0;
      const summary=document.createElement('summary');
      summary.textContent=(part.point||'Parte '+String(index+1).padStart(2,'0'))+' — '+(part.headline||'sem título');
      details.append(summary);
      const headline=document.createElement('label');headline.className='field';headline.append(document.createTextNode('Título / gancho'));
      const title=document.createElement('input');title.value=part.headline||'';
      title.addEventListener('input',()=>{part.headline=title.value;summary.textContent=(part.point||'Parte '+String(index+1).padStart(2,'0'))+' — '+(part.headline||'sem título');save()});
      headline.append(title);details.append(headline);
      const body=document.createElement('label');body.className='field';body.append(document.createTextNode('Texto'));
      const text=document.createElement('textarea');text.rows=4;text.value=part.text||'';
      text.addEventListener('input',()=>{part.text=text.value;save()});
      body.append(text);details.append(body);return details;
    }));
    $('#manualCopyObjective').oninput=event=>{ep.objective=event.target.value;save()};
    $('#manualCopyCaption').oninput=event=>{ep.caption=event.target.value;save()};
    box.style.removeProperty('display');box.hidden=false;
  }
  function clearManualCopyReview(){const box=$('#manualCopyReview'),parts=$('#manualCopyParts'),theme=$('#manualCopyTheme');if(box){box.hidden=true;box.style.setProperty('display','none','important')}if(parts)parts.replaceChildren();if(theme)theme.textContent='';const objective=$('#manualCopyObjective'),caption=$('#manualCopyCaption');if(objective)objective.value='';if(caption)caption.value=''}
  function openDesignReview(autoGenerate=true){
    const dialog=$('#designReviewDialog'),mount=$('#designReviewMount'),editor=$('#editor'),ep=app().currentEpisode;
    if(!dialog||!mount||!editor||!ep)return;
    if(editor.parentElement!==mount)mount.append(editor);
    editor.hidden=false;api.openEpisode(ep);if(!dialog.open)dialog.showModal();
    const activeEpisode=app().currentEpisode;
    if(autoGenerate&&!activeEpisode.designCandidateReady&&!activeEpisode.designReady){
      const generate=async()=>{if(!dialog.open||app().currentEpisode?.designCandidateReady||app().currentEpisode?.designReady)return;try{await api.createApprovedDesign(app().currentEpisode)}catch(error){const status=$('#designGateStatus');if(status)status.textContent=error?.message||'Não foi possível criar o design. A copy continua preservada.';window.toast?.(error?.message||'Não foi possível criar o design.')}}
      requestAnimationFrame(()=>setTimeout(generate,80));
    }
  }
  function installStudioReview(){
    document.addEventListener('click',async event=>{
      const button=event.target.closest('[data-delete-profile]');if(!button)return;
      const id=button.dataset.deleteProfile,client=(app().clients||[]).find(item=>item.id===id);
      if(!client||client.name!=='Bruna Boreggio')return;
      const snapshot=structuredClone(app());
      try{
        const next={...snapshot,clients:snapshot.clients.filter(item=>item.id!==id)};
        for(const key of ['brain','series','history','sosHistory','analysisHistory','instagramIdeas','designReferences','approvals'])if(Array.isArray(next[key]))next[key]=next[key].filter(item=>item.clientId!==id);
        if(next.currentEpisode?.clientId===id)next.currentEpisode=null;
        if(next.activeClientId===id)next.activeClientId=next.clients[0]?.id||'';
        api.app=next;
        api.renderAll();
        api.save();
        await api.syncNow();
        api.setView('settings');
        window.dispatchEvent(new Event('devil:data-ready'));
        const status=$('#saveStatus');if(status)status.textContent='Perfil excluído e sincronizado na sua conta.';
        console.info('Perfil excluído e sincronizado na conta.');
      }catch(error){
        api.app=snapshot;api.renderAll();api.save();
        const status=$('#saveStatus');if(status)status.textContent='Falha ao excluir o perfil: '+(error?.message||'erro de sincronização');
        console.error('Falha ao excluir perfil',error);
      }
    });
    const originalCopyInput=api.copyInput.bind(api);api.copyInput=(...args)=>{const input=originalCopyInput(...args),client=args[0]||api.activeClient();input.selectedStory=selectedStoryFor(client);return input};
    syncStoryPicker(true);
    const storyPicker=$('#selectedStoryHistory'),refreshStoryPicker=()=>requestAnimationFrame(()=>syncStoryPicker(false));
    storyPicker?.addEventListener('focus',refreshStoryPicker);storyPicker?.addEventListener('pointerdown',refreshStoryPicker);storyPicker?.addEventListener('click',refreshStoryPicker);
    $('#clientSelect')?.addEventListener('change',()=>syncStoryPicker(true));
    window.addEventListener('devil:data-ready',()=>syncStoryPicker(true));
    let pickerSyncAttempts=0;const pickerSyncTimer=setInterval(()=>{syncStoryPicker(false);if(storyPicker?.options.length>1||++pickerSyncAttempts>=24)clearInterval(pickerSyncTimer)},300);
    const savedStories=$('#brainStoriesItems');if(savedStories)new MutationObserver(()=>syncStoryPicker()).observe(savedStories,{childList:true,subtree:true,characterData:true});
    $('#closeDesignReview')?.addEventListener('click',()=>$('#designReviewDialog')?.close());
    $('#manualApproveDesign')?.addEventListener('click',openDesignReview);
    const editor=$('#editor'),mount=$('#designReviewMount'),storyList=$('#storyList');
    if(editor&&mount)mount.append(editor);
    const editorActions=editor?.querySelector('.panel-head .action-row');if(editorActions&&!$('#designFromEditor')){const advance=document.createElement('button');advance.id='designFromEditor';advance.type='button';advance.className='button primary';advance.textContent='Avançar para o design';advance.addEventListener('click',()=>openDesignReview(true));editorActions.insertBefore(advance,editorActions.firstChild)}
    const decorateSlides=()=>{if(!storyList)return;for(const card of storyList.querySelectorAll('.story-card')){if(!card.querySelector('.design-slide-edit')){const edit=document.createElement('button');edit.type='button';edit.className='button tiny design-slide-edit';edit.textContent='Editar este slide';edit.addEventListener('click',()=>{const opening=!card.classList.contains('is-editing');card.classList.toggle('is-editing',opening);edit.textContent=opening?'Fechar edição':'Editar este slide'});const visual=card.querySelector('.story-visual');if(visual)visual.after(edit);else card.append(edit)}card.classList.toggle('design-ready-preview',!!app().currentEpisode?.designCandidateReady||!!app().currentEpisode?.designReady)}};
    if(storyList){new MutationObserver(()=>requestAnimationFrame(decorateSlides)).observe(storyList,{childList:true,subtree:true});window.addEventListener('devil:design-approved',decorateSlides);window.addEventListener('devil:content-generated',()=>{app()._studioNewDraftPending=false;if(app().currentEpisode)app().currentEpisode.designCandidateReady=false;api.save();decorateSlides()});decorateSlides()}

    window.addEventListener('devil:content-generated',event=>{const ep=event.detail?.episode;if(ep&&app().currentEpisode===ep)renderManualCopy(ep)});
    if(app().currentEpisode?.stories?.length)renderManualCopy(app().currentEpisode);else clearManualCopyReview();
    const reviewObserver=new MutationObserver(()=>{const ep=app().currentEpisode,box=$('#manualCopyReview');if(!ep?.stories?.length){clearManualCopyReview();return}if(box?.hidden){box.style.removeProperty('display');renderManualCopy(ep)}});reviewObserver.observe(main,{childList:true,subtree:true});
    if(storyList&&!$('#designCarouselNav')){
      const navBar=document.createElement('div');navBar.id='designCarouselNav';navBar.className='design-carousel-nav';
      navBar.innerHTML='<button type="button" class="button tiny" data-slide-step="-1">Anterior</button><span class="micro" id="designCarouselCount"></span><button type="button" class="button tiny" data-slide-step="1">Próximo</button>';
      storyList.before(navBar);
      const update=()=>{const cards=[...storyList.children],index=cards.length?cards.reduce((best,card,i)=>Math.abs(card.offsetLeft-storyList.offsetLeft-storyList.scrollLeft)<Math.abs(cards[best].offsetLeft-storyList.offsetLeft-storyList.scrollLeft)?i:best,0):0;$('#designCarouselCount').textContent=cards.length?(index+1)+' / '+cards.length:'0 / 0';navBar.querySelectorAll('[data-slide-step]').forEach(button=>button.disabled=!cards.length||(index===0&&button.dataset.slideStep==='-1')||(index===cards.length-1&&button.dataset.slideStep==='1'))};
      storyList.addEventListener('scroll',update,{passive:true});
      navBar.addEventListener('click',event=>{const button=event.target.closest('[data-slide-step]');if(!button)return;const cards=[...storyList.children],index=cards.reduce((best,card,i)=>Math.abs(card.offsetLeft-storyList.offsetLeft-storyList.scrollLeft)<Math.abs(cards[best].offsetLeft-storyList.offsetLeft-storyList.scrollLeft)?i:best,0),next=Math.max(0,Math.min(cards.length-1,index+Number(button.dataset.slideStep)));if(cards[next])storyList.scrollTo({left:cards[next].offsetLeft-storyList.offsetLeft,behavior:'smooth'})});
      new MutationObserver(()=>requestAnimationFrame(update)).observe(storyList,{childList:true});
    }
    const polish=document.createElement('style');polish.id='devil-studio-natural-chat-styles';
    polish.textContent='.devil-message{position:relative;border-radius:18px!important}.devil-message.assistant{border-top-left-radius:5px!important;padding-left:40px!important}.devil-message.assistant:not(.copy)::before{content:"🤖"!important;position:absolute;left:7px;top:8px;width:25px;height:25px;margin:0;border-radius:50%;display:grid;place-items:center;background:var(--accent,#a31635);font-size:14px}.devil-message.assistant::before{content:"🤖";position:absolute;left:7px;top:8px;width:25px;height:25px;display:grid;place-items:center;border-radius:50%;background:var(--accent,#a31635);font-size:14px}.devil-message.user{border-top-right-radius:5px!important}.devil-message.typing{min-width:54px;min-height:38px}.devil-message.typing::after{content:"•••";display:inline-block;letter-spacing:3px;animation:devilTyping 1s infinite ease-in-out}@keyframes devilTyping{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}.design-review-dialog{width:min(1120px,96vw);max-width:96vw;max-height:96dvh;overflow:auto}.design-review-header{display:flex;justify-content:space-between;align-items:center;gap:10px}.design-review-header h2{margin:0}.design-review-dialog #editor{max-height:none;overflow:visible}.design-review-dialog #storyList{display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:thin;touch-action:pan-x pan-y}.design-review-dialog .story-card{flex:0 0 100%;min-width:100%;scroll-snap-align:start;max-height:70dvh;overflow-y:auto}.design-review-dialog .story-visual{max-height:65dvh}.design-review-dialog .story-card.design-ready-preview .story-edit{display:none}.design-review-dialog .story-card.design-ready-preview.is-editing .story-edit{display:block;min-width:0}.design-review-dialog .design-slide-edit{display:block;margin:8px auto 14px}.design-review-dialog .story-card.design-ready-preview{align-content:start}.design-carousel-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0}.manual-copy-review{margin-top:16px;padding:16px;border:1px solid var(--line);border-radius:13px;background:var(--panel)}.manual-copy-review-head h3{margin:0}.manual-copy-part{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0;background:var(--panel2)}.manual-copy-part summary{cursor:pointer;font-weight:700;color:var(--ink)}@media(max-width:680px){.design-review-dialog{width:96vw;padding:12px}.design-review-dialog .story-card{grid-template-columns:1fr;max-height:78dvh}.design-review-dialog .story-visual{max-width:min(84vw,340px);max-height:68dvh}.design-review-dialog #storyList{scroll-snap-type:x mandatory}}';
    document.head.append(polish);
  }
  installStudioReview();
  const clickUpThumbPattern=/\/[0-9a-f-]{36}_(?:large|medium|small)\.[a-z0-9]+(?:[?#]|$)/i;let removedClickUpThumbs=0;for(const p of app().appro