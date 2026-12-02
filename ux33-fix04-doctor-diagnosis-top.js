/* UX33 FIX04 — fictional test only.
 * Move the EXISTING doctor/diagnosis row ABOVE the name/genogram row.
 * All input nodes, listeners, autosave and photos remain unchanged.
 * Runs after UX33-FIX03; no storage, photo or speech operations.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_FIX04_INSTALLED__)return;
 if(typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_FIX04_INSTALLED__=true;
 const previous=window.renderBasicDashboard;
 function reorder(){
  const root=document.querySelector('#modal #tabbody.basic-fixed-body.ux33-fix03-ready');
  if(!root||root.classList.contains('ux33-fix04-ready'))return;
  const rows=root.querySelector('.basic-information > .basic-form-rows');
  const personal=rows?.querySelector(':scope > .basic-r2');
  const doctor=rows?.querySelector(':scope > .basic-r3');
  if(!rows||!personal||!doctor)return;
  if(doctor.parentElement!==rows||personal.parentElement!==rows)return;
  // Do not affect a partial/unknown form layout.
  if(!doctor.querySelector('[data-field="主治医"]')||
     !doctor.querySelector('[data-field="病名"]')||
     !personal.querySelector('.ux33-fix03-personal')||
     !personal.querySelector('.ux33-fix01-genogram'))return;
  rows.insertBefore(doctor,personal);
  root.classList.add('ux33-fix04-ready');
 }
 window.renderBasicDashboard=function(...args){
  const result=previous.apply(this,args);
  try{reorder()}catch(_){/* Fail open: do not interrupt patient display. */}
  return result;
 };
})();