/* UX27 Integration Candidate (fake test first).
   Uses existing encrypted state: patient.notes = [{id,type,at,text}].
   No new IndexedDB object store, no backup format change, no network requests.
   This script is deliberately loaded last, after the existing UI addons. */
(function(){
'use strict';
if(window.__UX27_INTEGRATED__||!window.UX27Host||!window.UX54Round)return;
window.__UX27_INTEGRATED__=true;
const host=window.UX27Host,round=window.UX54Round;
const TYPE='回診メモ',MAX=1500;
const $=id=>document.getElementById(id);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function localDay(stamp){
 const d=new Date(stamp);
 return Number.isFinite(d.getTime())?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):'';
}
function clock(stamp){const d=new Date(stamp);return Number.isFinite(d.getTime())?d.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}):'--:--';}
function dateLabel(stamp){const d=new Date(stamp);return Number.isFinite(d.getTime())?d.toLocaleDateString('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit'}):'日時不明';}
function notesFor(patient){
 return (Array.isArray(patient?.notes)?patient.notes:[]).filter(n=>n&&n.type===TYPE&&typeof n.text==='string'&&Number.isFinite(Date.parse(n.at||''))).sort(round.compare);
}
let chosenDay=localDay(new Date()),dailyScroll=0,returnToDaily=false,recognizer=null,speechPatient=null;
let micPrefix='',micFinal='',micDraft='',micError='';
let noteSaving=false,showAll=false,dailyDraft=null,dailySaving=false;
// Use Safari/iPad native Web Speech recognition; no custom recognizer or app upload.
const SR=window.SpeechRecognition||window.webkitSpeechRecognition||null;
const UX39_MIC_ICON="<svg class=\"ux39-mic-svg\" viewBox=\"0 0 48 48\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\"><circle cx=\"24\" cy=\"24\" r=\"21.3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\"/><rect x=\"19\" y=\"10.4\" width=\"10\" height=\"20.7\" rx=\"5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.45\"/><path d=\"M14.5 23.2v2a9.5 9.5 0 0 0 19 0v-2M24 34.8v5.1M18.5 39.9h11\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2.5\"/><circle cx=\"24\" cy=\"20.4\" r=\"3.25\" fill=\"#ef3340\"/></svg>";
function ux39SetMicState(state='idle'){
 const button=$('ux27Start');if(!button)return;
 button.dataset.micState=state;
 button.setAttribute('aria-pressed',state==='active'||state==='stopping'?'true':'false');
 const label=button.querySelector('.ux39-voice-label');
 if(label)label.textContent=state==='active'?'REC':state==='stopping'?'停止中…':'音声入力';
 button.setAttribute('aria-label',state==='active'?'音声認識中。タップして停止':state==='stopping'?'音声認識を停止しています':'音声入力を開始');
 button.disabled=!SR||state==='stopping';
}

