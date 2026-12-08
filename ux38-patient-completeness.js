/* UX38: patient-list display-only completeness indicator.
 * Priority: missing hospital ID = existing RED; otherwise any of
 * attending physician, diagnosis, or municipality missing = PURPLE.
 * No writes, storage changes, patient detail changes, or print changes.
 */
(function(){
'use strict';
if(window.__MSW_UX38_MISSING_FIELDS__)return;
window.__MSW_UX38_MISSING_FIELDS__=true;
const MARK='ux38-info-missing',BADGE='ux38-missing-label';
let queued=false;
const ready=()=>Boolean(
 typeof activePatients==='function' &&
 window.UX27Host?.unlocked?.() &&
 !document.hidden
);
function blanks(patient){
 const data=patient?.data||{};
 return [['主治医','主治医'],['病名','病名'],['市町村','市町村']]
  .filter(([field])=>!String(data[field]??'').trim()).map(([,label])=>label);
}
function paint(){
 const root=document.getElementById('patientList');
 if(!root||!root.isConnected||!ready())return;
 const patients=new Map(activePatients().map(p=>[String(p.id),p]));
 for(const card of root.querySelectorAll('.bed-slot.occupied-bed[data-id]:not(.duplicate-bed)')){
  const patient=patients.get(String(card.getAttribute('data-id')||''));
  // Never override the existing ID-missing warning (and never mark missing
  // information on cards that aren't associated with a live patient).
  const idPresent=Boolean(String(patient?.data?.['ＩＤ']??'').trim());
  const missing=idPresent?blanks(patient):[];
  const incomplete=Boolean(patient&&idPresent&&missing.length);
  if(card.classList.contains(MARK)!==incomplete)card.classList.toggle(MARK,incomplete);
  let label=card.querySelector(':scope > .'+BADGE);
  if(incomplete){
   if(!label){
    label=document.createElement('span');
    label.className=BADGE;
    label.textContent='要補完';
    card.appendChild(label);
   }
   const description='未入力：'+missing.join('・');
   if(label.title!==description)label.title=description;
   if(label.getAttribute('aria-label')!==description)label.setAttribute('aria-label',description);
  }else if(label){
   label.remove();
  }
 }
}
function schedule(){
 if(queued)return;
 queued=true;
 queueMicrotask(()=>{queued=false;try{paint()}catch(_){/* Optional UI cannot block bed map. */}});
}
// Patient-list rendering replaces descendants of #app; detect this rather
// than altering any existing render, save, photo, or print function.
const app=document.getElementById('app');
if(app&&typeof MutationObserver==='function'){
 const observer=new MutationObserver(schedule);
 observer.observe(app,{childList:true,subtree:true});
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
schedule();
})();