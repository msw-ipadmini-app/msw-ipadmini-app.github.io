/* UX33-FIX07 / FICTIONAL LAYOUT TEST ONLY.
 * Care information remains a MULTILINE textarea (all content preserved);
 * only its visible height is a single line, scrollable on focus.
 * Remarks expands into the left pane's available vertical space. This script
 * never writes patient data, binds saves, mutates photo records, or touches
 * memo, PIN, voice or print logic.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_FIX07_INSTALLED__||typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_FIX07_INSTALLED__=true;
 const previous=window.renderBasicDashboard;
 let scheduled=false;
 const MIN_REMARKS=70, MAX_REMARKS=360, SPARE=7;
 function current(){
  const root=document.querySelector('#modal #tabbody.basic-fixed-body.ux33-fix06-ready');
  if(!root||!root.isConnected)return null;
  const info=root.querySelector('.basic-information');
  const care=info?.querySelector('.basic-r5 textarea[data-field="介護情報"]');
  const remarks=info?.querySelector('.basic-r7 textarea[data-field="備考"]');
  if(!info||!care||!remarks)return null;
  return {root,info,care,remarks};
 }
 function layout(){
  scheduled=false;
  const data=current();if(!data)return;
  const {root,info,care,remarks}=data;
  root.classList.add('ux33-fix07-ready');
  // One readable line. Input remains a textarea, so no content is truncated,
  // reformatted or saved differently; internal vertical scroll remains.
  care.style.setProperty('height','36px','important');
  care.style.setProperty('min-height','36px','important');
  remarks.style.setProperty('min-height',MIN_REMARKS+'px','important');
  // Reset before reading the current available space: repeated renders and
  // iPad rotation must not accumulate height from a prior measurement.
  remarks.style.setProperty('height',MIN_REMARKS+'px','important');
  if(window.matchMedia&&window.matchMedia('(max-width:690px)').matches){
   remarks.style.removeProperty('height');
   return; // Narrow stacked layout scrolls naturally; do not clamp it.
  }
  // UX51 FIX03: in the closed left pane, reserve room for all basic rows.
  // Keep the textarea itself scrollable; its value and autosave are untouched.
  if(info.classList.contains('ux51-extra-closed')){
   remarks.style.setProperty('min-height','54px','important');
   remarks.style.setProperty('height','54px','important');
   return;
  }
  const viewport=info.getBoundingClientRect();
  const rect=remarks.getBoundingClientRect();
  if(viewport.height<180||rect.height<20)return;
  // scrollHeight includes anything after Remarks (extra fields, privacy hint,
  // padding). Keep that area and a safety gap visible beneath Remarks.
  const after=Math.max(0,info.scrollHeight-(rect.bottom-viewport.top));
  const target=info.clientHeight-(rect.top-viewport.top)-after-SPARE;
  if(!Number.isFinite(target))return;
  const height=Math.max(MIN_REMARKS,Math.min(MAX_REMARKS,Math.floor(target)));
  remarks.style.setProperty('height',height+'px','important');
 }
 function schedule(){
  if(scheduled)return;
  scheduled=true;
  requestAnimationFrame(layout);
 }
 window.renderBasicDashboard=function(...args){
  const result=previous.apply(this,args);
  try{schedule()}catch(_){/* Keep native patient screen accessible. */}
  return result;
 };
 // Reapply the compact height on collapse and the existing fill behavior on expansion.
 document.addEventListener('toggle',event=>{
  if(event.target?.matches?.('#modal #tabbody.ux33-layout-ready .basic-information > details.basic-extra'))schedule();
 },true);
 window.addEventListener('resize',schedule,{passive:true});
 window.addEventListener('orientationchange',schedule,{passive:true});
})();