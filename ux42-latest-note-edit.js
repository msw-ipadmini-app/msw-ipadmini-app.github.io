/* UX42 FIX01 — one-tap, in-place correction of the newest saved round note.
 * Native textarea opens the iPad keyboard on the text itself.
 * Same existing UX37 ux37EditHistory format; same encrypted UX27Host.save().
 * Explicit Save/Cancel: NEVER auto-save upon focus, blur or keyboard input.
 * No voice flow, patient storage schema, print, backup or PIN changes.
 */
(function(){
'use strict';
if(window.__MSW_UX42_INLINE_EDIT__||!window.UX27Host)return;
window.__MSW_UX42_INLINE_EDIT__=true;
const host=window.UX27Host,TYPE='回診メモ',MAX=1500;
let current=null,busy=false,queued=false;
function secure(){return host.unlocked()&&!document.hidden;}
function latestNote(patient){
 return (Array.isArray(patient?.notes)?patient.notes:[])
  .filter(n=>n&&n.type===TYPE&&typeof n.text==='string'&&Number.isFinite(Date.parse(n.at||'')))
  .sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0]||null;
}
function el(tag,cls,value){
 const x=document.createElement(tag);
 if(cls)x.className=cls;
 if(value!==undefined)x.textContent=String(value);
 return x;
}
function resize(box){
 if(!box?.isConnected)return;
 box.style.height='auto';
 box.style.height=Math.max(58,Math.min(350,box.scrollHeight+2))+'px';
}
function changed(ctx){return ctx&&ctx.box.value.trim()!==ctx.original;}
function status(ctx,text,kind=''){
 if(!ctx?.status)return;
 ctx.status.textContent=text;
 ctx.status.dataset.kind=kind;
}
function markEdited(ctx){
 if(Array.isArray(ctx.note.ux37EditHistory)&&ctx.note.ux37EditHistory.length&&!ctx.hint.querySelector('.ux42-edit-mark')){
  ctx.hint.appendChild(el('span','ux42-edit-mark','編集済み'));
 }
}
function valid(ctx){
 return secure()&&ctx.box.isConnected&&host.getPatient()===ctx.patient&&
  ctx.patient.notes?.includes(ctx.note)&&latestNote(ctx.patient)===ctx.note;
}
function reset(ctx,text){
 if(!ctx)return;
 ctx.box.value=ctx.note.text;
 ctx.original=ctx.note.text;
 ctx.controls.hidden=true;
 ctx.box.readOnly=false;
 ctx.box.blur();
 ctx.editing=false;
 if(current===ctx)current=null;
 status(ctx,text||'文章をタップすると、その場で修正できます。');
 resize(ctx.box);
}
function begin(ctx){
 if(busy||!valid(ctx)){ctx.box.blur();return;}
 current=ctx;
 ctx.editing=true;
 ctx.controls.hidden=false;
 status(ctx,'修正後は「変更を保存」。キャンセルすると元の文章に戻ります。');
 resize(ctx.box);
}
async function saveEdit(ctx){
 if(!ctx||current!==ctx||busy)return;
 if(ctx.composing){status(ctx,'漢字変換を確定してから保存してください。','error');return;}
 const text=ctx.box.value.trim();
 if(!text){status(ctx,'空欄のまま保存できません。','error');return;}
 if(text.length>MAX){status(ctx,'1500文字以内で入力してください。','error');return;}
 if(!changed(ctx)){reset(ctx);return;}
 if(!valid(ctx)||ctx.note.text!==ctx.original){
  status(ctx,'別の記録が最新になったか、内容が変更されています。保存しないでください。','error');return;
 }
 if(!host.beginNote()){status(ctx,'ほかの保存処理中です。再度お試しください。','error');return;}
 busy=true;ctx.box.readOnly=true;
 ctx.save.disabled=true;ctx.cancel.disabled=true;
 status(ctx,'既存の暗号化保存機構で保存中…');
 const prior=ctx.note.ux37EditHistory;
 const original=ctx.original;
 let updated=false;
 try{
  const flushed=await host.flushPatient();
  if(!flushed||!valid(ctx)||ctx.note.text!==original)throw Error('save precondition changed');
  const history=Array.isArray(prior)?prior.slice():[];
  ctx.note.ux37EditHistory=[...history,{changedAt:new Date().toISOString(),text:original}];
  ctx.note.text=text;
  updated=true;
  await host.save();
  if(ctx.box.isConnected){
   ctx.original=text;
   markEdited(ctx);
   reset(ctx,'修正を保存しました。必要なら文章をもう一度タップできます。');
  }
 }catch(_){
  if(updated){
   ctx.note.text=original;
   if(prior===undefined)delete ctx.note.ux37EditHistory;
   else ctx.note.ux37EditHistory=prior;
  }
  if(ctx.box.isConnected)status(ctx,'保存に失敗しました。入力した修正文は残っています。もう一度保存してください。','error');
 }finally{
  busy=false;
  host.endNote();
  if(ctx.box.isConnected){
   ctx.box.readOnly=false;
   ctx.save.disabled=false;ctx.cancel.disabled=false;
  }
 }
}
function attach(){
 if(!secure())return;
 const panel=document.querySelector('#modal #ux27Panel');
 const latest=panel?.querySelector('.ux27-latest');
 const patient=host.getPatient();
 if(!latest||!patient||latest.querySelector('.ux42-inline-note'))return;
 const note=latestNote(patient);
 if(!note)return;
 const existing=latest.querySelector(':scope > div');
 if(!existing)return;
 const box=el('textarea','ux42-inline-note');
 box.value=note.text;
 box.maxLength=MAX;
 box.rows=2;
 box.setAttribute('aria-label','最新の記録。文章をタップして直接修正');
 box.setAttribute('title','ここをタップして直接修正');
 const hint=el('div','ux42-inline-hint','文章をタップしてすぐ修正');
 const controls=el('div','ux42-inline-controls');
 controls.hidden=true;
 const save=el('button','btn ux42-save','変更を保存');
 const cancel=el('button','btn secondary ux42-cancel','キャンセル');
 save.type='button';cancel.type='button';
 controls.append(save,cancel);
 const feedback=el('p','ux42-inline-feedback');
 feedback.setAttribute('role','status');
 feedback.setAttribute('aria-live','polite');
 existing.replaceWith(box);
 latest.append(hint,controls,feedback);
 const ctx={patient,note,box,hint,controls,save,cancel,status:feedback,
  original:note.text,composing:false,editing:false};
 markEdited(ctx);resize(box);
 box.addEventListener('focus',()=>begin(ctx));
 box.addEventListener('input',()=>{
  if(current===ctx){
   if(ctx.composing)status(ctx,'漢字変換中…');
   else status(ctx,'修正中（保存前）。変更を保存するまでは記録は変わりません。');
  }
  resize(box);
 });
 box.addEventListener('compositionstart',()=>{ctx.composing=true;});
 box.addEventListener('compositionend',()=>{ctx.composing=false;resize(box);});
 save.onclick=()=>{void saveEdit(ctx);};
 cancel.onclick=()=>{if(!busy)reset(ctx,'修正を取り消しました。記録は変更していません。');};
}
function schedule(){
 if(queued)return;
 queued=true;
 queueMicrotask(()=>{queued=false;try{attach();}catch(_){/* optional UI never blocks patient app */}});
}
// Production app.js inserts the patient #modal directly under document.body,
// not inside #app. Watch body child insertions to handle real patient modal opens
// and UX27 replacing the latest-note panel after '記録を追加'.
const root=document.body;
if(root&&typeof MutationObserver!=='undefined'){
 const watch=new MutationObserver(schedule);
 watch.observe(root,{childList:true,subtree:true});
}
// FIX03: Safari may not have created the editable field before the first tap.
// Handle that very tap synchronously; iPad grants keyboard focus only to
// actions inside a real user gesture. Watching DOM changes is still retained
// for ordinary memo rendering, but is no longer the only entry point.
document.addEventListener('click',event=>{
 const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
 const latest=target?.closest?.('#modal #ux27Panel .ux27-latest');
 if(!latest||!secure()||target?.closest?.('textarea,button,a,summary'))return;
 let box=latest.querySelector('textarea.ux42-inline-note');
 if(!box){try{attach();}catch(_){return;}box=latest.querySelector('textarea.ux42-inline-note');}
 if(!box||box.readOnly||box.disabled)return;
 try{box.focus({preventScroll:true});}catch(_){box.focus();}
},true);
document.addEventListener('click',event=>{
 const e=event.target?.nodeType===1?event.target:event.target?.parentElement;
 const isNavigate=e?.closest?.('#modal #closeM,#modal #saveP,#modal .tab');
 const addNew=e?.closest?.('#modal #ux27Save');
 if(!isNavigate&&!addNew)return;
 const ctx=current;
 if(!ctx||!ctx.box.isConnected)return;
 if(busy){
  event.preventDefault();event.stopImmediatePropagation();return;
 }
 if(changed(ctx)){
  if(addNew){
   event.preventDefault();event.stopImmediatePropagation();
   status(ctx,'先に最新の記録を保存するか、キャンセルしてください。','error');
   return;
  }
  if(!confirm('最新の回診メモに未保存の修正があります。破棄して移動しますか？')){
   event.preventDefault();event.stopImmediatePropagation();return;
  }
 }
 reset(ctx);
},true);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&current&&!busy)reset(current);
 else if(!document.hidden)schedule();
});
window.addEventListener('pagehide',()=>{if(current&&!busy)reset(current);});
schedule();
})();