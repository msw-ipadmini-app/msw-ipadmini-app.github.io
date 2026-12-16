/* UX49: single conferenceilitation round sheet, locally AES-GCM encrypted.
 * Does not modify patient index, prescription data, or existing backup functions.
 * The saved photo is NOT included in existing backups and may be lost on reset.
 */
(function(){
'use strict';
if(window.__UX49_CONFERENCE__)return;
window.__UX49_CONFERENCE__=true;
const PHOTO_KEY='ux49:conference:photo', DATE_KEY='ux49:conference:date';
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
 const el=byId('ux49Status');if(el){el.textContent=message;el.dataset.kind=kind;}
}
function setHeader(date){
 const b=byId('ux49Open');
 if(b)b.textContent=(date?localDate(date):'未登録')+' サン・テレーズ検討会';
 const h=byId('ux49Title');
 if(h)h.textContent=(date?localDate(date):'未登録')+' サン・テレーズ検討会結果';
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
async function refreshButton(){
 if(!allowed())return;
 const active=key;
 try{
  const record=await idbGet(DATE_KEY);
  const value=record?await decryptObj(record,active):null;
  if(!allowed()||active!==key)return;
  if(value&&!Number.isFinite(Date.parse(value.savedAt)))throw Error('日付情報の検証に失敗');
  setHeader(value?.savedAt||null);
 }catch(_){
  const b=byId('ux49Open');if(b)b.textContent='⚠ 検討会結果（確認が必要）';
 }
}
function ensureButton(){
 if(!allowed())return;
 const hero=document.querySelector('#main .hero'),anchor=byId('ux29Open'),group=byId('ux29MemoActions');
 if(!hero||!group||!hero.contains(group)||!anchor||!group.contains(anchor))return;
 let b=byId('ux49Open');
 if(!b){
  b=document.createElement('button');b.type='button';b.className='btn secondary ux49-open';b.id='ux49Open';
  b.textContent='サン・テレーズ検討会';
  b.setAttribute('aria-label','サン・テレーズ検討会結果');
  anchor.insertAdjacentElement('afterend',b);
  b.addEventListener('click',()=>{void openPage();});
 }
 if(anchor.nextElementSibling!==b)anchor.insertAdjacentElement('afterend',b);
 group.setAttribute('aria-label','回診メモ一覧・回診情報・サン・テレーズ検討会結果');
 void refreshButton();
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
 const el=byId('ux49Page');if(el)el.remove();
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
 const im=byId('ux49Image');
 if(im)im.style.width=String(Math.round(zoom*100))+'%';
 const z=byId('ux49Zoom');if(z)z.textContent=String(Math.round(zoom*100))+'%';
}
function paintPhoto(source){
 const img=byId('ux49Image'),empty=byId('ux49Empty'),scroll=byId('ux49Scroll');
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
 byId('ux49Confirm').hidden=!changing;
 byId('ux49Cancel').hidden=!changing;
 byId('ux49Select').disabled=busy;
 byId('ux49Confirm').disabled=busy;
 byId('ux49Cancel').disabled=busy;
 byId('ux49Close').disabled=busy;
 paintPhoto(changing?{photo:preview}:stored);
 if(changing)status('A4資料を確認し「確定して入れ替える」を押してください。現在の保存写真はまだ変更されていません。');
 else if(stored)status('保存済みの写真を表示しています。指で拡大、または＋／－を使えます。','ok');
 else status('写真は未登録です。「検討会結果を入れ替える」をタップしてください。');
}
async function openPage(){
 if(!allowed()||opened)return;
 opened=true;const token=++pageToken;
 originOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const root=document.createElement('section');root.id='ux49Page';root.className='ux49-page';
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','検討会結果');
 root.innerHTML='<div class="ux49-shell">'+
  '<header class="ux49-top"><h2 id="ux49Title">検討会結果</h2><button id="ux49Close" class="btn secondary" type="button">閉じる ×</button></header>'+
  '<div class="ux49-hint">検討会結果は端末内だけに暗号化保存され、既存のバックアップには含まれません。</div>'+
  '<div id="ux49Scroll" class="ux49-scroll"><img id="ux49Image" alt="撮影したA4サン・テレーズ検討会資料" hidden><p id="ux49Empty">保存した検討会結果はまだありません。</p></div>'+
  '<div class="ux49-tools"><button type="button" id="ux49Minus" class="btn secondary" aria-label="縮小">－</button><span id="ux49Zoom">100%</span><button type="button" id="ux49Plus" class="btn secondary" aria-label="拡大">＋</button></div>'+
  '<div class="ux49-actions"><button id="ux49Select" class="btn" type="button">📷 検討会結果を入れ替える</button>'+
  '<button id="ux49Confirm" class="btn" type="button" hidden>確定して入れ替える</button>'+
  '<button id="ux49Cancel" class="btn secondary" type="button" hidden>取り消す</button></div>'+
  '<p id="ux49Status" role="status" aria-live="polite"></p>'+
  '<input id="ux49File" type="file" accept="image/*" hidden></div>';
 document.body.appendChild(root);
 byId('ux49Close').onclick=closePage;
 byId('ux49Select').onclick=()=>{if(!busy&&allowed()){byId('ux49File').value='';byId('ux49File').click();}};
 byId('ux49File').onchange=e=>{void choosePhoto(e.target.files?.[0]);};
 byId('ux49Confirm').onclick=()=>{void confirmPhoto();};
 byId('ux49Cancel').onclick=()=>{if(!busy){preview=null;showCurrent();}};
 byId('ux49Plus').onclick=()=>fitZoom(zoom*1.5);
 byId('ux49Minus').onclick=()=>fitZoom(zoom/1.5);
 const scroll=byId('ux49Scroll');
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
  byId('ux49Select').disabled=true;
 }
}
async function choosePhoto(file){
 if(!file||!opened||busy||!allowed())return;
 if(!file.type.startsWith('image/')||file.size<=0||file.size>20*1024*1024){
  status('画像ファイル1枚、20MB以下を選んでください。','error');return;
 }
 const accessKey=key,token=pageToken;
 busy=true;byId('ux49Select').disabled=true;status('A4資料の画像を準備中…');
 try{
  const picture=await fileToPhoto(file);
  if(token!==pageToken||!allowed()||accessKey!==key)return;
  validateStoredPhoto(picture);
  preview=picture;busy=false;showCurrent();
 }catch(e){
  if(token!==pageToken||!opened)return;
  busy=false;preview=null;showCurrent();status('写真の準備に失敗しました：'+e.message,'error');
 }finally{busy=false;if(byId('ux49Select'))byId('ux49Select').disabled=false;}
}
async function confirmPhoto(){
 if(!preview||busy||!opened||!allowed())return;
 if(!confirm('A4資料であることを確認しましたか？\nこの写真を新しい「検討会結果」として確定し、前の写真を入れ替えます。'))return;
 busy=true;const accessKey=key,token=pageToken,chosen=preview,now=new Date().toISOString();
 byId('ux49Confirm').disabled=true;byId('ux49Close').disabled=true;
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
  if(byId('ux49Confirm'))byId('ux49Confirm').disabled=false;
  if(byId('ux49Close'))byId('ux49Close').disabled=false;
 }
}
})();