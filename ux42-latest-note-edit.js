/* UX42: edit the newest existing encrypted round memo in the Basic tab.
 * The UX37 daily-list editor already uses ux37EditHistory: [{changedAt,text}].
 * Preserve that format, original note id/type/at, and existing save method.
 * No change to voice, patient data schema, printing, backups or PIN.
 */
(function(){
'use strict';
if(window.__MSW_UX42_LATEST_EDIT__||!window.UX27Host)return;
window.__MSW_UX42_LATEST_EDIT__=true;
const host=window.UX27Host,TYPE='回診メモ',LIMIT=1500;
let current=null,busy=false,scheduled=false;
function eligible(){
 return host.unlocked()&&!document.hidden;
}
function newest(patient){
 if(!patient||!Array.isArray(patient.notes))return null;
 return patient.notes.filter(n=>n&&n.type===TYPE&&typeof n.text==='string'&&Number.isFinite(Date.parse(n.at||'')))
  .sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0]||null;
}
function el(tag,cls,text){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!==undefined)node.textContent=String(text);
 return node;
}
function close(force){
 if(!current||(busy&&!force))return;
 current.overlay.remove();current=null;
}
function attach(){
 if(!eligible()||current)return;
 const panel=document.getElementById('ux27Panel');
 const latest=panel?.querySelector('.ux27-latest');
 const patient=host.getPatient();
 if(!panel||!latest||!patient||!panel.closest('#modal'))return;
 const note=newest(patient);
 if(!note||latest.querySelector('.ux42-latest-actions'))return;
 const actions=el('div','ux42-latest-actions');
 const btn=el('button','ux42-latest-edit','✎ 最新の記録を修正');
 btn.type='button';
 btn.setAttribute('aria-label','最新の回診メモの文章を修正');
 btn.addEventListener('click',()=>openEditor(patient,note));
 actions.appendChild(btn);
 if(Array.isArray(note.ux37EditHistory)&&note.ux37EditHistory.length){
  actions.appendChild(el('span','ux42-latest-edited','編集済み'));
 }
 latest.appendChild(actions);
}
function openEditor(patient,note){
 if(!eligible()||current||busy||host.getPatient()!==patient||
    !patient.notes?.includes(note)||newest(patient)!==note||
    !document.querySelector('#modal #ux27Panel .ux27-latest')||
    document.getElementById('ux37EditOverlay'))return;
 const original=note.text;
 const overlay=el('section','ux37-edit-overlay');
 overlay.id='ux37EditOverlay';
 overlay.setAttribute('role','dialog');
 overlay.setAttribute('aria-modal','true');
 overlay.setAttribute('aria-label','最新の回診メモを修正');
 const sheet=el('div','ux37-edit-sheet');
 sheet.appendChild(el('h2','','最新の回診メモを修正'));
 const when=new Date(note.at);
 const stamp=Number.isFinite(when.getTime())?
   when.toLocaleString('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'日時不明';
 sheet.appendChild(el('p','ux37-edit-meta',stamp+'　※記録日時は変更しません'));
 const box=el('textarea','ux37-edit-textarea');
 box.id='ux37EditText';box.rows=7;box.maxLength=LIMIT;box.value=original;
 sheet.appendChild(box);
 const status=el('p','ux37-edit-status','修正前の文章は履歴に残ります。');
 status.id='ux37EditStatus';status.setAttribute('role','status');
 sheet.appendChild(status);
 const revisions=note.ux37EditHistory;
 if(Array.isArray(revisions)&&revisions.length){
  const history=el('details','ux37-edit-history');
  history.appendChild(el('summary','','以前の内容を見る（'+revisions.length+'件）'));
  for(const rev of revisions){
   const block=el('div','ux37-edit-history-entry');
   const date=new Date(rev?.changedAt||'');
   block.appendChild(el('strong','',Number.isFinite(date.getTime())?date.toLocaleString('ja-JP')+'に修正':'修正日時不明'));
   block.appendChild(el('p','',typeof rev?.text==='string'?rev.text:''));
   history.appendChild(block);
  }
  sheet.appendChild(history);
 }
 const controls=el('div','ux37-edit-actions');
 const save=el('button','btn','変更を保存');
 const cancel=el('button','btn secondary','キャンセル');
 save.id='ux37EditSave';cancel.id='ux37EditCancel';
 save.type='button';cancel.type='button';
 controls.append(save,cancel);sheet.appendChild(controls);
 overlay.appendChild(sheet);document.body.appendChild(overlay);
 current={overlay,patient,note,original,box,status,save,cancel,composing:false};
 box.addEventListener('compositionstart',()=>{if(current?.overlay===overlay)current.composing=true;});
 box.addEventListener('compositionend',()=>{if(current?.overlay===overlay)current.composing=false;});
 save.onclick=()=>{void saveEdit();};
 cancel.onclick=()=>close(false);
 box.focus({preventScroll:true});
}
async function saveEdit(){
 const ctx=current;
 if(!ctx||busy)return;
 const {patient,note,original,box,status,save,cancel}=ctx;
 const text=box.value.trim();
 if(ctx.composing){status.textContent='漢字変換を確定してから保存してください。';return;}
 if(!text){status.textContent='空欄のまま保存できません。';return;}
 if(text.length>LIMIT){status.textContent='1500文字以内で入力してください。';return;}
 if(text===original){close(false);return;}
 if(!eligible()||host.getPatient()!==patient||!patient.notes?.includes(note)||
    newest(patient)!==note||note.text!==original||
    !document.querySelector('#modal #ux27Panel .ux27-latest')){
  status.textContent='編集中に記録の状態が変わりました。変更せず中止してください。';return;
 }
 if(!host.beginNote()){status.textContent='ほかの保存処理が実行中です。再度お試しください。';return;}
 busy=true;save.disabled=true;cancel.disabled=true;box.readOnly=true;
 status.textContent='既存の暗号化保存機構で保存しています…';
 const prior=note.ux37EditHistory;
 let changed=false;
 try{
  const flushed=await host.flushPatient();
  if(!flushed||!eligible()||host.getPatient()!==patient||
     !patient.notes?.includes(note)||newest(patient)!==note||note.text!==original)
   throw Error('保存前の状態が変わりました');
  const history=Array.isArray(prior)?prior.slice():[];
  note.ux37EditHistory=[...history,{changedAt:new Date().toISOString(),text:original}];
  note.text=text;changed=true;
  await host.save();
  if(eligible()&&host.getPatient()===patient){
   const latest=document.querySelector('#modal #ux27Panel .ux27-latest');
   if(latest){
    const visible=latest.querySelector(':scope > div:not(.ux42-latest-actions)');
    if(visible)visible.textContent=text;
    const actions=latest.querySelector('.ux42-latest-actions');
    if(actions&&!actions.querySelector('.ux42-latest-edited'))
     actions.appendChild(el('span','ux42-latest-edited','編集済み'));
   }
  }
  close(true);
 }catch(_){
  if(changed){
   note.text=original;
   if(prior===undefined)delete note.ux37EditHistory;
   else note.ux37EditHistory=prior;
  }
  if(current===ctx)status.textContent='保存できませんでした。入力した修正文は残っています。再度お試しください。';
 }finally{
  busy=false;host.endNote();
  if(current===ctx){save.disabled=false;cancel.disabled=false;box.readOnly=false;}
 }
}
function schedule(){
 if(scheduled)return;
 scheduled=true;
 queueMicrotask(()=>{scheduled=false;try{attach();}catch(_){/* optional UI must not affect patient records */}});
}
const app=document.getElementById('app');
if(app&&typeof MutationObserver!=='undefined'){
 const observer=new MutationObserver(schedule);
 observer.observe(app,{childList:true,subtree:true});
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)close(true);else schedule();
});
window.addEventListener('pagehide',()=>close(true));
schedule();
})();