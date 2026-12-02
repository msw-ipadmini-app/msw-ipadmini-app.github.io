/* UX33 FIX02 isolated fictional test: names are visible without tapping.
 * Presentation-only; DO NOT replace native text inputs, form event bindings,
 * autosave, encrypted photo reading, or any patient data.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_FIX02_INSTALLED__||typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_FIX02_INSTALLED__=true;
 const previous=window.renderBasicDashboard;

 function enhance(){
  const root=document.querySelector('#modal #tabbody.ux33-fix01-ready');
  const row=root?.querySelector('.basic-information .basic-form-rows .basic-r2');
  if(!row)return;
  root.classList.add('ux33-fix02-ready');
  for(const field of ['氏名','フリガナ']){
   const input=[...row.querySelectorAll('input[data-field]')].find(x=>x.dataset.field===field);
   const box=input?.closest('.basic-field');
   if(!input||!box||box.querySelector('.ux33-fix02-fulltext'))continue;
   const preview=document.createElement('div');
   preview.className='ux33-fix02-fulltext';
   preview.hidden=true;
   preview.setAttribute('aria-label',field+'の全文表示');
   box.appendChild(preview);
   const measure=document.createElement('canvas').getContext('2d');
   function sync(){
    if(!input.isConnected)return;
    const value=input.value||'';
    // Prefer measured glyph widths over a fixed character-count threshold;
    // subtraction accounts for the kana "確認" button overlaid on its input.
    const computed=getComputedStyle(input);
    const left=parseFloat(computed.paddingLeft)||0;
    const right=parseFloat(computed.paddingRight)||0;
    const reserved=field==='フリガナ'?44:0;
    const available=Math.max(0,input.clientWidth-left-right-reserved-4);
    let overflows=false;
    if(value&&measure&&available>0){
     measure.font=computed.font;
     overflows=measure.measureText(value).width>available;
    }else if(value){overflows=Array.from(value).length>12;}
    preview.textContent=overflows?value:'';
    preview.hidden=!overflows;
   }
   input.addEventListener('input',sync);
   input.addEventListener('change',sync);
   input.addEventListener('compositionend',sync);
   input.addEventListener('ux33-display-resize',sync);
   // Input has been measured only after the basic dashboard was inserted.
   sync();
  }
 }
 window.renderBasicDashboard=function(...args){
  const result=previous.apply(this,args);
  try{enhance()}catch(_){/* Fail open: patient inputs remain usable. */}
  return result;
 };
 window.addEventListener('resize',()=>{
  const root=document.querySelector('#modal #tabbody.ux33-fix02-ready');
  if(!root)return;
  // Viewport or orientation changes alter available text width. No storage.
  for(const input of root.querySelectorAll('.basic-r2 input[data-field]')){
   if((input.dataset.field==='氏名'||input.dataset.field==='フリガナ')&&input.isConnected)
    input.dispatchEvent(new Event('ux33-display-resize'));
  }
 },{passive:true});
 // The custom resize event is display-only and never triggers autosave.
})();