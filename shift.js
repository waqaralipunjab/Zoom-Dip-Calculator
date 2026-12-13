/* =========================================================
   SHIFT CLOSING READINGS module
   - Business header, Date & Day, Sales Shift + Salesman
   - 4 Tank dips (mm) -> Ltrs auto from calibration chart
   - Meter readings (Diesel Ultra 1-2, Super Plus 3-6, HOBC 7-8)
   - Numeric keyboard, auto-select on focus, Enter = next field
   - Save report, Share as image, Clear All Data, Reports tab
   ========================================================= */

const SHIFT_STAFF_KEY='fuelShiftStaff';
const SHIFT_STAFF_DEFAULT={
  '1':['Nadeem','Imran','Jamat','Saqib'],
  '2':['Faiz','Noman','Irfan','Saqib']
};
function getShiftStaff(){
  try{
    const s=JSON.parse(localStorage.getItem(SHIFT_STAFF_KEY)||'null');
    if(s && Array.isArray(s['1']) && Array.isArray(s['2'])) return s;
  }catch(e){}
  return JSON.parse(JSON.stringify(SHIFT_STAFF_DEFAULT));
}
function getAllStaff(){
  const st=getShiftStaff(), out=[];
  st['1'].concat(st['2']).forEach(function(n){
    if(n && out.map(function(x){return x.toLowerCase();}).indexOf(n.toLowerCase())<0) out.push(n);
  });
  return out;
}

// chart: 't25' => tank25 calibration chart, 't50' => tank50 calibration chart
const SHIFT_TANKS=[
  {id:'hsdReg', name:'HSD-REGULAR', cap:'25-KL', chart:'t25', color:'green'},
  {id:'ms',     name:'MS Tank Dip', cap:'50-KL', chart:'t50', color:'blue'},
  {id:'hobc',   name:'HOBC Tank Dip', cap:'25-KL', chart:'t25', color:'yellow'},
  {id:'hsdSto', name:'HSD-STORAGE', cap:'50-KL', chart:'t50', color:'green'}
];

const SHIFT_METERS=[
  {id:'du',   name:'HSD',          units:[1,2],     color:'green'},
  {id:'sp',   name:'SUPER PLUS',   units:[3,4,5,6], color:'blue'},
  {id:'hobcM',name:'HOBC',         units:[7,8],     color:'yellow'}
];

const SHIFT_COLORS={
  green: {bg:'#3a9d3a', text:'#ffffff', soft:'#e7f5e7'},
  blue:  {bg:'#3b7dd8', text:'#ffffff', soft:'#e6effb'},
  yellow:{bg:'#f2d32b', text:'#1a1a1a', soft:'#fdf8dc'}
};

const SHIFT_HISTORY_KEY='fuelShiftClosingHistory';
const SHIFT_DRAFT_KEY='fuelShiftClosingDraft';
const SHIFT_HISTORY_LIMIT=1000;
const SHIFT_DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

let editingShiftIndex=-1;

