/* UX43: daily round-memo list only — compact, official bed order and local search.
 * Presentation-only decoration of existing UX27 DOM; notes are never written or copied.
 * Existing UX37 editing, print routines, saved record order and PIN are unchanged.
 */
(function(){
'use strict';
if(window.__MSW_UX43_DAILY__||!window.UX27Host)return;
window.__MSW_UX43_DAILY__=true;
const host=window.UX27Host;
let query='',scheduled=false;
const norm=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,'').replace(/[‐-‒–—―ー－]/g,'-').toUpperCase();
const searchable=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('ja').replace(/\s+/g,'');
function patientMap(){
 const result=new Map();
 for(const p of host.activePatients()||[])result.set(String(p.id),p);
 return result;
}
function officialPositions(){
 const beds=typeof officialBeds==='function'?officialBeds():[];
 return new Map(beds.map((bed,i)=>[norm(bed),i]));
}
function groupPatient(group,patients){
 const id=group.querySelector('.ux27-patient[data-ux27-id]')?.dataset.ux27Id;
 return patients.get(String(id??''))||null;
}
function arrange(groups,patients){
 const cards=Array.from(groups.querySelectorAll(':scope > .ux27-group'));
 if(cards.length<2)return cards;
 const positions=officialPositions();
 const rows=cards.map((node,i)=>{
  const p=groupPatient(node,patients);
  const bed=norm(p?.data?.['ベッド番号']||node.querySelector('.ux27-patient > span')?.textContent||'');
  const known=positions.has(bed);
  const tier=known?0:(!bed||bed==='未配置'||bed==='その他・未配置')?2:1;
  return {node,i,bed,tier,position:known?positions.get(bed):0};
 });
 rows.sort((a,b)=>
  a.tier-b.tier||
  (a.tier===0?a.position-b.position:0)||
  a.bed.localeCompare(b.bed,'ja',{numeric:true})||
  a.i-b.i
 );
 if(rows.some((x,i)=>x.node!==cards[i])){
  // Move existing elements without recreating them: UX37 editor buttons
  // and UX27 patient-click handlers remain intact.
  for(const x of rows)groups.appendChild(x.node);
 }
 return rows.map(x=>x.node);
}
function applyFilter(daily,patients){
 const groups=daily.querySelector('#ux27Groups');
 if(!groups)return;
 const cards=Array.from(groups.querySelectorAll(':scope > .ux27-group'));
 const needle=searchable(query);
 let visible=0;
 for(const group of cards){
  const p=groupPatient(group,patients);
  const data=p?.data||{};
  const contents=[
   data['ベッド番号'],data['氏名'],data['フリガナ'],
   group.querySelector('.ux27-patient')?.textContent,
   ...Array.from(group.querySelectorAll('.ux27-entry > div:first-of-type'),node=>node.textContent)
  ].join(' ');
  const matched=!needle||searchable(contents).includes(needle);
  group.hidden=!matched; if(matched)visible++;
 }
 const count=daily.querySelector('#ux43Count');
 if(count){
  const label=needle?'該当 '+visible+'／'+cards.length+'名':'全'+cards.length+'名を表示';
  if(count.textContent!==label)count.textContent=label;
 }
 const empty=daily.querySelector('#ux43NoMatches');
 if(empty)empty.hidden=!needle||visible!==0;
}
// Collapsed row: original patient button + latest memo snippet + expand control.
// Keep EVERY original .ux27-entry in the DOM, in its original storage order.
// UX37 edit controls continue to point to the same note and same entry.
function compactGroups(groups){
 const cards=Array.from(groups.querySelectorAll(':scope > .ux27-group'));
 for(const group of cards){
  const patientButton=group.querySelector(':scope > .ux27-patient');
  const entries=Array.from(group.querySelectorAll(':scope > .ux27-entry'));
  if(!patientButton)continue;
  const latest=entries[entries.length-1];
  const content=latest?.querySelector(':scope > div');
  if(!content&&!group.classList.contains('ux54-round-group'))continue;
  group.classList.add('ux43-collapsible');
  // Use CSS visual order, not DOM order: UX37 pairs notes and entries by DOM index.
  entries.forEach((entry,i)=>{
   const order=String(entries.length-i);
   if(entry.style.order!==order)entry.style.order=order;
  });
  let preview=group.querySelector(':scope > .ux43-latest-preview');
  if(!preview){
   preview=document.createElement('span');
   preview.className='ux43-latest-preview';
   preview.setAttribute('aria-label','最新の回診メモ');
   patientButton.insertAdjacentElement('afterend',preview);
  }
  const latestText=content?String(content.textContent||''):'未入力';
  preview.classList.toggle('ux54-empty-memo',!content);
  if(preview.textContent!==latestText)preview.textContent=latestText;
  preview.title=latestText;
  if(!entries.length)continue;
  let toggle=group.querySelector(':scope > .ux43-expand');
  if(!toggle){
   toggle=document.createElement('button');
   toggle.className='ux43-expand';
   toggle.type='button';
   toggle.setAttribute('aria-expanded','false');
   preview.insertAdjacentElement('afterend',toggle);
   toggle.addEventListener('click',()=>{
    const expanded=!group.classList.contains('ux43-expanded');
    group.classList.toggle('ux43-expanded',expanded);
    toggle.setAttribute('aria-expanded',String(expanded));
    renderToggle();
   });
  }
  function renderToggle(){
   const count=entries.length-1;
   const expanded=group.classList.contains('ux43-expanded');
   const label=expanded?'閉じる ▲':count>0?'過去'+count+'件 ▼':'全文 ▼';
   if(toggle.textContent!==label)toggle.textContent=label;
  }
  renderToggle();
 }
}

function controls(daily,patients){
 const date=daily.querySelector('.ux27-date');
 if(!date)return;
 if(!daily.querySelector('#ux43DailyQuery')){
  const wrap=document.createElement('div');wrap.className='ux43-search';
  const label=document.createElement('label');label.htmlFor='ux43DailyQuery';label.textContent='回診メモ検索';
  const input=document.createElement('input');input.id='ux43DailyQuery';
  input.type='search';input.autocomplete='off';input.spellcheck=false;
  input.placeholder='病室・氏名・メモ本文で検索';input.value=query;
  input.setAttribute('aria-label','この日の回診メモを検索');
  const clear=document.createElement('button');clear.type='button';
  clear.className='btn secondary ux43-clear';clear.textContent='消去';
  const count=document.createElement('span');count.id='ux43Count';count.setAttribute('role','status');
  const empty=document.createElement('p');empty.id='ux43NoMatches';empty.textContent='該当する回診メモはありません。';
  empty.hidden=true;
  input.addEventListener('input',()=>{query=input.value;applyFilter(daily,patientMap());});
  input.addEventListener('search',()=>{query=input.value;applyFilter(daily,patientMap());});
  clear.addEventListener('click',()=>{
   query='';input.value='';applyFilter(daily,patientMap());
   try{input.focus({preventScroll:true})}catch(_){input.focus()}
  });
  wrap.append(label,input,clear,count);
  date.appendChild(wrap);
  daily.querySelector('#ux27Groups')?.appendChild(empty);
 }else{
  const input=daily.querySelector('#ux43DailyQuery');
  if(input&&document.activeElement!==input&&input.value!==query)input.value=query;
 }
 applyFilter(daily,patients);
}
function refresh(){
 const main=document.getElementById('main');
 if(!main)return;
 const daily=main.querySelector('#ux27Daily');
 const allowed=Boolean(daily&&host.unlocked()&&!document.hidden);
 main.classList.toggle('ux43-daily-mode',allowed);
 if(!allowed)return;
 const groups=daily.querySelector('#ux27Groups');
 if(!groups)return;
 const patients=patientMap();
 arrange(groups,patients);
 compactGroups(groups);
 controls(daily,patients);
}
function schedule(){
 if(scheduled)return;
 scheduled=true;
 queueMicrotask(()=>{scheduled=false;try{refresh()}catch(_){/* never block clinical UI */}});
}
const app=document.getElementById('app');
if(app&&typeof MutationObserver!=='undefined'){
 new MutationObserver(schedule).observe(app,{childList:true,subtree:true});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)query='';schedule()});
schedule();
})();