/* UX36-FIX01: patient-list summary and controls layout only.
 * Preserve existing patient counts, handlers, snapshots, kana confirmations,
 * print, PIN, storage and both bed-moving workflows.
 */
(function(){
'use strict';
if(window.__MSW_UX36_PATIENT_CONTROLS__)return;
window.__MSW_UX36_PATIENT_CONTROLS__=true;
function placeControls(){
 const main=document.getElementById('main');
 // UX36-FIX04: change only the label; preserve existing print.onclick and A4 logic.
 const printButton=main?.querySelector('#print');
 if(printButton&&printButton.textContent==='朝一患者一覧を印刷')printButton.textContent='患者一覧印刷';
 const summary=main?.querySelector('.kpis');
 const actions=main?.querySelector('#kana02PatientActions');
 const nav=main?.querySelector('.santherese-nav');
 const kana=main?.querySelector('#kana02OpenBatch');
 const rounds=main?.querySelector('#ux30Open');
 if(!summary||!actions||!nav||!kana||!rounds||
    !actions.contains(kana)||!actions.contains(rounds))return;
 // Move the EXISTING nodes, with their click handlers and selected state.
 // Never rebuild buttons or write to patient/round/kana data.
 if(nav.parentElement!==actions)actions.appendChild(nav);
 if(actions.parentElement!==summary)summary.appendChild(actions);
 summary.classList.add('ux36-dashboard');
 actions.setAttribute('aria-label','ベッドマップ・フリガナ確認・検討会・ラウンド確定');
}
const previousRender=window.renderPatients;
if(typeof previousRender==='function'){
 window.renderPatients=function(...args){
  const result=previousRender.apply(this,args);
  try{placeControls()}catch(error){console.warn('UX36 controls layout unavailable',error?.name||'Error')}
  return result;
 };
}
try{placeControls()}catch(_){}
})();