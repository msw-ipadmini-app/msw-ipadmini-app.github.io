/* UX36: patient-list control presentation only.
 * Leave original handlers intact; do not touch patient data, daily rounds,
 * kana confirmations, bed moves, medication, encryption or print state.
 */
(function(){
'use strict';
if(window.__MSW_UX36_PATIENT_CONTROLS__)return;
window.__MSW_UX36_PATIENT_CONTROLS__=true;
function placeControls(){
 const actions=document.getElementById('kana02PatientActions');
 const nav=document.querySelector('#main .santherese-nav');
 const kana=document.getElementById('kana02OpenBatch');
 if(!actions||!nav||!kana||!actions.contains(kana))return;
 const rounds=document.getElementById('ux30Open');
 const after=(rounds&&actions.contains(rounds))?rounds:kana;
 // Moving the existing DOM node preserves the original button listeners,
 // aria-pressed values and selected view. No buttons are cloned or recreated.
 if(nav.previousElementSibling!==after)after.insertAdjacentElement('afterend',nav);
 actions.setAttribute('aria-label','フリガナ確認・ラウンド確定・患者一覧の切り替え');
}
const previousRender=window.renderPatients;
if(typeof previousRender==='function'){
 window.renderPatients=function(...args){
  const result=previousRender.apply(this,args);
  try{placeControls()}catch(error){console.warn('UX36 patient controls layout unavailable',error?.name||'Error')}
  return result;
 };
}
try{placeControls()}catch(_){}
})();