/* ---------- helpers ---------- */
function shiftChartData(chartId){
  return chartId==='t50' ? (typeof tank50!=='undefined'?tank50:[]) : (typeof tank25!=='undefined'?tank25:[]);
}
function shiftTodayIso(){
  const d=new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function shiftDayName(iso){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');
  if(!m) return '';
  return SHIFT_DAYS[new Date(+m[1],+m[2]-1,+m[3]).getDay()];
}
function shiftDateDisplay(iso){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');
  if(!m) return iso||'';
  try{ return formatDateDMY(new Date(+m[1],+m[2]-1,+m[3])); }catch(e){ return m[3]+'-'+m[2]+'-'+m[1]; }
}
function shiftFmtL(v){
  if(v===null || v===undefined || isNaN(v)) return '';
  return Number(v).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
}
function shiftEsc(t){ return (typeof escapeHtml==='function')?escapeHtml(String(t==null?'':t)):String(t==null?'':t); }

/* ---------- build form ---------- */
function buildShiftForm(){
  const tg=document.getElementById('sc_tankGrid');
  if(tg && !tg.dataset.built){
    // Table jaisi layout: har tank ki ek line — Tank | Dips mm | Ltrs
    tg.innerHTML='<div class="shift-card shift-dtable-card">'+
      '<div class="shift-card-head shift-dtable-title">TANK DIPS</div>'+
      '<div class="shift-dtable">'+
        '<div class="shift-dh">Tank</div><div class="shift-dh">Dips mm</div><div class="shift-dh">Ltrs</div>'+
        SHIFT_TANKS.map(function(t){
          return '<div class="shift-dname shift-c-'+t.color+'"><span><span class="nw">'+shiftEsc(t.name)+'</span><wbr><span class="nw">_'+t.cap+'</span></span></div>'+
            '<div class="shift-dcell"><input id="sc_dip_'+t.id+'" class="shift-num shift-dnum" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="mm" aria-label="'+shiftEsc(t.name)+' dip" data-kind="dip" data-tank="'+t.id+'"></div>'+
            '<div class="shift-dltr"><strong id="sc_ltr_'+t.id+'" class="shift-ltr">—</strong></div>';
        }).join('')+
        '<div class="shift-dtotal-label">TOTAL STOCK</div>'+
        '<div class="shift-dtotal"><strong id="sc_totalStock">0.0 L</strong></div>'+
      '</div></div>';
    tg.dataset.built='1';
  }
  const mg=document.getElementById('sc_meterGroups');
  if(mg && !mg.dataset.built){
    mg.innerHTML=SHIFT_METERS.map(function(g){
      const cols='grid-template-columns:var(--mlab,78px) repeat('+g.units.length+',minmax(0,1fr));';
      return '<div class="shift-card shift-meter shift-c-'+g.color+'">'+
        '<div class="shift-card-head">'+shiftEsc(g.name)+'_Meter Readings</div>'+
        '<div class="shift-mtable shift-mt-'+g.units.length+'" style="'+cols+'">'+
          '<div class="shift-mlabel">Unit No#</div>'+
          g.units.map(function(u){ return '<div class="shift-munit">'+u+'</div>'; }).join('')+
          '<div class="shift-mlabel">Reading</div>'+
          g.units.map(function(u){
            return '<div class="shift-mcell"><input id="sc_mtr_'+u+'" class="shift-num shift-mnum" inputmode="numeric" enterkeyhint="next" autocomplete="off" aria-label="Unit '+u+' reading" data-kind="meter"></div>';
          }).join('')+
        '</div></div>';
    }).join('');
    mg.dataset.built='1';
  }
  wireShiftInputs();
}

/* Numeric-only keyboard behaviour: select-all on focus, Enter/↓ = next, ↑ = previous */
function shiftInputsOrdered(){
  return Array.prototype.slice.call(document.querySelectorAll('#panelShift .shift-num'));
}
function wireShiftInputs(){
  shiftInputsOrdered().forEach(function(inp){
    if(inp.dataset.wired) return;
    inp.dataset.wired='1';
    inp.addEventListener('focus',function(){
      const v0=inp.value;
      try{ inp.select(); }catch(e){}
      // mobile browsers ke liye dobara — sirf tab jab user ne abhi type na kiya ho
      setTimeout(function(){ if(document.activeElement===inp && inp.value===v0){ try{ inp.select(); }catch(e){} } },0);
    });
    inp.addEventListener('input',function(){
      const isDip=inp.dataset.kind==='dip';
      let v=inp.value.replace(isDip?/[^0-9.]/g:/[^0-9]/g,'');
      if(isDip){ const p=v.split('.'); if(p.length>2) v=p[0]+'.'+p.slice(1).join(''); }
      if(v!==inp.value) inp.value=v;
      calcShift();
      saveShiftDraft();
    });
    inp.addEventListener('keydown',function(e){
      const list=shiftInputsOrdered();
      const i=list.indexOf(inp);
      if(e.key==='Enter' || e.key==='ArrowDown'){
        e.preventDefault();
        const nx=list[i+1];
        if(nx) nx.focus(); else inp.blur();
      }else if(e.key==='ArrowUp'){
        e.preventDefault();
        const pv=list[i-1];
        if(pv) pv.focus();
      }
    });
  });
}

/* ---------- business header / date / shift ---------- */
function applyShiftHeader(){
  const site=(typeof getSiteHeaderText==='function')?getSiteHeaderText():{name:'',address:''};
  const n=document.getElementById('sc_bizName');
  const a=document.getElementById('sc_bizAddress');
  if(n) n.textContent=site.name||'Fuel Station';
  if(a){ a.textContent=site.address||''; a.style.display=site.address?'block':'none'; }
}
function onShiftDateChange(){
  const iso=document.getElementById('sc_date').value;
  document.getElementById('sc_day').textContent=shiftDayName(iso)||'—';
  saveShiftDraft();
}
/* Staff chips: shift select karte hi us shift ka saara staff tick ho jata hai.
   Doosri shift ka staff bhi neeche dikhta hai — zaroorat ho to tick karein. */
function getCheckedStaff(){
  return Array.prototype.slice.call(document.querySelectorAll('#sc_staffBox input[type=checkbox]:checked'))
    .map(function(i){ return i.value; });
}
function renderStaffChips(shift,checked){
  const box=document.getElementById('sc_staffBox');
  if(!box) return;
  const staff=getShiftStaff();
  const mine=(staff[shift]||[]).filter(Boolean);
  const lower=mine.map(function(n){return n.toLowerCase();});
  let others=getAllStaff().filter(function(n){ return lower.indexOf(n.toLowerCase())<0; });
  // purani report ka koi naam jo ab list mein nahi
  (checked||[]).forEach(function(n){
    if(n && mine.indexOf(n)<0 && others.indexOf(n)<0) others.push(n);
  });
  const chk=(checked||[]).map(function(n){return n.toLowerCase();});
  function chip(n){
    const on=chk.indexOf(n.toLowerCase())>=0;
    return '<label class="staff-chip'+(on?' is-on':'')+'"><input type="checkbox" value="'+shiftEsc(n)+'"'+(on?' checked':'')+
      ' onchange="this.parentNode.classList.toggle(\'is-on\',this.checked);onStaffChipChange()"><span>'+shiftEsc(n)+'</span></label>';
  }
  box.innerHTML=
    '<div class="staff-chip-group"><div class="staff-chip-title">Shift '+shift+' Staff</div><div class="staff-chip-wrap">'+(mine.map(chip).join('')||'<span class="staff-chip-empty">Koi staff nahi</span>')+'</div></div>'+
    (others.length?'<div class="staff-chip-group"><div class="staff-chip-title">Other Staff</div><div class="staff-chip-wrap">'+others.map(chip).join('')+'</div></div>':'');
  updateStaffCount();
}
function updateStaffCount(){
  const el=document.getElementById('sc_staffCount');
  if(el){ const n=getCheckedStaff().length; el.textContent=n?('('+n+' selected)'):''; }
}
function onStaffChipChange(){ updateStaffCount(); saveShiftDraft(); }
function selectAllShiftStaff(on){
  document.querySelectorAll('#sc_staffBox input[type=checkbox]').forEach(function(i){
    i.checked=on; i.parentNode.classList.toggle('is-on',on);
  });
  onStaffChipChange();
}
// backward-compatible name used elsewhere
function fillSalesmen(shift,selected){
  const list=Array.isArray(selected)?selected:(selected?[selected]:(getShiftStaff()[shift]||[]));
  renderStaffChips(shift,list);
}

/* ---------- Shift Staff editor (rename / add / remove) ---------- */
let staffDraft=null;
function openShiftStaff(){
  staffDraft=getShiftStaff();
  renderShiftStaffEditor();
  document.getElementById('shiftStaffMsg').textContent='';
  document.getElementById('shiftStaffModal').style.display='flex';
}
function closeShiftStaff(evt){
  if(evt && evt.target && evt.target.id!=='shiftStaffModal') return;
  document.getElementById('shiftStaffModal').style.display='none';
  staffDraft=null;
}
function renderShiftStaffEditor(){
  ['1','2'].forEach(function(sh){
    const box=document.getElementById('staffList'+sh);
    if(!box) return;
    box.innerHTML=staffDraft[sh].map(function(n,i){
      return '<div class="staff-row">'+
        '<input class="settings-input" type="text" maxlength="40" value="'+shiftEsc(n)+'" oninput="staffDraft[\''+sh+'\']['+i+']=this.value">'+
        '<button type="button" class="history-delete" onclick="removeStaff(\''+sh+'\','+i+')" aria-label="Remove">✕</button>'+
      '</div>';
    }).join('') || '<div class="history-empty">Koi staff nahi.</div>';
  });
}
function addStaff(sh){
  const inp=document.getElementById('staffNew'+sh);
  const v=(inp.value||'').trim();
  if(!v) return;
  staffDraft[sh].push(v);
  inp.value='';
  renderShiftStaffEditor();
  inp.focus();
}
function removeStaff(sh,i){
  staffDraft[sh].splice(i,1);
  renderShiftStaffEditor();
}
function saveShiftStaff(){
  const clean={};
  ['1','2'].forEach(function(sh){
    const seen=[];
    clean[sh]=staffDraft[sh].map(function(n){return String(n||'').trim();}).filter(function(n){
      if(!n || seen.indexOf(n.toLowerCase())>=0) return false;
      seen.push(n.toLowerCase()); return true;
    });
  });
  if(!clean['1'].length && !clean['2'].length){
    document.getElementById('shiftStaffMsg').textContent='Kam az kam ek staff name zaroori hai.';
    return;
  }
  try{ localStorage.setItem(SHIFT_STAFF_KEY,JSON.stringify(clean)); }catch(e){}
  renderStaffChips(document.getElementById('sc_shift').value,getCheckedStaff());
  saveShiftDraft();
  closeShiftStaff();
  alert('Staff names save ho gaye.');
}
function resetShiftStaff(){
  if(!confirm('Staff names default par wapis kar dein?')) return;
  staffDraft=JSON.parse(JSON.stringify(SHIFT_STAFF_DEFAULT));
  renderShiftStaffEditor();
}

function onShiftChange(){
  const shift=document.getElementById('sc_shift').value;
  // naya shift => us shift ka saara staff auto-select
  renderStaffChips(shift,(getShiftStaff()[shift]||[]).slice());
  saveShiftDraft();
}

/* ---------- calculation ---------- */
function calcShift(){
  let total=0, any=false;
  SHIFT_TANKS.forEach(function(t){
    const inp=document.getElementById('sc_dip_'+t.id);
    const out=document.getElementById('sc_ltr_'+t.id);
    if(!inp||!out) return;
    const raw=inp.value.trim();
    out.classList.remove('is-error');
    if(raw===''){ out.textContent='—'; return; }
    const mm=parseFloat(raw);
    const v=isNaN(mm)?null:interp(shiftChartData(t.chart),mm);
    if(v===null){ out.textContent='Out of chart'; out.classList.add('is-error'); return; }
    out.textContent=shiftFmtL(v)+' L';
    total+=v; any=true;
  });
  const tEl=document.getElementById('sc_totalStock');
  if(tEl) tEl.textContent=any?shiftFmtL(total)+' L':'0.0 L';
}

/* ---------- gather / fill ---------- */
function gatherShiftData(){
  const iso=document.getElementById('sc_date').value||shiftTodayIso();
  const tanks=SHIFT_TANKS.map(function(t){
    const raw=document.getElementById('sc_dip_'+t.id).value.trim();
    const mm=raw===''?null:parseFloat(raw);
    const v=(mm===null||isNaN(mm))?null:interp(shiftChartData(t.chart),mm);
    return {id:t.id, name:t.name+'_'+t.cap, dip:raw, ltrs:(v===null?'':Math.round(v*10)/10)};
  });
  const meters={};
  SHIFT_METERS.forEach(function(g){ g.units.forEach(function(u){
    meters[u]=document.getElementById('sc_mtr_'+u).value.trim();
  }); });
  let total=0; tanks.forEach(function(t){ if(t.ltrs!=='') total+=Number(t.ltrs); });
  return {
    dateIso:iso,
    date:shiftDateDisplay(iso),
    day:shiftDayName(iso),
    shift:document.getElementById('sc_shift').value,
    staff:getCheckedStaff(),
    salesman:getCheckedStaff().join(', '),
    tanks:tanks,
    meters:meters,
    totalStock:Math.round(total*10)/10
  };
}
function fillShiftForm(d){
  buildShiftForm();
  document.getElementById('sc_date').value=d.dateIso||shiftTodayIso();
  document.getElementById('sc_day').textContent=shiftDayName(document.getElementById('sc_date').value)||'—';
  document.getElementById('sc_shift').value=d.shift||'1';
  const sh=document.getElementById('sc_shift').value;
  let st=Array.isArray(d.staff)?d.staff:(d.salesman?String(d.salesman).split(/\s*,\s*/).filter(Boolean):null);
  if(!st) st=(getShiftStaff()[sh]||[]).slice();
  renderStaffChips(sh,st);
  SHIFT_TANKS.forEach(function(t){
    const found=(d.tanks||[]).filter(function(x){ return x.id===t.id; })[0];
    document.getElementById('sc_dip_'+t.id).value=found?(found.dip||''):'';
  });
  SHIFT_METERS.forEach(function(g){ g.units.forEach(function(u){
    document.getElementById('sc_mtr_'+u).value=(d.meters&&d.meters[u])||'';
  }); });
  calcShift();
}

/* ---------- draft (unsaved form survives app restart) ---------- */
function saveShiftDraft(){
  try{
    const d=gatherShiftData();
    d.editingIndex=editingShiftIndex;
    localStorage.setItem(SHIFT_DRAFT_KEY,JSON.stringify(d));
  }catch(e){}
}
function loadShiftDraft(){
  try{ return JSON.parse(localStorage.getItem(SHIFT_DRAFT_KEY)||'null'); }catch(e){ return null; }
}

/* ---------- history ---------- */
function loadShiftHistory(){
  try{ const l=JSON.parse(localStorage.getItem(SHIFT_HISTORY_KEY)||'[]'); return Array.isArray(l)?l:[]; }catch(e){ return []; }
}
function persistShiftHistory(list){
  try{ localStorage.setItem(SHIFT_HISTORY_KEY,JSON.stringify(list.slice(0,SHIFT_HISTORY_LIMIT))); }catch(e){ alert('Report save nahi ho saki (storage full?).'); }
}
function updateShiftEditNote(){
  const el=document.getElementById('sc_editNote');
  if(!el) return;
  if(editingShiftIndex>=0){
    el.style.display='block';
    el.innerHTML='✏️ Saved report edit ho rahi hai — <b>Save Report</b> dabane par wohi report update hogi. <button type="button" class="range-clear-btn" onclick="cancelShiftEdit()">Cancel edit</button>';
  }else{
    el.style.display='none';
    el.innerHTML='';
  }
}
function cancelShiftEdit(){
  editingShiftIndex=-1;
  updateShiftEditNote();
  saveShiftDraft();
}

function saveShiftReport(){
  calcShift();
  const d=gatherShiftData();
  if(!d.staff.length){ alert('Kam az kam ek staff member select karein.'); return; }
  const hasData=d.tanks.some(function(t){ return t.dip!==''; }) || Object.keys(d.meters).some(function(k){ return d.meters[k]!==''; });
  if(!hasData){ alert('Koi dip ya meter reading enter nahi ki gayi.'); return; }
  const bad=d.tanks.filter(function(t){ return t.dip!=='' && t.ltrs===''; });
  if(bad.length && !confirm(bad.map(function(t){return t.name;}).join(', ')+' ki dip chart se bahar hai.\nPhir bhi save karein?')) return;

  const list=loadShiftHistory();
  const now=new Date();
  if(editingShiftIndex>=0 && list[editingShiftIndex]){
    d.ts=list[editingShiftIndex].ts;
    d.savedAt=list[editingShiftIndex].savedAt;
    d.editedAt=(typeof formatDateTimeDMY==='function')?formatDateTimeDMY(now):now.toLocaleString();
    list[editingShiftIndex]=d;
    persistShiftHistory(list);
    editingShiftIndex=-1;
    updateShiftEditNote();
    saveShiftDraft();
    alert('Shift Closing report update ho gayi.');
  }else{
    d.ts=now.getTime();
    d.savedAt=(typeof formatDateTimeDMY==='function')?formatDateTimeDMY(now):now.toLocaleString();
    list.unshift(d);
    persistShiftHistory(list);
    alert('Shift Closing report save ho gayi.');
  }
  renderShiftHistory();
}

function clearShiftForm(){
  if(!confirm('Form ka saara data (dips, meter readings, salesman) clear kar dein?')) return;
  editingShiftIndex=-1;
  fillShiftForm({dateIso:shiftTodayIso(), shift:document.getElementById('sc_shift').value||'1'});
  updateShiftEditNote();
  try{ localStorage.removeItem(SHIFT_DRAFT_KEY); }catch(e){}
  const first=shiftInputsOrdered()[0];
  if(first) first.focus();
}

function getFilteredShiftList(){
  const range=getRangeValues('sc_rangeFrom','sc_rangeTo');
  const filtered=loadShiftHistory().map(function(e,i){ return {e:e,idx:i}; })
    .filter(function(o){ return isoInRange(o.e.dateIso||'',range); });
  return {list:filtered,range:range};
}
function renderShiftHistory(){
  const box=document.getElementById('shiftHistoryList');
  if(!box) return;
  const {list,range}=getFilteredShiftList();
  const note=document.getElementById('sc_rangeNote');
  if(note) note.textContent=(range.from||range.to)?('Showing '+list.length+' report(s) — '+rangeLabel(range)):'';
  if(!list.length){
    box.innerHTML='<div class="history-empty">No shift closing reports saved yet.</div>';
    return;
  }
  box.innerHTML=list.map(function(o){
    const e=o.e, i=o.idx;
    return '<div class="history-row history-row-clickable shift-hrow" onclick="showShiftImage('+i+')" title="Tap to view as image">'+
      '<span class="history-tank">Shift '+shiftEsc(e.shift)+'</span>'+
      '<span class="history-dip">'+shiftEsc(e.salesman||'-')+'</span>'+
      '<span class="history-vol">'+shiftFmtL(e.totalStock||0)+' L</span>'+
      '<span class="history-time">'+shiftEsc((e.day?e.day.slice(0,3)+', ':'')+(e.date||''))+'</span>'+
      '<button type="button" class="history-edit" onclick="event.stopPropagation();editShiftReport('+i+')" aria-label="Edit this report">✏️</button>'+
      '<button type="button" class="history-delete" onclick="event.stopPropagation();deleteShiftReport('+i+')" aria-label="Delete this report">✕</button>'+
      (e.editedAt?'<span class="history-edited">✏️ Edited — '+shiftEsc(e.editedAt)+'</span>':'')+
    '</div>';
  }).join('');
}
function deleteShiftReport(index){
  const list=loadShiftHistory();
  if(!list[index]) return;
  if(!confirm('Ye Shift Closing report delete kar dein?')) return;
  list.splice(index,1);
  persistShiftHistory(list);
  if(editingShiftIndex===index){ editingShiftIndex=-1; updateShiftEditNote(); }
  else if(editingShiftIndex>index){ editingShiftIndex--; }
  renderShiftHistory();
}
function clearShiftHistory(){
  if(!loadShiftHistory().length) return;
  if(!confirm('Saari saved Shift Closing reports delete kar dein? Ye wapis nahi aayengi.')) return;
  persistShiftHistory([]);
  editingShiftIndex=-1; updateShiftEditNote();
  renderShiftHistory();
}
function editShiftReport(index){
  const e=loadShiftHistory()[index];
  if(!e) return;
  editingShiftIndex=index;
  showPanel('navShift');
  fillShiftForm(e);
  updateShiftEditNote();
  saveShiftDraft();
}

/* ---------- Excel export ---------- */
function exportShiftExcel(){
  const {list,range}=getFilteredShiftList();
  if(!list.length){ alert('Is date range mein koi report nahi.'); return; }
  if(!window.XLSX){ alert('Excel library load nahi hui.'); return; }
  const site=getSiteHeaderText();
  const units=[]; SHIFT_METERS.forEach(function(g){ g.units.forEach(function(u){ units.push({u:u,g:g.name}); }); });
  const rows=[['Site Name',site.name]];
  if(site.address) rows.push(['Address',site.address]);
  rows.push(['Report','Shift Closing Readings'],['Date Range',rangeLabel(range)],[]);
  const head=['Date','Day','Shift','Salesman'];
  SHIFT_TANKS.forEach(function(t){ head.push(t.name+' '+t.cap+' Dip','Ltrs'); });
  head.push('Total Stock');
  units.forEach(function(x){ head.push(x.g+' U'+x.u); });
  rows.push(head);
  list.forEach(function(o){
    const e=o.e, r=[e.date,e.day,'Shift '+e.shift,e.salesman];
    SHIFT_TANKS.forEach(function(t){
      const f=(e.tanks||[]).filter(function(x){return x.id===t.id;})[0]||{};
      r.push(f.dip===''||f.dip==null?'':Number(f.dip), f.ltrs===''||f.ltrs==null?'':Number(f.ltrs));
    });
    r.push(Number(e.totalStock||0));
    units.forEach(function(x){ const v=e.meters&&e.meters[x.u]; r.push(v?Number(v):''); });
    rows.push(r);
  });
  const ws=XLSX.utils.aoa_to_sheet(rows);
  ws['!cols']=head.map(function(){ return {wch:14}; });
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Shift Closing');
  const stamp=formatDateDMY(new Date()).replace(/-/g,'');
  const out=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  shareOrDownloadBlob(new Blob([out],{type:'application/octet-stream'}),'shift-closing-'+stamp+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

/* ---------- Image (canvas) — mirrors the paper sheet ---------- */
function buildShiftCanvas(d){
  const W=720, PAD=28, scale=2;
  const site=getSiteHeaderText();
  const F='Arial, Helvetica, sans-serif';
  const rowH=34, headH=36;

  // height estimate
  let H=PAD+30+(site.address?22:0)+40+20;     // names + title
  H+=3*rowH+20;                                 // date/day + shift + staff
  H+=headH+rowH+SHIFT_TANKS.length*rowH+rowH+24; // tanks table + total
  SHIFT_METERS.forEach(function(g){ H+=headH+rowH*2+14; });
  H+=60+(d.editedAt?18:0);

  const c=document.createElement('canvas');
  c.width=W*scale; c.height=H*scale;
  const x=c.getContext('2d');
  x.scale(scale,scale);
  x.fillStyle='#fff'; x.fillRect(0,0,W,H);
  x.textBaseline='middle';

  function txt(s,px,py,font,color,align){
    x.font=font; x.fillStyle=color||'#1a1a1a'; x.textAlign=align||'left'; x.fillText(String(s),px,py);
  }
  function cell(cx,cy,cw,ch,fill,text,font,color,align){
    if(fill){ x.fillStyle=fill; x.fillRect(cx,cy,cw,ch); }
    x.strokeStyle='#1a1a1a'; x.lineWidth=1.2; x.strokeRect(cx+.5,cy+.5,cw,ch);
    if(text!==undefined && text!==null){
      const al=align||'center';
      const tx= al==='center'?cx+cw/2:(al==='right'?cx+cw-10:cx+10);
      txt(text,tx,cy+ch/2+1,font||('600 15px '+F),color,al);
    }
  }

  let y=PAD+12;
  txt((site.name||'').toUpperCase(),W/2,y,'900 26px '+F,'#1a1a1a','center');
  y+=26;
  if(site.address){ txt(site.address,W/2,y,'400 13px '+F,'#555','center'); y+=22; }
  txt('SHIFT CLOSING READINGS',W/2,y+8,'800 19px '+F,'#1a1a1a','center');
  const tw=x.measureText('SHIFT CLOSING READINGS').width;
  x.fillStyle='#1a1a1a'; x.fillRect(W/2-tw/2,y+20,tw,2);
  y+=40;

  // Date / Day / Shift / Salesman
  const half=(W-PAD*2)/2, lw=95;
  cell(PAD,y,lw,rowH,'#f1f5f9','DATE','700 14px '+F);
  cell(PAD+lw,y,half-lw,rowH,null,d.date||'-','700 15px '+F);
  cell(PAD+half,y,lw,rowH,'#f1f5f9','DAY','700 14px '+F);
  cell(PAD+half+lw,y,half-lw,rowH,null,d.day||'-','700 15px '+F);
  y+=rowH;
  cell(PAD,y,lw,rowH,'#f1f5f9','SHIFT','700 14px '+F);
  cell(PAD+lw,y,W-PAD*2-lw,rowH,null,'Shift '+(d.shift||'-'),'800 15px '+F);
  y+=rowH;
  cell(PAD,y,lw,rowH,'#f1f5f9','STAFF','700 14px '+F);
  (function(){
    const names=(Array.isArray(d.staff)&&d.staff.length)?d.staff.join(', '):(d.salesman||'-');
    const maxW=W-PAD*2-lw-20; let fs=15;
    x.font='700 '+fs+'px '+F;
    while(x.measureText(names).width>maxW && fs>10){ fs--; x.font='700 '+fs+'px '+F; }
    cell(PAD+lw,y,W-PAD*2-lw,rowH,null,names,'700 '+fs+'px '+F);
  })();
  y+=rowH+20;

  // Tank dips table
  const tw0=W-PAD*2, c1=tw0*0.46, c2=tw0*0.24, c3=tw0-c1-c2;
  cell(PAD,y,tw0,headH,'#334155','TANK DIPS','800 16px '+F,'#fff');
  y+=headH;
  cell(PAD,y,c1,rowH,'#f1f5f9','Tank','700 14px '+F);
  cell(PAD+c1,y,c2,rowH,'#f1f5f9','Dips mm','700 14px '+F);
  cell(PAD+c1+c2,y,c3,rowH,'#f1f5f9','Ltrs','700 14px '+F);
  y+=rowH;
  SHIFT_TANKS.forEach(function(t){
    const col=SHIFT_COLORS[t.color];
    const f=(d.tanks||[]).filter(function(z){return z.id===t.id;})[0]||{};
    cell(PAD,y,c1,rowH,col.bg,t.name+'_'+t.cap,'800 14px '+F,col.text);
    cell(PAD+c1,y,c2,rowH,null,f.dip||'-','700 16px '+F);
    const lt=(f.ltrs===''||f.ltrs==null)?(f.dip?'Out of chart':'-'):shiftFmtL(f.ltrs);
    cell(PAD+c1+c2,y,c3,rowH,null,lt,'700 16px '+F,(f.dip&&(f.ltrs===''||f.ltrs==null))?'#dc2626':'#15803d');
    y+=rowH;
  });
  cell(PAD,y,c1+c2,rowH,'#f1f5f9','TOTAL STOCK','800 15px '+F);
  cell(PAD+c1+c2,y,c3,rowH,'#dcfce7',shiftFmtL(d.totalStock||0)+' L','800 16px '+F,'#15803d');
  y+=rowH+24;

  // Meter readings
  SHIFT_METERS.forEach(function(g){
    const col=SHIFT_COLORS[g.color];
    cell(PAD,y,tw0,headH,col.bg,g.name+'_Meter Readings','800 16px '+F,col.text);
    y+=headH;
    const lab=120, uw=(tw0-lab)/g.units.length;
    cell(PAD,y,lab,rowH,'#f1f5f9','Unit No#','700 14px '+F);
    g.units.forEach(function(u,i){ cell(PAD+lab+uw*i,y,uw,rowH,'#f1f5f9',String(u),'800 15px '+F); });
    y+=rowH;
    cell(PAD,y,lab,rowH,'#f1f5f9','Reading','700 14px '+F);
    g.units.forEach(function(u,i){ cell(PAD+lab+uw*i,y,uw,rowH,null,(d.meters&&d.meters[u])||'-','700 16px '+F); });
    y+=rowH+14;
  });

  y+=14;
  txt('Saved: '+(d.savedAt||((typeof formatDateTimeDMY==='function')?formatDateTimeDMY(new Date()):'')),W/2,y,'400 12px '+F,'#777','center');
  y+=18;
  txt((site.name||'')+' — Fuel Dip Calculator',W/2,y,'400 12px '+F,'#777','center');
  if(d.editedAt){ y+=18; txt('✏️ Edited: '+d.editedAt,W/2,y,'400 12px '+F,'#777','center'); }
  return c;
}

function shareShiftImage(){
  calcShift();
  const d=gatherShiftData();
  try{
    const canvas=buildShiftCanvas(d);
    const name='shift-closing-'+(d.dateIso||'').replace(/-/g,'')+'-S'+d.shift+'.png';
    openImagePreview(canvas,name);
  }catch(e){
    alert('Image banate waqt masla hua. Dobara koshish karein.');
  }
}
function showShiftImage(index){
  const e=loadShiftHistory()[index];
  if(!e) return;
  try{
    openImagePreview(buildShiftCanvas(e),'shift-closing-'+(e.dateIso||'').replace(/-/g,'')+'-S'+e.shift+'.png');
  }catch(err){
    alert('Image banate waqt masla hua. Dobara koshish karein.');
  }
}

/* ---------- panel open / init ---------- */
function onShiftPanelOpen(){
  buildShiftForm();
  applyShiftHeader();
  const first=shiftInputsOrdered().filter(function(i){ return !i.value; })[0];
  if(first && window.matchMedia && window.matchMedia('(pointer:fine)').matches){
    setTimeout(function(){ first.focus(); },60);
  }
}

(function initShift(){
  buildShiftForm();
  applyShiftHeader();
  const draft=loadShiftDraft();
  if(draft){
    fillShiftForm(draft);
    const n=loadShiftHistory().length;
    if(typeof draft.editingIndex==='number' && draft.editingIndex>=0 && draft.editingIndex<n){
      editingShiftIndex=draft.editingIndex;
    }
  }else{
    fillShiftForm({dateIso:shiftTodayIso(), shift:'1'});
  }
  updateShiftEditNote();
  renderShiftHistory();
})();
