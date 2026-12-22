/* UX54: round-date semantics only. Existing timestamps remain actual entry times. */
(function(){
'use strict';
const day=stamp=>{const d=new Date(stamp);return Number.isFinite(d.getTime())?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):''};
function valid(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [y,m,d]=value.split('-').map(Number);return y>=1900&&day(new Date(y,m-1,d))===value;}
const dateOf=n=>valid(n?.ux54RoundDate)?n.ux54RoundDate:day(n?.at);
const validEntry=d=>valid(d)&&d<=day(new Date());
const compare=(a,b)=>dateOf(b).localeCompare(dateOf(a))||Date.parse(b.at)-Date.parse(a.at);
const time=n=>{const stamp=new Date(n.at);return Number.isFinite(stamp.getTime())?stamp.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}):'--:--'};
const timeLabel=n=>dateOf(n)!==day(n.at)?'追記':time(n);
const fullLabel=n=>dateOf(n).replaceAll('-','/')+(dateOf(n)!==day(n.at)?'（入力 '+day(n.at).replaceAll('-','/')+' '+time(n)+'）':' '+time(n));
function recordedDays(patients){return new Set(patients.flatMap(p=>(Array.isArray(p.notes)?p.notes:[]).filter(n=>n?.type==='回診メモ'&&typeof n.text==='string'&&n.text.trim()&&Number.isFinite(Date.parse(n.at||''))).map(dateOf)).filter(valid));}
function calendar(daily,button,selected,patients,onChoose){
 if(!daily?.isConnected||!button?.isConnected||!valid(selected))return;
 daily.querySelector('#ux54Calendar')?.remove();
 const dlg=document.createElement('dialog');dlg.id='ux54Calendar';dlg.setAttribute('aria-label','表示日付を選択');
 dlg.innerHTML='<div class="ux54-cal-head"><button type="button" data-cal-prev aria-label="前月">‹</button><strong data-cal-month></strong><button type="button" data-cal-next aria-label="翌月">›</button></div><div class="ux54-cal-grid" data-cal-grid></div><div class="ux54-cal-legend"><i></i>回診メモの記録がある日</div><div class="ux54-cal-footer"><button type="button" data-cal-close class="btn secondary">閉じる</button></div>';
 daily.append(dlg);
 const days=recordedDays(patients);
 let cursor=new Date(+selected.slice(0,4),+selected.slice(5,7)-1,1);
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const refresh=()=>{
  const y=cursor.getFullYear(),m=cursor.getMonth(),grid=dlg.querySelector('[data-cal-grid]');
  dlg.querySelector('[data-cal-month]').textContent=y+'年'+(m+1)+'月';
  dlg.querySelector('[data-cal-next]').disabled=day(new Date(y,m+1,1))>day(new Date());
  dlg.querySelector('[data-cal-prev]').disabled=y===1900&&m===0;
  grid.replaceChildren();
  for(const label of ['日','月','火','水','木','金','土'])grid.append(make('span',label));
  for(let i=0;i<cursor.getDay();i++)grid.append(make('span'));
  for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
   const date=day(new Date(y,m,i)),has=days.has(date),b=make('button',String(i));b.type='button';
   b.className='ux54-cal-day'+(has?' has-notes':'')+(date===day(new Date())?' is-today':'');
   b.setAttribute('aria-pressed',String(date===selected));b.setAttribute('aria-label',date+(has?' 記録あり':' 記録なし'));b.disabled=!validEntry(date);
   const dot=make('i');dot.setAttribute('aria-hidden','true');b.append(dot);
   b.onclick=()=>{if(!validEntry(date)||!daily.isConnected)return;if(onChoose(date)&&dlg.open)dlg.close()};
   grid.append(b);
  }
 };
 dlg.querySelector('[data-cal-prev]').onclick=()=>{cursor.setMonth(cursor.getMonth()-1);refresh()};
 dlg.querySelector('[data-cal-next]').onclick=()=>{cursor.setMonth(cursor.getMonth()+1);refresh()};
 dlg.querySelector('[data-cal-close]').onclick=()=>dlg.close();
 dlg.addEventListener('close',()=>dlg.remove(),{once:true});
 dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});
 refresh();try{dlg.showModal()}catch(_){dlg.remove();return false}return true;
}
window.UX54Round=Object.freeze({day,valid,validEntry,dateOf,compare,timeLabel,fullLabel,recordedDays,calendar});
})();