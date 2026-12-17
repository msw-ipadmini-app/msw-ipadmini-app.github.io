/* UX29: single rehabilitation round sheet, locally AES-GCM encrypted.
 * Does not modify patient index, prescription data, or existing backup functions.
 * The saved photo is NOT included in existing backups and may be lost on reset.
 */
(function(){
'use strict';
if(window.__UX29_REHAB__)return;
window.__UX29_REHAB__=true;
const PHOTO_KEY='ux29:rehab:photo', DATE_KEY='ux29:rehab:date';
let stored=null, preview=null, busy=false, opened=false, pageToken=0, zoom=1;
let originOverflow='', pinch=null;
const byId=id=>document.getElementById(id);
const allowed=()=>Boolean(key&&state&&db)&&!document.hidden&&!maintenanceAction&&!resetInProgress;
function localDate(iso){
 const d=new Date(iso);
 if(!Number.isFinite(d.getTime()))return '';
 return d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0');
}
function status(message,kind='info'){
 const el=byId('ux29Status');if(el){el.textContent=message;el.dataset.kind=kind;}
}
let headerGeneration=0;
function setHeader(date,fromRefresh=false){
 if(!fromRefresh)headerGeneration++;
 const b=byId('ux29Open');
 if(b)b.textContent=(date?localDate(date):'未登録')+' 回診情報';
 const h=byId('ux29Title');
 if(h)h.textContent=(date?localDate(date):'未登録')+' 回診情報';
}
async function readStored(accessKey){
 const a=await idbGet(DATE_KEY),b=await idbGet(PHOTO_KEY);
 if(!a&&!b)return null;
 if(!a||!b)throw Error('写真と日付の保存内容が一致しません');
 const meta=await decryptObj(a,accessKey),photo=await decryptObj(b,accessKey);
 validateStoredPhoto(photo);
 if(!meta||typeof meta.savedAt!=='string'||!Number.isFinite(Date.parse(meta.savedAt)))throw Error('保存日付が不正です');
 return {savedAt:meta.savedAt,photo};
}
// UX52-FIX01: defer the read until the patient-list render settles.
 // Retry only the tiny encrypted date metadata; never read or write photos here.
 function scheduleButtonDate(){
  const node=byId('ux29Open'),accessKey=key,token=++headerGeneration;
  if(!node||!accessKey)return;
  let appliedText=null,successful=false;
  const current=()=>token===headerGeneration&&allowed()&&key===accessKey&&node.isConnected&&byId('ux29Open')===node;
  async function attempt(last){
   if(!current()||(successful&&node.textContent===appliedText))return;
   try{
   const record=await idbGet(DATE_KEY);
   const value=record?await decryptObj(record,accessKey):null;
   if(value&&!Number.isFinite(Date.parse(value.savedAt)))throw Error('日付情報の検証に失敗');
   const date=value?.savedAt||null;
    if(!current())return;
    setHeader(date,true);appliedText=node.textContent;successful=true;
   }catch(_){
    if(last&&current()&&!successful)node.textContent='⚠ 回診情報（確認が必要）';
   }
  }
  [0,180,700,1800,3200].forEach((delay,i)=>setTimeout(()=>{void attempt(i===4)},delay));
 }
function ensureButton(){
 if(!allowed())return;
 const hero=document.querySelector('#main .hero');
 const anchor=byId('ux27OpenDaily');
 if(!hero||!anchor||!hero.contains(anchor))return;
 let b=byId('ux29Open');
 if(!b){
  b=document.createElement('button');
  b.type='button';b.className='btn secondary ux29-open';b.id='ux29Open';
  b.textContent='回診情報';
  anchor.insertAdjacentElement('afterend',b);
  b.addEventListener('click',()=>{void openPage();});
 }
 // UX31-FIX: Keep both existing actions in one non-wrapping group on iPad mini.
 // Moving their actual DOM nodes preserves the already-bound click handlers.
 let group=byId('ux29MemoActions');
 if(!group){
  group=document.createElement('div');group.id='ux29MemoActions';
  group.className='ux29-memo-actions';
  group.setAttribute('role','group');
  group.setAttribute('aria-label','回診メモ一覧と回診情報');
  hero.insertBefore(group,anchor);
 }
 if(anchor.parentElement!==group)group.appendChild(anchor);
 if(b.parentElement!==group)group.appendChild(b);
 scheduleButtonDate();
}
const originalRender=window.renderPatients;
if(typeof originalRender==='function'){
 window.renderPatients=function(...args){
  const out=originalRender.apply(this,args);
  try{ensureButton()}catch(_){}
  return out;
 };
}
function closePage(){
 const el=byId('ux29Page');if(el)el.remove();
 if(opened)document.body.style.overflow=originOverflow;
 opened=false;stored=null;preview=null;pinch=null;zoom=1;pageToken++;
}
const oldRenderLock=window.renderLock;
if(typeof oldRenderLock==='function'){
 window.renderLock=function(...args){
  closePage();
  return oldRenderLock.apply(this,args);
 };
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)closePage();},true);
window.addEventListener('pagehide',closePage);
function fitZoom(value){
 zoom=Math.max(1,Math.min(5,value));
 const im=byId('ux29Image');
 if(im)im.style.width=String(Math.round(zoom*100))+'%';
 const z=byId('ux29Zoom');if(z)z.textContent=String(Math.round(zoom*100))+'%';
}
function paintPhoto(source){
 const img=byId('ux29Image'),empty=byId('ux29Empty'),scroll=byId('ux29Scroll');
 if(!img||!empty||!scroll)return;
 if(source?.photo?.dataUrl){
  img.src=source.photo.dataUrl;img.hidden=false;empty.hidden=true;
 }else{
  img.removeAttribute('src');img.hidden=true;empty.hidden=false;
 }
 fitZoom(1);scroll.scrollTop=0;scroll.scrollLeft=0;
}
function showCurrent(){
 const changing=Boolean(preview);
 byId('ux29Confirm').hidden=!changing;
 byId('ux29Cancel').hidden=!changing;
 byId('ux29Select').disabled=busy;
 byId('ux29Confirm').disabled=busy;
 byId('ux29Cancel').disabled=busy;
 byId('ux29Close').disabled=busy;
 paintPhoto(changing?{photo:preview}:stored);
 if(changing)status('A4資料を確認し「確定して入れ替える」を押してください。現在の保存写真はまだ変更されていません。');
 else if(stored)status('保存済みの写真を表示しています。指で拡大、または＋／－を使えます。','ok');
 else status('写真は未登録です。「回診情報を入れ替える」をタップしてください。');
}
async function openPage(){
 if(!allowed()||opened)return;
 opened=true;const token=++pageToken;
 originOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const root=document.createElement('section');root.id='ux29Page';root.className='ux29-page';
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','回診情報');
 root.innerHTML='<div class="ux29-shell">'+
  '<header class="ux29-top"><h2 id="ux29Title">回診情報</h2><button id="ux29Close" class="btn secondary" type="button">閉じる ×</button></header>'+
  '<div class="ux29-hint">回診情報は端末内だけに暗号化保存され、既存のバックアップには含まれません。</div>'+
  '<div id="ux29Scroll" class="ux29-scroll"><img id="ux29Image" alt="撮影したA4回診資料" hidden><p id="ux29Empty">保存した回診情報はまだありません。</p></div>'+
  '<div class="ux29-tools"><button type="button" id="ux29Minus" class="btn secondary" aria-label="縮小">－</button><span id="ux29Zoom">100%</span><button type="button" id="ux29Plus" class="btn secondary" aria-label="拡大">＋</button></div>'+
  '<div class="ux29-actions"><button id="ux29Select" class="btn" type="button">📷 回診情報を入れ替える</button>'+
  '<button id="ux29Confirm" class="btn" type="button" hidden>確定して入れ替える</button>'+
  '<button id="ux29Cancel" class="btn secondary" type="button" hidden>取り消す</button></div>'+
  '<p id="ux29Status" role="status" aria-live="polite"></p>'+
  '<input id="ux29File" type="file" accept="image/*" hidden></div>';
 document.body.appendChild(root);
 byId('ux29Close').onclick=closePage;
 byId('ux29Select').onclick=()=>{if(!busy&&allowed()){byId('ux29File').value='';byId('ux29File').click();}};
 byId('ux29File').onchange=e=>{void choosePhoto(e.target.files?.[0]);};
 byId('ux29Confirm').onclick=()=>{void confirmPhoto();};
 byId('ux29Cancel').onclick=()=>{if(!busy){preview=null;showCurrent();}};
 byId('ux29Plus').onclick=()=>fitZoom(zoom*1.5);
 byId('ux29Minus').onclick=()=>fitZoom(zoom/1.5);
 const scroll=byId('ux29Scroll');
 function distance(t){const dx=t[0].clientX-t[1].clientX,dy=t[0].clientY-t[1].clientY;return Math.hypot(dx,dy);}
 scroll.addEventListener('touchstart',e=>{
  if(e.touches.length===2)pinch={distance:distance(e.touches),zoom};
 },{passive:true});
 scroll.addEventListener('touchmove',e=>{
  if(e.touches.length===2&&pinch){e.preventDefault();fitZoom(pinch.zoom*distance(e.touches)/Math.max(1,pinch.distance));}
 },{passive:false});
 scroll.addEventListener('touchend',e=>{if(e.touches.length<2)pinch=null;},{passive:true});
 status('保存内容を読み込み中です…');
 const accessKey=key;
 try{
  const value=await readStored(accessKey);
  if(token!==pageToken||!allowed()||accessKey!==key)return;
  stored=value;setHeader(value?.savedAt||null);showCurrent();
 }catch(e){
  if(token!==pageToken||!allowed()||accessKey!==key)return;
  stored=null;showCurrent();status('保存写真を読み取れませんでした。上書きせず確認してください：'+e.message,'error');
  byId('ux29Select').disabled=true;
 }
}
async function choosePhoto(file){
 if(!file||!opened||busy||!allowed())return;
 if(!file.type.startsWith('image/')||file.size<=0||file.size>20*1024*1024){
  status('画像ファイル1枚、20MB以下を選んでください。','error');return;
 }
 const accessKey=key,token=pageToken;
 busy=true;byId('ux29Select').disabled=true;status('A4資料の画像を準備中…');
 try{
  const picture=await fileToPhoto(file);
  if(token!==pageToken||!allowed()||accessKey!==key)return;
  validateStoredPhoto(picture);
  preview=picture;busy=false;showCurrent();
 }catch(e){
  if(token!==pageToken||!opened)return;
  busy=false;preview=null;showCurrent();status('写真の準備に失敗しました：'+e.message,'error');
 }finally{busy=false;if(byId('ux29Select'))byId('ux29Select').disabled=false;}
}
async function confirmPhoto(){
 if(!preview||busy||!opened||!allowed())return;
 if(!confirm('A4資料であることを確認しましたか？\nこの写真を新しい「回診情報」として確定し、前の写真を入れ替えます。'))return;
 busy=true;const accessKey=key,token=pageToken,chosen=preview,now=new Date().toISOString();
 byId('ux29Confirm').disabled=true;byId('ux29Close').disabled=true;
 status('暗号化して保存しています…');
 try{
  const [photoCipher,dateCipher]=await Promise.all([encryptObj(chosen,accessKey),encryptObj({savedAt:now},accessKey)]);
  if(token!==pageToken||!allowed()||accessKey!==key)throw Error('画面またはロック状態が変更されました');
  // Two encrypted records replaced in ONE transaction, so failed writes retain the old image.
  await orderedDataWrite(async()=>{
   if(token!==pageToken||!allowed()||accessKey!==key)throw Error('画面またはロック状態が変更されました');
   await idbApplyChanges([[PHOTO_KEY,photoCipher],[DATE_KEY,dateCipher]]);
  });
  if(token!==pageToken||!allowed()||accessKey!==key)return;
  stored={photo:chosen,savedAt:now};preview=null;
  setHeader(now);showCurrent();status('保存完了。新しい写真と撮影日へ入れ替えました。','ok');
 }catch(e){
  if(token!==pageToken||!opened)return;
  status('保存できませんでした。前の写真を保持しています：'+e.message,'error');
 }finally{
  busy=false;
  if(byId('ux29Confirm'))byId('ux29Confirm').disabled=false;
  if(byId('ux29Close'))byId('ux29Close').disabled=false;
 }
}
})();