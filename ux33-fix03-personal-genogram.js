/* UX33 FIX03: fictional-only layout adjustment, not a data migration.
 * Keep names, furigana and address/family on the left of the genogram.
 * Move the EXISTING genogram DOM card (same image, click handler, encrypted
 * photo preview), leaving the existing UX27 round memo on the far right.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_FIX03_INSTALLED__||typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_FIX03_INSTALLED__=true;
 const prior=window.renderBasicDashboard;
 function arrange(){
  const root=document.querySelector('#modal #tabbody.basic-fixed-body.ux33-fix01-ready.ux33-fix02-ready');
  if(!root||root.classList.contains('ux33-fix03-ready'))return;
  const row=root.querySelector('.basic-information .basic-form-rows > .basic-r2');
  const right=root.querySelector('#ux33RoundColumn');
  const geno=right?.querySelector(':scope > .basic-photo-card.ux33-fix01-genogram');
  const fields=row?[...row.children]:[];
  const names=['氏名','フリガナ','市町村','家構'];
  if(!row||!geno||fields.length!==4||!names.every(f=>fields.some(el=>el.querySelector('[data-field="'+f+'"]'))))return;
  const byField=f=>fields.find(el=>el.querySelector('[data-field="'+f+'"]'));
  // Keep original inputs and their existing autosave, selection, confirmation
  // and photo handlers. Do not re-create HTML, clone fields or touch values.
  const left=document.createElement('div');
  left.className='ux33-fix03-personal';
  const address=document.createElement('div');
  address.className='ux33-fix03-address-line';
  left.append(byField('氏名'),byField('フリガナ'));
  address.append(byField('市町村'),byField('家構'));
  left.append(address);
  row.append(left,geno);
  root.classList.add('ux33-fix03-ready');

  // FIX02's text-overflow indicators measured their previous column widths.
  // Refresh display-only measurements after the fields have been moved.
  const refresh=()=>{
   if(!root.isConnected)return;
   for(const name of ['氏名','フリガナ']){
    const input=[...left.querySelectorAll('input[data-field]')].find(el=>el.dataset.field===name);
    input?.dispatchEvent(new Event('ux33-display-resize'));
   }
  };
  requestAnimationFrame(refresh);
 }
 window.renderBasicDashboard=function(...args){
  const out=prior.apply(this,args);
  try{arrange()}catch(_){/* Original basic fields remain accessible on error. */}
  return out;
 };
})();