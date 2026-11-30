/* UX30: daily rounds-confirmed patient snapshots.
 * Preserve the existing approved four-page morning print and patient index.
 * Snapshot text only, encrypted under existing local PIN key, keep 30 calendar days.
 * Existing backup / restore code is unchanged. Snapshots are local-only and
 * are NOT included in legacy backups or transferred by a restore.
 */
(function(){
'use strict';
if(window.__UX30_CONFIRMED__||typeof window.renderPatients!=='function')return;
window.__UX30_CONFIRMED__=true;
const STOREKEY='ux30:confirmed:days:v1',HEADERS=['部屋','ID','氏名','入院日','主治医','住所','病名','介護度','ケアマネ・施設','メモ','家族','日数'];
const SIZES=[88,103,125,76,78,76,332,74,342,55,105,110],PAPER_W=1600,PAPER_H=1131;
const el=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const dayNum=x=>Math.floor(Date.parse(x+'T00:00:00Z')/86400000);
const isDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(dayNum(x))&&new Date(dayNum(x)*86400000).toISOString().slice(0,10)===x;
const fmt=x=>x.replaceAll('-','.');
const active=()=>Boolean(db&&key&&state&&!document.hidden&&!resetInProgress);
let shown=false,serial=0,records=[],date='',factor=1,fitFactor=1,pinch=null,oldOverflow='',busy=false,queue=Promise.resolve(),lastCleanupDay='',lastCleanupKey=null,printTicket=0;
function sequence(f){const next=queue.then(f);queue=next.catch(()=>{});return next;}
function keep(items,asOf){
 const t=dayNum(asOf);
 return items.filter(x=>isDay(x.day)&&dayNum(x.day)<=t&&t-dayNum(x.day)<30);
}
function verify(pack){
 if(!pack)return{version:1,items:[]};
 if(pack.version!==1||!Array.isArray(pack.items)||pack.items.length>90)throw Error('確定一覧の形式が不正です');
 for(const item of pack.items){
  if(!isDay(item?.day)||!Array.isArray(item?.rows)||item.rows.length>500||typeof item.savedAt!=='string')throw Error('確定記録が不正です');
  if(item.rows.some(r=>!Array.isArray(r?.cells)||r.cells.length!==12||r.cells.some(v=>typeof v!=='string'||v.length>3000)))throw Error('確定行が不正です');
 }
 return pack;
}
async function load(){
 const blob=await idbGet(STOREKEY);
 return verify(blob?await decryptObj(blob,key):null);
}
async function write(pack,k){
 const ciphertext=await encryptObj(pack,k);
 if(!active()||key!==k)throw Error('暗証ロックが変更されました');
 await idbSet(STOREKEY,ciphertext);
}
async function guard(label,action){
 if(busy)throw Error('別の確定一覧処理が進行中です');
 busy=true;let started=false;
 try{
  await beginMaintenance(label);started=true;
  if(!active())throw Error('ロック中です');
  const k=key,pack=await load();
  return await action(pack,k);
 }finally{if(started)endMaintenance(label);busy=false;}
}
async function prune(){
 if(!active())return;
 const k=key,t=day();
 if(lastCleanupKey===k&&lastCleanupDay===t)return;
 try{
  await sequence(async()=>{
   if(!active()||key!==k)return;
   await guard('確定一覧の期限整理',async(pack,accessKey)=>{
    const kept=keep(pack.items,day());
    if(kept.length!==pack.items.length)await write({version:1,items:kept},accessKey);
   });
   if(active()&&key===k){lastCleanupKey=k;lastCleanupDay=t;}
  });
 }catch(e){console.warn('UX30 local snapshot cleanup failed',e?.name||'Error');}
}
function admission(v){
 const str=String(v||'');if(!str)return'';
 const d=new Date(str);
 return Number.isNaN(d.getTime())?str:(d.getMonth()+1)+'/'+d.getDate();
}
function careManager(p){const d=p?.data||{};return String(d['介護情報']??'').trim()||String(d['ケアマネ・施設']??'').trim();}
function row(p){
 const d=p.data||{};
 const values=[
 d['ベッド番号']||'未配置',d['ＩＤ'],d['氏名'],admission(d['入院日']),
 Array.from(String(d['主治医']||'')).slice(0,3).join(''),
 Array.from(String(d['市町村']||'')).slice(0,3).join(''),
 d['病名'],String(d['介護度']||'').replace('要介護','要').replace('要支援','支'),
 careManager(p),'',d['家構'],daysSince(d['入院日'])||d['入院日数']||''
 ];
 return {cells:values.map(v=>String(v??'').trim()),meeting:p.sanThereseMeeting===true};
}
function capture(){
 const patients=activePatients(),positions=new Map(officialBeds().map((bed,i)=>[normalizeBed(bed),i]));
 const ordered=patients.map((p,i)=>({p,i,bed:normalizeBed(p.data?.['ベッド番号'])}))
 .sort((a,b)=>{
  const ai=positions.has(a.bed)?positions.get(a.bed):Number.MAX_SAFE_INTEGER;
  const bi=positions.has(b.bed)?positions.get(b.bed):Number.MAX_SAFE_INTEGER;
  return ai-bi||a.bed.localeCompare(b.bed,'ja',{numeric:true})||a.i-b.i;
 }).map(x=>x.p);
 return ordered.map(row);
}
function ensureButton(){
 if(!active())return;
 const hero=document.querySelector('#main .hero');
 if(!hero||el('ux30Open'))return;
 const b=document.createElement('button');b.id='ux30Open';b.type='button';b.className='btn secondary';
 b.textContent='📋 ラウンド確定一覧';
 // UX31: Group round snapshots directly after the existing furigana batch button.
 const kana=el('kana02OpenBatch'),actions=el('kana02PatientActions');
 if(kana&&actions&&actions.contains(kana))kana.insertAdjacentElement('afterend',b);
 else { // Safe fallback if the separate kana actions area is unavailable.
  const anchor=el('ux29Open')||el('ux27OpenDaily');
  if(anchor&&hero.contains(anchor))anchor.insertAdjacentElement('afterend',b);
  else hero.appendChild(b);
 }
 b.onclick=()=>void showList();
 void prune();
}
const beforePatients=window.renderPatients;
window.renderPatients=function(...args){const result=beforePatients.apply(this,args);try{ensureButton()}catch(_){}return result;};
const beforeLock=window.renderLock;
if(typeof beforeLock==='function')window.renderLock=function(...args){close();return beforeLock.apply(this,args);};
document.addEventListener('visibilitychange',()=>{if(document.hidden)close();},true);
window.addEventListener('pagehide',close,true);
function notice(msg,isError=false){const n=el('ux30Message');if(n){n.textContent=msg;n.classList.toggle('ux30-error',isError)}}
// Keep print CSS throughout Safari's preview. Its afterprint event may be early.
// Remove print-only presentation only on actual UX30 navigation/close/lock.
function resetPrintPresentation(){
 printTicket++;
 document.body.classList.remove('ux30-printing');
 el('ux30PageRule')?.remove();
}
function close(){
 const existed=shown;
 shown=false;serial++;records=[];date='';pinch=null;
 el('ux30Panel')?.remove();resetPrintPresentation();
 if(existed)document.body.style.overflow=oldOverflow;
}
async function showList(){
 if(!active()||shown)return;
 shown=true;const token=++serial;oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const section=document.createElement('section');section.id='ux30Panel';section.className='ux30-panel';
 section.setAttribute('role','dialog');section.setAttribute('aria-modal','true');section.setAttribute('aria-label','ラウンド確定一覧');
 section.innerHTML='<div class="ux30-shell">'+
 '<header class="ux30-header"><h2>📋 ラウンド確定一覧</h2><button class="btn secondary" type="button" id="ux30Close">閉じる ×</button></header>'+
 '<p class="ux30-intro">A4横向き1ページ・全患者1人1行・朝の印刷と同じ12項目。確定後は内容を固定し、31日目以降の記録は自動整理します。端末内のみの保存で、既存バックアップには含まれません。</p>'+
 '<div id="ux30List"><button class="btn" type="button" id="ux30Save">本日の患者配置を確定・保存</button><h3>保存した日付</h3><div id="ux30Dates">読み込み中...</div></div>'+
 '<div id="ux30Viewer" hidden><div class="ux30-toolbar"><button class="btn secondary" type="button" id="ux30Back">← 日付一覧</button><strong id="ux30Title"></strong><button class="btn secondary" type="button" id="ux30Print">A4横・1ページ印刷</button></div>'+
 '<div id="ux30Viewport" class="ux30-viewport"><div id="ux30Stage"><div id="ux30Paper" class="ux30-paper"></div></div></div>'+
 '<div class="ux30-toolbar ux30-center"><button type="button" id="ux30Minus" class="btn secondary">－</button><span id="ux30Zoom"></span><button type="button" id="ux30Plus" class="btn secondary">＋</button><button type="button" id="ux30Fit" class="btn secondary">全体表示</button></div><div id="ux30Detail" hidden></div></div>'+
 '<p id="ux30Message" role="status" aria-live="polite"></p></div>';
 document.body.appendChild(section);
 el('ux30Close').onclick=close;
 el('ux30Back').onclick=()=>{resetPrintPresentation();date='';el('ux30Viewer').hidden=true;el('ux30List').hidden=false;};
 el('ux30Save').onclick=()=>void saveToday();
 el('ux30Plus').onclick=()=>zoomTo(factor*1.5);
 el('ux30Minus').onclick=()=>zoomTo(factor/1.5);
 el('ux30Fit').onclick=fit;
 el('ux30Print').onclick=printSheet;
 el('ux30Paper').onclick=e=>{
  const tr=e.target?.closest?.('tr[data-i]');if(!tr)return;
  const record=records.find(x=>x.day===date),r=record?.rows[Number(tr.dataset.i)];if(!r)return;
  const box=el('ux30Detail');
  box.innerHTML='<strong>'+esc(r.cells[0]+'　'+r.cells[2])+'</strong><div>'+
   HEADERS.map((name,i)=>'<p><b>'+esc(name)+'</b>：'+esc(r.cells[i]||'—')+'</p>').join('')+'</div>';
  box.hidden=false;
 };
 const viewport=el('ux30Viewport'),distance=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 viewport.addEventListener('touchstart',e=>{if(e.touches.length===2)pinch={distance:distance(e.touches),zoom:factor};},{passive:true});
 viewport.addEventListener('touchmove',e=>{if(e.touches.length===2&&pinch){e.preventDefault();zoomTo(pinch.zoom*distance(e.touches)/Math.max(1,pinch.distance));}},{passive:false});
 viewport.addEventListener('touchend',e=>{if(e.touches.length<2)pinch=null;},{passive:true});
 try{
  await sequence(()=>guard('ラウンド確定一覧の期限確認',async(pack,k)=>{
   const current=keep(pack.items,day());
   if(current.length!==pack.items.length)await write({version:1,items:current},k);
   records=current.sort((a,b)=>b.day.localeCompare(a.day));
  }));
  if(token!==serial||!active())return;
  drawDates();
 }catch(e){if(token===serial){el('ux30Save').disabled=true;notice('確定一覧を読み取れませんでした。データは変更せず中止しました：'+e.message,true);}}
}
function drawDates(){
 const list=el('ux30Dates');if(!list)return;
 list.replaceChildren();
 if(!records.length){list.textContent='まだ保存した日付はありません。';return;}
 records.forEach(s=>{
  const b=document.createElement('button');b.type='button';b.className='btn secondary ux30-day';
  b.textContent=fmt(s.day)+' 確定（'+s.rows.length+'人）';b.onclick=()=>showSheet(s.day);list.appendChild(b);
 });
}
async function saveToday(){
 if(!active()||busy)return;
 const d=day(),already=records.find(s=>s.day===d),count=activePatients().length;
 if(!count){notice('在院患者がいません。確定を中止しました。',true);return;}
 if(!confirm((already?'本日分を上書きします。元の確定一覧には戻せません。\n':'')+'在院患者 '+count+'人の配置を今日の日付で確定保存しますか？'))return;
 el('ux30Save').disabled=true;notice('暗号化保存中...');
 try{
  await sequence(()=>guard('ラウンド確定一覧の保存',async(pack,k)=>{
   const current=day(),items=keep(pack.items,current).filter(x=>x.day!==current);
   items.push({day:current,savedAt:new Date().toISOString(),rows:capture()});
   items.sort((a,b)=>b.day.localeCompare(a.day));
   await write({version:1,items},k);
   records=items;
  }));
  if(shown&&active()){drawDates();notice(fmt(d)+' の確定一覧を保存しました。');}
 }catch(e){if(shown)notice('保存に失敗しました。前の一覧は保持されています：'+e.message,true);}
 finally{if(el('ux30Save'))el('ux30Save').disabled=false;}
}
function showSheet(d){
 if(!shown||!active())return;
 const s=records.find(x=>x.day===d);if(!s)return;
 date=d;el('ux30List').hidden=true;el('ux30Viewer').hidden=false;el('ux30Detail').hidden=true;
 el('ux30Title').textContent=fmt(d)+' 確定　'+s.rows.length+'人';
 const rowH=(PAPER_H-84)/Math.max(1,s.rows.length+1),font=Math.max(3,Math.min(13,rowH-2));
 const html='<div class="ux30-caption"><b>'+esc(fmt(d))+' 確定患者一覧</b><span>'+s.rows.length+'人／12項目</span></div>'+
  '<table class="ux30-table" style="--row-height:'+rowH+'px;--cell-font:'+font+'px"><colgroup>'+
  SIZES.map(w=>'<col style="width:'+w+'px">').join('')+'</colgroup><thead><tr>'+
  HEADERS.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
  s.rows.map((r,i)=>'<tr data-i="'+i+'">'+r.cells.map((v,j)=>'<td '+(j===1&&r.meeting?'class="ux30-red" ':'')+'title="'+esc(v)+'"><span>'+esc(v)+'</span></td>').join('')+'</tr>').join('')+
  '</tbody></table>';
 el('ux30Paper').innerHTML=html;
 requestAnimationFrame(()=>{
  if(!shown||date!==d)return;
  el('ux30Paper').querySelectorAll('td>span').forEach(span=>{
   const width=span.parentElement.clientWidth-4;
   if(span.scrollWidth>width&&width>0)span.style.transform='scaleX('+Math.max(.005,width/span.scrollWidth)+')';
  });
  fit();
 });
}
function zoomTo(v){
 if(!shown||!date)return;
 factor=Math.min(3,Math.max(fitFactor*.8,v));
 const sheet=el('ux30Paper'),stage=el('ux30Stage');
 if(!sheet||!stage)return;
 sheet.style.transform='scale('+factor+')';
 stage.style.width=PAPER_W*factor+'px';stage.style.height=PAPER_H*factor+'px';
 el('ux30Zoom').textContent=Math.round(factor*100)+'%';
}
function fit(){
 const v=el('ux30Viewport');if(!v)return;
 fitFactor=Math.min(1,Math.max(.1,Math.min((v.clientWidth-12)/PAPER_W,(v.clientHeight-12)/PAPER_H)));
 zoomTo(fitFactor);v.scrollLeft=0;v.scrollTop=0;
}
function printSheet(){
 if(!shown||!date||!active()||!el('ux30Paper')?.querySelector('tbody tr'))return;
 const requestedDay=date,ticket=++printTicket;
 if(!el('ux30PageRule')){
  const style=document.createElement('style');style.id='ux30PageRule';
  style.textContent='@page{size:A4 landscape;margin:4mm;}';
  document.head.appendChild(style);
 }
 document.body.classList.add('ux30-printing');
 // iPad Safari: allow 2 paints + a short settle before capturing the print layout.
 // Do NOT reset styles on afterprint; Safari may dispatch it while the preview
 // is still capturing, leaving a blank page. CSS is reset on back/close/lock.
 requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>{
  if(ticket!==printTicket||!shown||date!==requestedDay||!active())return;
  try{
   void el('ux30Paper').offsetWidth; // ensure current sheet layout is calculated
   window.print();
  }catch(e){
   resetPrintPresentation();
   if(shown)notice('印刷画面を開けませんでした。もう一度お試しください。',true);
  }
 },240)));
}
})();