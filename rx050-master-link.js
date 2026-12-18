/* RX050 production-candidate review/navigation bridge (feature branch only).
 * Read existing UX05 master status and add OPTIONAL master edit navigation.
 * Prescription registration is never blocked by the master's review status.
 * No patient/master storage mutations; master saves use existing RX036 logic.
 */
(function(){
  'use strict';
  if(window.__RX050_MASTER_LINK__)return;
  if(typeof drawPatientDrugResults!=='function'||typeof renderDrugs!=='function'||
     typeof render!=='function'||typeof renderPatientModal!=='function'||
     !window.RX045)return;
  window.__RX050_MASTER_LINK__=true;
  let pending=null;
  let editorTouched=false;

  function injectStyle(){
    if(document.getElementById('rx050MasterLinkStyle'))return;
    const style=document.createElement('style');
    style.id='rx050MasterLinkStyle';
    style.textContent=[
      '#patientDrugResults .rx050PendingMaster{background:#fff5e6!important;border:2px solid #e9ae5a!important;border-radius:10px;padding:9px;}',
      '#patientDrugResults .rx050MasterPill{font-size:12px;font-weight:700;border:1px solid #d9a367;border-radius:99px;padding:3px 9px;background:#fff0d5;color:#85501b;margin-left:8px;}',
      '@media screen{#patientDrugResults .ux53CandidateRow{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;border-top:1px solid var(--line);padding:6px 0;min-width:0;}', 
      '#patientDrugResults .ux53CandidateRow.ux53GenericRow{margin-inline-start:0;margin-block-start:6px;background:#e9f5ff!important;border:1px solid #a4c9e4!important;border-radius:9px;}',
      '#patientDrugResults .ux17-related-generic-choices{padding-inline:0!important;border-inline-width:0!important;}',
      '#patientDrugResults .ux53CandidateRow>.patient-med-hit{min-width:0;cursor:pointer;border:0;padding:6px 2px;}', 
      '#patientDrugResults .ux53CandidateRow>.patient-med-hit:focus-visible{outline:2px solid #178c81;outline-offset:2px;border-radius:6px;}', 
      '#modal #patientDrugResults .ux53CandidateInfo{display:grid;grid-template-columns:minmax(100px, 1fr) minmax(0, 2fr);align-items:start;gap:12px;width:100%;}', 
      '#modal #patientDrugResults .ux53CandidateName{display:grid;gap:3px;min-width:0;}', 
      '#modal #patientDrugResults .ux53CandidateName>strong{font-size:20px;font-weight:700;line-height:1.35;overflow-wrap:anywhere;}', 
      '#modal #patientDrugResults .ux53Classification{font-size:13px;line-height:1.4;color:var(--muted);overflow-wrap:anywhere;}', 
      '#modal #patientDrugResults .ux53CandidateDetails{display:grid;gap:4px;min-width:0;font-size:13px;line-height:1.4;}', 
      '#modal #patientDrugResults .ux53PriceList{display:flex;flex-wrap:wrap;gap:4px 12px;min-width:0;}', 
      '#modal #patientDrugResults .ux53PricePair{display:flex;flex-wrap:wrap;gap:3px 6px;min-width:0;overflow-wrap:anywhere;}', 
      '#modal #patientDrugResults .ux53Strength{font-weight:600;}', 
      '#modal #patientDrugResults .ux53Price{color:var(--muted);}', 
      '#modal #patientDrugResults .ux53Effect{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;}', 
      '@media(max-width:600px){#modal #patientDrugResults .ux53CandidateInfo{grid-template-columns:minmax(0,1fr);gap:5px;}}',
      '#patientDrugResults .ux53HiddenChoice{display:none!important;}', 
      '#patientDrugResults .ux53EditActions{display:flex;flex-direction:column;align-items:stretch;gap:4px;width:98px;min-width:98px;}', 
      '#patientDrugResults .ux53EditActions>.rx050MasterPill{margin:0;padding:3px 4px;font-size:11px;white-space:nowrap;text-align:center;}', 
      '#patientDrugResults .ux53EditActions>.rx050MasterEdit{display:block;margin:0;min-width:64px;min-height:44px;white-space:nowrap;text-align:center;}}',
      '#rx050ReturnPanel{padding:11px 13px;margin:8px 0 12px;background:#eef8f6;border:1px solid #a5d5cc;border-radius:10px;}',
      '#rx050ReturnPanel button{min-height:44px;white-space:normal;}'
    ].join('\n');
    document.head.appendChild(style);
  }
  // Display-only: retain each brand's own validated strength/price pair.
  function layoutCandidate(card,title,master,kind,brandIndex){
    const info=title?.parentElement;
    if(!info||!Number.isSafeInteger(brandIndex))return;
    const price=window.RX045.pricesFor(master,kind,brandIndex);
    const details=document.createElement('div');
    details.className='ux53CandidateDetails';
    const prices=document.createElement('div');
    prices.className='ux53PriceList';
    details.append(prices);
    if(price?.displayRows?.length){
      for(const item of price.displayRows){
        const pair=document.createElement('div');
        pair.className='ux53PricePair';
        const strength=document.createElement('span');
        strength.className='ux53Strength';
        strength.textContent=item.strength;
        const value=document.createElement('span');
        value.className='ux53Price';
        value.textContent=item.price?item.price+'円':'薬価未入力';
        pair.append(strength,value);
        prices.append(pair);
      }
    }else{
      const fallback=document.createElement('span');
      fallback.className='ux53Price';
      fallback.textContent=price?.preview||'規格・薬価未登録';
      prices.append(fallback);
    }
    // Both brand types show the classification and effect recorded in
    // their existing master group, not independently verified indications.
    // Strength and price remain specific to the selected brand.
    const classification=String(master['医薬品分類']||'').trim();
    const effect=typeof medEffectAndGenerics==='function'
      ?medEffectAndGenerics(master).effect:String(master['薬効']||'').trim();
    const node=document.createElement('span');
    node.className='ux53Effect';
    node.textContent=effect||'薬効未登録';
    details.append(node);
    info.classList.add('ux53CandidateInfo');
    const nameCol=document.createElement('div');
    nameCol.className='ux53CandidateName';
    const category=document.createElement('span');
    category.className='ux53Classification';
    category.textContent=classification||'分類未登録';
    nameCol.append(title,category);
    info.replaceChildren(nameCol,details);
  }
  function decorateResults(){
    if(!key||!state||!selectedPatient||activeTab!=='medications')return;
    const host=document.querySelector('#tabbody .patient-med-page #patientDrugResults');
    if(!host)return;
    injectStyle();
    for(const card of host.querySelectorAll('.rx045Candidate, .ux17-generic-candidate')){
      const choice=card.querySelector('button.rx045Choose, button[data-ux17-kind]');
      if(!choice||choice.disabled)continue;
      const rawIndex=choice.classList.contains('rx045Choose')
        ?choice.dataset.index:choice.dataset.ux17Index;
      const index=Number(rawIndex);
      if(!Number.isSafeInteger(index)||index<0||index>=(state.drugs||[]).length)continue;
      const master=state.drugs[index];
      if(!master||card.parentElement?.classList.contains('ux53CandidateRow'))continue;
      const title=card.querySelector('strong');
      const row=document.createElement('div');
      row.className='ux53CandidateRow';
      const kind=choice.classList.contains('rx045Choose')?choice.dataset.kind:choice.dataset.ux17Kind;
      if(kind==='generic')row.classList.add('ux53GenericRow');
      const actions=document.createElement('div');
      actions.className='ux53EditActions';
      if(master.ux05ReviewDone!==true){
        row.classList.add('rx050PendingMaster');
        const pill=document.createElement('span');
        pill.className='rx050MasterPill';
        pill.textContent='マスター要確認';
        actions.appendChild(pill);
      }
      // Remove redundant visible brand numbering; the hidden choice's explicit
      // identity and the selection wizard's brand label are preserved.
      const brandIndex=Number(choice.classList.contains('rx045Choose')?choice.dataset.brand:choice.dataset.ux17Brand);
      layoutCandidate(card,title,master,kind,brandIndex);
      // The original selection control holds the explicit brand identity
      // used by the existing delegated wizard. Hide only its presentation.
      choice.hidden=true;choice.classList.add('ux53HiddenChoice');
      card.tabIndex=0;card.setAttribute('role','button');
      card.setAttribute('aria-label',(title?.textContent||'薬剤')+(kind==='generic'?'（後発品）':'（先発品）')+'を選定');
      card.addEventListener('keydown',event=>{
        if(event.key!=='Enter'&&event.key!==' ')return;
        event.preventDefault();card.click();
      });
      // Edit remains a sibling of the selection card so the existing
      // capture-phase wizard never interprets an edit click as selection.
      const edit=document.createElement('button');
      edit.type='button';edit.className='btn secondary rx050MasterEdit';
      edit.textContent='編集';
      edit.setAttribute('aria-label',(title?.textContent||'薬剤')+'の薬情マスターを編集');
      edit.addEventListener('click',()=>openMaster(index,master));
      card.insertAdjacentElement('beforebegin',row);
      actions.appendChild(edit);
      row.append(card,actions);
    }
  }
  function clearPending(){pending=null;editorTouched=false;}
  function openMaster(index,master){
    if(pending||!state||!key||!selectedPatient||
       !Array.isArray(state.drugs)||state.drugs[index]!==master||
       !document.querySelector('#modal #tabbody .patient-med-page')){
      alert('患者画面・薬剤マスターを確認してください。もう一度検索してください。');return;
    }
    // In production, use the already-proven patient transition function:
    // flush any pending patient autosave and block active photo/drug writes.
    // The fake harness has no autosave and intentionally uses the fallback.
    if(typeof finishPatientAndNavigate!=='function'){
      const unsaved=document.querySelector('#tabbody .patient-med-editor[data-med-dirty="1"]');
      if(unsaved&&!confirm('患者の薬価欄に未保存の入力があります。保存せずマスター編集へ進みますか？'))return;
    }
    const wizard=document.querySelector('#tabbody #ux17Wizard');
    if(wizard&&!confirm('処方薬の入力途中の内容は登録されていません。破棄してマスター編集へ進みますか？'))return;
    const patient=selectedPatient;
    if(!Array.isArray(state.patients)||!state.patients.includes(patient)){
      alert('患者データが更新されています。患者一覧から開き直してください。');return;
    }
    const query=document.querySelector('#tabbody #patientDrugQuery')?.value||'';
    const visit=()=>{
      if(!key||!state||selectedPatient!==patient||
         !Array.isArray(state.drugs)||state.drugs[index]!==master||
         !document.querySelector('#modal')){
        alert('患者や薬情マスターの状態が変わりました。患者の処方薬から開き直してください。');return;
      }
      pending={patient,originScreen:screen,query};
      editorTouched=false;
      if(typeof clearPatientAutoTimer==='function')clearPatientAutoTimer();
      document.querySelector('#modal')?.remove();
      selectedPatient=null;
      screen='drugs';
      render();
      const input=document.querySelector('#dq');
      if(!input||!document.querySelector('#drugList'))return;
      const masterName=String(master['薬名']||'').trim();
      if(!masterName)return;
      input.value=masterName;
      if(typeof drawDrugs==='function')drawDrugs();
      const q=rx038MasterSearchNormalize(masterName);
      const visible=(state.drugs||[]).map((drug,i)=>({drug,i}))
        .filter(({drug})=>!q||rx038MasterSearchText(drug).includes(q)).slice(0,100);
      const position=visible.findIndex(row=>row.i===index&&row.drug===master);
      const cards=document.querySelectorAll('#drugList .drug-list article.drug');
      if(position>=0&&cards[position]){
        cards[position].click(); // Invoke RX036's already-tested full-card editor.
        if(document.querySelector('#rx036Editor')?.hidden===false)return;
      }
      const notice=document.querySelector('#rx036Notice');
      if(notice)notice.textContent='対象薬が一覧に表示されています。該当カードをタップして編集してください。';
    };
    if(typeof finishPatientAndNavigate==='function'){
      void finishPatientAndNavigate(visit);
    }else{
      visit();
    }
  }
  function decorateReturn(){
    if(!pending||screen!=='drugs'||!key||!state)return;
    const main=document.querySelector('#main');
    if(!main||main.querySelector('#rx050ReturnPanel'))return;
    const banner=document.createElement('div');
    banner.id='rx050ReturnPanel';
    const caption=document.createElement('p');
    caption.className='notice';
    caption.textContent='マスターを確認したら元の患者の処方薬検索へ戻れます。';
    const button=document.createElement('button');
    button.type='button';button.className='btn secondary';
    button.textContent='← 患者の処方薬入力に戻る';
    button.addEventListener('click',returnToPatient);
    banner.append(caption,button);
    const anchor=main.querySelector('.rx036Actions')||main.querySelector('.toolbar');
    if(anchor)anchor.insertAdjacentElement('afterend',banner);
    else main.prepend(banner);
  }
  function returnToPatient(){
    const session=pending;
    if(!session)return;
    const editor=document.querySelector('#rx036Editor');
    if(editor&&!editor.hidden&&Array.from(editor.querySelectorAll('button')).some(b=>b.disabled)){
      alert('薬情マスターの保存中です。完了後に戻ってください。');return;
    }
    if(editorTouched&&document.querySelector('#rx036Editor')?.hidden===false&&
       !confirm('マスターの未保存の入力を破棄して、患者の処方薬へ戻りますか？'))return;
    if(!state||!key||!Array.isArray(state.patients)||
       !state.patients.includes(session.patient)){
      clearPending();
      alert('患者またはロック状態が変わりました。患者一覧から開き直してください。');
      return;
    }
    clearPending();
    document.querySelector('#rx036Editor')?.remove(); // view-only; encrypted master data untouched
    screen=session.originScreen;
    selectedPatient=session.patient;
    activeTab='medications';
    render();
    renderPatientModal();
    const query=document.querySelector('#tabbody #patientDrugQuery');
    if(query){
      query.value=session.query;
      drawPatientDrugResults(); // display latest master review state after save
      try{query.scrollIntoView({block:'center',behavior:'auto'});}catch(_){}
    }
  }
  const previousDraw=drawPatientDrugResults;
  drawPatientDrugResults=function(...args){
    const result=previousDraw.apply(this,args);
    decorateResults();
    return result;
  };
  const previousRender=renderDrugs;
  renderDrugs=function(...args){
    const result=previousRender.apply(this,args);
    if(pending&&screen==='drugs'&&(document.querySelector('#rx036Editor')?.hidden ?? true))
      editorTouched=false; // a completed RX036 save re-renders a closed editor
    decorateReturn();
    return result;
  };
  document.addEventListener('input',event=>{
    if(pending&&event.target?.closest?.('#rx036Editor'))editorTouched=true;
  },true);
  document.addEventListener('change',event=>{
    if(pending&&event.target?.closest?.('#rx036Editor'))editorTouched=true;
  },true);
  document.addEventListener('click',event=>{
    if(!pending)return;
    const nav=event.target?.closest?.('.bottomnav .navbtn');
    if(nav&&nav.dataset.screen!=='drugs')clearPending();
    if(event.target?.closest?.('#lockBtn'))clearPending();
  },true);
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState!=='visible')clearPending();
  },true);
})();
