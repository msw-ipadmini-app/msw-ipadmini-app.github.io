/* UX37: read-only A4 single-sheet print of existing, saved round notes.
 * No patient writes, no new storage, no server requests, no changes to
 * morning-list, UX30 or prescription print functions.
 */
(function(){
'use strict';
if(window.__MSW_UX37_PRINT__||!window.UX27Host)return;
window.__MSW_UX37_PRINT__=true;
const host=window.UX27Host, TYPE='回診メモ';
let overlay=null,printTicket=0,editor=null,editBusy=false;
const $=id=>document.getElementById(id);
function dayOf(iso){
 const d=new Date(iso);
 if(!Number.isFinite(d.getTime()))return '';
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function chosenDay(){
 if(overlay?.dataset.day)return overlay.dataset.day;
 const value=$('ux27Date')?.value||'';
 if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 return dayOf(new Date().toISOString());
}
function active(){return host.unlocked()&&!document.hidden;}
function element(tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=String(text);
 return node;
}
// UX44: only the UX37 print preview's patient row order is changed.
// Reuse the app's official bed map; never sort or write patient.notes.
function sortPrintedGroups(rows){
 const normalize=bed=>String(bed??'').trim().replace(/\s+/g,'').replace(/[‐-‒–—―ー－]/g,'-').toUpperCase();
 const beds=typeof officialBeds==='function'?officialBeds():[];
 const positions=new Map(beds.map((bed,i)=>[normalize(bed),i]));
 return rows.map((row,i)=>{
  const bed=normalize(row.patient.data?.['ベッド番号']);
  const known=positions.has(bed);
  const unplaced=!bed||bed==='未配置'||bed==='その他・未配置';
  return {row,i,bed,rank:known?0:unplaced?2:1,position:known?positions.get(bed):0};
 }).sort((a,b)=>
  a.rank-b.rank||
  (a.rank===0?a.position-b.position:0)||
  a.bed.localeCompare(b.bed,'ja',{numeric:true})||
  a.i-b.i
 ).map(x=>x.row);
}
function grouped(day){
 if(!active())return [];
 const rows=host.activePatients().map(patient=>{
  const notes=(Array.isArray(patient.notes)?patient.notes:[])
   .filter(note=>note&&note.type===TYPE&&typeof note.text==='string'&&note.text.trim()&&dayOf(note.at)===day)
   .sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  return {patient,notes};
 }).filter(row=>row.notes.length);
 return sortPrintedGroups(rows);
}
function ensureMainPrintButton(){
 if(!active())return;
 const normal=$('print'),fourup=$('printFourup');
 if(!normal||!normal.isConnected||$('ux37MainPrint'))return;
 const button=element('button','btn secondary','回診メモ印刷');
 button.type='button';button.id='ux37MainPrint';
 button.setAttribute('aria-label','指定日の回診メモをA4・1枚で印刷');
 button.onclick=()=>openPreview();
 // UX07 installed a separate 4-up button after the approved patient-list print.
 // Replace ONLY that button: its old event listener is removed with its node.
 if(fourup&&fourup.parentElement===normal.parentElement)fourup.replaceWith(button);
 else normal.insertAdjacentElement('afterend',button);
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
 const hasNotes=Boolean(paper.querySelector('tbody tr'));
 const fit=hasNotes&&onePageFit();
 button.disabled=!fit;
 if(!hasNotes){
  status.textContent='この日付には保存済みの回診メモがありません。日付を変更して選択できます。';
 }else if(!fit){
  status.textContent='A4・1枚に全文が収まりません。内容を省略せず、印刷を停止しています。対象の日付・メモを確認してください。';
 }else{
  status.textContent='A4縦1枚に収まる想定です（文字サイズ '+paper.dataset.fit+'pt）。印刷前に内容・ページ数を確認してください。';
 }
}
function openPreview(dayOverride){
 const day=typeof dayOverride==='string'?dayOverride:chosenDay();
 if(!active()||!/^\d{4}-\d{2}-\d{2}$/.test(day))return;
 const groups=grouped(day);
 clearPreview();
 const panel=element('section','ux37-overlay');
 panel.id='ux37Overlay';panel.dataset.day=day;
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-modal','true');
 panel.setAttribute('aria-label','回診メモ A4印刷プレビュー');
 const toolbar=element('div','ux37-toolbar');
 const caption=element('strong','','回診メモ A4・1枚プレビュー');
 const label=element('label','ux37-date-label','対象日付');
 const picker=element('input','ux37-date-picker');
 picker.type='date';picker.value=day;picker.id='ux37PrintDate';
 label.appendChild(picker);
 const print=element('button','btn','iPad標準印刷');
 print.type='button';print.id='ux37PrintNow';print.disabled=true;
 const close=element('button','btn secondary','閉じる');close.type='button';close.id='ux37Close';
 toolbar.append(caption,label,print,close);
 const info=element('p','ux37-status','1ページに収まるか確認しています…');info.id='ux37Status';
 const scroll=element('div','ux37-scroll');scroll.appendChild(buildPaper(day,groups));
 panel.append(toolbar,info,scroll);
 document.body.appendChild(panel);overlay=panel;
 close.onclick=clearPreview;
 picker.onchange=()=>{
  if(picker.value===day)return;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(picker.value)){picker.value=day;return;}
  openPreview(picker.value);
 };
 print.onclick=printPage;
 requestAnimationFrame(()=>requestAnimationFrame(refreshFit));
}
function printPage(){
 if(!overlay||!active()||!$('ux37Paper')?.dataset.fit||
    !overlay.querySelector('tbody tr')||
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
// Edits are made only to pre-existing saved round notes, never to new drafts.
// Store previous text as an additive per-note revision record.
const MAX_NOTE_LENGTH=1500;
function sameMemoItems(patient,day){
 return (Array.isArray(patient.notes)?patient.notes:[])
  .filter(note=>note&&note.type===TYPE&&typeof note.text==='string'&&
    Number.isFinite(Date.parse(note.at||''))&&dayOf(note.at)===day)
  .sort((a,b)=>String(b.at).localeCompare(String(a.at))).reverse();
}
function installEditButtons(){
 if(!active())return;
 const daily=$('ux27Daily'),day=$('ux27Date')?.value;
 if(!daily||!/^\d{4}-\d{2}-\d{2}$/.test(day))return;
 for(const group of daily.querySelectorAll('.ux27-group')){
  const patientButton=group.querySelector('.ux27-patient[data-ux27-id]');
  const patient=host.activePatients().find(p=>String(p.id)===patientButton?.dataset.ux27Id);
  if(!patient)continue;
  const notes=sameMemoItems(patient,day),entries=[...group.querySelectorAll('.ux27-entry')];
  // Fail closed if UX27's presentation and stored notes don't align.
  if(notes.length!==entries.length)continue;
  entries.forEach((entry,index)=>{
   if(entry.querySelector('.ux37-edit-note'))return;
   const content=entry.querySelector(':scope > div');
   if(!content)return;
   const note=notes[index];
   const button=element('button','ux37-edit-note','✎ 編集');
   button.type='button';button.setAttribute('aria-label','この回診メモの内容を編集');
   button.onclick=event=>{event.preventDefault();event.stopPropagation();openEdit(patient,note,entry);};
   entry.appendChild(button);
   if(Array.isArray(note.ux37EditHistory)&&note.ux37EditHistory.length){
    entry.appendChild(element('span','ux37-edited','編集済み'));
   }
  });
 }
}
function clearEditor(force=false){
 if(!editor)return;
 if(editBusy&&!force)return;
 editor.node.remove();
 editor=null;
}
function openEdit(patient,note,entry){
 if(!active()||editor||editBusy||!$('ux27Daily')||$('modal')||overlay)return;
 if(!host.activePatients().includes(patient)||!patient.notes?.includes(note))return;
 const original=String(note.text??'');
 const pane=element('section','ux37-edit-overlay');
 pane.id='ux37EditOverlay';pane.setAttribute('role','dialog');
 pane.setAttribute('aria-modal','true');pane.setAttribute('aria-label','回診メモを編集');
 const sheet=element('div','ux37-edit-sheet');
 const title=element('h2','','回診メモを編集');
 const stamp=new Date(note.at);
 const time=Number.isFinite(stamp.getTime())?
  stamp.toLocaleString('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'日時不明';
 const desc=element('p','ux37-edit-meta',
  String(patient.data?.['ベッド番号']||'未配置')+'　'+
  String(patient.data?.['氏名']||'氏名未入力')+'　'+time);
 const input=element('textarea','ux37-edit-textarea');
 input.id='ux37EditText';input.maxLength=MAX_NOTE_LENGTH;
 input.value=original;input.rows=7;
 const status=element('p','ux37-edit-status','元の記録日時は変わりません。修正前の文章も履歴に残ります。');
 status.id='ux37EditStatus';status.setAttribute('role','status');
 const history=element('details','ux37-edit-history');
 if(Array.isArray(note.ux37EditHistory)&&note.ux37EditHistory.length){
  history.appendChild(element('summary','','以前の内容を確認（'+note.ux37EditHistory.length+'件）'));
  for(const item of note.ux37EditHistory){
   const when=typeof item?.changedAt==='string'?new Date(item.changedAt):null;
   const whenText=when&&Number.isFinite(when.getTime())?
    when.toLocaleString('ja-JP'):'編集日時不明';
   const block=element('div','ux37-edit-history-entry');
   block.appendChild(element('strong','',whenText+' に修正'));
   block.appendChild(element('p','',typeof item?.text==='string'?item.text:''));
   history.appendChild(block);
  }
 }
 const actions=element('div','ux37-edit-actions');
 const save=element('button','btn','変更を保存');
 const cancel=element('button','btn secondary','キャンセル');
 save.type='button';save.id='ux37EditSave';
 cancel.type='button';cancel.id='ux37EditCancel';
 actions.append(save,cancel);
 sheet.append(title,desc,input,status,history,actions);
 pane.appendChild(sheet);
 document.body.appendChild(pane);
 editor={node:pane,patient,note,entry,original,input,status,save,cancel,composing:false};
 input.addEventListener('compositionstart',()=>{if(editor?.node===pane)editor.composing=true;});
 input.addEventListener('compositionend',()=>{if(editor?.node===pane)editor.composing=false;});
 cancel.onclick=()=>clearEditor();
 save.onclick=()=>{void saveEdit();};
 input.focus({preventScroll:true});
}
async function saveEdit(){
 const context=editor;
 if(!context||editBusy)return;
 const {note,patient,original,input,status,save,cancel,entry}=context;
 const text=input.value.trim();
 if(context.composing){status.textContent='日本語の変換を確定してから保存してください。';return;}
 if(!text){status.textContent='空欄のまま保存することはできません。';return;}
 if(text.length>MAX_NOTE_LENGTH){status.textContent='1500文字以内で入力してください。';return;}
 if(text===original){clearEditor();return;}
 if(!active()||!$('ux27Daily')||$('modal')||!host.activePatients().includes(patient)||
    !patient.notes?.includes(note)||note.text!==original){
  status.textContent='保存前に記録の状態が変わりました。変更せず中止してください。';return;
 }
 if(typeof host.beginDailyEdit!=='function'||!host.beginDailyEdit()){
  status.textContent='ほかの保存処理が実行中です。再度お試しください。';return;
 }
 editBusy=true;save.disabled=true;cancel.disabled=true;input.readOnly=true;
 status.textContent='既存の暗号化保存機構で保存しています…';
 const prior=note.ux37EditHistory,history=Array.isArray(prior)?prior.slice():[];
 const newVersion={changedAt:new Date().toISOString(),text:original};
 note.ux37EditHistory=[...history,newVersion];note.text=text;
 try{
  await host.save();
  if(!host.unlocked()){clearEditor(true);return;}
  if(entry.isConnected){
   const display=entry.querySelector(':scope > div');
   if(display)display.textContent=text;
   if(!entry.querySelector('.ux37-edited'))entry.appendChild(element('span','ux37-edited','編集済み'));
  }
  clearEditor(true);
 }catch(error){
  note.text=original;
  if(prior===undefined)delete note.ux37EditHistory;
  else note.ux37EditHistory=prior;
  if(editor===context){
   status.textContent='保存に失敗しました。編集内容を残しています。再度お試しください。';
  }
 }finally{
  host.endDailyEdit();
  editBusy=false;
  if(editor===context){save.disabled=false;cancel.disabled=false;input.readOnly=false;}
 }
}
let installQueued=false;
function scheduleControls(){
 if(installQueued)return;
 installQueued=true;
 queueMicrotask(()=>{
  installQueued=false;
  try{ensureMainPrintButton();installEditButtons();}catch(_){/* optional controls cannot block patients */}
 });
}
const mainRoot=$('main');
if(mainRoot&&typeof MutationObserver!=='undefined'){
 const observer=new MutationObserver(scheduleControls);
 observer.observe(mainRoot,{childList:true,subtree:true});
}
document.addEventListener('click',event=>{
 const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
 if(target?.closest?.('#ux27OpenDaily'))requestAnimationFrame(scheduleControls);
},true);
document.addEventListener('change',event=>{
 if(event.target?.id==='ux27Date')requestAnimationFrame(scheduleControls);
},true);
const originalRender=window.renderPatients;
if(typeof originalRender==='function'){
 window.renderPatients=function(...args){
  clearPreview();clearEditor(true);
  const result=originalRender.apply(this,args);
  scheduleControls();
  return result;
 };
}
scheduleControls();
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  // Avoid wiping the print source during Safari's native print preview.
  if(!document.body.classList.contains('ux37-printing'))clearPreview();
  clearEditor(true);
 }else if(!host.unlocked()){clearPreview();clearEditor(true);}
});
// The core app may lock automatically while a preview is open. Never let
// a temporary print page remain visible on top of the PIN lock screen.
const appRoot=$('app');
if(appRoot&&typeof MutationObserver!=='undefined'){
 const lockWatcher=new MutationObserver(()=>{
  if(!host.unlocked()){if(overlay)clearPreview();if(editor)clearEditor(true);}
 });
 lockWatcher.observe(appRoot,{childList:true});
}
window.addEventListener('pagehide',()=>{clearPreview();clearEditor(true);});
window.addEventListener('focus',()=>{if(!host.unlocked()){clearPreview();clearEditor(true);}});
})();