function panelMarkup(patient){
 const notes=notesFor(patient),latest=notes[0],older=notes.slice(1);
 const history=older.map(n=>'<div class="ux27-history-note"><time>'+escape(round.fullLabel(n))+'</time><div>'+escape(n.text)+'</div></div>').join('');
 return '<section class="ux27-panel" id="ux27Panel" aria-label="回診メモ">'+
   '<h3>📝 回診メモ</h3><p class="ux27-help">基本情報の一番下に追加。過去の記録を残して追記します。</p>'+
   '<div class="ux27-latest"><strong>最新の記録</strong>'+
   (latest?'<time>'+escape(round.fullLabel(latest))+'</time><div>'+escape(latest.text)+'</div>':'<p>まだ回診メモはありません。</p>')+'</div>'+
   '<div class="ux54-patient-date"><label for="ux27Text">新しい回診メモ</label><input type="date" id="ux54PatientDate" aria-label="回診日" max="'+escape(localDay(new Date()))+'" value="'+escape(returnToDaily?chosenDay:localDay(new Date()))+'"></div><textarea id="ux27Text" rows="3" maxlength="'+MAX+'" placeholder="回診メモを入力してください"></textarea>'+
   '<div class="ux27-controls ux39-controls"><button id="ux27Start" type="button" class="btn ux39-voice-button" '+(!SR?'disabled':'')+' aria-pressed="false" aria-label="音声入力を開始" data-mic-state="idle"><span class="ux39-icon-wrap" aria-hidden="true">'+UX39_MIC_ICON+'</span><span class="ux39-voice-label">音声入力</span></button>'+ 
   '<button type="button" id="ux27Save" class="btn">記録を追加</button></div>'+
   '<p id="ux27Status" class="ux27-status" role="status" aria-live="polite">'+(SR?'丸枠マイクは1回タップで開始・再タップで停止。患者情報を音声入力する場合は、機内モードでWi-Fi・モバイル通信を切ってください。通信中は外部処理の可能性があります。文章を確認して保存してください。':'この端末では音声認識を利用できません。文字入力は引き続き使えます。')+'</p>'+
   '<details id="ux27History"><summary>過去の回診メモを見る（'+older.length+'件）</summary>'+
   '<div class="ux27-history-list">'+(history||'<p>過去のメモはありません。</p>')+'</div></details></section>';
}
function message(text,kind='info'){const node=$('ux27Status');if(node){node.textContent=text;node.dataset.kind=kind;}}
function abortMic(clearPartial=true){
 const r=recognizer;
 if(!r)return;
 const box=$('ux27Text');
 if(box&&clearPartial)box.value=[micPrefix,micFinal].filter(Boolean).join('\n');
 recognizer=null;speechPatient=null;
 try{r.abort()}catch(_){}
 if(box)box.readOnly=false;
 ux39SetMicState('idle');
 if($('ux27Save'))$('ux27Save').disabled=false;
}
function onMicStart(patient){
 if(!SR||recognizer||noteSaving||!host.unlocked()||host.getPatient()!==patient)return;
 if(!window.isSecureContext){message('安全なHTTPS接続が必要です。','error');return;}
 let r;try{r=new SR()}catch(e){message('音声認識を開始できません。','error');return;}
 if('processLocally' in r)r.processLocally=true; // Prefer on-device recognition if supported.
 r.lang='ja-JP';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
 const box=$('ux27Text');
 micPrefix=box.value.trim();micFinal='';micDraft='';micError='';
 speechPatient=patient;recognizer=r;
 box.readOnly=true;
 ux39SetMicState('active');
 $('ux27Save').disabled=true;
 message('通信を切った状態で音声入力を行い、認識内容を確認してください。','info');
 r.onstart=()=>{if(recognizer!==r)return;message('音声認識中。同じ丸枠マイクを再タップすると停止します。','active')};
 r.onresult=e=>{
  if(recognizer!==r)return;
  if(!host.unlocked()||host.getPatient()!==patient){abortMic();return;}
  let final='',interim='';
  for(let i=0;i<e.results.length;i++){const row=e.results[i],s=String(row[0]?.transcript||'').trim();if(row.isFinal)final+=s;else interim+=s;}
  micFinal=final;micDraft=interim;
  box.value=[micPrefix,final,interim].filter(Boolean).join('\n');
  message(interim?'変換中…途中の文字は変わることがあります。':'文字を認識しました。','active');
 };
 r.onerror=e=>{
  if(recognizer!==r)return;
  micError=String(e.error||'不明');abortMic(true);
  message('音声認識エラー：'+micError+'。手入力もできます。','error');
 };
 r.onend=()=>{
  if(recognizer!==r)return;
  recognizer=null;speechPatient=null;
  box.readOnly=false;
  const result=[micPrefix,micFinal,micDraft].filter(Boolean).join('\n');box.value=result;
  ux39SetMicState('idle');$('ux27Save').disabled=false;
  message(micFinal||micDraft?'文字起こしが完了しました。確認して保存してください。':'音声を認識できませんでした。',micFinal||micDraft?'ok':'info');
 };
 try{r.start()}catch(e){abortMic();message('開始できませんでした：'+String(e?.name||'不明'),'error');}
}
function bindPanel(patient){
 const start=$('ux27Start'),save=$('ux27Save');
 if(!start||!save)return;
 start.onclick=()=>{
  if(recognizer){
   if(start.dataset.micState==='stopping')return;
   ux39SetMicState('stopping');
   message('音声認識を終了しています…','info');
   try{recognizer.stop()}catch(e){abortMic();message('停止できませんでした。','error')}
   return;
  }
  onMicStart(patient);
 };
 save.onclick=()=>{void saveRoundNote(patient)};
}
async function saveRoundNote(patient){
 const box=$('ux27Text'),btn=$('ux27Save');
 if(!box||!btn||noteSaving)return;
 if(recognizer){message('マイクを停止してから保存してください。','error');return;}
 const date=$('ux54PatientDate')?.value||localDay(new Date());
 if(!round.validEntry(date)){message('回診日を確認してください。','error');return;}
 const content=box.value.trim();
 if(!content){message('メモを入力してください。','error');return;}
 if(content.length>MAX){message('メモが長すぎます。','error');return;}
 if(host.getPatient()!==patient||!host.unlocked()){message('患者情報が切り替わったかロックされています。','error');return;}
 if(!host.beginNote()){message('ほかの保存処理中です。','error');return;}
 noteSaving=true;btn.disabled=true;message('既存の暗号化保存機構で保存しています…');
 let entry=null;
 try{
  const ok=await host.flushPatient();
  if(!ok||host.getPatient()!==patient||!host.unlocked())throw Error('患者情報の保存を確認できませんでした。');
  entry={id:host.uid(),type:TYPE,at:new Date().toISOString(),ux54RoundDate:date,text:content};
  patient.notes??=[];patient.notes.push(entry);
  await host.save();
  if(host.getPatient()!==patient||!host.unlocked())return;
  const old=$('ux27Panel');if(!old)return;
  const info=old.parentElement;
  const replacement=document.createElement('div');replacement.innerHTML=panelMarkup(patient);
  old.replaceWith(replacement.firstElementChild);
  bindPanel(patient);
  message('保存しました。既存の暗号化保存データに追記されています。','ok');
 }catch(e){
  if(entry)patient.notes=(patient.notes||[]).filter(x=>x!==entry);
  if(host.getPatient()===patient)message('保存できませんでした。入力内容は残っています：'+String(e.message||e),'error');
 }finally{noteSaving=false;host.endNote();if(btn.isConnected)btn.disabled=false;}
}
function installPanel(){
 const patient=host.getPatient(),root=$('tabbody');
 if(!patient||!root||!host.unlocked())return;
 const info=root.querySelector('.basic-information');
 if(!info||info.querySelector('#ux27Panel'))return;
 info.insertAdjacentHTML('beforeend',panelMarkup(patient));
 bindPanel(patient);
}
function dayGroups(){
 const patients=host.activePatients();
 return patients.map(p=>({patient:p,notes:notesFor(p).filter(n=>round.dateOf(n)===chosenDay).reverse()}));
}
function dailyMarkup(){
 const allGroups=dayGroups(),saved=allGroups.filter(x=>x.notes.length);
 const groups=showAll?allGroups:saved;
 return '<section class="ux27-daily" id="ux27Daily">'+
 '<div class="ux27-daily-head"><h2>🗓 回診メモ一覧</h2><button type="button" id="ux27Back" class="btn secondary">← 患者一覧に戻る</button></div>'+
 '<div class="ux27-date"><label for="ux54DateButton">表示日付</label><input type="hidden" id="ux27Date" value="'+escape(chosenDay)+'"><button type="button" id="ux54DateButton" class="btn secondary" aria-haspopup="dialog">'+escape(chosenDay.replaceAll('-','/'))+' ▾</button><div class="ux54-mode"><button type="button" id="ux54Recorded" class="btn secondary" aria-pressed="'+(!showAll)+'">記録済みのみ</button><button type="button" id="ux54All" class="btn secondary" aria-pressed="'+showAll+'">全在院患者</button></div></div>'+
 '<div id="ux27Groups">'+
 '<p class="ux27-help">記録済み '+saved.length+'名 ／ 未入力 '+(allGroups.length-saved.length)+'名　'+saved.reduce((n,g)=>n+g.notes.length,0)+'件の回診メモ</p>'+
 (groups.length?groups.map(g=>'<section class="ux27-group ux54-round-group"><button type="button" class="ux27-patient" data-ux27-id="'+escape(g.patient.id)+'">'+
 '<span>'+escape(g.patient.data?.['ベッド番号']||'未配置')+'</span><strong>'+escape(g.patient.data?.['氏名']||'架空患者')+'</strong><span>基本情報へ ›</span></button>'+
 g.notes.map(n=>'<div class="ux27-entry"><time>'+escape(round.timeLabel(n))+'</time><div>'+escape(n.text)+'</div></div>').join('')+
 '<button type="button" class="btn secondary ux54-add" data-ux54-id="'+escape(g.patient.id)+'">'+(g.notes.length?'＋追加':'＋入力')+'</button></section>').join('')
 :'<p class="ux27-empty">この日に入力された回診メモはありません。</p>')+'</div></section>';
}
function allowDailyLeave(){
 if(dailySaving)return false;
 return !dailyDraft?.box?.isConnected||!dailyDraft.box.value.trim()||confirm('未保存の回診メモがあります。破棄して移動しますか？');
}
function clearDailyDraft(){
 const ctx=dailyDraft;dailyDraft=null;ctx?.node?.remove();
 const q=$('ux43DailyQuery');if(q)q.disabled=false;
}
function openDailyInput(button){
 if(!host.unlocked()||document.hidden||dailySaving||!button.isConnected||!allowDailyLeave()||$('ux37EditOverlay')||$('modal'))return;
 const patient=host.activePatients().find(p=>String(p.id)===button.dataset.ux54Id);
 const group=button.closest('.ux27-group');if(!patient||!group)return;
 clearDailyDraft();
 const node=document.createElement('div');node.className='ux54-inline-editor';
 const label=document.createElement('label');label.htmlFor='ux54DailyText';label.textContent=chosenDay.replaceAll('-','/')+'　'+(patient.data?.['氏名']||'患者')+' の回診メモ';
 const box=document.createElement('textarea');box.id='ux54DailyText';box.maxLength=MAX;box.rows=3;box.placeholder='回診メモを入力';
 const status=document.createElement('p');status.className='ux54-feedback';status.setAttribute('role','status');
 const actions=document.createElement('div');actions.className='ux54-inline-actions';
 const cancel=document.createElement('button');cancel.type='button';cancel.className='btn secondary';cancel.textContent='取消';
 const save=document.createElement('button');save.type='button';save.className='btn';save.textContent='保存';
 actions.append(cancel,save);node.append(label,box,actions,status);group.append(node);
 const ctx=dailyDraft={node,box,patient,date:chosenDay,save,cancel,status,composing:false};
 const q=$('ux43DailyQuery');if(q)q.disabled=true;
 box.addEventListener('compositionstart',()=>ctx.composing=true);
 box.addEventListener('compositionend',()=>ctx.composing=false);
 cancel.onclick=()=>{if(!dailySaving&&allowDailyLeave())clearDailyDraft()};
 save.onclick=()=>{void saveDailyInput(ctx)};
 try{box.focus({preventScroll:true});node.scrollIntoView({block:'nearest',behavior:'auto'})}catch(_){}
}
async function saveDailyInput(ctx){
 if(dailyDraft!==ctx||dailySaving)return;
 const {patient,date,box,save,cancel,status}=ctx,text=box.value.trim();
 if(ctx.composing||!text||text.length>MAX){status.textContent=ctx.composing?'変換を確定してください。':'回診メモを1500文字以内で入力してください。';return}
 if(!host.unlocked()||document.hidden||$('modal')||!ctx.node.isConnected||date!==chosenDay||!round.validEntry(date)||!host.activePatients().includes(patient)){status.textContent='患者または回診日の状態が変わりました。保存を中止しました。';return}
 if(!host.beginDailyEdit()){status.textContent='ほかの保存処理中です。再度お試しください。';return}
 dailySaving=true;box.readOnly=true;save.disabled=true;cancel.disabled=true;status.textContent='保存しています…';
 const entry={id:host.uid(),type:TYPE,at:new Date().toISOString(),ux54RoundDate:date,text};
 const hadNotes=Array.isArray(patient.notes);
 if(!hadNotes)patient.notes=[];
 patient.notes.push(entry);
 let saved=false;
 try{await host.save();saved=true}
 catch(_){patient.notes=(patient.notes||[]).filter(n=>n!==entry);if(!hadNotes&&!patient.notes.length)delete patient.notes;if(ctx.node.isConnected)status.textContent='保存できませんでした。入力内容は残っています。'}
 finally{dailySaving=false;host.endDailyEdit();if(ctx.node.isConnected){box.readOnly=false;save.disabled=false;cancel.disabled=false}}
 if(saved){clearDailyDraft();if(host.unlocked()&&!document.hidden&&$('ux27Daily')&&!$('modal')){const scroll=window.scrollY;drawDaily();requestAnimationFrame(()=>window.scrollTo(0,scroll))}}
}
// Stable capture-phase handlers: unlike handlers attached to a temporary
// daily section, these survive every patient-list or date re-render.
function ux27ButtonFromEvent(event){
 const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
 const button=target?.closest?.('#ux27Daily button.ux27-patient[data-ux27-id]');
 return button?.isConnected?button:null;
}
function ux27Trace(){} // no diagnostic UI in production
let ux27LastActivationTime=0,ux27LastActivationId='';
function ux27ActivatePatient(button,source){
 if(!button||!host.unlocked()||!$('ux27Daily')||!allowDailyLeave())return;
 clearDailyDraft();
 const id=String(button.getAttribute('data-ux27-id')||'');
 const now=Date.now();
 if(id===ux27LastActivationId&&now-ux27LastActivationTime<1000)return;
 ux27LastActivationId=id;ux27LastActivationTime=now;
 ux27Trace('B：'+source+'で患者選択処理に到達');
 const patient=host.activePatients().find(p=>String(p.id)===id);
 if(!patient){alert('該当する在院患者が見つかりません。患者一覧で確認してください。');return;}
 dailyScroll=window.scrollY;
 returnToDaily=true;
 ux27Trace('C：患者を確認、基本情報を開きます');
 try{
  host.openPatient(patient);
  const modal=$('modal');
  if(!modal||!$('tabbody')||!modal.querySelector('.basic-information')){
   throw new Error('患者基本情報の生成を確認できませんでした');
  }
  ux27Trace('D：基本情報を生成しました');
 }catch(error){
  const explanation=String(error?.message||error);
  ux27Trace('E：'+explanation);
  if(!$('modal'))returnToDaily=false;
  alert('画面遷移診断 E：'+explanation);
 }
}
document.addEventListener('pointerdown',event=>{
 const daily=$('ux27Daily');
 if(!daily||!daily.contains(event.target))return;
 ux27Trace(ux27ButtonFromEvent(event)?'A：患者ボタンに触れました':'A：一覧内の患者ボタン以外に触れました');
},true);
let ux27TouchStart=null;
document.addEventListener('touchstart',event=>{
 const button=ux27ButtonFromEvent(event),touch=event.touches?.[0];
 if(!touch||event.touches.length!==1)return;
 if(!button){
  if($('ux27Daily')?.contains(event.target))ux27Trace('A：一覧の患者ボタン以外をタッチ');
  return;
 }
 ux27TouchStart={id:button.getAttribute('data-ux27-id'),x:touch.clientX,y:touch.clientY};
 ux27Trace('A：患者ボタンのタッチを検出');
},{capture:true,passive:true});
document.addEventListener('touchend',event=>{
 const start=ux27TouchStart;ux27TouchStart=null;
 const button=ux27ButtonFromEvent(event),touch=event.changedTouches?.[0];
 if(!start||!button||!touch||start.id!==button.getAttribute('data-ux27-id'))return;
 if(Math.abs(touch.clientX-start.x)>16||Math.abs(touch.clientY-start.y)>16)return;
 ux27ActivatePatient(button,'タッチ');
},{capture:true,passive:true});
document.addEventListener('click',event=>{
 const button=ux27ButtonFromEvent(event);
 if(!button)return;
 event.preventDefault();
 event.stopPropagation();
 ux27ActivatePatient(button,'クリック');
},true);

