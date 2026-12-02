/* UX33 fictional test: move existing round-note interface alongside Basic information.
 * UI layout only: don't create patient data, alter any field or replace memo handlers.
 * This addon runs after UX27, which continues to own SpeechRecognition and saving.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_LAYOUT_INSTALLED__)return;
 if(typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_LAYOUT_INSTALLED__=true;
 const originalBasic=window.renderBasicDashboard;

 function enhancePanel(panel,wasSaved){
  if(!panel||panel.querySelector('.ux33-latest-details'))return;
  const latest=panel.querySelector('.ux27-latest');
  const history=panel.querySelector('#ux27History');
  if(!latest)return;
  const details=document.createElement('details');
  details.className='ux33-latest-details';
  const summary=document.createElement('summary');
  summary.textContent='🕘 最新の回診メモを確認';
  if(wasSaved)details.open=true;
  details.append(summary,latest);
  if(history)panel.insertBefore(details,history);
  else panel.appendChild(details);
 }

 function arrange(){
  const root=document.querySelector('#modal #tabbody.basic-fixed-body');
  const dashboard=root?.querySelector('.basic-dashboard');
  const basic=dashboard?.querySelector(':scope > .basic-information');
  const docs=dashboard?.querySelector(':scope > .basic-docs');
  const panel=basic?.querySelector(':scope > #ux27Panel');
  if(!root||!dashboard||!basic||!docs||!panel)return;
  if(dashboard.querySelector('#ux33RoundColumn'))return;
  const right=document.createElement('aside');
  right.id='ux33RoundColumn';
  right.className='ux33-round-column';
  right.setAttribute('aria-label','回診メモと患者書類');

  const fold=document.createElement('details');
  fold.className='ux33-docs-fold';
  const summary=document.createElement('summary');
  summary.textContent='📷 ジェノグラム・入院時情報・検討会';
  fold.append(summary,docs);
  right.append(panel,fold);
  dashboard.appendChild(right);
  enhancePanel(panel,false);
  root.classList.add('ux33-layout-ready');

  // UX27 replaces its memo node after a successful encrypted save.
  // Reapply only presentational wrapping, keeping the newly bound controls.
  const observer=new MutationObserver(records=>{
   if(!root.isConnected){observer.disconnect();return;}
   for(const record of records){
    if(record.type!=='childList')continue;
    const newPanel=right.querySelector(':scope > #ux27Panel');
    if(newPanel&&!newPanel.querySelector('.ux33-latest-details')){
     try{enhancePanel(newPanel,true)}catch(_){}
    }
   }
  });
  observer.observe(right,{childList:true});
 }
 window.renderBasicDashboard=function(...args){
  const result=originalBasic.apply(this,args);
  try{arrange()}catch(_){/* Fail open: standard patient tab remains usable. */}
  return result;
 };
})();