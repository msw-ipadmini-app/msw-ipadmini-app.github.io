/* UX33-FIX01 / FICTIONAL TEST ONLY
 * Pure layout addon. Keep native patient fields, listeners, photo preview,
 * voice transcription, notes, encrypted storage, and navigation untouched.
 * Loaded AFTER the existing UX33 wrapper. Never edit patient content here.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_FIX01_INSTALLED__)return;
 if(typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_FIX01_INSTALLED__=true;
 const renderPrevious=window.renderBasicDashboard;

 function applyCompactLayout(){
  const root=document.querySelector('#modal #tabbody.basic-fixed-body.ux33-layout-ready');
  const dash=root?.querySelector(':scope > .basic-dashboard');
  const left=dash?.querySelector(':scope > .basic-information');
  const right=dash?.querySelector(':scope > #ux33RoundColumn');
  const rows=left?.querySelector('.basic-form-rows');
  if(!rows||!right||root.classList.contains('ux33-fix01-ready'))return;
  const first=rows.querySelector(':scope > .basic-r1');
  const second=rows.querySelector(':scope > .basic-r2');
  const fourth=rows.querySelector(':scope > .basic-r4');
  const sixth=rows.querySelector(':scope > .basic-r6');
  const idField=second?.querySelector(':scope > .basic-field [data-field="ＩＤ"]')?.closest('.basic-field');
  const originField=sixth?.querySelector(':scope > .basic-field [data-field="入院元"]')?.closest('.basic-field');
  const fold=right.querySelector(':scope > .ux33-docs-fold');
  const docs=fold?.querySelector(':scope > .basic-docs');
  const genogram=docs?.querySelector(':scope > .basic-photo-card');
  const memo=right.querySelector(':scope > #ux27Panel');

  // All expected elements must exist. Fail open without hiding any data.
  if(!first||!second||!fourth||!sixth||!idField||!originField||!fold||!docs||!genogram||!memo)return;
  if(idField.parentElement!==second||originField.parentElement!==sixth)return;
  // Move existing nodes; this preserves original event bindings and values.
  first.insertBefore(idField,first.children[1]||null);
  fourth.appendChild(originField);
  if(sixth.children.length===0)sixth.remove();
  genogram.classList.add('ux33-fix01-genogram');
  right.insertBefore(genogram,fold);
  root.classList.add('ux33-fix01-ready');
 }
 window.renderBasicDashboard=function(...args){
  const ret=renderPrevious.apply(this,args);
  try{applyCompactLayout()}catch(_){/* Layout changes must never block patient access. */}
  return ret;
 };
})();