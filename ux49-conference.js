/* UX52: locally encrypted weekly conference document sets.
 * Existing UX49 single-photo records are read as the first result page until
 * an explicitly confirmed result-set write atomically replaces them.
 * Patient records and existing backup formats are never touched here.
 */
(function(){
'use strict';
if(window.__UX52_CONFERENCE__)return;
window.__UX52_CONFERENCE__=true;
const LEGACY_DATE='ux49:conference:date',LEGACY_PHOTO='ux49:conference:photo';
const labels={targets:'検討対象患者一覧',results:'検討会結果'};
const empty=()=>({savedAt:null,photos:[]});
let sets={targets:empty(),results:empty()},category='results',index=0,stage=null;
let busy=false,opened=false,readFailed=false,pageToken=0,zoom=1,originOverflow='',pinch=null;
const byId=id=>document.getElementById(id);
const allowed=()=>Boolean(key&&state&&db)&&!document.hidden&&!maintenanceAction&&!resetInProgress;
const active=(token,accessKey)=>opened&&token===pageToken&&allowed()&&key===accessKey;
function localDate(iso){
 if(!iso)return '';
 const d=new Date(iso);
 return Number.isFinite(d.getTime())?d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0'):'';
}
function status(message,kind='info'){
 const el=byId('ux49Status');if(el){el.textContent=message;el.dataset.kind=kind;}
}
function newest(dates){return dates.filter(Boolean).sort((a,b)=>Date.parse(b)-Date.parse(a))[0]||null;}
let headerGeneration=0;
function setHeader(date,fromRefresh=false){
 if(!fromRefresh)headerGeneration++;
 const b=byId('ux49Open');if(b)b.textContent=(date?localDate(date):'未登録')+' サン・テレーズ検討会';
}
async function readDate(kind,accessKey){
 const [dk,pk]=UX52_DOC_KEYS[kind],d=await idbGet(dk);
 if(d!==undefined){
  const meta=await decryptObj(d,accessKey);
  if(!meta||!Number.isSafeInteger(meta.count)||meta.count<0||meta.count>UX52_MAX_PAGES||
     (meta.count?typeof meta.savedAt!=='string'||!Number.isFinite(Date.parse(meta.savedAt)):meta.savedAt!==null))
   throw Error('検討会資料の日付が不正です');
  return meta.savedAt;
 }
 if(kind!=='results')return null;
 const legacy=await idbGet(LEGACY_DATE);
 if(legacy===undefined)return null;
 const m=await decryptObj(legacy,accessKey);
 if(!m||!Number.isFinite(Date.parse(m.savedAt)))throw Error('保存日付が不正です');
 return m.savedAt;
}
async function readSet(kind,accessKey){
 const [dk,pk]=UX52_DOC_KEYS[kind];
 const [a,b]=await Promise.all([idbGet(dk),idbGet(pk)]);
 if(a!==undefined||b!==undefined){
  if(!a||!b)throw Error('検討会資料の日付と写真が一致しません');
  const [date,photos]=await Promise.all([decryptObj(a,accessKey),decryptObj(b,accessKey)]);
  validateUX52DocumentSet(date,photos);
  return {savedAt:date.savedAt,photos};
 }
 if(kind!=='results')return empty();
 const [la,lb]=await Promise.all([idbGet(LEGACY_DATE),idbGet(LEGACY_PHOTO)]);
 if(la===undefined&&lb===undefined)return empty();
 if(!la||!lb)throw Error('旧検討会資料の日付と写真が一致しません');
 const [date,photo]=await Promise.all([decryptObj(la,accessKey),decryptObj(lb,accessKey)]);
 validateStoredPhoto(photo);
 if(!date||typeof date.savedAt!=='string'||!Number.isFinite(Date.parse(date.savedAt)))throw Error('旧保存日付が不正です');
 return {savedAt:date.savedAt,photos:[photo]};
}
// UX52-FIX01: defer the read until the patient-list render settles.
 // Retry only the tiny encrypted date metadata; never read or write photos here.
 function scheduleButtonDate(){
  const node=byId('ux49Open'),accessKey=key,token=++headerGeneration;
  if(!node||!accessKey)return;
  let appliedText=null,successful=false;
  const current=()=>token===headerGeneration&&allowed()&&key===accessKey&&node.isConnected&&byId('ux49Open')===node;
  async function attempt(last){
   if(!current()||(successful&&node.textContent===appliedText))return;
   try{
   const dates=await Promise.all(Object.keys(labels).map(k=>readDate(k,accessKey)));
   const date=newest(dates);
    if(!current())return;
    setHeader(date,true);appliedText=node.textContent;successful=true;
   }catch(_){
    if(last&&current()&&!successful)node.textContent='⚠ 検討会（確認が必要）';
   }
  }
  [0,180,700,1800,3200].forEach((delay,i)=>setTimeout(()=>{void attempt(i===4)},delay));
 }
function ensureButton(){
 if(!allowed())return;
 const hero=document.querySelector('#main .hero'),anchor=byId('ux29Open'),group=byId('ux29MemoActions');
 if(!hero||!group||!hero.contains(group)||!anchor||!group.contains(anchor))return;
 let b=byId('ux49Open');
 if(!b){
  b=document.createElement('button');b.type='button';b.className='btn secondary ux49-open';b.id='ux49Open';
  b.textContent='サン・テレーズ検討会';b.setAttribute('aria-label','サン・テレーズ検討会資料');
  anchor.insertAdjacentElement('afterend',b);b.addEventListener('click',()=>{void openPage()});
 }
 if(anchor.nextElementSibling!==b)anchor.insertAdjacentElement('afterend',b);
 scheduleButtonDate();
}
const originalRender=window.renderPatients;
if(typeof originalRender==='function')window.renderPatients=function(...args){const out=originalRender.apply(this,args);try{ensureButton()}catch(_){}return out};
function closePage(){
 byId('ux49Page')?.remove();
 if(opened)document.body.style.overflow=originOverflow;
 opened=false;busy=false;readFailed=false;sets={targets:empty(),results:empty()};stage=null;pinch=null;zoom=1;index=0;pageToken++;
}
const oldRenderLock=window.renderLock;
if(typeof oldRenderLock==='function')window.renderLock=function(...args){closePage();return oldRenderLock.apply(this,args)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)closePage()},true);
window.addEventListener('pagehide',closePage);
function fitZoom(value){
 zoom=Math.max(1,Math.min(5,value));
 const im=byId('ux49Image');if(im)im.style.width=Math.round(zoom*100)+'%';
 const z=byId('ux49Zoom');if(z)z.textContent=Math.round(zoom*100)+'%';
}
function pages(){return stage?stage.photos:sets[category].photos}
function paint(message,kind='info'){
 if(!opened||!byId('ux49Page'))return;
 const list=pages();index=Math.max(0,Math.min(index,list.length-1));
 for(const k of Object.keys(labels)){
  const b=byId('ux52Tab-'+k),s=sets[k];
  b.textContent=labels[k]+'（'+s.photos.length+'枚）'+(s.savedAt?' '+localDate(s.savedAt):'');
  b.setAttribute('aria-pressed',String(category===k));b.disabled=busy||!!stage||readFailed;
 }
 byId('ux49Title').textContent='サン・テレーズ検討会';
 byId('ux52Category').textContent=labels[category]+(stage?(stage.mode==='replace'?'：入れ替え確認':'：追加確認'):'')+(stage?'':sets[category].savedAt?' '+localDate(sets[category].savedAt):'（未登録）');
 const img=byId('ux49Image'),emptyEl=byId('ux49Empty'),scroll=byId('ux49Scroll');
 const photo=list[index];if(photo){img.src=photo.dataUrl;img.hidden=false;emptyEl.hidden=true}
 else{img.removeAttribute('src');img.hidden=true;emptyEl.hidden=false;emptyEl.textContent=stage?'まだ確認中の写真がありません。':'保存した資料はまだありません。'}
 fitZoom(1);scroll.scrollTop=0;scroll.scrollLeft=0;
 byId('ux52PageCount').textContent=list.length?(index+1)+' / '+list.length+'枚':'0枚';
 for(const [id,disabled] of [['ux52Prev',index<=0],['ux52Next',index>=list.length-1],['ux49Minus',!photo],['ux49Plus',!photo]])byId(id).disabled=busy||disabled;
 const baseCount=stage?.mode==='append'?sets[category].photos.length:0;
 const controls={ux52Add:[!stage,busy||readFailed||sets[category].photos.length>=UX52_MAX_PAGES],ux52Replace:[!stage,busy||readFailed],ux52Delete:[!stage&&!!photo,busy||readFailed],ux52More:[!!stage,busy||baseCount+list.length>=UX52_MAX_PAGES],ux52RemoveDraft:[!!stage&&!!photo,busy],ux49Confirm:[!!stage,busy||!list.length],ux49Cancel:[!!stage,busy]};
 for(const [id,[visible,disabled]] of Object.entries(controls)){const el=byId(id);el.hidden=!visible;el.disabled=disabled}
 byId('ux49Close').disabled=busy;
 if(message!==undefined)status(message,kind);
 else if(stage)status('写真を確認してください。さらに追加できます。「確定して保存」までは元の資料を変更しません。');
 else if(list.length)status('保存済み '+list.length+'枚。指で拡大、または＋／－を使えます。','ok');
 else status('写真を追加するか、今週の書類を登録してください。');
}
function pick(){if(busy||readFailed||!allowed()||!stage)return;const input=byId('ux49File');input.value='';input.click()}
function begin(mode){if(busy||readFailed||stage||!allowed())return;stage={mode,photos:[]};index=0;paint();pick()}
async function openPage(){
 if(!allowed()||opened)return;
 opened=true;busy=true;readFailed=false;category='results';index=0;const token=++pageToken;
 originOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const root=document.createElement('section');root.id='ux49Page';root.className='ux49-page';
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','サン・テレーズ検討会資料');
 root.innerHTML='<div class="ux49-shell">'+
 '<header class="ux49-top"><h2 id="ux49Title">サン・テレーズ検討会</h2><button id="ux49Close" class="btn secondary" type="button">閉じる ×</button></header>'+
 '<div class="ux52-tabs" aria-label="資料の種類"><button id="ux52Tab-targets" class="btn secondary" type="button"></button><button id="ux52Tab-results" class="btn secondary" type="button"></button></div>'+
 '<div class="ux49-hint">各種類の最新資料（各12枚まで）を端末内に暗号化保存します。既存のバックアップには含まれません。</div>'+
 '<div class="ux52-category" id="ux52Category"></div>'+
 '<div id="ux49Scroll" class="ux49-scroll"><img id="ux49Image" alt="撮影したA4サン・テレーズ検討会資料" hidden><p id="ux49Empty">読み込み中…</p></div>'+
 '<div class="ux49-tools ux52-tools"><button id="ux52Prev" class="btn secondary" type="button">前へ</button><span id="ux52PageCount">0枚</span><button id="ux52Next" class="btn secondary" type="button">次へ</button><span class="ux52-tool-divider"></span><button id="ux49Minus" class="btn secondary" type="button" aria-label="縮小">－</button><span id="ux49Zoom">100%</span><button id="ux49Plus" class="btn secondary" type="button" aria-label="拡大">＋</button></div>'+
 '<div class="ux49-actions"><button id="ux52Add" class="btn" type="button">📷 写真を追加</button><button id="ux52Replace" class="btn secondary" type="button">今週の書類に入れ替える</button><button id="ux52Delete" class="btn secondary" type="button">表示中の写真を削除</button>'+
 '<button id="ux52More" class="btn secondary" type="button" hidden>📷 さらに追加</button><button id="ux52RemoveDraft" class="btn secondary" type="button" hidden>確認中の1枚を外す</button><button id="ux49Confirm" class="btn" type="button" hidden>確定して保存</button><button id="ux49Cancel" class="btn secondary" type="button" hidden>取り消す</button></div>'+
 '<p id="ux49Status" role="status" aria-live="polite"></p><input id="ux49File" type="file" accept="image/*" multiple hidden></div>';
 document.body.appendChild(root);
 byId('ux49Close').onclick=()=>{if(!busy)closePage()};
 for(const k of Object.keys(labels))byId('ux52Tab-'+k).onclick=()=>{if(!busy&&!stage&&!readFailed){category=k;index=0;paint()}};
 byId('ux52Prev').onclick=()=>{if(!busy&&index>0){index--;paint()}};
 byId('ux52Next').onclick=()=>{if(!busy&&index<pages().length-1){index++;paint()}};
 byId('ux52Add').onclick=()=>begin('append');
 byId('ux52Replace').onclick=()=>begin('replace');
 byId('ux52More').onclick=pick;
 byId('ux52RemoveDraft').onclick=()=>{if(stage&&!busy){stage.photos.splice(index,1);paint()}};
 byId('ux49Cancel').onclick=()=>{if(!busy){stage=null;index=0;paint('変更を取り消しました。保存済み資料は変更していません。')}};
 byId('ux49File').onchange=e=>{void choosePhotos([...e.target.files])};
 byId('ux49Confirm').onclick=()=>{void confirmStage()};
 byId('ux52Delete').onclick=()=>{void removeSaved()};
 byId('ux49Plus').onclick=()=>fitZoom(zoom*1.5);
 byId('ux49Minus').onclick=()=>fitZoom(zoom/1.5);
 const scroll=byId('ux49Scroll');
 function distance(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}
 scroll.addEventListener('touchstart',e=>{if(e.touches.length===2)pinch={distance:distance(e.touches),zoom}},{passive:true});
 scroll.addEventListener('touchmove',e=>{if(e.touches.length===2&&pinch){e.preventDefault();fitZoom(pinch.zoom*distance(e.touches)/Math.max(1,pinch.distance))}},{passive:false});
 scroll.addEventListener('touchend',e=>{if(e.touches.length<2)pinch=null},{passive:true});
 paint('保存内容を読み込み中です…');
 const accessKey=key;
 try{
  // Read sequentially to limit transient memory on iPad.
  const targets=await readSet('targets',accessKey);
  if(!active(token,accessKey))return;
  const results=await readSet('results',accessKey);
  if(!active(token,accessKey))return;
  sets={targets,results};setHeader(newest([targets.savedAt,results.savedAt]));busy=false;paint();
 }catch(e){
  if(!active(token,accessKey))return;
  readFailed=true;busy=false;paint('保存資料を読み取れませんでした。上書きせず確認してください：'+e.message,'error');
 }
}
async function choosePhotos(files){
 if(!files.length||!stage||busy||!allowed())return;
 const prior=stage,token=pageToken,accessKey=key;
 const base=prior.mode==='append'?sets[category].photos.length:0;
 if(base+prior.photos.length+files.length>UX52_MAX_PAGES){status('各資料は'+UX52_MAX_PAGES+'枚までです。','error');return}
 if(files.some(f=>!f.type.startsWith('image/')||f.size<=0||f.size>20*1024*1024)){status('画像は1枚20MB以下を選んでください。','error');return}
 busy=true;paint('写真を準備しています…');
 try{
  const prepared=[];
  for(const file of files){
   const photo=await fileToPhoto(file);
   if(!active(token,accessKey)||stage!==prior)return;
   validateStoredPhoto(photo);prepared.push(photo);
  }
  prior.photos.push(...prepared);index=prior.photos.length-prepared.length;
  busy=false;paint();
 }catch(e){if(active(token,accessKey)){busy=false;paint('写真を準備できませんでした：'+e.message,'error')}}
 finally{if(token===pageToken&&opened)busy=false}
}
async function commitSet(next,kind,success,newIndex){
 if(busy||readFailed||!allowed())return;
 const token=pageToken,accessKey=key,cat=category;
 const date={savedAt:next.savedAt,count:next.photos.length};
 busy=true;paint('暗号化して保存しています…');
 try{
  validateUX52DocumentSet(date,next.photos);
  const [dk,pk]=UX52_DOC_KEYS[cat],dateCipher=await encryptObj(date,accessKey),photosCipher=await encryptObj(next.photos,accessKey);
  if(!active(token,accessKey))throw Error('画面またはロック状態が変更されました');
  await orderedDataWrite(async()=>{
   if(!active(token,accessKey))throw Error('画面またはロック状態が変更されました');
   // Saved set and date publish together. Only a successful result-set write
   // removes the obsolete legacy pair; targets never touch legacy results.
   await idbApplyChanges([[dk,dateCipher],[pk,photosCipher]],cat==='results'?[LEGACY_DATE,LEGACY_PHOTO]:[]);
  });
  if(!active(token,accessKey))return;
  sets[cat]=next;stage=null;index=newIndex;busy=false;
  setHeader(newest([sets.targets.savedAt,sets.results.savedAt]));paint(success,'ok');
 }catch(e){if(active(token,accessKey)){busy=false;paint('保存できませんでした。元の保存資料を保持しています：'+e.message,'error')}}
 finally{if(token===pageToken&&opened)busy=false}
}
async function confirmStage(){
 if(!stage||!stage.photos.length||busy||!allowed())return;
 const replacing=stage.mode==='replace',old=sets[category].photos;
 const photos=replacing?[...stage.photos]:[...old,...stage.photos];
 if(photos.length>UX52_MAX_PAGES)return;
 const message=replacing?'「'+labels[category]+'」を新しい'+photos.length+'枚に入れ替えます。前の'+old.length+'枚は保存成功後に置き換わります。よろしいですか？':'「'+labels[category]+'」に'+stage.photos.length+'枚を追加します。よろしいですか？';
 if(!confirm(message))return;
 await commitSet({savedAt:new Date().toISOString(),photos},category,'保存完了。'+photos.length+'枚を保存しました。',replacing?0:old.length);
}
async function removeSaved(){
 if(stage||busy||readFailed||!allowed()||!sets[category].photos[index])return;
 if(!confirm('「'+labels[category]+'」の'+(index+1)+'枚目だけを削除します。よろしいですか？'))return;
 const photos=sets[category].photos.filter((_,i)=>i!==index);
 await commitSet({savedAt:photos.length?sets[category].savedAt:null,photos},category,'表示中の写真を削除しました。',Math.min(index,photos.length-1));
}
})();
