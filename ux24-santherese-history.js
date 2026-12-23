/* UX24: San Therese meeting list grouped by room, with daily autosaved notes and inline history edits.
 * Reuses existing p.notes and encrypted save(); never replaces patient records,
 * changes storage formats, touches drug/photo/PIN data, or affects other lists.
 */
(function(){
  'use strict';
  if(window.__MSW_UX24_SAN_THERESE_INSTALLED__)return;
  if(typeof window.drawPatientList!=='function'||typeof window.openPatient!=='function'||
     typeof window.activePatients!=='function'||typeof window.save!=='function')return;
  window.__MSW_UX24_SAN_THERESE_INSTALLED__=true;

  const NOTE_TYPE='サン・テレーズ検討会';
  const MAX_NOTE_LENGTH=600;
  const original=window.drawPatientList;
  const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  const dateOf=at=>{
    const d=new Date(at);
    return Number.isNaN(d.getTime())?'日時不明':
      d.toLocaleDateString('ja-JP',{year:'numeric',month:'numeric',day:'numeric'});
  };
  const notesOf=p=>(Array.isArray(p?.notes)?p.notes:[])
    .filter(n=>n&&n.type===NOTE_TYPE&&typeof n.text==='string')
    .sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
  const roomOf=p=>{
    const bed=normalizeBed(p?.data?.['ベッド番号']);
    if(!isMappedBed(bed))return'その他・未配置';
    for(const room of [...BED_LAYOUT,...ICU_LAYOUT]){
      const prefix=normalizeBed(room.room);
      if(bed===prefix||bed.startsWith(prefix+'-'))return room.room;
    }
    return'その他・未配置';
  };
  const roomRank=room=>{
    const rooms=[...BED_LAYOUT,...ICU_LAYOUT].map(r=>r.room);
    const idx=rooms.indexOf(room);
    return idx>=0?idx:rooms.length;
  };
  const admission=v=>{
    const s=String(v??'').trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s)?s.replace(/-/g,'/'):s||'—';
  };
  // Local calendar day; retain the original note.at and id on every edit.
  const dayKey=at=>{
    const d=new Date(at);
    return Number.isNaN(d.getTime())?'':d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  };
  const currentOf=(p,day)=>notesOf(p).find(n=>dayKey(n.at)===day);
  const pastOf=(p,day)=>{const current=currentOf(p,day);return notesOf(p).filter(n=>n!==current);};
  const noteHtml=(n,i)=>'<div class="ux24-note ux56-past" data-index="'+i+'"><div class="ux56-note-head"><time>'+clean(dateOf(n.at))+
    '</time><button type="button" class="btn secondary ux56-edit">編集</button></div><span class="ux56-note-text">'+clean(n.text).replace(/\n/g,'<br>')+'</span><div class="ux56-past-editor" hidden><textarea maxlength="'+MAX_NOTE_LENGTH+'" rows="2" aria-label="過去の検討会コメント"></textarea><div class="ux56-save-line"><span class="ux56-status" role="status"></span><button type="button" class="btn secondary ux56-done">閉じる</button></div></div></div>';
  // Update the unlocked in-memory note synchronously; persist immediately and
  // coalesce rapid subsequent input into the next existing encrypted save().
  let revision=0,savedRevision=0,pending=null,failed=false;
  const composing=new Map();
  function finishCompositions(){for(const [field,handle] of [...composing]){composing.delete(field);handle(true);}}
  function paint(){
    document.querySelectorAll('#patientList .ux56-status').forEach(el=>{
      const empty=el.dataset.empty==='1',blank=el.dataset.blank==='1';
      el.textContent=blank?'空欄は保存しません（元の記録を保持）':failed?'未保存・保存を再試行してください':revision>savedRevision?'保存中…':empty?'入力すると自動保存':'保存済み';
      el.dataset.state=blank||failed?'error':revision>savedRevision?'pending':'saved';
    });
    document.querySelectorAll('#patientList .ux56-retry').forEach(el=>{el.hidden=!failed});
  }
  function flush(){
    if(pending)return pending;
    if(revision===savedRevision)return Promise.resolve(true);
    if(!key||!state)return Promise.resolve(false);
    const task=(async()=>{
      while(savedRevision<revision){
        const target=revision;
        try{await save();savedRevision=target;failed=false;}
        catch(error){
          if(!failed&&document.visibilityState!=='hidden')alert('検討会コメントの自動保存に失敗しました。再試行するか、保存状態を確認してください。');
          failed=true;return false;
        }
      }
      return true;
    })();
    pending=task.finally(()=>{pending=null;paint();});
    paint();return pending;
  }
  function valid(p){return !!(key&&state&&!maintenanceAction&&!resetInProgress&&state.patients.includes(p)&&!p._new&&!p.dischargeDate&&p.sanThereseMeeting===true);}
  function updateNote(p,n,day,text){
    if(!valid(p)||!text.trim()||text.length>MAX_NOTE_LENGTH)return null;
    if(day){
      if(day!==dayKey(nowISO()))return null;
      n=currentOf(p,day);
    }
    if(n){
      if(!Array.isArray(p.notes)||!p.notes.includes(n)||n.type!==NOTE_TYPE)return null;
      if(n.text===text)return n;
      n.text=text;
    }else{
      if(!day)return null;
      n={id:uid(),type:NOTE_TYPE,at:nowISO(),text};
      p.notes=[...(Array.isArray(p.notes)?p.notes:[]),n];
    }
    revision++;void flush();return n;
  }
  // For lock/maintenance callers: never lose a queued follow-up write.
  window.UX56MeetingAutosave=Object.freeze({
    hasPending:()=>revision>savedRevision||composing.size>0||!!pending,
    finishCompositions,
    async flush(){
      finishCompositions();
      const ok=await flush();
      return ok&&revision===savedRevision&&composing.size===0;
    },
    clearSession(){revision=0;savedRevision=0;failed=false;composing.clear();pending=null;}
  });
  let sortMode='room';
  const dayCount=p=>{
    const n=typeof daysSince==='function'?daysSince(p?.data?.['入院日']):'';
    return n===''||!Number.isFinite(Number(n))?null:Number(n);
  };
  const switcher=()=>'<div class="ux34-sort" role="group" aria-label="表示順">'+
    '<button type="button" class="ux34-sort-btn" data-mode="room" aria-pressed="'+(sortMode==='room')+'">部屋</button>'+
    '<button type="button" class="ux34-sort-btn" data-mode="days" aria-pressed="'+(sortMode==='days')+'">入院日数</button></div>';

  function renderMeeting(){
    const root=document.getElementById('patientList');
    const tab=document.getElementById('showSanTherese');
    if(!root||tab?.getAttribute('aria-pressed')!=='true'||!state)return;
    const day=dayKey(nowISO());
    const q=(document.getElementById('q')?.value||'').trim().toLowerCase();
    const ward=document.getElementById('ward')?.value||'';
    const patients=activePatients()
      .filter(p=>p.sanThereseMeeting===true&&patientMatches(p,q)&&doctorSearchMatchesCurrent(p)&&
        (!ward||wardForBed(p.data?.['ベッド番号'])===ward))
      .sort((a,b)=>normalizeBed(a.data?.['ベッド番号'])
        .localeCompare(normalizeBed(b.data?.['ベッド番号']),'ja',{numeric:true}));
    if(!patients.length){
      root.innerHTML='<section class="santherese-list ux24-list"><h2>サン・テレーズ検討会 対象者一覧　0人</h2>'+switcher()+'<div class="empty">対象者はいません。患者の「基本」タブで検討会にチェックを入れてください。</div></section>';
      bindSwitcher(root);
      return;
    }
    const byRoom=new Map();
    if(sortMode==='days'){
      const ordered=[...patients].sort((a,b)=>{
        const da=dayCount(a),db=dayCount(b);
        if(da===null&&db!==null)return 1;
        if(db===null&&da!==null)return -1;
        const diff=(db??0)-(da??0);
        return diff||normalizeBed(a.data?.['ベッド番号']).localeCompare(normalizeBed(b.data?.['ベッド番号']),'ja',{numeric:true});
      });
      byRoom.set('日数順',ordered);
    }else{
      for(const p of patients){
        const room=roomOf(p);
        if(!byRoom.has(room))byRoom.set(room,[]);
        byRoom.get(room).push(p);
      }
    }
    const rows=[...byRoom.entries()].sort((a,b)=>roomRank(a[0])-roomRank(b[0]))
      .map(([room,members])=>{
        const title=sortMode==='days'?'入院日数が長い順':room==='その他・未配置'?room:room.startsWith('ICU')?room:room+'号室';
        const body=members.map(p=>{
          const d=p.data||{}, name=d['氏名']||'氏名未入力', pid=clean(p.id);
          const history=pastOf(p,day).map(noteHtml).join('');
          return '<tr class="ux24-patient-row"><td class="ux24-bed">'+clean(d['ベッド番号']||'未配置')+
            '</td><td class="ux24-name"><button type="button" class="ux24-open" data-id="'+pid+
            '">'+clean(name)+'</button></td><td class="ux24-date">'+clean(admission(d['入院日']))+
            '</td><td class="ux34-days">'+(dayCount(p)===null?'—':dayCount(p)+'日')+
            '</td><td class="ux24-doctor">'+clean(d['主治医']||'—')+
            '</td><td class="ux24-disease">'+clean(d['病名']||'—')+
            '</td><td class="ux24-remarks" data-id="'+pid+'"><div class="ux56-today"><div class="ux56-note-head"><time>'+clean(dateOf(nowISO()))+'　本日のコメント</time></div><div class="ux24-entry"><textarea class="ux56-current" maxlength="'+MAX_NOTE_LENGTH+
            '" rows="2" aria-label="'+clean(name)+'の検討会備考" placeholder="見送り理由などを入力"></textarea></div>'+
            '<div class="ux56-save-line"><span class="ux56-status" role="status"></span><button type="button" class="btn secondary ux56-retry" hidden>再試行</button></div></div>'+
            '<div class="ux24-history" aria-label="過去の検討履歴">'+history+'</div></td></tr>';
        }).join('');
        return '<tbody class="ux24-room"><tr class="ux24-room-heading"><th colspan="7">'+
          clean(title)+'　'+members.length+'名</th></tr>'+body+'</tbody>';
      }).join('');
    root.innerHTML='<section class="santherese-list ux24-list"><h2>サン・テレーズ検討会 対象者一覧 <span class="count">'+
      patients.length+'人</span></h2>'+switcher()+'<p class="notice">氏名をタップすると患者情報へ移動できます。コメントは日付単位で自動保存されます。</p>'+
      '<div class="ux24-scroll"><table class="ux24-table"><colgroup>'+
      '<col class="ux24-col-bed"><col class="ux24-col-name"><col class="ux24-col-date">'+
      '<col class="ux34-col-days"><col class="ux24-col-doctor"><col class="ux24-col-disease"><col class="ux24-col-remarks">'+
      '</colgroup><thead><tr><th>ベッド</th><th>氏名</th><th>入院日</th><th>入院日数</th><th>主治医</th><th>病名</th>'+
      '<th>備考（検討履歴）</th></tr></thead>'+rows+'</table></div></section>';
    bindSwitcher(root);
    root.querySelectorAll('.ux24-remarks').forEach(cell=>{
      const p=state.patients.find(p=>p.id===cell.dataset.id);
      if(!p)return;
      const today=cell.querySelector('.ux56-today'),field=today.querySelector('textarea');
      const status=today.querySelector('.ux56-status');
      bindEditor(field,status,p,currentOf(p,day),day);
      today.querySelector('.ux56-retry').onclick=()=>void flush();
      const history=pastOf(p,day);
      cell.querySelectorAll('.ux56-past').forEach(box=>{
        const n=history[Number(box.dataset.index)];if(!n)return;
        const edit=box.querySelector('.ux56-edit'),editor=box.querySelector('.ux56-past-editor'),view=box.querySelector('.ux56-note-text');
        const input=editor.querySelector('textarea'),status=editor.querySelector('.ux56-status');
        bindEditor(input,status,p,n,null,()=>{view.textContent=n.text;});
        edit.onclick=()=>{if(!valid(p))return;input.value=n.text;status.dataset.blank='0';view.hidden=true;editor.hidden=false;edit.hidden=true;paint();input.focus();};
        editor.querySelector('.ux56-done').onclick=async()=>{
          if(composing.has(input))finishCompositions();
          if(!await flush())return;
          input.value=n.text;status.dataset.blank='0';view.textContent=n.text;view.hidden=false;editor.hidden=true;edit.hidden=false;
        };
      });
    });
    paint();
    root.querySelectorAll('.ux24-open').forEach(button=>{
      button.addEventListener('click',()=>{
        const patient=state?.patients?.find(p=>p.id===button.dataset.id&&!p.dischargeDate);
        if(patient)openPatient(patient);
      });
    });
  }

  function bindSwitcher(root){
    root.querySelectorAll('.ux34-sort-btn').forEach(button=>button.addEventListener('click',()=>{
      if(sortMode===button.dataset.mode)return;
      finishCompositions();
      sortMode=button.dataset.mode;renderMeeting();
    }));
  }
  function bindEditor(field,status,p,n,day,onSaved){
    field.value=n?.text||'';
    status.dataset.empty=n?'0':'1';
    function handle(force=false){
      if((!field.isConnected&&force!==true)||composing.has(field))return;
      const text=field.value;
      if(!text.trim()){status.dataset.blank=n?'1':'0';paint();return;}
      const rolled=!!day&&day!==dayKey(nowISO());
      const updated=updateNote(p,n,rolled?(n?null:dayKey(nowISO())):day,text);
      if(!updated){status.textContent='保存できません。患者の状態を確認してください。';return;}
      n=updated;status.dataset.empty='0';status.dataset.blank='0';onSaved?.();paint();
      if(rolled&&force!==true){alert(n&&dayKey(n.at)===day?'日付が変わったため、編集内容は元の記録日に保存しました。本日の欄を更新します。':'日付が変わったため、本日の欄を更新します。');renderMeeting();}
    }
    field.addEventListener('compositionstart',()=>{composing.set(field,handle);status.textContent='変換中…';});
    field.addEventListener('compositionend',()=>{composing.delete(field);handle();});
    field.addEventListener('input',e=>{if(!e.isComposing)handle();});
    field.addEventListener('change',handle);
    field.addEventListener('blur',()=>{
      if(composing.has(field)){composing.delete(field);handle(true);}
      if(!field.value.trim()&&n){field.value=n.text;status.dataset.blank='0';paint();}
      if(revision>savedRevision)void flush();
    });
  }

  window.drawPatientList=function(...args){
    // Preserve visible composition text if a redraw interrupts Japanese input.
    finishCompositions();
    const result=original.apply(this,args);
    if(typeof sanThereseOnly!=='undefined'&&sanThereseOnly)renderMeeting();
    return result;
  };
  window.UX24MeetingReadOnly=Object.freeze({noteType:NOTE_TYPE,roomOf,notesOf,dateOf});
})();
