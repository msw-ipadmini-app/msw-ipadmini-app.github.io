/* UX35: read-only daily round / furigana reminder colors.
 * Never modify patients, prescriptions, PIN, photo storage, backups or snapshots.
 */
(function(){
'use strict';
if(window.__MSW_UX35_STATUS_COLORS__)return;
window.__MSW_UX35_STATUS_COLORS__=true;
const ROUND_KEY='ux30:confirmed:days:v1';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
let lastDay='',lastKey=null,roundChecking=false,roundConfirmed=false,roundKnown=false,checkGeneration=0;
const unlocked=()=>Boolean(typeof key!=='undefined'&&key&&typeof state!=='undefined'&&state&&!document.hidden);
function setColor(button,alert){
 if(!button)return;
 button.classList.toggle('ux35-needs-attention',Boolean(alert));
}
function kanaRefresh(){
 const button=document.getElementById('kana02OpenBatch');
 if(!button||!unlocked()||!window.MSWKana02||typeof activePatients!=='function')return;
 try{
  const pending=activePatients().filter(p=>!MSWKana02.isConfirmed(p)).length;
  button.textContent='フリガナ一括確認（未確認 '+pending+'人）';
  setColor(button,pending>0);
 }catch(_){setColor(button,true)}
}
function roundPaint(){
 const button=document.getElementById('ux30Open');
 if(!button||!unlocked())return;
 setColor(button,!roundKnown||!roundConfirmed);
 button.title=roundKnown?(roundConfirmed?'本日分は確定済み':'本日のラウンドが未確定です'):'本日の確定状況を確認中です';
}
async function roundRefresh(force=false){
 const button=document.getElementById('ux30Open');
 if(!button||!unlocked())return;
 const currentDay=today(), currentKey=key;
 if(!force&&roundKnown&&lastDay===currentDay&&lastKey===currentKey){roundPaint();return;}
 if(roundChecking)return;
 roundChecking=true;
 const generation=++checkGeneration;
 lastDay=currentDay;lastKey=currentKey;roundKnown=false;roundPaint();
 try{
  const blob=await idbGet(ROUND_KEY);
  const pack=blob?await decryptObj(blob,currentKey):null;
  if(generation!==checkGeneration||!unlocked()||key!==currentKey||today()!==currentDay)return;
  if(pack!==null&&(pack.version!==1||!Array.isArray(pack.items)))throw Error('snapshot format');
  roundConfirmed=Boolean(pack?.items?.some(item=>item&&item.day===currentDay&&Array.isArray(item.rows)&&typeof item.savedAt==='string'));
  roundKnown=true;
 }catch(_){
  roundKnown=false;roundConfirmed=false;
 }finally{
  roundChecking=false;
  roundPaint();
 }
}
function refresh(){
 if(!unlocked()){roundKnown=false;roundConfirmed=false;lastKey=null;return;}
 kanaRefresh();
 if(today()!==lastDay){roundKnown=false;roundConfirmed=false;}
 void roundRefresh();
}
const oldRender=window.renderPatients;
if(typeof oldRender==='function')window.renderPatients=function(...args){
 const value=oldRender.apply(this,args);
 try{refresh()}catch(_){}
 return value;
};
// Existing confirmation/save methods remain untouched. Observe only relevant text
// changes to refresh visual status after the original save has succeeded.
let scheduled=false;
const observer=new MutationObserver(mutations=>{
 let roundSaved=false,kanaDone=false,newButtons=false;
 for(const m of mutations){
  const target=m.target.nodeType===3?m.target.parentElement:m.target;
  if(target?.closest?.('#ux30Message')&&document.getElementById('ux30Message')?.textContent.includes('の確定一覧を保存しました'))roundSaved=true;
  if(target?.closest?.('#kana02Batch')&&document.getElementById('kana02Batch')?.textContent.includes('フリガナを確認・保存しました'))kanaDone=true;
  if([...m.addedNodes].some(n=>n.nodeType===1&&(n.id==='ux30Open'||n.id==='kana02OpenBatch'||n.querySelector?.('#ux30Open,#kana02OpenBatch'))))newButtons=true;
 }
 if(roundSaved){roundKnown=false;roundConfirmed=false;void roundRefresh(true);}
 if(!roundSaved&&(kanaDone||newButtons)&&!scheduled){
  scheduled=true;queueMicrotask(()=>{scheduled=false;try{refresh()}catch(_){}});
 }
});
observer.observe(document.body,{subtree:true,childList:true,characterData:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){roundKnown=false;refresh()}});
window.addEventListener('focus',()=>{if(!document.hidden){roundKnown=false;refresh()}});
window.setInterval(()=>{if(!unlocked())return;if(today()!==lastDay){roundKnown=false;roundConfirmed=false;refresh()}},30000);
try{refresh()}catch(_){}
})();