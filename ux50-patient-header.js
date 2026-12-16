/* UX50: patient-list header layout only. Move existing controls, preserve handlers. */
(function(){
'use strict';
if(window.__UX50_PATIENT_HEADER__)return;
window.__UX50_PATIENT_HEADER__=true;
function arrangeHeader(){
 const main=document.getElementById('main');
 const list=document.getElementById('patientList');
 const hero=main?.querySelector('.hero');
 const archive=document.getElementById('openArchive');
 const group=document.getElementById('ux29MemoActions');
 const memo=document.getElementById('ux27OpenDaily');
 const round=document.getElementById('ux29Open');
 const meeting=document.getElementById('ux49Open');
 if(!main||!list||!main.contains(list)||!hero||!archive||!group||!memo||!round||!meeting||
    !hero.contains(archive)||!hero.contains(group)||![memo,round,meeting].every(el=>group.contains(el)))return;
 const title=Array.from(hero.children).find(el=>el.querySelector('h1')?.textContent.trim()==='入院患者');
 if(!title)return;
 const desc=Array.from(title.children).find(el=>el.tagName==='P'&&el.textContent.trim()==='在院患者を管理します。退院確定後の患者は「退院患者記録」から確認できます。');
 if(desc)desc.remove();
 // Keep the original element, id, click handler, and keyboard behavior.
 if(group.firstElementChild!==archive)group.insertBefore(archive,group.firstElementChild);
 group.setAttribute('aria-label','退院患者記録・回診メモ一覧・回診情報・サン・テレーズ検討会結果');
 title.classList.add('ux50-header-title');
 hero.classList.add('ux50-patient-header');
}
const originalRender=window.renderPatients;
if(typeof originalRender==='function'){
 window.renderPatients=function(...args){
  const result=originalRender.apply(this,args);
  try{arrangeHeader()}catch(_){}
  return result;
 };
}
try{arrangeHeader()}catch(_){}
})();
