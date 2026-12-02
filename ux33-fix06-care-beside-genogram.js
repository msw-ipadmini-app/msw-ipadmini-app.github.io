/* UX33 FIX06 — iPad mini fictional-layout trial only.
 * Place the EXISTING care level and investigation date fields beside the
 * genogram, under name/furigana/address/family. Compress only column gaps
 * to pull care details and remarks upward; no data or event-handler changes.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_FIX06_INSTALLED__||typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_FIX06_INSTALLED__=true;
 const previous=window.renderBasicDashboard;
 function rearrange(){
  const root=document.querySelector('#modal #tabbody.basic-fixed-body.ux33-fix05-ready');
  if(!root||root.classList.contains('ux33-fix06-ready'))return;
  const rows=root.querySelector('.basic-information > .basic-form-rows');
  const top=rows?.querySelector(':scope > .basic-r1');
  const personalRow=rows?.querySelector(':scope > .basic-r2');
  const personal=personalRow?.querySelector(':scope > .ux33-fix03-personal');
  const geno=personalRow?.querySelector(':scope > .ux33-fix01-genogram');
  const careRow=rows?.querySelector(':scope > .basic-r4');
  if(!rows||!top||top.children.length!==5||!personal||!geno||!careRow)return;
  const fields=[...careRow.children];
  const getField=name=>fields.find(element=>element.querySelector('[data-field="'+name+'"]'));
  const level=getField('介護度'),date=getField('調査日');
  if(!level||!date||fields.length!==2||careRow.nextElementSibling?.classList.contains('basic-r4'))return;
  const address=personal.querySelector(':scope > .ux33-fix03-address-line');
  if(!address||address.parentElement!==personal)return;
  // Preserve original care-selection, date-clear and autosave handlers.
  const line=document.createElement('div');
  line.className='ux33-fix06-care-line';
  line.append(level,date);
  address.insertAdjacentElement('afterend',line);
  if(careRow.children.length===0)careRow.remove();
  root.classList.add('ux33-fix06-ready');
 }
 window.renderBasicDashboard=function(...args){
  const out=previous.apply(this,args);
  try{rearrange()}catch(_){/* Basic controls must never be blocked. */}
  return out;
 };
})();