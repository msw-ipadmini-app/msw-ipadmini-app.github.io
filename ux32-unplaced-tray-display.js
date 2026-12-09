/* UX32: UI-only consolidated unplaced tray.
 * Preserve all patient records, bed/drag handlers, original print, PIN and backups.
 * No storage writes. Never hide the fallback unplaced map if UX10 tray is unavailable.
 */
(function(){
'use strict';
if(window.__MSW_UX32_TRAY_ONLY__)return;
if(typeof window.drawPatientList!=='function')return;
window.__MSW_UX32_TRAY_ONLY__=true;
const priorDraw=window.drawPatientList;
let ro=null,observedTray=null,observedNav=null;
// Re-apply display cues after the UX10 tray rebuilds its patient cards.
let rowObserver=null,observedRow=null,queuedRefresh=false;
function queueRefresh(){
 if(queuedRefresh)return;
 queuedRefresh=true;
 requestAnimationFrame(()=>{
  queuedRefresh=false;
  try{update()}catch(_){/* UI addon must never prevent patient operations. */}
 });
}
function watchTrayRow(){
 if(typeof MutationObserver==='undefined')return;
 const row=document.querySelector('#ux10Tray .ux10-row');
 if(row===observedRow)return;
 if(rowObserver)rowObserver.disconnect();
 observedRow=row;
 if(!row)return;
 if(!rowObserver)rowObserver=new MutationObserver(queueRefresh);
 // Badge is nested in card, so adding it cannot recursively trigger here.
 rowObserver.observe(row,{childList:true});
}
function measureClearance(){
 const body=document.body, tray=document.getElementById('ux10Tray');
 if(!tray||!body.classList.contains('ux10-active')||
    body.classList.contains('ux12-searching')||body.classList.contains('ux12-tray-hidden'))return;
 const nav=document.querySelector('.bottomnav');
 const navHeight=nav?nav.getBoundingClientRect().height:64;
 const trayHeight=tray.getBoundingClientRect().height;
 if(trayHeight>0&&navHeight>=0)
  body.style.setProperty('--ux32-bottom-space',Math.ceil(navHeight+trayHeight+22)+'px');
}
function watchClearance(){
 if(typeof ResizeObserver==='undefined')return;
 if(!ro)ro=new ResizeObserver(measureClearance);
 const tray=document.getElementById('ux10Tray'),nav=document.querySelector('.bottomnav');
 if(observedTray!==tray){
  if(observedTray)ro.unobserve(observedTray);
  observedTray=tray;if(tray)ro.observe(tray);
 }
 if(observedNav!==nav){
  if(observedNav)ro.unobserve(observedNav);
  observedNav=nav;if(nav)ro.observe(nav);
 }
}
function update(){
 watchTrayRow();
 const tray=document.getElementById('ux10Tray');
 const fullList=document.getElementById('patientList');
 if(!tray||!fullList||!document.body.classList.contains('ux10-active')||
    !document.querySelector('#showAllPatients[aria-pressed="true"]'))return;
 // Suppress ONLY the duplicate unplaced bed-map section, not ICU3 or other maps.
 const extra=fullList.querySelector('.unplaced-patient-grid')?.closest('.map-section');
 if(extra)extra.classList.add('ux32-tray-only-extra');
 const patients=typeof state!=='undefined'&&Array.isArray(state?.patients)?state.patients:[];
 const byId=new Map(patients.filter(p=>!p.dischargeDate).map(p=>[String(p.id),p]));
 for(const card of tray.querySelectorAll('.ux10-person[data-ux11-id]')){
  const p=byId.get(String(card.dataset.ux11Id||card.dataset.id||''));
  const absent=!!p&&
   (typeof patientDisplayFlags==='function'
    ?patientDisplayFlags(p).idMissing:!String(p.data?.['ＩＤ']??'').trim());
  card.classList.toggle('ux32-id-missing',absent);
  let label=card.querySelector('.ux32-id-label');
  if(absent&&!label){
   label=document.createElement('span');label.className='ux32-id-label';
   label.textContent='ID未';label.setAttribute('aria-label','患者ID未入力');
   card.appendChild(label);
  }else if(!absent&&label)label.remove();
  // UX40: extend the existing UX38 PURPLE completeness rule to unplaced cards.
  // The existing ID-missing RED state always takes precedence.
  const missing=!!p&&!absent
   ?[['主治医','主治医'],['病名','病名'],['市町村','住所']]
     .filter(([key])=>!String(p.data?.[key]??'').trim()).map(([,name])=>name)
   :[];
  const needsInfo=missing.length>0;
  card.classList.toggle('ux32-info-missing',needsInfo);
  let infoLabel=card.querySelector('.ux32-info-label');
  if(needsInfo){
   if(!infoLabel){
    infoLabel=document.createElement('span');infoLabel.className='ux32-info-label';
    infoLabel.textContent='要補完';card.appendChild(infoLabel);
   }
   const description='未入力：'+missing.join('・');
   if(infoLabel.title!==description)infoLabel.title=description;
   if(infoLabel.getAttribute('aria-label')!==description)infoLabel.setAttribute('aria-label',description);
  }else if(infoLabel)infoLabel.remove();
 }
 watchClearance();measureClearance();
}
window.drawPatientList=function(...args){
 const out=priorDraw.apply(this,args);
 try{update()}catch(_){/* A display addon must not block the patient list. */}
 requestAnimationFrame(measureClearance);
 queueRefresh();
 return out;
};
document.addEventListener('click',e=>{
 if(e.target?.closest?.('#ux10Tray .ux10-toggle'))
  requestAnimationFrame(()=>{try{update()}catch(_){ }});
},true);
window.addEventListener('resize',()=>{requestAnimationFrame(measureClearance);queueRefresh()},{passive:true});
requestAnimationFrame(()=>{try{update()}catch(_){ }});
})();