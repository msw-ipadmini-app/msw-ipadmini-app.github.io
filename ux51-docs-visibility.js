/* UX51: Basic tab only. Preserve memo, speech and patient-document handlers. */
(function(){
 'use strict';
 if(window.__UX51_DOCS_VISIBILITY__)return;
 window.__UX51_DOCS_VISIBILITY__=true;
 const rightSelector='#modal #tabbody.ux33-layout-ready #ux33RoundColumn > details.ux33-docs-fold';
 const leftSelector='#modal #tabbody.ux33-layout-ready .basic-information > details.basic-extra';
 const foldSelector=rightSelector+','+leftSelector;
 const historySelector='#modal #tabbody.ux33-layout-ready #ux33RoundColumn #ux27Panel > details#ux27History';
 function closedClass(fold){return fold.matches(leftSelector)?'ux51-extra-closed':'ux51-docs-closed'}
 // The memo panel is replaced after saving. Measure the new summary again,
 // keeping its content inside the flex-allocated box even during direct editing.
 let observedRight=null, latestSummary=null, memoObserver=null, summaryObserver=null, measureQueued=false;
 function measureLatest(){
  measureQueued=false;
  if(!observedRight?.isConnected)return;
  const status=observedRight.querySelector('#ux27Panel > #ux27Status');
  if(status){
   // Only the ordinary successful-save confirmation may be compressed.
   // Speech results, errors, and other live messages remain unchanged.
   const saved=status.dataset.kind==='ok'&&status.textContent.trim()==='保存しました。既存の暗号化保存データに追記されています。';
   status.classList.toggle('ux51-saved-status',saved);
  }
  const summary=observedRight.querySelector('#ux27Panel > .ux33-latest-details > summary');
  if(summary!==latestSummary){
   summaryObserver?.disconnect();
   latestSummary=summary;
   if(summary)summaryObserver?.observe(summary);
  }
  if(!summary)return;
  const height=Math.ceil(summary.getBoundingClientRect().height);
  if(height>0)summary.parentElement.style.setProperty('--ux51-latest-summary-h',height+'px');
 }
 function scheduleMeasure(){
  if(measureQueued)return;
  measureQueued=true;
  requestAnimationFrame(measureLatest);
 }
 function observeMemo(){
  const right=document.querySelector('#modal #tabbody.ux33-layout-ready #ux33RoundColumn');
  if(right!==observedRight){
   memoObserver?.disconnect();summaryObserver?.disconnect();latestSummary=null;
   observedRight=right;
   if(right){
    if(typeof ResizeObserver==='function')summaryObserver=new ResizeObserver(scheduleMeasure);
    memoObserver=new MutationObserver(scheduleMeasure);
    memoObserver.observe(right,{childList:true,subtree:true});
   }
  }
  scheduleMeasure();
 }
 window.addEventListener('resize',scheduleMeasure,{passive:true});
 function setup(){
  for(const fold of document.querySelectorAll(foldSelector)){
   const column=fold.parentElement;
   column.classList.toggle(closedClass(fold),!fold.open);
  }
  // Keep the city-only warning associated with the existing field, without using a footer row.
  const info=document.querySelector('#modal #tabbody.ux33-layout-ready .basic-information');
  const hint=info?.querySelector('.basic-private-hint');
  const address=info?.querySelector('[data-field="市町村"]');
  if(hint&&address){
   hint.id='ux51AddressHint';
   const ids=(address.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
   if(!ids.includes(hint.id))ids.push(hint.id);
   address.setAttribute('aria-describedby',ids.join(' '));
   address.setAttribute('title',hint.textContent.trim());
  }
  observeMemo();
  const status=document.querySelector('#modal #tabbody.ux33-layout-ready #ux33RoundColumn #ux27Status');
  // Suppress only the initial boilerplate, not unavailable/recording/save/error messages.
  if(status&&!status.hasAttribute('data-kind')&&status.textContent.trim().startsWith('丸枠マイクは1回タップで開始・再タップで停止。')){
   status.classList.add('ux51-static-status');
  }
 }
 function reveal(fold,column){
  if(!fold.isConnected||!fold.open||column!==fold.parentElement)return;
  const root=column.closest('#tabbody');
  const scrollable=el=>el&&el.clientHeight>0&&el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY);
  const right=column.closest('#ux33RoundColumn');
  const scroller=scrollable(column)?column:scrollable(right)?right:scrollable(root)?root:null;
  if(!scroller)return;
  const view=scroller.getBoundingClientRect(),section=fold.getBoundingClientRect();
  const top=view.top+scroller.clientTop+5,bottom=view.top+scroller.clientTop+scroller.clientHeight-5;
  const available=bottom-top;
  let delta=0;
  if(section.height>available||section.top<top)delta=section.top-top;
  else if(section.bottom>bottom)delta=section.bottom-bottom;
  if(Math.abs(delta)>1){
   const max=Math.max(0,scroller.scrollHeight-scroller.clientHeight);
   scroller.scrollTop=Math.min(max,Math.max(0,scroller.scrollTop+delta));
  }
 }
 document.addEventListener('toggle',event=>{
  const fold=event.target;
  // History stays in its original panel. Reuse the same fit-or-top-align
  // rule as the document fold, including long admissions with many notes.
  if(fold?.matches?.(historySelector)){
   const panel=fold.parentElement;
   if(!fold.open){
    panel.scrollTop=0;
    const right=panel.closest('#ux33RoundColumn');
    if(right?.classList.contains('ux51-docs-closed'))right.scrollTop=0;
    return;
   }
   requestAnimationFrame(()=>requestAnimationFrame(()=>reveal(fold,panel)));
   return;
  }
  if(!fold?.matches?.(foldSelector))return;
  const column=fold.parentElement;
  column.classList.toggle(closedClass(fold),!fold.open);
  if(!fold.open){column.scrollTop=0;return;}
  // Run after layout; native <details> behavior and all existing child controls remain intact.
  requestAnimationFrame(()=>requestAnimationFrame(()=>reveal(fold,column)));
 },true);
 const prior=window.renderBasicDashboard;
 if(typeof prior==='function'){
  window.renderBasicDashboard=function(...args){
   const result=prior.apply(this,args);
   try{setup()}catch(_){}
   return result;
  };
 }
 try{setup()}catch(_){}
})();
