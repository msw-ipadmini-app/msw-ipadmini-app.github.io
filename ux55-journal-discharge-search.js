/* UX55: journal-only discharge search; name/kana search and existing discharge flow. */
(function(){
  'use strict';
  if(window.__MSW_UX55_INSTALLED__||typeof window.renderJournalPreview!=='function')return;
  const previous=window.renderJournalPreview;
  const onJournal=()=>typeof screen!=='undefined'&&screen==='journal'&&!!state&&!!key;
  function attach(){
    if(!onJournal())return;
    const main=document.getElementById('main');
    if(!main||main.querySelector('#ux55DischargeSearch'))return;
    const pending=[...main.querySelectorAll('.panel h2')].find(h=>/^②\s*退院患者一覧/.test(h.textContent.trim()))?.closest('.panel');
    if(!pending)return;
    const panel=document.createElement('section');
    panel.className='panel ux55-discharge-search';
    panel.id='ux55DischargeSearch';
    panel.innerHTML=`<h2>退院患者検索</h2><div class="ux55-search-row">
      <input type="search" id="ux55Query" autocomplete="off" placeholder="氏名・フリガナで検索" aria-label="退院患者検索">
      <button type="button" class="btn secondary" id="ux55Clear">消去</button>
      </div><div id="ux55Results" class="ux55-results" aria-live="polite"></div>`;
    pending.before(panel);
    const query=panel.querySelector('#ux55Query'),results=panel.querySelector('#ux55Results');
    function draw(){
      if(!onJournal()||!panel.isConnected)return;
      const q=kataNormalized(query.value.trim());
      if(!q){results.replaceChildren();return;}
      const patients=activePatients().filter(p=>[p.data?.['氏名'],p.data?.['フリガナ']].some(value=>kataNormalized(value).includes(q)))
        .sort((a,b)=>{const aa=normalizeBed(a.data['ベッド番号']),bb=normalizeBed(b.data['ベッド番号']);return Number(!aa)-Number(!bb)||aa.localeCompare(bb,'ja',{numeric:true})||String(a.data['氏名']||'').localeCompare(String(b.data['氏名']||''),'ja');});
      results.innerHTML=patients.length?patients.map(p=>`<button type="button" class="ux55-result" data-id="${esc(p.id)}"><span class="ux55-bed">${esc(p.data['ベッド番号']||'未配置')}</span><strong>${esc(p.data['氏名']||'氏名未入力')}</strong><span class="ux55-doctor">${esc(p.data['主治医']||'未設定')}</span><span class="ux55-action">退院処理 ›</span></button>`).join(''):'<div class="empty">該当する患者がいません</div>';
    }
    query.addEventListener('input',draw);
    panel.querySelector('#ux55Clear').onclick=()=>{query.value='';draw();query.focus({preventScroll:true});};
    results.addEventListener('click',event=>{
      const button=event.target.closest('.ux55-result');
      if(!button||!onJournal()||!panel.isConnected||document.querySelector('#modal,#dischargeFlow,#groupedBedPicker'))return;
      const patient=activePatients().find(p=>p.id===button.dataset.id);
      if(!patient)return;
      // A successful discharge redraws the journal; do not discard an unsaved admission draft.
      const draft=main.querySelector('.journal-entry');
      if(draft){alert('入院患者の手入力を先に保存するか、閉じてから退院処理を行ってください。');return;}
      window.startDischargeFlow(patient);
    });
  }
  window.renderJournalPreview=function(...args){const result=previous.apply(this,args);attach();return result;};
  window.__MSW_UX55_INSTALLED__=true;
  attach();
})();
