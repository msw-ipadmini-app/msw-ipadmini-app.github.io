/* UX33-FIX05: isolated fictional test, presentation only.
 * Move the existing "入院元" field into the compact top row.
 * Show the newest saved round note (the previous round's comment) expanded
 * above the editor on every patient Basic-tab open and after saving.
 *
 * No patient-state, encrypted-storage, photo, PIN or voice-handler changes.
 */
(function(){
 'use strict';
 if(window.__MSW_UX33_FIX05_INSTALLED__||typeof window.renderBasicDashboard!=='function')return;
 window.__MSW_UX33_FIX05_INSTALLED__=true;
 const previous=window.renderBasicDashboard;
 let memoObserver=null;

 function shiftOrigin(root){
  if(root.classList.contains('ux33-fix05-ready'))return;
  const rows=root.querySelector('.basic-information > .basic-form-rows');
  const first=rows?.querySelector(':scope > .basic-r1');
  const care=rows?.querySelector(':scope > .basic-r4');
  if(!first||!care)return;
  const expected=['ベッド番号','ＩＤ','入院日'];
  const hasField=(element,field)=>!!element.querySelector('[data-field="'+field+'"]');
  const entry=[...care.children].find(element=>hasField(element,'入院元'));
  if(first.children.length!==4||care.children.length!==3||!entry)return;
  if(!expected.every(f=>hasField(first,f))||!first.querySelector('#basicAdmissionDays'))return;
  // Relocate the ORIGINAL input and all its handlers. No value is altered.
  first.appendChild(entry);
  root.classList.add('ux33-fix05-ready');
 }

 function revealLatest(panel){
  if(!panel)return;
  const latest=panel.querySelector('.ux27-latest');
  if(!latest)return;
  let details=panel.querySelector('.ux33-latest-details');
  if(!details){
   // The UX33 observer also wraps the latest note after successful saves.
   // This fallback handles either observer callback order safely.
   details=document.createElement('details');
   details.className='ux33-latest-details';
   const sum=document.createElement('summary');
   details.append(sum,latest);
  }
  const summary=details.querySelector(':scope > summary');
  if(summary)summary.textContent=latest.querySelector('time')
   ?'🕘 前回の回診メモ（直近の保存記録）'
   :'🕘 前回の回診メモ（記録なし）';
  const label=panel.querySelector('label[for="ux27Text"]');
  if(label&&details.nextElementSibling!==label)panel.insertBefore(details,label);
  details.open=true;
 }

 function showNotes(root){
  const right=root.querySelector(':scope .basic-dashboard > #ux33RoundColumn');
  const panel=right?.querySelector(':scope > #ux27Panel');
  if(!right||!panel)return;
  memoObserver?.disconnect();
  try{revealLatest(panel)}catch(_){}
  // UX27 replaces the panel node after saving a note. Reapply visual
  // placement to the newly rendered DOM, not by rewriting memo contents.
  memoObserver=new MutationObserver(()=>{
   if(!root.isConnected){memoObserver?.disconnect();return;}
   const current=right.querySelector(':scope > #ux27Panel');
   if(current)try{revealLatest(current)}catch(_){}
  });
  memoObserver.observe(right,{childList:true});
 }

 window.renderBasicDashboard=function(...args){
  const out=previous.apply(this,args);
  try{
   const root=document.querySelector('#modal #tabbody.basic-fixed-body.ux33-fix04-ready');
   if(root){shiftOrigin(root);showNotes(root);}
  }catch(_){/* Fail open: patient Basic-tab remains usable. */}
  return out;
 };
 window.addEventListener('ux27-patient-closed',()=>memoObserver?.disconnect());
})();