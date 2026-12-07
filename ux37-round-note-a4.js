/* UX37: read-only A4 single-sheet print of existing, saved round notes.
 * No patient writes, no new storage, no server requests, no changes to
 * morning-list, UX30 or prescription print functions.
 */
(function(){
'use strict';
if(window.__MSW_UX37_PRINT__||!window.UX27Host)return;
window.__MSW_UX37_PRINT__=true;
const host=window.UX27Host, TYPE='回診メモ';
let overlay=null,printTicket=0;
const $=id=>document.getElementById(id);
function dayOf(iso){
 const d=new Date(iso);
 if(!Number.isFinite(d.getTime()))return '';
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function chosenDay(){
 const value=$('ux27Date')?.value||'';
 return /^\d{4}-\d{2}-\d{2}$/.test(value)?value:'';
}
function active(){return host.unlocked()&&!document.hidden;}
function element(tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=String(text);
 return node;
}
function grouped(day){
 if(!active())return [];
 return host.activePatients().map(patient=>{
  const notes=(Array.isArray(patient.notes)?patient.notes:[])
   .filter(note=>note&&note.type===TYPE&&typeof note.text==='string'&&note.text.trim()&&dayOf(note.at)===day)
   .sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  return {patient,notes};
 }).filter(row=>row.notes.length);
}
function ensurePrintButton(){
 if(!active())return;
 const daily=$('ux27Daily'),header=daily?.querySelector('.ux27-daily-head');
 if(!header||$('ux37Open'))return;
 const button=element('button','btn secondary','🖨 A4・1枚印刷');
 button.type='button';button.id='ux37Open';
 const back=$('ux27Back');
 if(back&&back.parentElement===header)header.insertBefore(button,back);
 else header.appendChild(button);
 button.onclick=openPreview;
}
function clearPreview(){
 printTicket++;
 document.body.classList.remove('ux37-printing');
 $('ux37PageRule')?.remove();
 if(overlay){overlay.remove();overlay=null;}
}
function buildPaper(day,groups){
 const paper=element('div','ux37-paper');
 paper.id='ux37Paper';
 paper.appendChild(element('h1','','回診メモ一覧'));
 const entries=groups.reduce((sum,g)=>sum+g.notes.length,0);
 paper.appendChild(element('p','ux37-meta',day.replaceAll('-','/')+'　対象 '+groups.length+'名／'+entries+'件'));
 const table=element('table','ux37-table');
 const thead=element('thead');
 const hr=element('tr');
 for(const label of ['ベッド','氏名','時刻・回診メモ'])hr.appendChild(element('th','',label));
 thead.appendChild(hr);table.appendChild(thead);
 const tbody=element('tbody');
 for(const group of groups){
  const row=element('tr');
  row.appendChild(element('td','ux37-bed',group.patient.data?.['ベッド番号']||'未配置'));
  row.appendChild(element('td','ux37-name',group.patient.data?.['氏名']||'氏名未入力'));
  const memoCell=element('td','ux37-memos');
  for(const note of group.notes){
   const entry=element('div','ux37-entry');
   const stamp=new Date(note.at);
   const time=Number.isFinite(stamp.getTime())?stamp.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}):'--:--';
   entry.appendChild(element('span','ux37-time',time));
   entry.appendChild(element('span','ux37-content',note.text));
   memoCell.appendChild(entry);
  }
  row.appendChild(memoCell);tbody.appendChild(row);
 }
 table.appendChild(tbody);paper.appendChild(table);
 paper.appendChild(element('p','ux37-footer','※入力・変換内容を確認のうえ、取り扱いに注意してください。'));
 return paper;
}
function onePageFit(){
 const paper=$('ux37Paper');
 if(!paper||!overlay||!active())return false;
 // CSS mm are physical CSS units; use measured reference, not viewport width.
 const gauge=element('div');
 gauge.style.cssText='position:absolute;visibility:hidden;pointer-events:none;width:1px;height:260mm;';
 overlay.appendChild(gauge);
 const limit=gauge.getBoundingClientRect().height;
 gauge.remove();
 for(const pt of [11,10,9,8]){
  paper.style.fontSize=pt+'pt';
  if(paper.getBoundingClientRect().height<=limit){
   paper.dataset.fit=String(pt);return true;
  }
 }
 paper.dataset.fit='';return false;
}
function refreshFit(){
 const button=$('ux37PrintNow'),status=$('ux37Status'),paper=$('ux37Paper');
 if(!button||!status||!paper)return;
 const fit=onePageFit();
 button.disabled=!fit;
 if(!fit){
  status.textContent='A4・1枚に全文が収まりません。内容を省略せず、印刷を停止しています。対象の日付・メモを確認してください。';
 }else{
  status.textContent='A4縦1枚に収まる想定です（文字サイズ '+paper.dataset.fit+'pt）。印刷前に内容・ページ数を確認してください。';
 }
}
function openPreview(){
 const day=chosenDay();
 if(!active()||!day)return;
 const groups=grouped(day);
 if(!groups.length){alert('選択した日付には保存済みの回診メモがありません。');return;}
 clearPreview();
 const panel=element('section','ux37-overlay');
 panel.id='ux37Overlay';panel.dataset.day=day;
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-modal','true');
 panel.setAttribute('aria-label','回診メモ A4印刷プレビュー');
 const toolbar=element('div','ux37-toolbar');
 const caption=element('strong','','回診メモ A4・1枚プレビュー');
 const print=element('button','btn','iPad標準印刷');
 print.type='button';print.id='ux37PrintNow';print.disabled=true;
 const close=element('button','btn secondary','閉じる');close.type='button';close.id='ux37Close';
 toolbar.append(caption,print,close);
 const info=element('p','ux37-status','1ページに収まるか確認しています…');info.id='ux37Status';
 const scroll=element('div','ux37-scroll');scroll.appendChild(buildPaper(day,groups));
 panel.append(toolbar,info,scroll);
 document.body.appendChild(panel);overlay=panel;
 close.onclick=clearPreview;
 print.onclick=printPage;
 requestAnimationFrame(()=>requestAnimationFrame(refreshFit));
}
function printPage(){
 if(!overlay||!active()||!$('ux37Paper')?.dataset.fit||
    overlay.dataset.day!==chosenDay())return;
 if(!onePageFit()){refreshFit();return;}
 if(!$('ux37PageRule')){
  const style=element('style');style.id='ux37PageRule';
  style.textContent='@page{size:A4 portrait;margin:10mm;}';
  document.head.appendChild(style);
 }
 const ticket=++printTicket;
 document.body.classList.add('ux37-printing');
 // Safari may capture layout a little after print() is requested.
 requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>{
  if(ticket!==printTicket||!overlay||!host.unlocked())return;
  try{void $('ux37Paper')?.offsetHeight;window.print();}
  catch(_){document.body.classList.remove('ux37-printing');$('ux37PageRule')?.remove();alert('印刷画面を開けませんでした。');}
 },240)));
}
document.addEventListener('click',event=>{
 const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
 if(target?.closest?.('#ux27OpenDaily'))requestAnimationFrame(ensurePrintButton);
},true);
document.addEventListener('change',event=>{
 if(event.target?.id==='ux27Date')requestAnimationFrame(ensurePrintButton);
},true);
const originalRender=window.renderPatients;
if(typeof originalRender==='function'){
 window.renderPatients=function(...args){
  clearPreview();
  const result=originalRender.apply(this,args);
  requestAnimationFrame(ensurePrintButton);
  return result;
 };
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  // Avoid wiping the print source during Safari's native print preview.
  if(!document.body.classList.contains('ux37-printing'))clearPreview();
 }else if(!host.unlocked())clearPreview();
});
// The core app may lock automatically while a preview is open. Never let
// a temporary print page remain visible on top of the PIN lock screen.
const appRoot=$('app');
if(appRoot&&typeof MutationObserver!=='undefined'){
 const lockWatcher=new MutationObserver(()=>{
  if(overlay&&!host.unlocked())clearPreview();
 });
 lockWatcher.observe(appRoot,{childList:true});
}
window.addEventListener('pagehide',clearPreview);
window.addEventListener('focus',()=>{if(overlay&&!host.unlocked())clearPreview();});
})();