let ux27DrawPhase='開始';
function drawDaily(){
 ux27DrawPhase='画面準備';
 const existing=$('ux27Daily');if(existing)existing.remove();
 const main=$('main');
 if(!main||!host.unlocked())return;
 ux27DrawPhase='一覧データ';
 const markup=dailyMarkup();
 ux27DrawPhase='一覧描画';
 main.querySelectorAll('.kpis,.santherese-nav,.toolbar,#patientList').forEach(el=>el.hidden=true);
 main.insertAdjacentHTML('beforeend',markup);
 ux27DrawPhase='操作接続';
 const date=$('ux27Date'),back=$('ux27Back'),dateButton=$('ux54DateButton');
 if(!date||!back||!dateButton)throw new Error('optional controls unavailable');
 const change=fn=>{if(!allowDailyLeave())return false;clearDailyDraft();fn();drawDaily();return true};
 dateButton.onclick=()=>{if(dailySaving)return;const ok=round.calendar($('ux27Daily'),dateButton,chosenDay,host.activePatients(),value=>change(()=>chosenDay=value));if(ok===false)alert('カレンダーを表示できませんでした。')};
 $('ux54Recorded').onclick=()=>change(()=>showAll=false);
 $('ux54All').onclick=()=>change(()=>showAll=true);
 $('ux27Daily').querySelectorAll('.ux54-add').forEach(button=>button.onclick=()=>openDailyInput(button));
 back.onclick=()=>{if(!allowDailyLeave())return;clearDailyDraft();returnToDaily=false;restoreList()};
 ux27DrawPhase='完了';
}
function restoreList(){window.renderPatients();window.scrollTo(0,0);}
function protectPatientListAfterDailyError(error){
 returnToDaily=false;
 try{
  $('ux27Daily')?.remove();
  $('main')?.querySelectorAll('.kpis,.santherese-nav,.toolbar,#patientList').forEach(el=>{el.hidden=false;});
 }catch(_){}
 const allowed=['NotFoundError','TypeError','RangeError','SyntaxError','InvalidStateError','SecurityError'];
 const kind=allowed.includes(String(error?.name||''))?String(error.name):'Other';
 alert('回診メモ一覧を表示できませんでした。診断：'+ux27DrawPhase+'／'+kind+'。患者一覧は維持します。');
}
const originalPatients=window.renderPatients;
window.renderPatients=function(...args){
 if(recognizer)abortMic();
 // Native patient rendering is never swallowed. Only the optional UX27 UI
 // can fail open, so a broken round-note button cannot block patient access.
 const out=originalPatients.apply(this,args);
 try{
  const hero=document.querySelector('#main .hero');
  if(hero&&host.unlocked()&&!$('ux27OpenDaily')){
   const button=document.createElement('button');
   button.id='ux27OpenDaily';button.className='btn secondary';button.type='button';button.textContent='🗓 回診メモ一覧';
   // Never pass a node from outside this hero to insertBefore.
   // Some production add-ons may move or replace the new-patient button.
   const next=hero.querySelector('#newP');
   if(next&&next.parentNode===hero)hero.insertBefore(button,next);
   else hero.appendChild(button);
   button.onclick=()=>{
    chosenDay=localDay(new Date());showAll=false;clearDailyDraft();
    try{drawDaily()}catch(error){protectPatientListAfterDailyError(error)}
   };
  }
  // Called by the native render() after the current patient's save-before-close checks.
  if(returnToDaily&&host.unlocked()&&!$('modal')){
   returnToDaily=false;
   try{drawDaily();requestAnimationFrame(()=>window.scrollTo(0,dailyScroll))}
   catch(error){protectPatientListAfterDailyError(error)}
  }
 }catch(_){
  returnToDaily=false;
  // Protect all normal patient controls even if an optional UX27 DOM operation fails.
  try{
   $('ux27Daily')?.remove();
   $('main')?.querySelectorAll('.kpis,.santherese-nav,.toolbar,#patientList').forEach(el=>{el.hidden=false;});
  }catch(__){}
 }
 return out;
};
const originalBasic=window.renderBasicDashboard;
window.renderBasicDashboard=function(...args){
 const out=originalBasic.apply(this,args);
 try{installPanel()}catch(_){/* Optional memo panel must not break Basic information. */}
 return out;
};

document.addEventListener('click',event=>{
 const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
 if(target?.closest?.('.bottomnav .navbtn')&&$('ux27Daily')&&dailyDraft){
  if(!allowDailyLeave()){event.preventDefault();event.stopImmediatePropagation();return}
  clearDailyDraft();
 }
},true);
document.addEventListener('click',event=>{
 const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
 const button=target?.closest?.('#modal #closeM, #modal #saveP, #modal .tab');
 if(!button||!$('ux27Text')?.value.trim())return;
 if(!confirm('未保存の回診メモがあります。保存せず画面を移動しますか？')){
  event.preventDefault();event.stopImmediatePropagation();
 }
},true);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&recognizer)abortMic();
 // The core app locks on backgrounding; never restore a private view while locked.
 if(document.hidden){returnToDaily=false;clearDailyDraft();$('ux54Calendar')?.remove();}
});
window.addEventListener('pagehide',()=>{if(recognizer)abortMic();clearDailyDraft();$('ux54Calendar')?.remove()});
})();