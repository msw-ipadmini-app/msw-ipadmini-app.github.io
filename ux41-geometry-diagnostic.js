/* UX41 FIX11: anonymous relative geometry diagnosis for iPad Safari/PWA.
 * No patient/field values, textContent reads from patient UI, ID, name, storage,
 * network, clipboard, telemetry, screenshots, or modifications to patient form.
 * Only numeric box geometry and event labels are held in transient JS memory.
 */
(function(){
 'use strict';
 if(window.__MSW_UX41_GEO_DIAG__)return;
 window.__MSW_UX41_GEO_DIAG__=true;
 let currentCleanup=null;
 function attach(){
  const root=document.querySelector('#modal #tabbody.basic-fixed-body');
  const modal=document.getElementById('modal');
  const row=root?.querySelector('.basic-r3');
  const next=root?.querySelector('.basic-r2');
  const below=root?.querySelector('.basic-r5');
  const target=root?.querySelector('input[data-field="病名"]');
  const info=root?.querySelector('.basic-information');
  const status=modal?.querySelector('#patientSaveStatus');
  if(!modal||!root||!row||!next||!below||!target||!info||modal.dataset.ux41GeoReady==='yes')return;
  if(row.nextElementSibling!==next)return; // Only validated UX33 row order.
  if(currentCleanup)currentCleanup();
  modal.dataset.ux41GeoReady='yes';
  const box=document.createElement('div');box.className='ux41-geometry-controls';
  const button=document.createElement('button');button.type='button';
  button.className='ux41-geometry-start';button.textContent='位置診断を開始';
  button.setAttribute('aria-expanded','false');
  const panel=document.createElement('section');panel.className='ux41-geometry-panel';
  panel.hidden=true;panel.setAttribute('aria-label','入力位置診断・匿名数値のみ');
  const title=document.createElement('strong');title.textContent='UX41 相対位置診断（数値のみ）';
  const summary=document.createElement('p');summary.textContent='計測を開始してから病名を入力します。';
  const list=document.createElement('div');list.className='ux41-geometry-log';
  const note=document.createElement('p');note.className='ux41-geometry-note';note.textContent='画面全体の移動は行間最大値に含めません。入力文字や患者IDは取得・送信・保存しません。';
  panel.append(title,summary,list,note);box.append(button,panel);modal.appendChild(box);
  let enabled=false,base=null,maxGap=0,maxHeight=0,maxBelowGap=0,count=0,raf=0;
  const cleanups=[];
  function hear(el,event,fn,options){
   if(!el)return;
   el.addEventListener(event,fn,options);
   cleanups.push(()=>el.removeEventListener(event,fn,options));
  }
  function read(){
   const r=row.getBoundingClientRect(),n=next.getBoundingClientRect();
   const b=below.getBoundingClientRect(),f=target.getBoundingClientRect();
   return {rowH:r.height,rowY:r.top,nextY:n.top,nextGap:n.top-r.bottom,
    belowGap:b.top-n.bottom,fieldH:f.height,
    parentScroll:root.scrollTop,innerScroll:info.scrollTop,
    vh:window.visualViewport?.height||window.innerHeight,
    scale:window.visualViewport?.scale||1,overflow:getComputedStyle(root).overflowY};
  }
  const fmt=n=>Number.isFinite(n)?(Math.round(n*10)/10).toFixed(1):'?';
  function sample(label){
   if(!enabled||!modal.isConnected)return;
   const s=read();if(!base)base=s;
   const gap=s.nextGap-base.nextGap;
   const height=s.rowH-base.rowH;
   const lower=s.belowGap-base.belowGap;
   maxGap=Math.max(maxGap,Math.abs(gap));
   maxHeight=Math.max(maxHeight,Math.abs(height));
   maxBelowGap=Math.max(maxBelowGap,Math.abs(lower));
   count++;
   const delta=k=>fmt(s[k]-base[k]);
   summary.textContent='行間の最大変化 '+fmt(maxGap)+'px／行高の最大変化 '+fmt(maxHeight)+'px／下段間隔の最大変化 '+fmt(maxBelowGap)+'px';
   const entry=document.createElement('div');
   entry.textContent=count+' '+label+'｜行間Δ'+fmt(gap)+
     ' 行高Δ'+fmt(height)+' 下段間隔Δ'+fmt(lower)+
     ' 親scrollΔ'+delta('parentScroll')+
     ' 内部scrollΔ'+delta('innerScroll')+
     ' 画面高Δ'+delta('vh')+
     ' 病名欄高'+fmt(s.fieldH)+' 倍率'+fmt(s.scale)+' overflow '+s.overflow;
   list.prepend(entry);while(list.children.length>30)list.lastChild.remove();
  }
  function capture(label){
   if(!enabled)return;
   sample(label+' 直後');
   if(raf)cancelAnimationFrame(raf);
   raf=requestAnimationFrame(()=>sample(label+' 次描画'));
   setTimeout(()=>sample(label+' 180ms後'),180);
   if(label==='変換確定'||label==='通常入力')setTimeout(()=>sample(label+' 800ms後'),800);
  }
  function inputEvent(e){capture(e.isComposing?'変換中':'通常入力');}
  hear(target,'focus',()=>capture('病名フォーカス'));
  hear(target,'blur',()=>capture('病名から移動'));
  hear(target,'compositionstart',()=>capture('変換開始'));
  hear(target,'compositionend',()=>capture('変換確定'));
  hear(target,'input',inputEvent);
  hear(target,'change',()=>capture('変更確定'));
  hear(info,'scroll',()=>capture('内部スクロール'),{passive:true});
  hear(root,'scroll',()=>capture('親スクロール'),{passive:true});
  hear(window,'resize',()=>capture('画面resize'),{passive:true});
  hear(window.visualViewport,'resize',()=>capture('キーボード高さ変化'),{passive:true});
  hear(window.visualViewport,'scroll',()=>capture('キーボード位置変化'),{passive:true});
  const mo=status?new MutationObserver(()=>capture('保存表示が変化')):null;
  if(mo&&status)mo.observe(status,{childList:true,attributes:true,attributeFilter:['data-state']});
  button.addEventListener('click',()=>{
   if(!enabled){enabled=true;base=null;maxGap=0;maxHeight=0;maxBelowGap=0;count=0;list.replaceChildren();
    button.textContent='診断結果を表示';panel.hidden=true;button.setAttribute('aria-expanded','false');
    sample('計測開始');
   }else{panel.hidden=!panel.hidden;
    button.textContent=panel.hidden?'診断結果を表示':'診断結果を閉じる';
    button.setAttribute('aria-expanded',String(!panel.hidden));
   }
  });
  currentCleanup=()=>{mo?.disconnect();cleanups.forEach(fn=>fn());if(raf)cancelAnimationFrame(raf);box.remove();};
 }
 const original=window.renderBasicDashboard;
 if(typeof original==='function'){
  window.renderBasicDashboard=function(...args){
   const out=original.apply(this,args);
   try{requestAnimationFrame(attach)}catch(_){}
   return out;
  };
 }
 // The same script can run on a patient-free static fixture with no application globals.
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true});
 else attach();
})();