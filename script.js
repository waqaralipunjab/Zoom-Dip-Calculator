function interp(data,v){for(let i=0;i<data.length-1;i++){let a=data[i],b=data[i+1];if(v==a[0])return a[1];if(v>=a[0]&&v<=b[0])return a[1]+(v-a[0])*(b[1]-a[1])/(b[0]-a[0]);}return null;}

function formatLiters(x){
  return x.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+' L';
}

/* ---------- Consistent Date & Time format (user-configurable via Settings) ---------- */
const MONTHS_SHORT=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DATE_FORMAT_KEY='fuelDipDateFormat';
const TIME_FORMAT_KEY='fuelDipTimeFormat';

function getDateFormat(){
  try{ return localStorage.getItem(DATE_FORMAT_KEY)||'dmy'; }catch(e){ return 'dmy'; }
}
function getTimeFormat(){
  try{ return localStorage.getItem(TIME_FORMAT_KEY)||'24'; }catch(e){ return '24'; }
}

function formatDateDMY(d){
  if(!(d instanceof Date) || isNaN(d.getTime())) d=new Date();
  const day=String(d.getDate()).padStart(2,'0');
  const month=MONTHS_SHORT[d.getMonth()];
  const year=d.getFullYear();
  const fmt=getDateFormat();
  if(fmt==='mdy') return month+'-'+day+'-'+year;
  if(fmt==='ymd') return year+'-'+month+'-'+day;
  return day+'-'+month+'-'+year;
}
function formatDateTimeDMY(d){
  if(!(d instanceof Date) || isNaN(d.getTime())) d=new Date();
  const datePart=formatDateDMY(d);
  return datePart+'  '+formatTimeHM(d,true);
}
function formatTimeHM(d,withSeconds){
  if(!(d instanceof Date) || isNaN(d.getTime())) d=new Date();
  const fmt=getTimeFormat();
  let h=d.getHours();
  const m=String(d.getMinutes()).padStart(2,'0');
  const s=String(d.getSeconds()).padStart(2,'0');
  if(fmt==='12'){
    const ampm=h>=12?'PM':'AM';
    h=h%12; if(h===0) h=12;
    return String(h).padStart(2,'0')+':'+m+(withSeconds?':'+s:'')+' '+ampm;
  }
  return String(h).padStart(2,'0')+':'+m+(withSeconds?':'+s:'');
}
function formatDayShort(d){
  if(!(d instanceof Date) || isNaN(d.getTime())) d=new Date();
  return d.toLocaleDateString(undefined,{weekday:'short'});
}

function onDateFormatChange(value){
  const valid=['dmy','mdy','ymd'];
  const v=valid.includes(value)?value:'dmy';
  try{ localStorage.setItem(DATE_FORMAT_KEY,v); }catch(e){}
  tickClock();
}
function onTimeFormatChange(value){
  const v=(value==='12')?'12':'24';
  try{ localStorage.setItem(TIME_FORMAT_KEY,v); }catch(e){}
  tickClock();
}
(function initDateTimeFormat(){
  const dSel=document.getElementById('dateFormatSelect');
  if(dSel) dSel.value=getDateFormat();
  const tSel=document.getElementById('timeFormatSelect');
  if(tSel) tSel.value=getTimeFormat();
})();
const SITE_NAME_KEY='fuelDipSiteName';
const SITE_ADDRESS_KEY='fuelDipSiteAddress';
function getSiteName(){
  try{ return localStorage.getItem(SITE_NAME_KEY)||''; }catch(e){ return ''; }
}
function getSiteAddress(){
  try{ return localStorage.getItem(SITE_ADDRESS_KEY)||''; }catch(e){ return ''; }
}
function getSiteHeaderText(){
  const name=getSiteName() || (document.getElementById('customerNameDisplay')?document.getElementById('customerNameDisplay').textContent.trim():'') || 'Fuel Dip Calculator';
  const addr=getSiteAddress();
  return {name:name, address:addr};
}

/* ================= Tank Names (editable in Settings, used everywhere) ================= */
const TANK_NAMES_KEY='fuelDipTankNames';
const TANK_DEFAULT_NAMES={ t50:'50-KL Tank', t25:'25-KL Tank' };

function getTankNames(){
  let saved={};
  try{ saved=JSON.parse(localStorage.getItem(TANK_NAMES_KEY))||{}; }catch(e){ saved={}; }
  const pick=function(id){ const v=saved&&saved[id]; return (v && String(v).trim()) || TANK_DEFAULT_NAMES[id]; };
  return { t50:pick('t50'), t25:pick('t25') };
}
function getTankName(id){
  const n=getTankNames();
  return n[id] || TANK_DEFAULT_NAMES[id] || String(id||'');
}
/* Old saved entries only stored the label text ("50-KL"/"25-KL"); this maps them to a tank id. */
function tankIdFromLabel(label){
  const s=String(label||'');
  if(s==='t50'||s==='t25') return s;
  if(s.indexOf('50')!==-1) return 't50';
  if(s.indexOf('25')!==-1) return 't25';
  return '';
}
function tankNameFromAny(x){
  return (x==='t50'||x==='t25') ? getTankName(x) : String(x||'');
}
function entryTankId(e){ return (e && (e.tankId || tankIdFromLabel(e.tank))) || ''; }
function entryTankName(e){ const id=entryTankId(e); return id ? getTankName(id) : String((e&&e.tank)||''); }
function unloadEntryTankId(e){ return (e && (e.tankId || tankIdFromLabel(e.tankLabel))) || ''; }
function unloadEntryTankName(e){ const id=unloadEntryTankId(e); return id ? getTankName(id) : String((e&&e.tankLabel)||''); }

function applyTankNames(){
  const n=getTankNames();
  document.querySelectorAll('[data-tank-name]').forEach(function(el){
    const id=el.getAttribute('data-tank-name');
    if(n[id]) el.textContent=n[id];
  });
}
function refreshAfterTankRename(){
  applyTankNames();
  try{ renderHistory(); }catch(e){}
  try{ renderStockHistory(); }catch(e){}
  try{ renderUnloadHistory(); }catch(e){}
  try{ calcUnload(); }catch(e){}
}
function loadTankNamesIntoSettings(){
  const n=getTankNames();
  const a=document.getElementById('tankNameInput_t50');
  const b=document.getElementById('tankNameInput_t25');
  if(a) a.value=n.t50;
  if(b) b.value=n.t25;
  const msg=document.getElementById('tankNamesMsg');
  if(msg){ msg.innerText=''; msg.className='pin-setup-msg'; }
}
function saveTankNames(){
  const a=document.getElementById('tankNameInput_t50');
  const b=document.getElementById('tankNameInput_t25');
  const msg=document.getElementById('tankNamesMsg');
  const n50=(a.value||'').trim().replace(/\s+/g,' ');
  const n25=(b.value||'').trim().replace(/\s+/g,' ');
  if(!n50 || !n25){
    msg.innerText='Dono tanks ke naam khali nahi ho sakte.';
    msg.className='pin-setup-msg err';
    return;
  }
  if(n50.toLowerCase()===n25.toLowerCase()){
    msg.innerText='Dono tanks ka naam alag alag hona chahiye.';
    msg.className='pin-setup-msg err';
    return;
  }
  try{ localStorage.setItem(TANK_NAMES_KEY, JSON.stringify({t50:n50,t25:n25})); }catch(e){}
  refreshAfterTankRename();
  msg.innerText='Tank names save ho gaye — har jagah update ho gaye.';
  msg.className='pin-setup-msg ok';
}
function resetTankNames(){
  try{ localStorage.removeItem(TANK_NAMES_KEY); }catch(e){}
  refreshAfterTankRename();
  loadTankNamesIntoSettings();
  const msg=document.getElementById('tankNamesMsg');
  if(msg){ msg.innerText='Default tank names wapis lag gaye.'; msg.className='pin-setup-msg ok'; }
}
applyTankNames();

/* ================= Splash screen settings (image + time) ================= */
const SPLASH_IMG_KEY='fuelDipSplashImage';
const SPLASH_TIME_KEY='fuelDipSplashSeconds';
const SPLASH_DEFAULT_SECONDS=4.8;
const SPLASH_DEFAULT_IMG='bismillah.jpg';

function getSplashSeconds(){
  let v=NaN;
  try{ v=parseFloat(localStorage.getItem(SPLASH_TIME_KEY)); }catch(e){}
  if(isNaN(v)) return SPLASH_DEFAULT_SECONDS;
  return Math.min(15, Math.max(1, v));
}
function getSplashImage(){
  try{ return localStorage.getItem(SPLASH_IMG_KEY)||''; }catch(e){ return ''; }
}
function applySplashImage(){
  const custom=getSplashImage();
  ['splashImg','splashPreviewImg'].forEach(function(id){
    const img=document.getElementById(id);
    if(!img) return;
    img.onerror=function(){ img.onerror=null; img.src=SPLASH_DEFAULT_IMG; };
    img.src=custom||SPLASH_DEFAULT_IMG;
  });
}
function setSplashMsg(text,cls){
  const m=document.getElementById('splashMsg');
  if(m){ m.innerText=text||''; m.className='pin-setup-msg'+(cls?(' '+cls):''); }
}
function renderSplashSettings(){
  const s=getSplashSeconds();
  const r=document.getElementById('splashTimeRange');
  const l=document.getElementById('splashTimeLabel');
  if(r) r.value=s;
  if(l) l.textContent=s.toFixed(1)+' sec';
  applySplashImage();
  setSplashMsg('');
}
function onSplashTimeInput(v){
  const s=Math.min(15, Math.max(1, parseFloat(v)||SPLASH_DEFAULT_SECONDS));
  try{ localStorage.setItem(SPLASH_TIME_KEY, String(s)); }catch(e){}
  const l=document.getElementById('splashTimeLabel');
  if(l) l.textContent=s.toFixed(1)+' sec';
}
function resetSplashTime(){
  try{ localStorage.removeItem(SPLASH_TIME_KEY); }catch(e){}
  renderSplashSettings();
  setSplashMsg('Splash time default (4.8 sec) par wapis aa gaya.','ok');
}
function triggerSplashFile(){
  const i=document.getElementById('splashFileInput');
  if(i) i.click();
}
function onSplashFileChosen(input){
  const file=input.files && input.files[0];
  if(!file) return;
  if(!/^image\//.test(file.type)){
    setSplashMsg('Sirf image file select karein (PNG / JPG / WEBP).','err');
    input.value='';
    return;
  }
  const reader=new FileReader();
  reader.onerror=function(){ setSplashMsg('Image parh nahi saki. Dobara koshish karein.','err'); input.value=''; };
  reader.onload=function(ev){
    const img=new Image();
    img.onerror=function(){ setSplashMsg('Ye image open nahi ho saki.','err'); input.value=''; };
    img.onload=function(){
      const MAX=900;
      let w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
      const k=Math.min(1, MAX/Math.max(w,h));
      w=Math.max(1,Math.round(w*k)); h=Math.max(1,Math.round(h*k));
      const keepAlpha=/png|gif|webp|svg/.test(file.type);
      let url='';
      try{
        let c=document.createElement('canvas'); c.width=w; c.height=h;
        let ctx=c.getContext('2d');
        if(keepAlpha){
          ctx.drawImage(img,0,0,w,h);
          url=c.toDataURL('image/png');
        }
        if(!keepAlpha || url.length>1400000){
          c=document.createElement('canvas'); c.width=w; c.height=h;
          ctx=c.getContext('2d');
          ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,w,h);
          ctx.drawImage(img,0,0,w,h);
          url=c.toDataURL('image/jpeg',0.88);
        }
        localStorage.setItem(SPLASH_IMG_KEY,url);
        applySplashImage();
        setSplashMsg('Splash image save ho gayi. Agli dafa app start hone par yehi dikhegi.','ok');
      }catch(err){
        setSplashMsg('Image save nahi ho saki (storage full ho sakta hai). Chhoti image try karein.','err');
      }
      input.value='';
    };
    img.src=ev.target.result;
  };
  reader.readAsDataURL(file);
}
function resetSplashImage(){
  try{ localStorage.removeItem(SPLASH_IMG_KEY); }catch(e){}
  applySplashImage();
  setSplashMsg('Default splash image wapis lag gayi.','ok');
}
function previewSplash(){
  const splash=document.getElementById('splashScreen');
  if(!splash) return;
  closeSettings();
  clearTimeout(window._splashPreviewTimer);
  const finish=function(){
    clearTimeout(window._splashPreviewTimer);
    splash.removeEventListener('click',finish);
    splash.classList.add('splash-hide');
    setTimeout(function(){ splash.style.display='none'; },650);
  };
  splash.style.display='flex';
  splash.classList.remove('splash-hide');
  splash.querySelectorAll('.splash-img,.splash-brand,.splash-tagline,.splash-loading,.splash-dev').forEach(function(el){
    el.style.animation='none'; void el.offsetWidth; el.style.animation='';
  });
  splash.addEventListener('click',finish);
  window._splashPreviewTimer=setTimeout(finish, getSplashSeconds()*1000);
}
applySplashImage();

/* ================= Bottom menu style settings ================= */
const NAV_STYLE_KEY='fuelDipNavStyle';
const NAV_STYLE_DEFAULT={ pos:'bottom', align:'spread', labels:'show', size:'md', corner:'round', border:'none' };
const NAV_STYLE_ALLOWED={
  pos:['bottom','top'], align:['spread','left','center','right'], labels:['show','hide'],
  size:['sm','md','lg'], corner:['sharp','round','pill'], border:['none','solid','dashed','double']
};
function getNavStyle(){
  let saved={};
  try{ saved=JSON.parse(localStorage.getItem(NAV_STYLE_KEY))||{}; }catch(e){ saved={}; }
  const out={};
  Object.keys(NAV_STYLE_DEFAULT).forEach(function(k){
    out[k]=(NAV_STYLE_ALLOWED[k].indexOf(saved[k])!==-1) ? saved[k] : NAV_STYLE_DEFAULT[k];
  });
  return out;
}
function applyNavStyle(){
  const s=getNavStyle();
  Object.keys(s).forEach(function(k){ document.body.setAttribute('data-nav-'+k, s[k]); });
}
function onNavStyleChange(key,value){
  if(!NAV_STYLE_ALLOWED[key] || NAV_STYLE_ALLOWED[key].indexOf(value)===-1) return;
  const s=getNavStyle();
  s[key]=value;
  try{ localStorage.setItem(NAV_STYLE_KEY, JSON.stringify(s)); }catch(e){}
  applyNavStyle();
}
function renderNavStyleSettings(){
  const s=getNavStyle();
  document.querySelectorAll('[data-nav-key]').forEach(function(sel){
    const k=sel.getAttribute('data-nav-key');
    if(s[k]) sel.value=s[k];
  });
}
function resetNavStyle(){
  try{ localStorage.removeItem(NAV_STYLE_KEY); }catch(e){}
  applyNavStyle();
  renderNavStyleSettings();
}
applyNavStyle();

/* ---------- Live saved-entry counts (Reading / Stock / Unload) ---------- */
function renderEntryCounts(){
  let readingCount=0, stockCount=0, unloadCount=0;
  try{ readingCount=loadHistory().length; }catch(e){}
  try{ stockCount=(typeof loadStockHistory==='function')?loadStockHistory().length:0; }catch(e){}
  try{ unloadCount=(typeof loadUnloadHistory==='function')?loadUnloadHistory().length:0; }catch(e){}

  ['countReading','countReadingAbout'].forEach(function(id){
    const el=document.getElementById(id); if(el) el.textContent=readingCount;
  });
  ['countStock','countStockAbout'].forEach(function(id){
    const el=document.getElementById(id); if(el) el.textContent=stockCount;
  });
  ['countUnload','countUnloadAbout'].forEach(function(id){
    const el=document.getElementById(id); if(el) el.textContent=unloadCount;
  });
}

/* ---------- Animated counter (smooth count-up for result values) ---------- */
function animateCounter(el, toValue, formatFn, duration){
  formatFn = formatFn || formatLiters;
  duration = duration || 450;
  const fromValue = parseFloat(el.dataset.rawValue);
  const start = isNaN(fromValue) ? 0 : fromValue;

  if(el._counterRaf) cancelAnimationFrame(el._counterRaf);
  el.dataset.rawValue = toValue;

  if(Math.abs(toValue - start) < 0.05){
    el.innerText = formatFn(toValue);
    return;
  }

  const startTime = performance.now();
  function step(now){
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = start + (toValue - start) * eased;
    el.innerText = formatFn(current);
    if(t < 1){
      el._counterRaf = requestAnimationFrame(step);
    }
  }
  el._counterRaf = requestAnimationFrame(step);
}

function calc(id,data,res){
  const v=parseFloat(document.getElementById(id).value);
  const r=document.getElementById(res);
  const gaugeId='g'+id.slice(1);
  const pctId='p'+id.slice(1);
  const remId='rem'+id.slice(1);
  const gauge=document.getElementById(gaugeId);
  const pctEl=document.getElementById(pctId);
  const remEl=document.getElementById(remId);
  const readout=document.getElementById('readout'+id.slice(1));
  const maxLitres=data[data.length-1][1];

  r.classList.remove('is-error');

  if(isNaN(v)){
    if(r._counterRaf) cancelAnimationFrame(r._counterRaf);
    r.innerText=formatLiters(0);
    r.dataset.rawValue=0;
    if(gauge) gauge.style.height='0%';
    if(pctEl) pctEl.innerText='0% full';
    if(remEl) remEl.innerText='Rem. '+maxLitres.toLocaleString('en-US')+' L';
    if(readout) readout.classList.remove('has-value');
    return;
  }

  const x=interp(data,v);

  if(x==null){
    if(r._counterRaf) cancelAnimationFrame(r._counterRaf);
    r.innerText='Out of range';
    r.classList.add('is-error');
    r.dataset.rawValue=0;
    if(gauge) gauge.style.height='0%';
    if(pctEl) pctEl.innerText='check reading';
    if(remEl) remEl.innerText='Rem. —';
    if(readout) readout.classList.remove('has-value');
    return;
  }

  animateCounter(r, x);
  const pct=Math.max(0,Math.min(100,(x/maxLitres)*100));
  if(gauge) gauge.style.height=pct.toFixed(1)+'%';
  if(pctEl) pctEl.innerText=pct.toFixed(0)+'% full';
  if(remEl){
    const remaining=Math.max(0,maxLitres-x);
    remEl.innerText='Rem. '+remaining.toLocaleString('en-US',{maximumFractionDigits:0})+' L';
  }

  if(readout){
    readout.classList.remove('has-value');
    void readout.offsetWidth; /* restart pop animation */
    readout.classList.add('has-value');
  }
}

/* ---------- Clear a single tank's input ---------- */
function clearInput(inputId,data,res){
  const input=document.getElementById(inputId);
  input.value='';
  input.focus();
  calc(inputId,data,res);
}

/* ---------- Reverse lookup: litres -> dip (mm) ---------- */
function reverseCalc(inputId,data,resId,readoutId){
  const input=document.getElementById(inputId);
  const r=document.getElementById(resId);
  const readout=readoutId?document.getElementById(readoutId):null;
  const v=parseFloat(input.value);
  const minL=data[0][1];
  const maxL=data[data.length-1][1];

  r.classList.remove('is-error');

  if(isNaN(v)){
    if(r._counterRaf) cancelAnimationFrame(r._counterRaf);
    r.innerText='0.0 mm';
    r.dataset.rawValue=0;
    if(readout) readout.classList.remove('has-value');
    return;
  }

  if(v<minL||v>maxL){
    if(r._counterRaf) cancelAnimationFrame(r._counterRaf);
    r.innerText='Out of range';
    r.classList.add('is-error');
    r.dataset.rawValue=0;
    if(readout) readout.classList.remove('has-value');
    return;
  }

  const reversed=data.map(function(p){ return [p[1],p[0]]; });
  const mm=interp(reversed,v);

  if(mm==null){
    if(r._counterRaf) cancelAnimationFrame(r._counterRaf);
    r.innerText='Out of range';
    r.classList.add('is-error');
    r.dataset.rawValue=0;
    if(readout) readout.classList.remove('has-value');
    return;
  }

  animateCounter(r, mm, function(x){ return x.toFixed(1)+' mm'; });
  if(readout){
    readout.classList.remove('has-value');
    void readout.offsetWidth;
    readout.classList.add('has-value');
  }
}

/* ---------- Live clock ---------- */
function tickClock(){
  const el=document.getElementById('clock');
  if(!el) return;
  const now=new Date();
  const dayStr=formatDayShort(now);
  const dateStr=formatDateDMY(now);
  const timeStr=formatTimeHM(now,true);
  el.innerText=dayStr+', '+dateStr+'  •  '+timeStr;
}
setInterval(tickClock,1000);
tickClock();

/* ---------- Reading history (persisted in localStorage) ---------- */
const HISTORY_KEY='fuelDipHistory';
const HISTORY_LIMIT=1000;

function loadHistory(){
  try{
    return JSON.parse(localStorage.getItem(HISTORY_KEY))||[];
  }catch(e){
    return [];
  }
}

function persistHistory(list){
  try{
    localStorage.setItem(HISTORY_KEY,JSON.stringify(list));
  }catch(e){ /* storage unavailable, ignore */ }
}

function saveReading(inputId,tankLabel){
  const input=document.getElementById(inputId);
  const resultEl=document.getElementById('r'+inputId.slice(1));
  const noteInput=document.getElementById('note'+inputId.slice(1));
  const dip=input.value;
  const volumeText=resultEl.innerText;

  if(dip===''||isNaN(parseFloat(dip))){
    resultEl.classList.add('is-error');
    return;
  }
  if(volumeText.toLowerCase().includes('out of range')) return;

  const now=new Date();
  const entry={
    tank:getTankName(inputId),
    tankId:inputId,
    dip:parseFloat(dip),
    volume:volumeText,
    note:noteInput?noteInput.value.trim():'',
    day:formatDayShort(now),
    time:formatDateDMY(now)+' '+formatTimeHM(now),
    ts:now.getTime()
  };

  const list=loadHistory();
  list.unshift(entry);
  if(list.length>HISTORY_LIMIT) list.length=HISTORY_LIMIT;
  persistHistory(list);
  if(noteInput) noteInput.value='';
  renderHistory();
}

function clearHistory(){
  const list=loadHistory();
  if(list.length===0) return;
  if(!confirm('Clear all '+list.length+' saved readings?\n\nThis cannot be undone.')) return;
  persistHistory([]);
  renderHistory();
}

function deleteReading(index){
  const list=loadHistory();
  if(index<0||index>=list.length) return;
  const e=list[index];
  const label=entryTankName(e)+' — '+e.dip+'mm ('+(e.day?e.day+', ':'')+e.time+')'+(e.note?'\nNote: '+e.note:'');
  if(!confirm('Delete this reading?\n\n'+label)) return;
  list.splice(index,1);
  persistHistory(list);
  renderHistory();
}

/* ---------- Edit a saved reading entry ---------- */
let editingReadingIndex=-1;

function openEditReading(index){
  const list=loadHistory();
  const e=list[index];
  if(!e) return;
  editingReadingIndex=index;
  document.getElementById('editReadingTank').textContent=entryTankName(e);
  document.getElementById('editReadingDip').value=e.dip;
  document.getElementById('editReadingNote').value=e.note||'';
  const msg=document.getElementById('editReadingMsg');
  if(msg) msg.textContent='';
  document.getElementById('editReadingModal').style.display='flex';
}
function closeEditReading(){
  document.getElementById('editReadingModal').style.display='none';
  editingReadingIndex=-1;
}
function closeEditReadingOnBg(evt){
  if(evt.target && evt.target.id==='editReadingModal') closeEditReading();
}
function saveEditReading(){
  if(editingReadingIndex<0) return;
  const list=loadHistory();
  const e=list[editingReadingIndex];
  if(!e) return;

  const newDipRaw=document.getElementById('editReadingDip').value;
  const newDip=parseFloat(newDipRaw);
  const newNote=document.getElementById('editReadingNote').value.trim();
  const msg=document.getElementById('editReadingMsg');

  if(newDipRaw===''||isNaN(newDip)){
    if(msg) msg.textContent='Sahi dip value darj karein.';
    return;
  }

  const tankData = entryTankId(e)==='t50' ? tank50 : tank25;
  const newVolNum = interp(tankData,newDip);
  if(newVolNum==null){
    if(msg) msg.textContent='Ye dip value tank ki range se bahar hai.';
    return;
  }
  const newVolume = formatLiters(newVolNum);

  const changes=[];
  if(newDip!==e.dip) changes.push('Dip '+e.dip+'mm → '+newDip+'mm');
  if(newNote!==(e.note||'')) changes.push('Note updated');

  e.dip=newDip;
  e.volume=newVolume;
  e.note=newNote;

  if(changes.length){
    e.editedAt=formatDateDMY(new Date())+' '+formatTimeHM(new Date());
    e.editSummary=changes.join('; ');
  }

  persistHistory(list);
  renderHistory();
  closeEditReading();
}

function escapeHtml(str){
  return String(str==null?'':str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

/* ---------- Generic date-range filter helper (used by all Report views) ---------- */
function getRangeValues(fromId,toId){
  const fromEl=document.getElementById(fromId);
  const toEl=document.getElementById(toId);
  return { from:(fromEl&&fromEl.value)?fromEl.value:'', to:(toEl&&toEl.value)?toEl.value:'' };
}
function isoInRange(iso,range){
  if(!iso) return !(range.from||range.to);
  if(range.from && iso<range.from) return false;
  if(range.to && iso>range.to) return false;
  return true;
}
function formatDMYShort(iso){
  if(!iso) return '';
  const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  if(!m) return String(iso);
  return m[3]+'-'+m[2]+'-'+m[1].slice(2);
}
function rangeLabel(range){
  if(!range.from && !range.to) return 'All Dates';
  const f=range.from?formatDMYShort(range.from):'Start';
  const t=range.to?formatDMYShort(range.to):'Today';
  return f+' to '+t;
}
function clearRangeInputs(fromId,toId,renderFn){
  const fromEl=document.getElementById(fromId), toEl=document.getElementById(toId);
  if(fromEl) fromEl.value='';
  if(toEl) toEl.value='';
  if(typeof renderFn==='function') renderFn();
}

function getFilteredHistory(){
  const range=getRangeValues('rp_rangeFrom','rp_rangeTo');
  const list=loadHistory();
  const filtered=list.map(function(e,i){ return {e:e,idx:i}; }).filter(function(o){
    const iso=o.e.ts?new Date(o.e.ts).toISOString().slice(0,10):'';
    return isoInRange(iso,range);
  });
  return {list:filtered,range:range};
}

function renderHistory(){
  renderEntryCounts();
  const container=document.getElementById('historyList');
  if(!container) return;
  const {list,range}=getFilteredHistory();
  const noteEl=document.getElementById('rp_rangeNote');
  if(noteEl) noteEl.textContent='Showing: '+rangeLabel(range)+' ('+list.length+' entries)';

  if(list.length===0){
    container.innerHTML='<div class="history-empty">No readings saved for this date range.</div>';
    return;
  }

  container.innerHTML=list.map(function(o){
    const e=o.e, i=o.idx;
    return '<div class="history-row history-row-clickable'+(e.note?' has-note':'')+'" onclick="showReadingImage('+i+')" title="Tap to view as image">'+
      '<span class="history-tank">'+escapeHtml(entryTankName(e))+'</span>'+
      '<span class="history-dip">'+e.dip+' mm</span>'+
      '<span class="history-vol">'+escapeHtml(e.volume)+'</span>'+
      '<span class="history-time">'+(e.day?e.day+', ':'')+escapeHtml(e.time)+'</span>'+
      '<button type="button" class="history-edit" onclick="event.stopPropagation();openEditReading('+i+')" aria-label="Edit this reading">✏️</button>'+
      '<button type="button" class="history-delete" onclick="event.stopPropagation();deleteReading('+i+')" aria-label="Delete this reading">✕</button>'+
      (e.note?'<span class="history-note">📝 '+escapeHtml(e.note)+'</span>':'')+
      (e.editedAt?'<span class="history-edited">✏️ Edited: '+escapeHtml(e.editSummary||'')+' — '+escapeHtml(e.editedAt)+'</span>':'')+
    '</div>';
  }).join('');
}

renderHistory();

/* ---------- Share or download helper ---------- */
async function shareOrDownloadBlob(blob,filename,mime){
  try{
    if(navigator.canShare && navigator.share){
      const file=new File([blob],filename,{type:mime});
      if(navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:filename});
        return;
      }
    }
  }catch(e){ /* user cancelled or share unsupported — fall back to download */ }

  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ---------- Export CSV ---------- */
function csvEscape(val){
  const s=String(val==null?'':val);
  if(/[",\n]/.test(s)) return '"'+s.replace(/"/g,'""')+'"';
  return s;
}

function exportHistoryCSV(){
  const {list:filtered,range}=getFilteredHistory();
  const list=filtered.map(o=>o.e);
  if(list.length===0){
    alert('No readings saved for this date range — nothing to export.');
    return;
  }
  const site=getSiteHeaderText();
  const headerRows=[];
  headerRows.push(['Site Name',site.name]);
  if(site.address) headerRows.push(['Address',site.address]);
  headerRows.push(['Report Date',formatDateDMY(new Date())]);
  headerRows.push(['Date Range',rangeLabel(range)]);
  headerRows.push([]);
  const rows=headerRows.concat([['Tank','Dip (mm)','Volume','Day','Date & Time','Note']]);
  list.forEach(e=>{
    rows.push([entryTankName(e),e.dip,e.volume,e.day||'',e.time,e.note||'']);
  });

  const csvContent=rows.map(r=>r.map(csvEscape).join(',')).join('\r\n');
  const blob=new Blob(['\ufeff'+csvContent],{type:'text/csv;charset=utf-8;'});
  const stamp=formatDateDMY(new Date()).replace(/-/g,'');
  shareOrDownloadBlob(blob,'fuel-dip-history-'+stamp+'.csv','text/csv');
}

/* ---------- Export PDF ---------- */
function exportHistoryPDF(){
  const {list:filtered,range}=getFilteredHistory();
  const list=filtered.map(o=>o.e);
  if(list.length===0){
    alert('No readings saved for this date range — nothing to export.');
    return;
  }
  if(!window.jspdf || !window.jspdf.jsPDF){
    alert('PDF export needs an internet connection to load the first time. Please check your connection and try again.');
    return;
  }

  const {jsPDF}=window.jspdf;
  const doc=new jsPDF();
  const site=getSiteHeaderText();

  let y=18;
  doc.setFontSize(16);
  doc.setTextColor(37,99,235);
  doc.text(site.name || 'Fuel Dip Calculator',14,y);
  y+=7;
  if(site.address){
    doc.setFontSize(10);
    doc.setTextColor(80,80,80);
    doc.text(site.address,14,y);
    y+=6;
  }
  doc.setFontSize(11);
  doc.setTextColor(100,100,100);
  doc.text('Fuel Dip Reading Report',14,y);
  y+=6;
  doc.setFontSize(9);
  doc.text('Generated: '+formatDateTimeDMY(new Date())+'   |   Date Range: '+rangeLabel(range),14,y);
  y+=8;

  const rows=list.map(e=>[entryTankName(e),e.dip+' mm',e.volume,e.day||'',e.time,e.note||'']);

  doc.autoTable({
    startY:y,
    head:[['Tank','Dip','Volume','Day','Date & Time','Note']],
    body:rows,
    headStyles:{fillColor:[37,99,235]},
    styles:{fontSize:9}
  });

  const stamp=formatDateDMY(new Date()).replace(/-/g,'');
  const blob=doc.output('blob');
  shareOrDownloadBlob(blob,'fuel-dip-history-'+stamp+'.pdf','application/pdf');
}

/* ---------- Export Excel ---------- */
function exportHistoryExcel(){
  const {list:filtered,range}=getFilteredHistory();
  const list=filtered.map(o=>o.e);
  if(list.length===0){
    alert('No readings saved for this date range — nothing to export.');
    return;
  }
  if(!window.XLSX){
    alert('Excel export needs an internet connection to load the first time. Please check your connection and try again.');
    return;
  }
  const site=getSiteHeaderText();
  const rows=[];
  rows.push(['Site Name',site.name]);
  if(site.address) rows.push(['Address',site.address]);
  rows.push(['Report Date',formatDateDMY(new Date())]);
  rows.push(['Date Range',rangeLabel(range)]);
  rows.push([]);
  rows.push(['Tank','Dip (mm)','Volume','Day','Date & Time','Note']);
  list.forEach(e=>rows.push([entryTankName(e),e.dip,e.volume,e.day||'',e.time,e.note||'']));

  const ws=XLSX.utils.aoa_to_sheet(rows);
  ws['!cols']=[{wch:14},{wch:12},{wch:14},{wch:8},{wch:22},{wch:28}];
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Dip History');

  const stamp=formatDateDMY(new Date()).replace(/-/g,'');
  const wbout=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  const blob=new Blob([wbout],{type:'application/octet-stream'});
  shareOrDownloadBlob(blob,'fuel-dip-history-'+stamp+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

/* ---------- WhatsApp share ---------- */
function shareHistoryWhatsApp(){
  const {list:filtered,range}=getFilteredHistory();
  const list=filtered.map(o=>o.e);
  if(list.length===0){
    alert('No readings saved for this date range — nothing to share.');
    return;
  }
  const site=getSiteHeaderText();
  const recent=list.slice(0,20);
  let msg='*'+site.name+' — Fuel Dip Readings*\n';
  if(site.address) msg+=site.address+'\n';
  msg+='Report: '+formatDateDMY(new Date())+'\n';
  msg+='Date Range: '+rangeLabel(range)+'\n\n';
  recent.forEach(e=>{
    const dayPart=e.day?e.day+', ':'';
    const notePart=e.note?' — 📝 '+e.note:'';
    msg+='• '+entryTankName(e)+' — '+e.dip+'mm → '+e.volume+' ('+dayPart+e.time+')'+notePart+'\n';
  });
  msg+='\nSent from Fuel Dip Calculator app.';

  const url='https://api.whatsapp.com/send?text='+encodeURIComponent(msg);
  window.open(url,'_blank','noopener');
}

/* ---------- Color scheme (Shell / Classic Blue / Premium Dark) — controlled from Settings ---------- */
const SCHEME_KEY='fuelDipColorScheme';

const SCHEME_ICONS={
  shell:   { 192:'icon-192-shell.png',   512:'icon-512-shell.png' },
  classic: { 192:'icon-192-classic.png', 512:'icon-512-classic.png' },
  v1:      { 192:'icon-192-v1.png',      512:'icon-512-v1.png' },
  win11:   { 192:'icon-192-win11.png',   512:'icon-512-win11.png' }
};

function applyScheme(scheme){
  const valid=['shell','classic','v1','win11'];
  const s = valid.includes(scheme) ? scheme : 'shell';
  document.body.classList.toggle('theme-shell', s==='shell');
  document.body.classList.toggle('theme-classic', s==='classic');
  document.body.classList.toggle('theme-v1', s==='v1');
  document.body.classList.toggle('theme-win11', s==='win11');

  const sel=document.getElementById('colorSchemeSelect');
  if(sel) sel.value=s;

  document.querySelectorAll('.theme-preview-card').forEach(function(card){
    card.classList.toggle('is-selected', card.dataset.scheme===s);
  });

  const icons=SCHEME_ICONS[s];
  if(icons){
    const favicon=document.getElementById('faviconLink');
    const appleIcon=document.getElementById('appleIconLink');
    if(favicon) favicon.setAttribute('href', icons[192]);
    if(appleIcon) appleIcon.setAttribute('href', icons[192]);
  }
}

function onSchemeChange(value){
  applyScheme(value);
  try{ localStorage.setItem(SCHEME_KEY,value); }catch(e){}
}

(function initScheme(){
  let saved='shell';
  try{ saved=localStorage.getItem(SCHEME_KEY)||'shell'; }catch(e){}
  applyScheme(saved);
})();

/* ---------- View Settings (Mobile View / Desktop View) ---------- */
const VIEW_KEY='fuelDipViewMode';

function applyViewMode(mode){
  const valid=['mobile','desktop'];
  const m = valid.includes(mode) ? mode : 'mobile';
  document.body.classList.toggle('view-mobile', m==='mobile');
  document.body.classList.toggle('view-desktop', m==='desktop');
  document.querySelectorAll('.view-toggle-btn').forEach(function(btn){
    btn.classList.toggle('is-selected', btn.dataset.view===m);
  });
}

function onViewModeChange(value){
  applyViewMode(value);
  try{ localStorage.setItem(VIEW_KEY,value); }catch(e){}
}

(function initViewMode(){
  let saved='mobile';
  try{ saved=localStorage.getItem(VIEW_KEY)||'mobile'; }catch(e){}
  applyViewMode(saved);
})();

/* ---------- Language (English / Urdu / Roman Urdu) ---------- */
const LANG_KEY='fuelDipLanguage';

const I18N={
  en:{
    'nav.home':'Home', 'nav.tanks':'Tanks', 'nav.reports':'Reports', 'nav.chart':'Dip Chart', 'nav.settings':'Settings',
    'tank.dipReading':'📏 Dip reading', 'tank.availableFuel':'⛽ Available Fuel', 'tank.note':'📝 Note (optional)',
    'tank.save':'💾 Save reading', 'tank.copy':'📋 Copy Result', 'tank.clear':'✕ Clear',
    'tank.reverseLookup':'🔄 Reverse Lookup — Litres → Dip', 'tank.enterLitres':'⛽ Enter litres', 'tank.estimatedDip':'📏 Estimated Dip',
    'settings.title':'⚙️ App Settings', 'settings.colorScheme':'🎨 Color Scheme', 'settings.language':'🌐 Language',
    'settings.pinLock':'🔒 PIN Lock', 'settings.pinLockSub':'Require a PIN to open this app',
    'settings.about':'ℹ️ About Application', 'settings.viewMode':'📐 View Settings',
    'settings.mobileView':'Mobile View', 'settings.desktopView':'Desktop View',
    'settings.dateFormat':'🗓️ Date Format', 'settings.dateFormatSub':'Choose the order dates are shown in',
    'settings.timeFormat':'🕐 Time Format', 'settings.timeFormatSub':'12-Hour or 24-Hour clock',
    'settings.siteName':'Site Name & Address', 'settings.siteNameSub':'Name & address shown on the header',
    'settings.siteNameField':'Site Name', 'settings.addressField':'Address',
    'settings.newPin':'New PIN', 'settings.confirmPin':'Confirm PIN', 'settings.savePin':'Save PIN',
    'settings.backupRestore':'Backup & Restore', 'settings.lastBackup':'Last backup: Never',
    'settings.downloadBackup':'⬇ Download backup', 'settings.restoreBackup':'⬆ Restore from backup',
    'common.save':'Save',
    'home.tanksOverview':'🛢 Storage Tanks — Overview', 'home.tagline':'Fuel Dip Calculator',
    'home.footNote':'Results are based on the uploaded calibration chart. Always verify before final fuel dispatch.',
    'reports.title':'📊 Reading History', 'reports.noReadings':'No readings saved yet. Tap any saved entry to view as image.',
    'chart.title':'📋 Dip Calibration Chart', 'chart.note':'Full reference table',
    'chart.searchMm':'📏 Search Dip (mm)', 'chart.searchL':'⛽ Search Litres (L)',
    'unload.title':'🚛 Fuel Tanker Unloading Status', 'unload.note':'Vehicle unloading tank check',
    'unload.date':'📅 Date', 'unload.vendor':'Vendor Name', 'unload.vehicle':'Vehicle No',
    'unload.driver':'Driver Name', 'unload.contact':'Contact No', 'unload.tank':'Unloading Tank',
    'unload.dipReadings':'Dip Readings', 'unload.curDipLtrs':'Current Dip & Ltrs', 'unload.prvDipLtrs':'Prv Dip & Ltrs',
    'unload.balanceLiters':'Balance Liters', 'unload.saleLiters':'Sale Liters',
    'unload.totalLiters':'TOTAL LITERS', 'unload.totalStock':'TOTAL STOCK', 'unload.invStock':'Inv Stock', 'unload.stEx':'ST / EX Liter',
    'unload.save':'💾 Save', 'unload.print':'🖨️ Print', 'unload.shareImage':'📤 Share Image',
    'unload.historyTitle':'📜 Unloading History', 'unload.clearAll':'Clear',
    'unload.noRecords':'No unloading records saved yet. Tap any saved entry to view as image.',
    'edit.readingTitle':'✏️ Edit Reading', 'edit.unloadTitle':'✏️ Edit Unloading Record',
    'edit.dip':'📏 Dip (mm)', 'edit.saveChanges':'Save Changes',
    'lock.title':'Enter PIN', 'lock.sub':'This app is protected. Enter PIN to continue.', 'lock.unlock':'Unlock',
    'about.title':'ℹ️ About Application'
  },
  ru:{
    'nav.home':'Home', 'nav.tanks':'Tanks', 'nav.reports':'Reports', 'nav.chart':'Dip Chart', 'nav.settings':'Settings',
    'tank.dipReading':'📏 Dip Reading', 'tank.availableFuel':'⛽ Available Fuel', 'tank.note':'📝 Note (optional)',
    'tank.save':'💾 Reading Save Karein', 'tank.copy':'📋 Result Copy Karein', 'tank.clear':'✕ Clear Karein',
    'tank.reverseLookup':'🔄 Reverse Lookup — Litres → Dip', 'tank.enterLitres':'⛽ Litres Darj Karein', 'tank.estimatedDip':'📏 Takhmeeni Dip',
    'settings.title':'⚙️ App Settings', 'settings.colorScheme':'🎨 Color Theme', 'settings.language':'🌐 Zabaan',
    'settings.pinLock':'🔒 PIN Lock', 'settings.pinLockSub':'App kholne ke liye PIN zaroori karein',
    'settings.about':'ℹ️ App Ke Baare Mein', 'settings.viewMode':'📐 View Settings',
    'settings.mobileView':'Mobile View', 'settings.desktopView':'Desktop View',
    'settings.dateFormat':'🗓️ Date Format', 'settings.dateFormatSub':'Kis tarteeb mein date dikhani hai',
    'settings.timeFormat':'🕐 Time Format', 'settings.timeFormatSub':'12-Hour ya 24-Hour clock',
    'settings.siteName':'Site Ka Naam & Address', 'settings.siteNameSub':'Header par dikhne wala site ka naam aur address',
    'settings.siteNameField':'Site Ka Naam', 'settings.addressField':'Address',
    'settings.newPin':'Naya PIN', 'settings.confirmPin':'PIN Dobara Darj Karein', 'settings.savePin':'PIN Save Karein',
    'settings.backupRestore':'Backup & Restore', 'settings.lastBackup':'Aakhri backup: Kabhi Nahi',
    'settings.downloadBackup':'⬇ Backup Download Karein', 'settings.restoreBackup':'⬆ Backup Se Restore Karein',
    'common.save':'Save Karein',
    'home.tanksOverview':'🛢 Storage Tanks — Ijmali Jaeza', 'home.tagline':'Fuel Dip Calculator',
    'home.footNote':'Results uploaded calibration chart ke mutabiq hain. Fuel dispatch se pehle hamesha tasdeeq karein.',
    'reports.title':'📊 Reading History', 'reports.noReadings':'Abhi tak koi reading save nahi hui. Image dekhne ke liye entry par tap karein.',
    'chart.title':'📋 Dip Calibration Chart', 'chart.note':'Poori reference table',
    'chart.searchMm':'📏 Dip Talash Karein (mm)', 'chart.searchL':'⛽ Litres Talash Karein (L)',
    'unload.title':'🚛 Fuel Tanker Unloading Status', 'unload.note':'Vehicle unloading tank check',
    'unload.date':'📅 Tareekh', 'unload.vendor':'Vendor Ka Naam', 'unload.vehicle':'Vehicle No',
    'unload.driver':'Driver Ka Naam', 'unload.contact':'Contact No', 'unload.tank':'Unloading Tank',
    'unload.dipReadings':'Dip Readings', 'unload.curDipLtrs':'Current Dip & Ltrs', 'unload.prvDipLtrs':'Prv Dip & Ltrs',
    'unload.balanceLiters':'Balance Liters', 'unload.saleLiters':'Sale Liters',
    'unload.totalLiters':'TOTAL LITERS', 'unload.totalStock':'TOTAL STOCK', 'unload.invStock':'Inv Stock', 'unload.stEx':'ST / EX Liter',
    'unload.save':'💾 Save Karein', 'unload.print':'🖨️ Print Karein', 'unload.shareImage':'📤 Image Share Karein',
    'unload.historyTitle':'📜 Unloading History', 'unload.clearAll':'Clear Karein',
    'unload.noRecords':'Abhi tak koi unloading record save nahi hua. Image dekhne ke liye entry par tap karein.',
    'edit.readingTitle':'✏️ Reading Edit Karein', 'edit.unloadTitle':'✏️ Unloading Record Edit Karein',
    'edit.dip':'📏 Dip (mm)', 'edit.saveChanges':'Tabdeeliyan Save Karein',
    'lock.title':'PIN Darj Karein', 'lock.sub':'Ye app protected hai. Jari rakhne ke liye PIN darj karein.', 'lock.unlock':'Unlock Karein',
    'about.title':'ℹ️ App Ke Baare Mein'
  }
};

function applyLanguage(lang){
  const valid=['en','ru'];
  const l = valid.includes(lang) ? lang : 'en';
  const dict = I18N[l];

  document.querySelectorAll('[data-i18n]').forEach(function(el){
    const key=el.getAttribute('data-i18n');
    if(dict[key]) el.textContent=dict[key];
  });

  document.documentElement.setAttribute('dir', l==='ur' ? 'rtl' : 'ltr');
  document.body.classList.toggle('lang-urdu', l==='ur');

  const sel=document.getElementById('languageSelect');
  if(sel) sel.value=l;
}

function onLanguageChange(value){
  applyLanguage(value);
  try{ localStorage.setItem(LANG_KEY,value); }catch(e){}
}

(function initLanguage(){
  let saved='en';
  try{ saved=localStorage.getItem(LANG_KEY)||'en'; }catch(e){}
  applyLanguage(saved);
})();

/* ---------- PIN Lock ---------- */
const PIN_ENABLED_KEY='fuelDipPinEnabled';
const PIN_VALUE_KEY='fuelDipPinValue';

function getPinEnabled(){
  try{ return localStorage.getItem(PIN_ENABLED_KEY)==='1'; }catch(e){ return false; }
}
function getPinValue(){
  try{ return localStorage.getItem(PIN_VALUE_KEY)||''; }catch(e){ return ''; }
}

function checkLockOnLoad(){
  const enabled=getPinEnabled();
  const pin=getPinValue();
  const lockScreen=document.getElementById('lockScreen');
  const appContent=document.getElementById('appContent');
  if(enabled && pin){
    lockScreen.style.display='flex';
    appContent.style.display='none';
    setTimeout(()=>{ const inp=document.getElementById('lockInput'); if(inp) inp.focus(); },100);
  }else{
    lockScreen.style.display='none';
    appContent.style.display='block';
  }
}

function attemptUnlock(){
  const input=document.getElementById('lockInput');
  const err=document.getElementById('lockError');
  const entered=input.value;
  const correct=getPinValue();
  if(entered===correct && entered!==''){
    document.getElementById('lockScreen').style.display='none';
    document.getElementById('appContent').style.display='block';
    err.innerText='';
    input.value='';
  }else{
    err.innerText='Incorrect PIN. Try again.';
    input.value='';
    input.focus();
  }
}

// allow Enter key to submit PIN
(function(){
  const lockInput=document.getElementById('lockInput');
  if(lockInput){
    lockInput.addEventListener('keydown',function(e){
      if(e.key==='Enter') attemptUnlock();
    });
  }
})();

/* ---------- Settings modal ---------- */
function openSettings(){
  renderEntryCounts();
  try{ renderModuleSettings(); }catch(e){}
  const modal=document.getElementById('settingsModal');
  const toggle=document.getElementById('pinEnabledToggle');
  toggle.checked=getPinEnabled();
  updatePinSetupVisibility();
  document.getElementById('pinSetupMsg').innerText='';
  document.getElementById('newPin').value='';
  document.getElementById('confirmPin').value='';

  const currentScheme = document.body.classList.contains('theme-v1') ? 'v1'
    : document.body.classList.contains('theme-classic') ? 'classic'
    : document.body.classList.contains('theme-win11') ? 'win11'
    : 'shell';
  document.querySelectorAll('.theme-preview-card').forEach(function(card){
    card.classList.toggle('is-selected', card.dataset.scheme===currentScheme);
  });

  const currentView = document.body.classList.contains('view-desktop') ? 'desktop' : 'mobile';
  document.querySelectorAll('.view-toggle-btn').forEach(function(btn){
    btn.classList.toggle('is-selected', btn.dataset.view===currentView);
  });

  const langSel=document.getElementById('languageSelect');
  if(langSel){
    let savedLang='en';
    try{ savedLang=localStorage.getItem(LANG_KEY)||'en'; }catch(e){}
    langSel.value=savedLang;
  }

  renderLastBackupInfo();
  loadSiteDetailsIntoSettings();
  loadTankNamesIntoSettings();
  renderSplashSettings();
  renderNavStyleSettings();

  modal.style.display='flex';
}

function closeSettings(){
  document.getElementById('settingsModal').style.display='none';
}

function closeSettingsOnBg(e){
  if(e.target.id==='settingsModal') closeSettings();
}

function openAbout(){
  renderEntryCounts();
  document.getElementById('aboutModal').style.display='flex';
}

function closeAbout(){
  document.getElementById('aboutModal').style.display='none';
}

function closeAboutOnBg(e){
  if(e.target.id==='aboutModal') closeAbout();
}

function updatePinSetupVisibility(){
  const enabled=document.getElementById('pinEnabledToggle').checked;
  document.getElementById('pinSetupBlock').setAttribute('data-hidden', enabled ? 'false' : 'true');
}

function togglePinEnabled(){
  const enabled=document.getElementById('pinEnabledToggle').checked;
  const existingPin=getPinValue();

  if(enabled && !existingPin){
    // no pin set yet — force setup, don't enable until a PIN is saved
    updatePinSetupVisibility();
    document.getElementById('pinSetupMsg').innerText='Please set a PIN below to enable lock.';
    document.getElementById('pinSetupMsg').className='pin-setup-msg';
    return;
  }

  try{ localStorage.setItem(PIN_ENABLED_KEY, enabled ? '1' : '0'); }catch(e){}
  updatePinSetupVisibility();
}

function savePin(){
  const newPin=document.getElementById('newPin').value;
  const confirmPin=document.getElementById('confirmPin').value;
  const msg=document.getElementById('pinSetupMsg');

  if(newPin===''){
    msg.innerText='PIN cannot be empty.';
    msg.className='pin-setup-msg err';
    return;
  }
  if(newPin!==confirmPin){
    msg.innerText='PINs do not match.';
    msg.className='pin-setup-msg err';
    return;
  }

  try{
    localStorage.setItem(PIN_VALUE_KEY, newPin);
    localStorage.setItem(PIN_ENABLED_KEY, '1');
  }catch(e){}

  document.getElementById('pinEnabledToggle').checked=true;
  msg.innerText='PIN saved. Lock is now enabled.';
  msg.className='pin-setup-msg ok';
  document.getElementById('newPin').value='';
  document.getElementById('confirmPin').value='';
}

/* ---------- Backup & Restore ---------- */
const BACKUP_TIME_KEY='fuelDipLastBackup';

function formatBackupDate(ts){
  if(!ts) return null;
  try{
    const d=new Date(Number(ts));
    if(isNaN(d.getTime())) return null;
    return formatDateDMY(d)+' '+formatTimeHM(d);
  }catch(e){ return null; }
}

function renderLastBackupInfo(){
  const el=document.getElementById('lastBackupInfo');
  if(!el) return;
  let ts=null;
  try{ ts=localStorage.getItem(BACKUP_TIME_KEY); }catch(e){}
  const formatted=formatBackupDate(ts);
  el.innerText='Last backup: '+(formatted || 'Never');
}

function downloadBackup(){
  try{
    const data={};
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      data[k]=localStorage.getItem(k);
    }
    const nowTs=Date.now();
    const backup={
      app:'Fuel Dip Calculator',
      exportedAt:new Date(nowTs).toISOString(),
      data:data
    };
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const stamp=new Date(nowTs).toISOString().slice(0,19).replace(/[:T]/g,'-');
    const a=document.createElement('a');
    a.href=url;
    a.download='fuel-dip-backup-'+stamp+'.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); },1000);

    try{ localStorage.setItem(BACKUP_TIME_KEY,String(nowTs)); }catch(e){}
    renderLastBackupInfo();
  }catch(e){
    alert('Backup download nahi ho saka. Dobara koshish karein.');
  }
}

function triggerRestoreFile(){
  const input=document.getElementById('restoreFileInput');
  if(input) input.click();
}

function restoreBackupFile(input){
  const file=input.files && input.files[0];
  if(!file) return;

  const reader=new FileReader();
  reader.onload=function(e){
    let parsed;
    try{
      parsed=JSON.parse(e.target.result);
    }catch(err){
      alert('Ye sahi backup file nahi hai.');
      input.value='';
      return;
    }

    if(!parsed || typeof parsed.data!=='object' || parsed.data===null){
      alert('Ye sahi backup file nahi hai.');
      input.value='';
      return;
    }

    const itemCount=Object.keys(parsed.data).length;
    const whenText=parsed.exportedAt ? (formatBackupDate(new Date(parsed.exportedAt).getTime())||parsed.exportedAt) : 'unknown date';
    const ok=confirm('Backup file mili — '+whenText+' ki ('+itemCount+' items).\n\nYe maujooda data ko replace kar dega. Continue karein?');
    if(!ok){
      input.value='';
      return;
    }

    try{
      Object.keys(parsed.data).forEach(function(k){
        localStorage.setItem(k,parsed.data[k]);
      });
      alert('Backup restore ho gayi! App ab reload ho raha hai.');
      location.reload();
    }catch(err){
      alert('Restore karte waqt masla hua. Dobara koshish karein.');
    }
    input.value='';
  };
  reader.onerror=function(){
    alert('File parh nahi saki. Dobara koshish karein.');
    input.value='';
  };
  reader.readAsText(file);
}

/* ---------- Site Name & Address ---------- */
function applySiteDetails(){
  let name='', address='';
  try{
    name=localStorage.getItem(SITE_NAME_KEY)||'';
    address=localStorage.getItem(SITE_ADDRESS_KEY)||'';
  }catch(e){}

  const nameEl=document.getElementById('customerNameDisplay');
  if(nameEl && name){ nameEl.textContent=name; }

  const addrEl=document.getElementById('plateAddress');
  if(addrEl){
    if(address){
      addrEl.textContent=address;
      addrEl.style.display='block';
    }else{
      addrEl.style.display='none';
    }
  }

  // Reports panel top header
  const rName=document.getElementById('reportsSiteName');
  const rAddr=document.getElementById('reportsSiteAddress');
  if(rName){
    rName.textContent = name || (nameEl ? nameEl.textContent.trim() : '') || 'Fuel Dip Calculator';
  }
  if(rAddr){
    if(address){
      rAddr.textContent=address;
      rAddr.style.display='block';
    }else{
      rAddr.textContent='';
      rAddr.style.display='none';
    }
  }
}

function loadSiteDetailsIntoSettings(){
  const nameInput=document.getElementById('siteNameInput');
  const addrInput=document.getElementById('siteAddressInput');
  if(!nameInput || !addrInput) return;

  let savedName='', savedAddress='';
  try{
    savedName=localStorage.getItem(SITE_NAME_KEY)||'';
    savedAddress=localStorage.getItem(SITE_ADDRESS_KEY)||'';
  }catch(e){}

  const nameEl=document.getElementById('customerNameDisplay');
  nameInput.value=savedName || (nameEl ? nameEl.textContent.trim() : '');
  addrInput.value=savedAddress;

  const msg=document.getElementById('siteDetailsMsg');
  if(msg){ msg.innerText=''; msg.className='pin-setup-msg'; }
}

function saveSiteDetails(){
  const nameInput=document.getElementById('siteNameInput');
  const addrInput=document.getElementById('siteAddressInput');
  const msg=document.getElementById('siteDetailsMsg');

  const name=nameInput.value.trim();
  const address=addrInput.value.trim();

  if(name===''){
    msg.innerText='Site name khali nahi ho sakta.';
    msg.className='pin-setup-msg err';
    return;
  }

  try{
    localStorage.setItem(SITE_NAME_KEY,name);
    localStorage.setItem(SITE_ADDRESS_KEY,address);
  }catch(e){}

  applySiteDetails();
  msg.innerText='Site details save ho gayi.';
  msg.className='pin-setup-msg ok';
}

/* ---------- Bismillah splash screen ---------- */
function hideSplashAndReveal(){
  const splash=document.getElementById('splashScreen');
  applySiteDetails();
  checkLockOnLoad();
  if(!splash) return;
  splash.classList.add('splash-hide');
  setTimeout(function(){ splash.style.display='none'; },650);
}
applySiteDetails();
setTimeout(hideSplashAndReveal,Math.round(getSplashSeconds()*1000));

/* ---------- Dip Chart page (multi-tank calibration reference table) ---------- */
const CHART_TANKS={
  t50:{data:tank50, get label(){ return getTankName('t50'); }},
  t25:{data:tank25, get label(){ return getTankName('t25'); }}
};
let chartActiveTank='t50';
let chartSearchMode='mm';

function renderChartTable(data,containerId,numCols){
  const container=document.getElementById(containerId);
  if(!container) return;

  numCols=numCols||2;
  const perCol=Math.ceil(data.length/numCols);
  const chunks=[];
  for(let c=0;c<numCols;c++){
    chunks.push(data.slice(c*perCol,c*perCol+perCol));
  }

  let html='<table class="chart-table"><thead><tr>';
  for(let c=0;c<numCols;c++){
    html+='<th>Fill (mm)</th><th>Volume (L)</th>';
  }
  html+='</tr></thead><tbody>';

  for(let row=0;row<perCol;row++){
    html+='<tr>';
    for(let c=0;c<numCols;c++){
      const pair=chunks[c][row];
      if(pair){
        html+='<td data-mm="'+pair[0]+'">'+pair[0]+'</td><td>'+pair[1].toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})+'</td>';
      }else{
        html+='<td></td><td></td>';
      }
    }
    html+='</tr>';
  }
  html+='</tbody></table>';

  container.innerHTML=html;
}

function setChartTank(tankId){
  if(!CHART_TANKS[tankId]) return;
  chartActiveTank=tankId;

  document.querySelectorAll('.chart-tank-toggle .mode-btn').forEach(function(b){
    b.classList.toggle('is-active', b.dataset.tank===tankId);
  });

  renderChartTable(CHART_TANKS[tankId].data,'chartTableWrap',2);
  document.getElementById('chartSearchInput').value='';
  document.getElementById('chartSearchResult').innerHTML='';
  clearChartHighlight();
}

function setChartSearchMode(mode){
  chartSearchMode=mode;
  document.querySelectorAll('.chart-search-toggle .mode-btn').forEach(function(b){
    b.classList.toggle('is-active', b.dataset.mode===mode);
  });

  const input=document.getElementById('chartSearchInput');
  const icon=document.getElementById('chartSearchIcon');
  const suffix=document.getElementById('chartSearchSuffix');

  if(mode==='mm'){
    input.placeholder='Enter dip in mm';
    icon.innerText='📏';
    suffix.innerText='mm';
  }else{
    input.placeholder='Enter litres';
    icon.innerText='⛽';
    suffix.innerText='L';
  }

  input.value='';
  document.getElementById('chartSearchResult').innerHTML='';
  clearChartHighlight();
  input.focus();
}

function onChartSearch(){
  const data=CHART_TANKS[chartActiveTank].data;
  const input=document.getElementById('chartSearchInput');
  const resultEl=document.getElementById('chartSearchResult');
  const v=parseFloat(input.value);

  clearChartHighlight();

  if(isNaN(v)){
    resultEl.innerHTML='';
    return;
  }

  if(chartSearchMode==='mm'){
    const minMm=data[0][0], maxMm=data[data.length-1][0];
    if(v<minMm||v>maxMm){
      resultEl.innerHTML='<span class="chart-search-error">Out of range</span>';
      return;
    }
    const litres=interp(data,v);
    resultEl.innerHTML='📏 '+v+' mm&nbsp;→&nbsp;<strong>'+litres.toFixed(2)+' L</strong>';
    highlightNearestMm(v);
  }else{
    const minL=data[0][1], maxL=data[data.length-1][1];
    if(v<minL||v>maxL){
      resultEl.innerHTML='<span class="chart-search-error">Out of range</span>';
      return;
    }
    const reversed=data.map(function(p){ return [p[1],p[0]]; });
    const mm=interp(reversed,v);
    resultEl.innerHTML='⛽ '+v+' L&nbsp;→&nbsp;<strong>'+mm.toFixed(1)+' mm</strong>';
    highlightNearestMm(mm);
  }
}

function highlightNearestMm(mmValue){
  const wrap=document.getElementById('chartTableWrap');
  if(!wrap) return;

  let nearestTd=null, nearestDiff=Infinity;
  wrap.querySelectorAll('td[data-mm]').forEach(function(td){
    const diff=Math.abs(parseFloat(td.dataset.mm)-mmValue);
    if(diff<nearestDiff){ nearestDiff=diff; nearestTd=td; }
  });

  if(nearestTd){
    const tr=nearestTd.closest('tr');
    tr.classList.add('row-highlight');
    tr.scrollIntoView({block:'center',behavior:'smooth'});
  }
}

function clearChartHighlight(){
  document.querySelectorAll('.chart-table tr.row-highlight').forEach(function(tr){
    tr.classList.remove('row-highlight');
  });
}

renderChartTable(tank50,'chartTableWrap',2);

/* ---------- Copy Result to clipboard ---------- */
function copyResult(dipId, valueId, noteId, btnId, tankLabel){
  const dipEl = document.getElementById(dipId);
  const el = document.getElementById(valueId);
  const noteEl = noteId ? document.getElementById(noteId) : null;
  const btn = document.getElementById(btnId);
  if(!el) return;

  const dip = dipEl ? dipEl.value.trim() : '';
  const volume = el.textContent.trim();
  const note = noteEl ? noteEl.value.trim() : '';
  const now = new Date();
  const dayStr = formatDayShort(now);
  const dateTimeStr = formatDateDMY(now)+' '+formatTimeHM(now);

  let text = 'Tank: '+tankNameFromAny(tankLabel)+'\n'+
    'Dip: '+(dip!==''?dip+' mm':'—')+'\n'+
    'Available Fuel: '+volume+'\n'+
    'Note: '+(note!==''?note:'—')+'\n'+
    'Date & Time: '+dayStr+', '+dateTimeStr;

  const showCopied = function(){
    if(!btn) return;
    if(!btn.dataset.label) btn.dataset.label = btn.innerHTML;
    btn.innerHTML = '✅ Copied!';
    btn.classList.add('is-copied');
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(function(){
      btn.innerHTML = btn.dataset.label;
      btn.classList.remove('is-copied');
    }, 1500);
  };

  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(showCopied).catch(function(){
      fallbackCopy(text, showCopied);
    });
  } else {
    fallbackCopy(text, showCopied);
  }
}

function fallbackCopy(text, done){
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try{ document.execCommand('copy'); }catch(e){}
  document.body.removeChild(ta);
  if(done) done();
}

/* ---------- Bottom nav — tab panel switcher ---------- */
function showPanel(navId){
  document.querySelectorAll('.app-panel[data-panel]').forEach(function(panel){
    panel.style.display=(panel.dataset.panel===navId)?'flex':'none';
  });
  document.querySelectorAll('.bottom-nav .nav-item[data-nav]').forEach(function(item){
    item.classList.toggle('is-active', item.dataset.nav===navId);
  });
  // menu scroll ho to active module nazar mein le aao
  try{
    const nav=document.getElementById('bottomNav');
    const act=nav && nav.querySelector('.nav-item.is-active');
    if(nav && act && nav.scrollWidth>nav.clientWidth){
      const l=act.offsetLeft, r=l+act.offsetWidth;
      if(l<nav.scrollLeft) nav.scrollLeft=l-8;
      else if(r>nav.scrollLeft+nav.clientWidth) nav.scrollLeft=r-nav.clientWidth+8;
    }
  }catch(e){}
  if(navId==='navReports'){
    applySiteDetails();
    renderHistory();
    renderStockHistory();
    renderUnloadHistory();
    try{ renderShiftHistory(); }catch(e){}
  }
  if(navId==='navShift'){
    try{ onShiftPanelOpen(); }catch(e){}
  }
}

/* ---------- Reports Module: switch between Reading / Stock / Unloading tabs ---------- */
function setReportsTab(tab){
  document.querySelectorAll('#reportsTabToggle .mode-btn').forEach(function(b){
    b.classList.toggle('is-active', b.dataset.rtab===tab);
  });
  const map={reading:'reportsTabReading', stock:'reportsTabStock', unload:'reportsTabUnload', shift:'reportsTabShift'};
  Object.keys(map).forEach(function(key){
    const el=document.getElementById(map[key]);
    if(el) el.style.display=(key===tab)?'block':'none';
  });
  if(tab==='reading') renderHistory();
  if(tab==='stock') renderStockHistory();
  if(tab==='unload') renderUnloadHistory();
  if(tab==='shift'){ try{ renderShiftHistory(); }catch(e){} }
}

/* ================= Stock Management ================= */
const STOCK_HISTORY_KEY='fuelStockHistory';
const STOCK_HISTORY_LIMIT=1000;

function fmtStockNum(x){
  if(x==null||isNaN(x)) return '0.00';
  return x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
}

function calcStock(){
  const opening=parseFloat(document.getElementById('sk_opening').value)||0;
  const arrival=parseFloat(document.getElementById('sk_arrival').value)||0;
  const sale=parseFloat(document.getElementById('sk_sale').value)||0;
  const dipInput=parseFloat(document.getElementById('sk_dipStock').value);

  const total=opening+arrival;
  const balance=total-sale;
  const dipStock=isNaN(dipInput)?null:dipInput;
  const stEx=dipStock!=null?(dipStock-balance):null;

  document.getElementById('sk_total').innerText=fmtStockNum(total);
  document.getElementById('sk_balance').innerText=fmtStockNum(balance);
  const stExEl=document.getElementById('sk_stEx');
  stExEl.innerText=stEx!=null?(stEx>=0?'+':'')+fmtStockNum(stEx):'0.00';
  stExEl.classList.toggle('is-excess', stEx!=null && stEx>0);
  stExEl.classList.toggle('is-short', stEx!=null && stEx<0);
}

function gatherStockData(){
  return {
    date: document.getElementById('sk_date').value || new Date().toISOString().slice(0,10),
    product: document.getElementById('sk_product').value.trim(),
    desc: document.getElementById('sk_desc').value.trim(),
    opening: document.getElementById('sk_opening').value || '0',
    arrival: document.getElementById('sk_arrival').value || '0',
    total: document.getElementById('sk_total').innerText,
    sale: document.getElementById('sk_sale').value || '0',
    balance: document.getElementById('sk_balance').innerText,
    dipStock: document.getElementById('sk_dipStock').value || '',
    tankId: (document.getElementById('sk_tank')&&document.getElementById('sk_tank').value) || 't50',
    stEx: document.getElementById('sk_stEx').innerText,
    savedAt: formatDateDMY(new Date())+' '+formatTimeHM(new Date())
  };
}

function clearStockForm(){
  document.getElementById('sk_date').value=new Date().toISOString().slice(0,10);
  document.getElementById('sk_desc').value='';
  document.getElementById('sk_opening').value='';
  document.getElementById('sk_arrival').value='';
  document.getElementById('sk_sale').value='';
  document.getElementById('sk_dipStock').value='';
  document.getElementById('sk_dipMM').value='';
  if(document.getElementById('sk_tank')) document.getElementById('sk_tank').value='t50';
  calcStock();
  autoFillOpeningFromLastBalance();
}

function loadStockHistory(){
  try{ return JSON.parse(localStorage.getItem(STOCK_HISTORY_KEY))||[]; }catch(e){ return []; }
}
function persistStockHistory(list){
  try{ localStorage.setItem(STOCK_HISTORY_KEY,JSON.stringify(list)); }catch(e){}
}

function saveStockEntry(){
  calcStock();
  const d=gatherStockData();
  if(!d.product){
    alert('Product ka naam zaroor darj karein.');
    return;
  }
  const list=loadStockHistory();
  list.unshift(d);
  if(list.length>STOCK_HISTORY_LIMIT) list.length=STOCK_HISTORY_LIMIT;
  persistStockHistory(list);
  renderStockHistory();
  alert('Stock entry save ho gayi.');
}

function clearStockHistory(){
  const list=loadStockHistory();
  if(list.length===0) return;
  if(!confirm('Clear all '+list.length+' stock entries?\n\nThis cannot be undone.')) return;
  persistStockHistory([]);
  renderStockHistory();
}

function deleteStockEntry(index){
  const list=loadStockHistory();
  if(index<0||index>=list.length) return;
  const e=list[index];
  if(!confirm('Delete this stock entry?\n\n'+(e.product||'')+' — '+e.date)) return;
  list.splice(index,1);
  persistStockHistory(list);
  renderStockHistory();
}

function getFilteredStockList(){
  const range=getRangeValues('sk_rangeFrom','sk_rangeTo');
  const list=loadStockHistory();
  const filtered=list.map(function(e,i){ return {e:e,idx:i}; }).filter(function(o){
    return isoInRange(o.e.date,range);
  });
  return {list:filtered,range:range};
}

function renderStockHistory(){
  renderEntryCounts();
  const container=document.getElementById('stockHistoryList');
  if(!container) return;
  const {list,range}=getFilteredStockList();
  const noteEl=document.getElementById('sk_rangeNote');
  if(noteEl) noteEl.textContent='Showing: '+rangeLabel(range)+' ('+list.length+' entries)';

  if(list.length===0){
    container.innerHTML='<div class="history-empty">No stock entries saved for this date range.</div>';
    return;
  }

  let html='<div class="stock-report-table-wrap"><table class="stock-report-table">'+
    '<thead><tr><th>Date</th><th>Product</th><th>Description</th><th>Opening</th><th>Arrival</th>'+
    '<th>Total</th><th>Sale</th><th>Balance</th><th>Dip Stock</th><th>Sh/Ex</th><th></th></tr></thead><tbody>';

  list.forEach(function(o){
    const e=o.e, i=o.idx;
    const isShort=(e.stEx||'').trim().startsWith('-');
    html+='<tr onclick="showStockImage('+i+')" role="button" tabindex="0" aria-label="View this stock entry as image">'+
      '<td>'+escapeHtml(formatDMYShort(e.date))+'</td>'+
      '<td>'+escapeHtml(e.product||'—')+'</td>'+
      '<td>'+escapeHtml(e.desc||'')+'</td>'+
      '<td>'+escapeHtml(e.opening||'0')+'</td>'+
      '<td>'+escapeHtml(e.arrival||'0')+'</td>'+
      '<td>'+escapeHtml(e.total||'0.00')+'</td>'+
      '<td>'+escapeHtml(e.sale||'0')+'</td>'+
      '<td>'+escapeHtml(e.balance||'0.00')+'</td>'+
      '<td>'+escapeHtml(e.dipStock||'')+'</td>'+
      '<td class="'+(isShort?'is-short-text':'is-excess-text')+'">'+escapeHtml(e.stEx||'0.00')+'</td>'+
      '<td class="row-actions">'+
        '<button type="button" onclick="event.stopPropagation();openEditStock('+i+')" aria-label="Edit this entry">✏️</button>'+
        '<button type="button" onclick="event.stopPropagation();deleteStockEntry('+i+')" aria-label="Delete this entry">✕</button>'+
      '</td>'+
    '</tr>';
  });

  html+='</tbody></table></div>';
  container.innerHTML=html;
  renderEntryCounts();
}

/* ---------- Edit a saved stock entry ---------- */
let editingStockIndex=-1;

function openEditStock(index){
  const list=loadStockHistory();
  const e=list[index];
  if(!e) return;
  editingStockIndex=index;
  document.getElementById('es_date').value=e.date||'';
  const prodSel=document.getElementById('es_product');
  if(e.product && ![...prodSel.options].some(function(o){return o.value===e.product;})){
    const opt=document.createElement('option');
    opt.value=e.product; opt.textContent=e.product+' (removed)';
    prodSel.appendChild(opt);
  }
  prodSel.value=e.product||'';
  document.getElementById('es_desc').value=e.desc||'';
  document.getElementById('es_opening').value=(e.opening||'0').toString().replace(/,/g,'');
  document.getElementById('es_arrival').value=(e.arrival||'0').toString().replace(/,/g,'');
  document.getElementById('es_sale').value=(e.sale||'0').toString().replace(/,/g,'');
  document.getElementById('es_dipStock').value=(e.dipStock||'').toString().replace(/,/g,'');
  if(document.getElementById('es_tank')) document.getElementById('es_tank').value=e.tankId||'t50';
  document.getElementById('es_dipMM').value='';
  const msg=document.getElementById('editStockMsg');
  if(msg) msg.textContent='';
  document.getElementById('editStockModal').style.display='flex';
}
function closeEditStock(){
  document.getElementById('editStockModal').style.display='none';
  editingStockIndex=-1;
}
function closeEditStockOnBg(evt){
  if(evt.target && evt.target.id==='editStockModal') closeEditStock();
}
function saveEditStock(){
  if(editingStockIndex<0) return;
  const list=loadStockHistory();
  const old=list[editingStockIndex];
  if(!old) return;

  const rawDate=document.getElementById('es_date').value;
  const product=document.getElementById('es_product').value.trim();
  const desc=document.getElementById('es_desc').value.trim();
  const opening=parseFloat(document.getElementById('es_opening').value)||0;
  const arrival=parseFloat(document.getElementById('es_arrival').value)||0;
  const sale=parseFloat(document.getElementById('es_sale').value)||0;
  const dipInput=parseFloat(document.getElementById('es_dipStock').value);
  const msg=document.getElementById('editStockMsg');

  if(!product){
    if(msg) msg.textContent='Product ka naam zaroor darj karein.';
    return;
  }

  const total=opening+arrival;
  const balance=total-sale;
  const dipStock=isNaN(dipInput)?null:dipInput;
  const stEx=dipStock!=null?(dipStock-balance):null;

  const updated={
    date: rawDate||old.date,
    product: product,
    desc: desc,
    opening: document.getElementById('es_opening').value||'0',
    arrival: document.getElementById('es_arrival').value||'0',
    total: fmtStockNum(total),
    sale: document.getElementById('es_sale').value||'0',
    balance: fmtStockNum(balance),
    dipStock: document.getElementById('es_dipStock').value||'',
    tankId: (document.getElementById('es_tank')&&document.getElementById('es_tank').value) || old.tankId || 't50',
    stEx: stEx!=null?(stEx>=0?'+':'')+fmtStockNum(stEx):'0.00',
    savedAt: old.savedAt
  };

  const changedFields=[];
  const labels={date:'Date',product:'Product',desc:'Description',opening:'Opening',arrival:'Arrival',sale:'Sale',dipStock:'Dip Stock'};
  Object.keys(labels).forEach(function(k){
    if(String(old[k]||'')!==String(updated[k]||'')) changedFields.push(labels[k]);
  });

  if(changedFields.length){
    updated.editedAt=formatDateDMY(new Date())+' '+formatTimeHM(new Date());
    updated.editSummary='Updated: '+changedFields.join(', ');
  }else{
    updated.editedAt=old.editedAt;
    updated.editSummary=old.editSummary;
  }

  list[editingStockIndex]=updated;
  persistStockHistory(list);
  renderStockHistory();
  closeEditStock();
}

/* ---------- Stock exports (CSV / PDF / Excel / WhatsApp) ---------- */
function exportStockCSV(){
  const {list:filtered,range}=getFilteredStockList();
  const list=filtered.map(o=>o.e);
  if(list.length===0){ alert('No stock entries saved for this date range — nothing to export.'); return; }

  const rows=[['Date Range',rangeLabel(range)],[]];
  rows.push(['Date','Product','Description','Opening','Arrival','Total','Sale','Balance','Dip Stock','Short/Excess']);
  list.forEach(e=>rows.push([formatDMYShort(e.date),e.product,e.desc||'',e.opening,e.arrival,e.total,e.sale,e.balance,e.dipStock,e.stEx]));

  const csvContent=rows.map(r=>r.map(csvEscape).join(',')).join('\r\n');
  const blob=new Blob(['\ufeff'+csvContent],{type:'text/csv;charset=utf-8;'});
  const stamp=new Date().toISOString().slice(0,10);
  shareOrDownloadBlob(blob,'stock-register-'+stamp+'.csv','text/csv');
}

function exportStockPDF(){
  const {list:filtered,range}=getFilteredStockList();
  const list=filtered.map(o=>o.e);
  if(list.length===0){ alert('No stock entries saved for this date range — nothing to export.'); return; }
  if(!window.jspdf || !window.jspdf.jsPDF){
    alert('PDF export needs an internet connection to load the first time. Please check your connection and try again.');
    return;
  }

  const {jsPDF}=window.jspdf;
  const doc=new jsPDF();

  doc.setFontSize(16);
  doc.setTextColor(37,99,235);
  doc.text(getSiteName(),14,18);
  doc.setFontSize(11);
  doc.setTextColor(100,100,100);
  doc.text('Stock Management Register',14,25);
  doc.setFontSize(9);
  doc.text('Generated: '+formatDateTimeDMY(new Date())+'   |   Date Range: '+rangeLabel(range),14,31);

  const rows=list.map(e=>[formatDMYShort(e.date),e.product,e.desc||'',e.opening,e.arrival,e.total,e.sale,e.balance,e.dipStock,e.stEx]);

  doc.autoTable({
    startY:36,
    head:[['Date','Product','Description','Opening','Arrival','Total','Sale','Balance','Dip Stock','Sh/Ex']],
    body:rows,
    headStyles:{fillColor:[37,99,235]},
    styles:{fontSize:8}
  });

  const stamp=new Date().toISOString().slice(0,10);
  const blob=doc.output('blob');
  shareOrDownloadBlob(blob,'stock-register-'+stamp+'.pdf','application/pdf');
}

function exportStockExcel(){
  const {list:filtered,range}=getFilteredStockList();
  const list=filtered.map(o=>o.e);
  if(list.length===0){ alert('No stock entries saved for this date range — nothing to export.'); return; }
  if(!window.XLSX){
    alert('Excel export needs an internet connection to load the first time. Please check your connection and try again.');
    return;
  }

  const rows=[['Date Range',rangeLabel(range)],[]];
  rows.push(['Date','Product','Description','Opening','Arrival','Total','Sale','Balance','Dip Stock','Short/Excess']);
  list.forEach(e=>rows.push([formatDMYShort(e.date),e.product,e.desc||'',e.opening,e.arrival,e.total,e.sale,e.balance,e.dipStock,e.stEx]));

  const ws=XLSX.utils.aoa_to_sheet(rows);
  ws['!cols']=[{wch:12},{wch:16},{wch:16},{wch:10},{wch:10},{wch:10},{wch:10},{wch:10},{wch:10},{wch:10}];
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Stock Register');

  const stamp=new Date().toISOString().slice(0,10);
  const wbout=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  const blob=new Blob([wbout],{type:'application/octet-stream'});
  shareOrDownloadBlob(blob,'stock-register-'+stamp+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

function shareStockWhatsApp(){
  const {list:filtered,range}=getFilteredStockList();
  const list=filtered.map(o=>o.e);
  if(list.length===0){ alert('No stock entries saved for this date range — nothing to share.'); return; }

  const recent=list.slice(0,20);
  let msg='*'+getSiteName()+' — Stock Register*\n';
  msg+='Date Range: '+rangeLabel(range)+'\n\n';
  recent.forEach(e=>{
    msg+='• '+e.product+' ('+formatDMYShort(e.date)+') — Bal: '+e.balance+' | Dip: '+(e.dipStock||'-')+' | Sh/Ex: '+e.stEx+'\n';
  });
  msg+='\nSent from Fuel Dip Calculator app.';

  const url='https://api.whatsapp.com/send?text='+encodeURIComponent(msg);
  window.open(url,'_blank','noopener');
}

/* ---------- Print stock entry ---------- */
function printStock(){
  calcStock();
  const d=gatherStockData();
  const w=window.open('','_blank');
  if(!w){ alert('Popup blocked. Please allow popups to print.'); return; }

  const html='<!doctype html><html><head><meta charset="utf-8"><title>Stock Entry</title>'+
    '<style>'+
    'body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#1a1a1a;}'+
    'h2{background:#37474f;color:#fff;padding:12px 14px;margin:0 0 16px;border-radius:6px;font-size:18px;}'+
    'table{width:100%;border-collapse:collapse;margin-bottom:16px;}'+
    'td,th{border:1px solid #999;padding:8px 10px;font-size:14px;}'+
    'td:first-child{font-weight:700;background:#f3f3f3;width:42%;}'+
    '.total-row td{font-weight:800;background:#fff8e1;}'+
    'p.foot{font-size:11px;color:#777;margin-top:20px;}'+
    '</style></head><body>'+
    '<h2>Stock Management Entry</h2>'+
    '<table>'+
      '<tr><td>Date</td><td>'+escapeHtml(isoToDMY(d.date))+'</td></tr>'+
      '<tr><td>Product</td><td>'+escapeHtml(d.product||'-')+'</td></tr>'+
      '<tr><td>Description</td><td>'+escapeHtml(d.desc||'-')+'</td></tr>'+
    '</table>'+
    '<table>'+
      '<tr><td>Opening</td><td>'+d.opening+'</td></tr>'+
      '<tr><td>Arrival</td><td>'+d.arrival+'</td></tr>'+
      '<tr class="total-row"><td>TOTAL</td><td>'+d.total+'</td></tr>'+
      '<tr><td>Sale</td><td>'+d.sale+'</td></tr>'+
      '<tr class="total-row"><td>BALANCE</td><td>'+d.balance+'</td></tr>'+
      '<tr><td>Dip Stock (Ltrs)</td><td>'+(d.dipStock||'-')+'</td></tr>'+
      '<tr class="total-row"><td>SHORT / EXCESS</td><td>'+d.stEx+'</td></tr>'+
    '</table>'+
    '<p class="foot">Generated: '+formatDateTimeDMY(new Date())+'</p>'+
    '</body></html>';

  w.document.write(html);
  w.document.close();
  w.onload=function(){ w.focus(); w.print(); };
}

function isoToDMY(iso){
  if(!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso||'-';
  const p=iso.split('-');
  const dd=new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));
  return isNaN(dd.getTime()) ? iso : formatDateDMY(dd);
}

/* ---------- Canvas helper: dashed horizontal separator line ---------- */
function drawDashedLine(ctx,x1,x2,y){
  ctx.save();
  ctx.strokeStyle='#cccccc';
  ctx.lineWidth=1;
  ctx.setLineDash([4,3]);
  ctx.beginPath();
  ctx.moveTo(x1,y);
  ctx.lineTo(x2,y);
  ctx.stroke();
  ctx.restore();
}

/* ---------- Share stock entry as image (thermal-invoice style, drawn on canvas) ---------- */
function buildStockReceiptCanvas(dataOverride){
  const d=dataOverride||gatherStockData();
  const isShort=(d.stEx||'').trim().startsWith('-');

  const W=576;
  const PAD=26;
  const rowH=32;

  const headRows=[
    ['Date', isoToDMY(d.date)],
    ['Product', d.product||'-'],
    ['Description', d.desc||'-']
  ];
  const figRows=[
    ['Opening', d.opening],
    ['Arrival', d.arrival],
    ['TOTAL', d.total],
    ['Sale', d.sale],
    ['BALANCE', d.balance],
    ['Dip Stock (Ltrs)', d.dipStock||'-'],
    ['SHORT / EXCESS', d.stEx]
  ];

  let H=PAD;
  H+=34;
  H+=16; H+=54;
  H+=16;
  H+=headRows.length*rowH;
  H+=16;
  H+=figRows.length*rowH;
  H+=16;
  H+=48+PAD;

  const scale=2;
  const canvas=document.createElement('canvas');
  canvas.width=W*scale;
  canvas.height=H*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);

  ctx.fillStyle='#ffffff';
  ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#1a1a1a';
  ctx.textBaseline='alphabetic';

  let y=PAD;
  ctx.textAlign='center';
  ctx.font='800 21px Arial, Helvetica, sans-serif';
  ctx.fillText(getSiteName(), W/2, y);
  y+=20;
  drawDashedLine(ctx,PAD,W-PAD,y);
  y+=30;
  ctx.font='800 17px Arial, Helvetica, sans-serif';
  ctx.fillText('STOCK MANAGEMENT ENTRY', W/2, y);
  y+=24;
  drawDashedLine(ctx,PAD,W-PAD,y);
  y+=26;

  ctx.textAlign='left';
  ctx.font='600 14.5px Arial, Helvetica, sans-serif';
  headRows.forEach(function(r){
    ctx.fillStyle='#5f6368';
    ctx.fillText(r[0], PAD, y);
    ctx.fillStyle='#1a1a1a';
    ctx.textAlign='right';
    ctx.fillText(String(r[1]), W-PAD, y);
    ctx.textAlign='left';
    y+=rowH;
  });

  drawDashedLine(ctx,PAD,W-PAD,y-10);
  y+=18;

  figRows.forEach(function(r,i){
    const isFinal=i===figRows.length-1;
    const isTotalLike = r[0]==='TOTAL' || r[0]==='BALANCE';
    ctx.font=(isFinal||isTotalLike?'800 15.5px Arial, Helvetica, sans-serif':'500 14.5px Arial, Helvetica, sans-serif');
    ctx.fillStyle = isFinal ? (isShort?'#dc2626':'#16a34a') : '#1a1a1a';
    ctx.fillText(r[0], PAD, y);
    ctx.textAlign='right';
    ctx.fillText(String(r[1]), W-PAD, y);
    ctx.textAlign='left';
    ctx.fillStyle='#1a1a1a';
    y+=rowH;
  });

  y+=6;
  drawDashedLine(ctx,PAD,W-PAD,y);
  y+=26;

  ctx.textAlign='center';
  ctx.font='400 12px Arial, Helvetica, sans-serif';
  ctx.fillStyle='#777';
  ctx.fillText('Generated: '+(d.savedAt||formatDateTimeDMY(new Date())), W/2, y);
  y+=18;
  ctx.fillText(d.editedAt?('Edited: '+(d.editSummary||'')+' — '+d.editedAt):(getSiteName()+' Fuel Dip Calculator'), W/2, y);

  return canvas;
}

function shareStockImage(){
  calcStock();
  try{
    const canvas=buildStockReceiptCanvas();
    canvas.toBlob(function(blob){
      if(!blob){ alert('Image nahi ban saki. Dobara koshish karein.'); return; }
      const stamp=formatDateDMY(new Date()).replace(/-/g,'');
      shareOrDownloadBlob(blob,'stock-entry-'+stamp+'.png','image/png');
    },'image/png');
  }catch(e){
    alert('Image banate waqt masla hua. Dobara koshish karein.');
  }
}

/* ---------- View a saved stock entry as an image (click on history row) ---------- */
function showStockImage(index){
  const list=loadStockHistory();
  const e=list[index];
  if(!e) return;
  try{
    const canvas=buildStockReceiptCanvas(e);
    const stamp=(e.date||formatDateDMY(new Date())).toString().replace(/[^0-9A-Za-z]/g,'');
    openImagePreview(canvas,'stock-entry-'+stamp+'.png');
  }catch(err){
    alert('Image banate waqt masla hua. Dobara koshish karein.');
  }
}

/* ---------- Build a receipt-style image for a saved reading (Tank dip) entry ---------- */
function buildReadingReceiptCanvas(e){
  const W=576;
  const PAD=26;
  const rowH=32;

  const rows=[
    ['Tank', entryTankName(e)||'-'],
    ['Dip', e.dip+' mm'],
    ['Available Fuel', e.volume||'-'],
    ['Day', e.day||'-'],
    ['Date & Time', e.time||'-']
  ];
  if(e.note) rows.push(['Note', e.note]);

  let H=PAD;
  H+=34;
  H+=16; H+=54;
  H+=16;
  H+=rows.length*rowH;
  H+=16;
  H+=48+PAD;
  if(e.editedAt) H+=18;

  const scale=2;
  const canvas=document.createElement('canvas');
  canvas.width=W*scale;
  canvas.height=H*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);

  ctx.fillStyle='#ffffff';
  ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#1a1a1a';
  ctx.textBaseline='alphabetic';

  let y=PAD;
  ctx.textAlign='center';
  ctx.font='800 21px Arial, Helvetica, sans-serif';
  ctx.fillText(getSiteName(), W/2, y);
  y+=20;
  drawDashedLine(ctx,PAD,W-PAD,y);
  y+=30;
  ctx.font='800 17px Arial, Helvetica, sans-serif';
  ctx.fillText('DIP READING ENTRY', W/2, y);
  y+=24;
  drawDashedLine(ctx,PAD,W-PAD,y);
  y+=26;

  ctx.textAlign='left';
  rows.forEach(function(r,i){
    const isVol = r[0]==='Available Fuel';
    ctx.font=(isVol?'800 15.5px Arial, Helvetica, sans-serif':'600 14.5px Arial, Helvetica, sans-serif');
    ctx.fillStyle = isVol ? '#16a34a' : '#5f6368';
    ctx.fillText(r[0], PAD, y);
    ctx.fillStyle = isVol ? '#16a34a' : '#1a1a1a';
    ctx.textAlign='right';
    const maxW=W-PAD*2-140;
    let val=String(r[1]);
    while(ctx.measureText(val).width>maxW && val.length>3){ val=val.slice(0,-1); }
    if(val!==String(r[1])) val=val.replace(/\s*$/,'')+'…';
    ctx.fillText(val, W-PAD, y);
    ctx.textAlign='left';
    y+=rowH;
  });

  y+=6;
  drawDashedLine(ctx,PAD,W-PAD,y);
  y+=26;

  ctx.textAlign='center';
  ctx.font='400 12px Arial, Helvetica, sans-serif';
  ctx.fillStyle='#777';
  ctx.fillText('Saved: '+(e.day?e.day+', ':'')+(e.time||''), W/2, y);
  y+=18;
  ctx.fillText(getSiteName()+' Fuel Dip Calculator', W/2, y);
  if(e.editedAt){
    y+=18;
    ctx.fillText('✏️ Edited: '+(e.editSummary||'')+' — '+e.editedAt, W/2, y);
  }

  return canvas;
}

/* ---------- View a saved reading entry as an image (click on history row) ---------- */
function showReadingImage(index){
  const list=loadHistory();
  const e=list[index];
  if(!e) return;
  try{
    const canvas=buildReadingReceiptCanvas(e);
    const stamp=(e.time||formatDateDMY(new Date())).toString().replace(/[^0-9A-Za-z]/g,'');
    openImagePreview(canvas,'reading-'+stamp+'.png');
  }catch(err){
    alert('Image banate waqt masla hua. Dobara koshish karein.');
  }
}

/* ---------- Generic image preview modal ---------- */
let previewImageBlob=null;
let previewImageFilename='entry.png';

function openImagePreview(canvas,filename){
  previewImageFilename=filename||'entry.png';
  canvas.toBlob(function(blob){
    if(!blob){ alert('Image nahi ban saki. Dobara koshish karein.'); return; }
    previewImageBlob=blob;
    const url=URL.createObjectURL(blob);
    const img=document.getElementById('imagePreviewImg');
    if(img){
      if(img.dataset.prevUrl) URL.revokeObjectURL(img.dataset.prevUrl);
      img.src=url;
      img.dataset.prevUrl=url;
    }
    const modal=document.getElementById('imagePreviewModal');
    if(modal) modal.style.display='flex';
  },'image/png');
}

function closeImagePreview(evt){
  if(evt && evt.target && evt.target.id!=='imagePreviewModal') return;
  const modal=document.getElementById('imagePreviewModal');
  if(modal) modal.style.display='none';
}

function downloadPreviewImage(){
  if(!previewImageBlob) return;
  const url=URL.createObjectURL(previewImageBlob);
  const a=document.createElement('a');
  a.href=url;
  a.download=previewImageFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sharePreviewImage(){
  if(!previewImageBlob) return;
  shareOrDownloadBlob(previewImageBlob,previewImageFilename,'image/png');
}

/* ---------- Init ---------- */
(function initStock(){
  const dateInput=document.getElementById('sk_date');
  if(dateInput && !dateInput.value){
    dateInput.value=new Date().toISOString().slice(0,10);
  }
  calcStock();
  renderStockHistory();
})();

/* ================= Stock Product List (Add / Edit / Remove) ================= */
const PRODUCT_LIST_KEY='stockProductList';
const DEFAULT_PRODUCTS=['Diesel Ultra','Diesel Storage','Super Plus'];

function loadProductList(){
  try{
    const list=JSON.parse(localStorage.getItem(PRODUCT_LIST_KEY));
    if(Array.isArray(list) && list.length) return list;
  }catch(e){}
  return DEFAULT_PRODUCTS.slice();
}
function persistProductList(list){
  try{ localStorage.setItem(PRODUCT_LIST_KEY,JSON.stringify(list)); }catch(e){}
}

function populateProductSelects(selectedValue){
  const list=loadProductList();
  ['sk_product','es_product'].forEach(function(id){
    const sel=document.getElementById(id);
    if(!sel) return;
    const prev=selectedValue!==undefined?selectedValue:sel.value;
    sel.innerHTML=list.map(function(p){ return '<option value="'+escapeHtml(p)+'">'+escapeHtml(p)+'</option>'; }).join('');
    if(list.indexOf(prev)!==-1) sel.value=prev;
  });
}

function openManageProducts(){
  renderProductManageList();
  const msg=document.getElementById('manageProductsMsg');
  if(msg) msg.textContent='';
  document.getElementById('newProductInput').value='';
  document.getElementById('manageProductsModal').style.display='flex';
}
function closeManageProducts(){
  document.getElementById('manageProductsModal').style.display='none';
  populateProductSelects();
  calcStock();
}
function closeManageProductsOnBg(evt){
  if(evt.target && evt.target.id==='manageProductsModal') closeManageProducts();
}

function renderProductManageList(){
  const container=document.getElementById('productManageList');
  if(!container) return;
  const list=loadProductList();

  if(list.length===0){
    container.innerHTML='<div class="history-empty">No products added yet.</div>';
    return;
  }

  container.innerHTML=list.map(function(p,i){
    return '<div class="product-manage-row">'+
      '<input type="text" class="settings-input product-edit-input" value="'+escapeHtml(p)+'" onchange="renameProduct('+i+',this.value)">'+
      '<button type="button" class="history-delete" onclick="removeProduct('+i+')" aria-label="Remove product">✕</button>'+
    '</div>';
  }).join('');
}

function addNewProduct(){
  const input=document.getElementById('newProductInput');
  const name=input.value.trim();
  const msg=document.getElementById('manageProductsMsg');
  if(!name){
    if(msg) msg.textContent='Product ka naam darj karein.';
    return;
  }
  const list=loadProductList();
  if(list.some(function(p){ return p.toLowerCase()===name.toLowerCase(); })){
    if(msg) msg.textContent='Ye product pehle se list mein maujood hai.';
    return;
  }
  list.push(name);
  persistProductList(list);
  input.value='';
  if(msg) msg.textContent='';
  renderProductManageList();
}

function renameProduct(index,newName){
  const name=newName.trim();
  const list=loadProductList();
  if(index<0||index>=list.length) return;
  if(!name){ renderProductManageList(); return; }
  list[index]=name;
  persistProductList(list);
}

function removeProduct(index){
  const list=loadProductList();
  if(index<0||index>=list.length) return;
  if(!confirm('Remove product "'+list[index]+'" from the list?\n\n(Saved stock entries won\'t be affected.)')) return;
  list.splice(index,1);
  persistProductList(list);
  renderProductManageList();
}

/* ---------- Dip (mm) → auto Dip Stock (Ltrs) ---------- */
function onStockDipMM(){
  const mmRaw=document.getElementById('sk_dipMM').value;
  const mm=parseFloat(mmRaw);
  const tankSel=document.getElementById('sk_tank');
  const tank=CHART_TANKS[tankSel?tankSel.value:'t50']||CHART_TANKS.t50;
  if(mmRaw!=='' && !isNaN(mm)){
    const ltrs=interp(tank.data,mm);
    if(ltrs!=null) document.getElementById('sk_dipStock').value=ltrs.toFixed(2);
  }
  calcStock();
}
function onEditStockDipMM(){
  const mmRaw=document.getElementById('es_dipMM').value;
  const mm=parseFloat(mmRaw);
  const tankSel=document.getElementById('es_tank');
  const tank=CHART_TANKS[tankSel?tankSel.value:'t50']||CHART_TANKS.t50;
  if(mmRaw!=='' && !isNaN(mm)){
    const ltrs=interp(tank.data,mm);
    if(ltrs!=null) document.getElementById('es_dipStock').value=ltrs.toFixed(2);
  }
}

(function initStockProducts(){
  populateProductSelects();
  autoFillOpeningFromLastBalance();
})();

/* ================= Stock: auto-fill Opening from last saved Balance ================= */
function getStockOpeningHintEl(){
  return document.getElementById('sk_openingHint');
}

function autoFillOpeningFromLastBalance(){
  const productSel=document.getElementById('sk_product');
  const openingInput=document.getElementById('sk_opening');
  if(!productSel||!openingInput) return;
  const product=productSel.value;
  const hint=getStockOpeningHintEl();
  if(!product){ if(hint) hint.textContent=''; return; }
  const list=loadStockHistory();
  const last=list.find(function(e){ return e.product===product; });
  if(last){
    const bal=parseFloat(String(last.balance||'').replace(/,/g,''));
    if(!isNaN(bal) && openingInput.value===''){
      openingInput.value=bal.toFixed(2);
      calcStock();
      if(hint) hint.textContent='Auto-filled from last balance ('+(last.date||'')+')';
      return;
    }
  }
  if(hint) hint.textContent='';
}

function onStockProductChange(){
  const openingInput=document.getElementById('sk_opening');
  if(openingInput) openingInput.value='';
  autoFillOpeningFromLastBalance();
  calcStock();
}

/* ================= Fuel Tanker Unloading Status ================= */
const UNLOAD_TANKS={
  t50:{data:tank50, get label(){ return getTankName('t50'); }},
  t25:{data:tank25, get label(){ return getTankName('t25'); }}
};
const UNLOAD_HISTORY_KEY='fuelTankerUnloadHistory';
const UNLOAD_HISTORY_LIMIT=1000;

function fmtNum(x){
  if(x==null||isNaN(x)) return '0.00';
  return x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
}

function calcUnload(){
  const tankSel=document.getElementById('ul_tank').value;
  const tank=UNLOAD_TANKS[tankSel];
  const curDip=parseFloat(document.getElementById('ul_curDip').value);
  const prvDip=parseFloat(document.getElementById('ul_prvDip').value);
  const saleInput=parseFloat(document.getElementById('ul_sale').value);
  const invInput=parseFloat(document.getElementById('ul_invStock').value);

  const curLtrs = isNaN(curDip)?null:interp(tank.data,curDip);
  const prvLtrs = isNaN(prvDip)?null:interp(tank.data,prvDip);

  document.getElementById('ul_curLtrs').innerText = curLtrs!=null ? fmtNum(curLtrs)+' L' : '— L';
  document.getElementById('ul_prvLtrs').innerText = prvLtrs!=null ? fmtNum(prvLtrs)+' L' : '— L';

  let balance=null;
  if(curLtrs!=null && prvLtrs!=null) balance=curLtrs-prvLtrs;
  document.getElementById('ul_balance').innerText = fmtNum(balance);

  const sale = isNaN(saleInput)?0:saleInput;
  const totalLiters = balance!=null ? balance+sale : null;
  document.getElementById('ul_totalLiters').innerText = fmtNum(totalLiters);
  document.getElementById('ul_totalStock').innerText = fmtNum(totalLiters);

  const invStock = isNaN(invInput)?null:invInput;
  let stEx=null;
  if(totalLiters!=null && invStock!=null) stEx = totalLiters - invStock;
  const stExEl=document.getElementById('ul_stEx');
  stExEl.innerText = stEx!=null ? (stEx>=0?'+':'')+fmtNum(stEx) : '0.00';
  stExEl.classList.toggle('is-excess', stEx!=null && stEx>0);
  stExEl.classList.toggle('is-short', stEx!=null && stEx<0);

  updateUnloadReceipt();
}

function clearUnloadForm(){
  if(!confirm('Sabhi fields clear kar dein?')) return;
  document.getElementById('ul_date').value=new Date().toISOString().slice(0,10);
  document.getElementById('ul_vendor').value='';
  document.getElementById('ul_vehicle').value='';
  document.getElementById('ul_driver').value='';
  document.getElementById('ul_contact').value='';
  document.getElementById('ul_tank').value='t50';
  document.getElementById('ul_curDip').value='';
  document.getElementById('ul_prvDip').value='';
  document.getElementById('ul_sale').value='';
  document.getElementById('ul_invStock').value='';
  calcUnload();
}

function gatherUnloadData(){
  const tankSel=document.getElementById('ul_tank').value;
  const tank=UNLOAD_TANKS[tankSel];
  const rawDate=document.getElementById('ul_date').value;
  let dateDisplay=rawDate || formatDateDMY(new Date());
  if(rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)){
    const parts=rawDate.split('-');
    const d=new Date(Number(parts[0]),Number(parts[1])-1,Number(parts[2]));
    if(!isNaN(d.getTime())) dateDisplay=formatDateDMY(d);
  }
  return {
    date: dateDisplay,
    dateRaw: rawDate || new Date().toISOString().slice(0,10),
    vendor: document.getElementById('ul_vendor').value.trim(),
    vehicle: document.getElementById('ul_vehicle').value.trim(),
    driver: document.getElementById('ul_driver').value.trim(),
    contact: document.getElementById('ul_contact').value.trim(),
    tankLabel: tank.label,
    tankId: tankSel,
    curDip: document.getElementById('ul_curDip').value,
    curLtrs: document.getElementById('ul_curLtrs').innerText,
    prvDip: document.getElementById('ul_prvDip').value,
    prvLtrs: document.getElementById('ul_prvLtrs').innerText,
    balance: document.getElementById('ul_balance').innerText,
    sale: document.getElementById('ul_sale').value || '0',
    totalLiters: document.getElementById('ul_totalLiters').innerText,
    totalStock: document.getElementById('ul_totalStock').innerText,
    invStock: document.getElementById('ul_invStock').value,
    stEx: document.getElementById('ul_stEx').innerText,
    savedAt: formatDateDMY(new Date())+' '+formatTimeHM(new Date())
  };
}

function updateUnloadReceipt(){
  const d=gatherUnloadData();
  document.getElementById('rc_date').innerText = d.date || '-';
  document.getElementById('rc_vendor').innerText = d.vendor || '-';
  document.getElementById('rc_vehicle').innerText = d.vehicle || '-';
  document.getElementById('rc_driver').innerText = d.driver || '-';
  document.getElementById('rc_contact').innerText = d.contact || '-';
  document.getElementById('rc_tank').innerText = d.tankLabel || '-';
  document.getElementById('rc_curDip').innerText = d.curDip? d.curDip+' mm':'-';
  document.getElementById('rc_curLtrs').innerText = d.curLtrs || '-';
  document.getElementById('rc_prvDip').innerText = d.prvDip? d.prvDip+' mm':'-';
  document.getElementById('rc_prvLtrs').innerText = d.prvLtrs || '-';
  document.getElementById('rc_balance').innerText = d.balance;
  document.getElementById('rc_sale').innerText = d.sale;
  document.getElementById('rc_totalLiters').innerText = d.totalLiters;
  document.getElementById('rc_totalStock').innerText = d.totalStock;
  document.getElementById('rc_invStock').innerText = d.invStock || '-';
  document.getElementById('rc_stEx').innerText = d.stEx;
  const footer=document.getElementById('rc_footer');
  if(footer) footer.innerText='Generated: '+formatDateTimeDMY(new Date());
  const site=getSiteHeaderText();
  const headEl=document.querySelector('#unloadReceipt .unload-receipt-head');
  if(headEl){
    headEl.innerText = (site.name ? site.name+' — ' : '') + 'Vehicle Unloading Tank Status';
  }
  let addrEl=document.getElementById('rc_site_address');
  if(!addrEl){
    addrEl=document.createElement('div');
    addrEl.id='rc_site_address';
    addrEl.className='reading-detail-addr';
    const head=document.querySelector('#unloadReceipt .unload-receipt-head');
    if(head && head.nextSibling) head.parentNode.insertBefore(addrEl, head.nextSibling);
    else if(head) head.parentNode.appendChild(addrEl);
  }
  if(site.address){ addrEl.textContent=site.address; addrEl.style.display='block'; }
  else { addrEl.textContent=''; addrEl.style.display='none'; }
}

/* ---------- Unload history (save / render / delete / clear) ---------- */
function loadUnloadHistory(){
  try{ return JSON.parse(localStorage.getItem(UNLOAD_HISTORY_KEY))||[]; }catch(e){ return []; }
}
function persistUnloadHistory(list){
  try{ localStorage.setItem(UNLOAD_HISTORY_KEY,JSON.stringify(list)); }catch(e){}
}

function saveUnloadEntry(){
  calcUnload();
  const d=gatherUnloadData();
  if(!d.vendor && !d.vehicle){
    alert('Vendor Name ya Vehicle No zaroor darj karein.');
    return;
  }
  const list=loadUnloadHistory();
  list.unshift(d);
  if(list.length>UNLOAD_HISTORY_LIMIT) list.length=UNLOAD_HISTORY_LIMIT;
  persistUnloadHistory(list);
  renderUnloadHistory();
  alert('Unloading record save ho gaya.');
}

function clearUnloadHistory(){
  const list=loadUnloadHistory();
  if(list.length===0) return;
  if(!confirm('Clear all '+list.length+' unloading records?\n\nThis cannot be undone.')) return;
  persistUnloadHistory([]);
  renderUnloadHistory();
}

function deleteUnloadEntry(index){
  const list=loadUnloadHistory();
  if(index<0||index>=list.length) return;
  const e=list[index];
  if(!confirm('Delete this unloading record?\n\n'+(e.vehicle||e.vendor||'')+' — '+e.date)) return;
  list.splice(index,1);
  persistUnloadHistory(list);
  renderUnloadHistory();
}

/* ---------- Edit a saved unloading record ---------- */
let editingUnloadIndex=-1;

function openEditUnload(index){
  const list=loadUnloadHistory();
  const e=list[index];
  if(!e) return;
  editingUnloadIndex=index;
  document.getElementById('eu_vendor').value=e.vendor||'';
  document.getElementById('eu_vehicle').value=e.vehicle||'';
  document.getElementById('eu_driver').value=e.driver||'';
  document.getElementById('eu_contact').value=e.contact||'';
  document.getElementById('eu_tank').value=unloadEntryTankId(e)||'t50';
  document.getElementById('eu_curDip').value=e.curDip||'';
  document.getElementById('eu_prvDip').value=e.prvDip||'';
  document.getElementById('eu_sale').value=(e.sale||'0').toString().replace(/,/g,'');
  document.getElementById('eu_invStock').value=(e.invStock||'').toString().replace(/,/g,'');
  document.getElementById('eu_date').value=e.dateRaw||'';
  const msg=document.getElementById('editUnloadMsg');
  if(msg) msg.textContent='';
  document.getElementById('editUnloadModal').style.display='flex';
}
function closeEditUnload(){
  document.getElementById('editUnloadModal').style.display='none';
  editingUnloadIndex=-1;
}
function closeEditUnloadOnBg(evt){
  if(evt.target && evt.target.id==='editUnloadModal') closeEditUnload();
}
function saveEditUnload(){
  if(editingUnloadIndex<0) return;
  const list=loadUnloadHistory();
  const old=list[editingUnloadIndex];
  if(!old) return;

  const tankSel=document.getElementById('eu_tank').value;
  const tank=UNLOAD_TANKS[tankSel];
  const curDip=parseFloat(document.getElementById('eu_curDip').value);
  const prvDip=parseFloat(document.getElementById('eu_prvDip').value);
  const sale=parseFloat(document.getElementById('eu_sale').value)||0;
  const invInput=parseFloat(document.getElementById('eu_invStock').value);
  const rawDate=document.getElementById('eu_date').value;

  const curLtrs=isNaN(curDip)?null:interp(tank.data,curDip);
  const prvLtrs=isNaN(prvDip)?null:interp(tank.data,prvDip);
  const balance=(curLtrs!=null&&prvLtrs!=null)?curLtrs-prvLtrs:null;
  const totalLiters=balance!=null?balance+sale:null;
  const invStock=isNaN(invInput)?null:invInput;
  const stEx=(totalLiters!=null&&invStock!=null)?totalLiters-invStock:null;

  let dateDisplay=rawDate||old.date;
  if(rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)){
    const parts=rawDate.split('-');
    const dd=new Date(Number(parts[0]),Number(parts[1])-1,Number(parts[2]));
    if(!isNaN(dd.getTime())) dateDisplay=formatDateDMY(dd);
  }

  const updated={
    date:dateDisplay,
    dateRaw:rawDate||old.dateRaw,
    vendor:document.getElementById('eu_vendor').value.trim(),
    vehicle:document.getElementById('eu_vehicle').value.trim(),
    driver:document.getElementById('eu_driver').value.trim(),
    contact:document.getElementById('eu_contact').value.trim(),
    tankLabel:tank.label,
    tankId:tankSel,
    curDip:document.getElementById('eu_curDip').value,
    curLtrs:curLtrs!=null?fmtNum(curLtrs)+' L':'— L',
    prvDip:document.getElementById('eu_prvDip').value,
    prvLtrs:prvLtrs!=null?fmtNum(prvLtrs)+' L':'— L',
    balance:fmtNum(balance),
    sale:document.getElementById('eu_sale').value||'0',
    totalLiters:fmtNum(totalLiters),
    totalStock:fmtNum(totalLiters),
    invStock:document.getElementById('eu_invStock').value,
    stEx:stEx!=null?(stEx>=0?'+':'')+fmtNum(stEx):'0.00',
    savedAt:old.savedAt
  };

  const changedFields=[];
  const labels={vendor:'Vendor',vehicle:'Vehicle No',driver:'Driver',contact:'Contact',tankLabel:'Tank',curDip:'Current Dip',prvDip:'Prv Dip',sale:'Sale Liters',invStock:'Inv Stock',date:'Date'};
  Object.keys(labels).forEach(function(k){
    const oldVal=(k==='tankLabel') ? unloadEntryTankName(old) : old[k];
    if(String(oldVal||'')!==String(updated[k]||'')) changedFields.push(labels[k]);
  });

  if(changedFields.length){
    updated.editedAt=formatDateDMY(new Date())+' '+formatTimeHM(new Date());
    updated.editSummary='Updated: '+changedFields.join(', ');
  }else{
    updated.editedAt=old.editedAt;
    updated.editSummary=old.editSummary;
  }

  list[editingUnloadIndex]=updated;
  persistUnloadHistory(list);
  renderUnloadHistory();
  closeEditUnload();
}

function getFilteredUnloadList(){
  const range=getRangeValues('ul_rangeFrom','ul_rangeTo');
  const list=loadUnloadHistory();
  const filtered=list.map(function(e,i){ return {e:e,idx:i}; }).filter(function(o){
    return isoInRange(o.e.dateRaw,range);
  });
  return {list:filtered,range:range};
}

function renderUnloadHistory(){
  renderEntryCounts();
  const container=document.getElementById('unloadHistoryList');
  if(!container) return;
  const {list,range}=getFilteredUnloadList();
  const noteEl=document.getElementById('ul_rangeNote');
  if(noteEl) noteEl.textContent='Showing: '+rangeLabel(range)+' ('+list.length+' entries)';

  if(list.length===0){
    container.innerHTML='<div class="history-empty">No unloading records saved for this date range.</div>';
    return;
  }

  container.innerHTML=list.map(function(o){
    const e=o.e, i=o.idx;
    return '<div class="history-row history-row-clickable" onclick="showUnloadImage('+i+')" title="Tap to view as image">'+
      '<span class="history-tank">'+escapeHtml(e.vehicle||e.vendor||'—')+'</span>'+
      '<span class="history-dip">'+escapeHtml(unloadEntryTankName(e))+'</span>'+
      '<span class="history-vol">'+escapeHtml(e.totalLiters||'0.00')+' L</span>'+
      '<span class="history-time">'+escapeHtml(e.date||'')+'</span>'+
      '<button type="button" class="history-edit" onclick="event.stopPropagation();openEditUnload('+i+')" aria-label="Edit this record">✏️</button>'+
      '<button type="button" class="history-delete" onclick="event.stopPropagation();deleteUnloadEntry('+i+')" aria-label="Delete this record">✕</button>'+
      (e.editedAt?'<span class="history-edited">✏️ Edited: '+escapeHtml(e.editSummary||'')+' — '+escapeHtml(e.editedAt)+'</span>':'')+
    '</div>';
  }).join('');
}

/* ---------- View a saved unloading entry as an image (click on history row) ---------- */
async function showUnloadImage(index){
  const list=loadUnloadHistory();
  if(index<0||index>=list.length) return;
  const e=list[index];
  const site=getSiteHeaderText();

  // Temporarily fill the off-screen receipt with the saved entry
  document.getElementById('rc_date').innerText = e.date || '-';
  document.getElementById('rc_vendor').innerText = e.vendor || '-';
  document.getElementById('rc_vehicle').innerText = e.vehicle || '-';
  document.getElementById('rc_driver').innerText = e.driver || '-';
  document.getElementById('rc_contact').innerText = e.contact || '-';
  document.getElementById('rc_tank').innerText = unloadEntryTankName(e) || '-';
  document.getElementById('rc_curDip').innerText = e.curDip? e.curDip+' mm':'-';
  document.getElementById('rc_curLtrs').innerText = e.curLtrs || '-';
  document.getElementById('rc_prvDip').innerText = e.prvDip? e.prvDip+' mm':'-';
  document.getElementById('rc_prvLtrs').innerText = e.prvLtrs || '-';
  document.getElementById('rc_balance').innerText = e.balance || '-';
  document.getElementById('rc_sale').innerText = e.sale || '-';
  document.getElementById('rc_totalLiters').innerText = e.totalLiters || '-';
  document.getElementById('rc_totalStock').innerText = e.totalStock || '-';
  document.getElementById('rc_invStock').innerText = e.invStock || '-';
  document.getElementById('rc_stEx').innerText = e.stEx || '-';
  const footer=document.getElementById('rc_footer');
  if(footer) footer.innerText='Saved: '+(e.savedAt||'')+' | Viewed: '+formatDateTimeDMY(new Date());
  const headEl=document.querySelector('#unloadReceipt .unload-receipt-head');
  if(headEl) headEl.innerText = (site.name ? site.name+' — ' : '') + 'Vehicle Unloading Tank Status';
  let addrEl=document.getElementById('rc_site_address');
  if(!addrEl){
    addrEl=document.createElement('div');
    addrEl.id='rc_site_address';
    addrEl.className='reading-detail-addr';
    if(headEl && headEl.nextSibling) headEl.parentNode.insertBefore(addrEl, headEl.nextSibling);
    else if(headEl) headEl.parentNode.appendChild(addrEl);
  }
  if(site.address){ addrEl.textContent=site.address; addrEl.style.display='block'; }
  else { addrEl.textContent=''; addrEl.style.display='none'; }

  if(!window.html2canvas){
    alert('Image view needs an internet connection to load the first time. Please check your connection and try again.');
    return;
  }
  const el=document.getElementById('unloadReceipt');
  try{
    const canvas=await html2canvas(el,{scale:2,backgroundColor:'#ffffff'});
    const stamp=(e.date||formatDateDMY(new Date())).toString().replace(/[^0-9A-Za-z]/g,'');
    openImagePreview(canvas,'unloading-'+stamp+'.png');
    // restore live receipt behind the scenes
    updateUnloadReceipt();
  }catch(err){
    alert('Image banate waqt masla hua. Dobara koshish karein.');
    updateUnloadReceipt();
  }
}

/* ---------- Print unloading status (opens print-ready window) ---------- */
function printUnload(){
  calcUnload();
  const d=gatherUnloadData();
  const w=window.open('','_blank');
  if(!w){ alert('Popup blocked. Please allow popups to print.'); return; }

  const site=getSiteHeaderText();
  const html='<!doctype html><html><head><meta charset="utf-8"><title>Unloading Status</title>'+
    '<style>'+
    'body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#1a1a1a;}'+
    'h2{background:#37474f;color:#fff;padding:12px 14px;margin:0 0 6px;border-radius:6px;font-size:18px;}'+
    '.site-addr{font-size:13px;color:#555;margin:0 0 14px;}'+
    'table{width:100%;border-collapse:collapse;margin-bottom:16px;}'+
    'td,th{border:1px solid #999;padding:8px 10px;font-size:14px;}'+
    'td:first-child{font-weight:700;background:#f3f3f3;width:42%;}'+
    'th{background:#eceff1;font-weight:700;}'+
    '.total-row td{font-weight:800;background:#fff8e1;}'+
    'p.foot{font-size:11px;color:#777;margin-top:20px;}'+
    '</style></head><body>'+
    '<h2>'+escapeHtml(site.name ? site.name+' — ' : '')+'Vehicle Unloading Tank Status</h2>'+
    (site.address?'<p class="site-addr">'+escapeHtml(site.address)+'</p>':'')+
    '<table>'+
      '<tr><td>Date</td><td>'+escapeHtml(d.date)+'</td></tr>'+
      '<tr><td>Vendor Name</td><td>'+escapeHtml(d.vendor||'-')+'</td></tr>'+
      '<tr><td>Vehicle No</td><td>'+escapeHtml(d.vehicle||'-')+'</td></tr>'+
      '<tr><td>Driver Name</td><td>'+escapeHtml(d.driver||'-')+'</td></tr>'+
      '<tr><td>Contact No</td><td>'+escapeHtml(d.contact||'-')+'</td></tr>'+
      '<tr><td>Unloading Tank</td><td>'+escapeHtml(d.tankLabel)+'</td></tr>'+
    '</table>'+
    '<table>'+
      '<tr><th>Description</th><th>Dips</th><th>Ltrs</th></tr>'+
      '<tr><td>Current Dip & Ltrs</td><td>'+(d.curDip?d.curDip+' mm':'-')+'</td><td>'+d.curLtrs+'</td></tr>'+
      '<tr><td>Prv Dip & Ltrs</td><td>'+(d.prvDip?d.prvDip+' mm':'-')+'</td><td>'+d.prvLtrs+'</td></tr>'+
      '<tr><td colspan="2">Balance Liters</td><td>'+d.balance+'</td></tr>'+
      '<tr><td colspan="2">Sale Liters</td><td>'+d.sale+'</td></tr>'+
      '<tr class="total-row"><td colspan="2">TOTAL LITERS</td><td>'+d.totalLiters+'</td></tr>'+
    '</table>'+
    '<table>'+
      '<tr><td>TOTAL STOCK</td><td>'+d.totalStock+'</td></tr>'+
      '<tr><td>INV STOCK</td><td>'+(d.invStock||'-')+'</td></tr>'+
      '<tr><td>ST / EX LITER</td><td>'+d.stEx+'</td></tr>'+
    '</table>'+
    '<p class="foot">Generated: '+formatDateTimeDMY(new Date())+'</p>'+
    '</body></html>';

  w.document.write(html);
  w.document.close();
  w.onload=function(){ w.focus(); w.print(); };
}

/* ---------- Share unloading status as image (PNG) ---------- */
async function shareUnloadImage(){
  calcUnload();
  if(!window.html2canvas){
    alert('Image share needs an internet connection to load the first time. Please check your connection and try again.');
    return;
  }
  const el=document.getElementById('unloadReceipt');
  try{
    const canvas=await html2canvas(el,{scale:2,backgroundColor:'#ffffff'});
    canvas.toBlob(function(blob){
      if(!blob) return;
      const stamp=formatDateDMY(new Date()).replace(/-/g,'');
      shareOrDownloadBlob(blob,'unloading-status-'+stamp+'.png','image/png');
    },'image/png');
  }catch(e){
    alert('Image banate waqt masla hua. Dobara koshish karein.');
  }
}

/* ---------- Init ---------- */
(function initUnload(){
  const dateInput=document.getElementById('ul_date');
  if(dateInput && !dateInput.value){
    dateInput.value=new Date().toISOString().slice(0,10);
  }
  calcUnload();
  renderUnloadHistory();
})();


/* ================= App version / last updated (values come from version.js) ================= */
(function initAppInfo(){
  // APP_LAST_UPDATED: 'YYYY-MM-DD' ya 'YYYY-MM-DD HH:MM'
  let txt=APP_LAST_UPDATED;
  try{
    const m=/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(APP_LAST_UPDATED);
    if(m){
      const d=new Date(m[1]+'T'+(m[2]?m[2]+':'+m[3]:'00:00')+':00');
      if(!isNaN(d.getTime())){
        txt=d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
        if(m[2]){
          let t;
          try{ t=formatTimeHM(d,false); }catch(e){ t=d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'}); }
          txt+=', '+t;
        }
      }
    }
  }catch(e){}
  document.querySelectorAll('[data-app-version]').forEach(el=>{ el.textContent=APP_VERSION; });
  document.querySelectorAll('[data-app-updated]').forEach(el=>{ el.textContent=txt; });
})();

/* ================= Modules On / Off + Position (Settings) ================= */
const MODULES_KEY='fuelDipModulesHidden';
const MODULES_ORDER_KEY='fuelDipModulesOrder';
const MODULE_LIST=[
  {nav:'navHome',    icon:'🏠', name:'Home'},
  {nav:'navTanks',   icon:'🛢', name:'Tanks'},
  {nav:'navReports', icon:'📊', name:'Reports'},
  {nav:'navChart',   icon:'📋', name:'Dip Chart'},
  {nav:'navStock',   icon:'📦', name:'Stock'},
  {nav:'navUnload',  icon:'🚛', name:'Unloading'},
  {nav:'navShift',   icon:'🕐', name:'Shift Closing'}
];
// Reports ke andar wale tabs jo module ke sath chupte hain
const MODULE_REPORT_TABS={ navTanks:'reading', navStock:'stock', navUnload:'unload', navShift:'shift' };

function getHiddenModules(){
  try{ const a=JSON.parse(localStorage.getItem(MODULES_KEY)||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; }
}
function getModuleOrder(){
  const all=MODULE_LIST.map(function(m){ return m.nav; });
  let saved=[];
  try{ saved=JSON.parse(localStorage.getItem(MODULES_ORDER_KEY)||'[]'); }catch(e){}
  if(!Array.isArray(saved)) saved=[];
  const out=saved.filter(function(n){ return all.indexOf(n)>=0; });
  all.forEach(function(n){ if(out.indexOf(n)<0) out.push(n); }); // naye modules aakhir mein
  return out;
}
function moduleInfo(nav){ return MODULE_LIST.filter(function(m){ return m.nav===nav; })[0]; }

function applyModules(){
  const hidden=getHiddenModules();
  const nav=document.getElementById('bottomNav');
  // position: module buttons ko order ke mutabiq lagao, Settings hamesha aakhir mein
  if(nav){
    const settingsBtn=nav.querySelector('.nav-item-btn');
    getModuleOrder().forEach(function(n){
      const btn=nav.querySelector('.nav-item[data-nav="'+n+'"]');
      if(btn) nav.insertBefore(btn, settingsBtn||null);
    });
  }
  document.querySelectorAll('.bottom-nav .nav-item[data-nav]').forEach(function(b){
    b.style.display = hidden.indexOf(b.dataset.nav)>=0 ? 'none' : '';
  });
  // Reports tabs
  let firstTab=null, activeHidden=false;
  Object.keys(MODULE_REPORT_TABS).forEach(function(n){
    const btn=document.querySelector('#reportsTabToggle .mode-btn[data-rtab="'+MODULE_REPORT_TABS[n]+'"]');
    if(!btn) return;
    const off=hidden.indexOf(n)>=0;
    btn.style.display=off?'none':'';
    if(off && btn.classList.contains('is-active')) activeHidden=true;
    if(!off && !firstTab) firstTab=MODULE_REPORT_TABS[n];
  });
  if(activeHidden && firstTab) setReportsTab(firstTab);
  return hidden;
}
// App khulte waqt: pehla ON module (order ke mutabiq) open ho
function openFirstModule(){
  const hidden=getHiddenModules();
  const first=getModuleOrder().filter(function(n){ return hidden.indexOf(n)<0; })[0];
  if(first) showPanel(first);
}
function ensureActiveVisible(){
  const hidden=getHiddenModules();
  const active=document.querySelector('.bottom-nav .nav-item.is-active[data-nav]');
  if(!active || hidden.indexOf(active.dataset.nav)>=0) openFirstModule();
}
function renderModuleSettings(){
  const box=document.getElementById('moduleCheckList');
  if(!box) return;
  const hidden=getHiddenModules();
  const order=getModuleOrder();
  box.innerHTML=order.map(function(n,i){
    const m=moduleInfo(n); if(!m) return '';
    const on=hidden.indexOf(n)<0;
    return '<div class="module-check'+(on?' is-on':'')+'">'+
      '<span class="module-pos">'+(i+1)+'</span>'+
      '<label class="module-check-main"><input type="checkbox" '+(on?'checked':'')+' onchange="onModuleToggle(\''+n+'\',this.checked,this)">'+
      '<span class="module-check-icon">'+m.icon+'</span><span class="module-check-name">'+m.name+'</span>'+
      '<span class="module-check-state">'+(on?'ON':'OFF')+'</span></label>'+
      '<span class="module-move">'+
        '<button type="button" class="module-move-btn" '+(i===0?'disabled':'')+' onclick="moveModule(\''+n+'\',-1)" aria-label="Upar / pehle">▲</button>'+
        '<button type="button" class="module-move-btn" '+(i===order.length-1?'disabled':'')+' onclick="moveModule(\''+n+'\',1)" aria-label="Neeche / baad mein">▼</button>'+
      '</span></div>';
  }).join('');
  const msg=document.getElementById('moduleMsg'); if(msg) msg.textContent='';
}
function moveModule(nav,dir){
  const order=getModuleOrder();
  const i=order.indexOf(nav), j=i+dir;
  if(i<0 || j<0 || j>=order.length) return;
  order[i]=order[j]; order[j]=nav;
  try{ localStorage.setItem(MODULES_ORDER_KEY,JSON.stringify(order)); }catch(e){}
  applyModules();
  renderModuleSettings();
}
function onModuleToggle(nav,on,el){
  let hidden=getHiddenModules().filter(function(n){ return n!==nav; });
  if(!on) hidden.push(nav);
  const visible=MODULE_LIST.filter(function(m){ return hidden.indexOf(m.nav)<0; }).length;
  if(visible===0){
    if(el) el.checked=true;
    const msg=document.getElementById('moduleMsg');
    if(msg){ msg.className='pin-setup-msg err'; msg.textContent='Kam az kam ek module ON hona zaroori hai.'; }
    return;
  }
  try{ localStorage.setItem(MODULES_KEY,JSON.stringify(hidden)); }catch(e){}
  applyModules();
  ensureActiveVisible();
  renderModuleSettings();
}
function resetModules(){
  try{ localStorage.removeItem(MODULES_KEY); localStorage.removeItem(MODULES_ORDER_KEY); }catch(e){}
  applyModules();
  renderModuleSettings();
}
applyModules();
openFirstModule();

/* ================= Settings Share — ek device ki settings doosre device par ================= */
// Sirf settings (data/history aur PIN shamil NAHI)
const SHARE_SETTING_KEYS=[
  'fuelDipSiteName','fuelDipSiteAddress','fuelDipTankNames',
  'fuelDipDateFormat','fuelDipTimeFormat','fuelDipLanguage','fuelDipColorScheme','fuelDipViewMode',
  'fuelDipNavStyle','fuelDipModulesHidden','fuelDipModulesOrder',
  'fuelDipSplashSeconds','fuelDipSplashImage',
  'fuelShiftStaff','stockProductList'
];
const SETTINGS_CODE_PREFIX='AMPSET1:';

function collectSettings(includeImage){
  const out={};
  SHARE_SETTING_KEYS.forEach(function(k){
    if(!includeImage && k==='fuelDipSplashImage') return;
    try{ const v=localStorage.getItem(k); if(v!==null) out[k]=v; }catch(e){}
  });
  return out;
}
function setSettingsShareMsg(t,cls){
  const el=document.getElementById('settingsShareMsg');
  if(el){ el.className='pin-setup-msg'+(cls?' '+cls:''); el.textContent=t||''; }
}
function exportSettingsFile(){
  const payload={ app:'Fuel Dip Calculator', type:'settings', version:(typeof APP_VERSION!=='undefined'?APP_VERSION:''), exportedAt:new Date().toISOString(), settings:collectSettings(true) };
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const stamp=formatDateDMY(new Date()).replace(/-/g,'');
  shareOrDownloadBlob(blob,'fuel-dip-settings-'+stamp+'.json','application/json');
  setSettingsShareMsg('Settings file ban gayi — doosre device par "Import Settings" se kholein.','ok');
}
function copySettingsCode(){
  const json=JSON.stringify(collectSettings(false));
  const code=SETTINGS_CODE_PREFIX+btoa(unescape(encodeURIComponent(json)));
  const done=function(){ setSettingsShareMsg('Settings code copy ho gaya — WhatsApp par bhej kar doosre device par "Paste Code" karein. (Splash image code mein shamil nahi, us ke liye file use karein.)','ok'); };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(code).then(done,function(){ fallbackCopy(code,done); });
  }else fallbackCopy(code,done);
}
function applyImportedSettings(obj,sourceText){
  if(!obj || typeof obj!=='object'){ setSettingsShareMsg('Ye sahi settings file/code nahi hai.','err'); return; }
  const keys=Object.keys(obj).filter(function(k){ return SHARE_SETTING_KEYS.indexOf(k)>=0; });
  if(!keys.length){ setSettingsShareMsg('Is file/code mein koi settings nahi mili.','err'); return; }
  if(!confirm(sourceText+' se '+keys.length+' settings mili hain.\n\nIs device ki settings in se badal jayengi (aap ka data/history safe rahega). Continue?')) return;
  try{
    keys.forEach(function(k){ localStorage.setItem(k,String(obj[k])); });
    alert('Settings apply ho gayi! App reload ho raha hai.');
    location.reload();
  }catch(e){ setSettingsShareMsg('Settings save karte waqt masla hua (storage full?).','err'); }
}
function triggerImportSettings(){
  const inp=document.getElementById('importSettingsInput');
  if(inp){ inp.value=''; inp.click(); }
}
function importSettingsFile(input){
  const file=input.files && input.files[0];
  if(!file) return;
  const r=new FileReader();
  r.onload=function(e){
    let parsed=null;
    try{ parsed=JSON.parse(e.target.result); }catch(err){}
    if(parsed && parsed.settings) applyImportedSettings(parsed.settings,'File');
    else if(parsed && parsed.data && parsed.app) applyImportedSettings(parsed.data,'Backup file'); // full backup se sirf settings
    else setSettingsShareMsg('Ye sahi settings file nahi hai.','err');
    input.value='';
  };
  r.readAsText(file);
}
function pasteSettingsCode(){
  const raw=prompt('Settings code yahan paste karein:');
  if(!raw) return;
  const t=raw.trim();
  if(t.indexOf(SETTINGS_CODE_PREFIX)!==0){ setSettingsShareMsg('Ye sahi settings code nahi hai.','err'); return; }
  try{
    const obj=JSON.parse(decodeURIComponent(escape(atob(t.slice(SETTINGS_CODE_PREFIX.length)))));
    applyImportedSettings(obj,'Code');
  }catch(e){ setSettingsShareMsg('Code poora copy nahi hua ya kharab hai — dobara copy karein.','err'); }
}

/* ================= Unloading: auto-suggest from saved history ================= */
(function initUnloadAutocomplete(){
  const FIELDS={ ul_vendor:'vendor', ul_vehicle:'vehicle', ul_driver:'driver', ul_contact:'contact' };
  const MAX_SHOW=6;
  const dd=document.getElementById('acDropdown');
  if(!dd) return;
  let activeInput=null;

  function esc(t){ return String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function norm(t){ return String(t||'').toLowerCase().replace(/[\s\-\.]/g,''); }

  // Unique values for a field, newest first, each with its latest full record
  function getSuggestions(key,query){
    const q=norm(query);
    if(!q) return [];
    const seen=new Set(), out=[];
    const list=(typeof loadUnloadHistory==='function')?loadUnloadHistory():[];
    for(const rec of list){
      const val=(rec[key]||'').trim();
      if(!val) continue;
      const nv=norm(val);
      if(seen.has(nv)) continue;
      seen.add(nv);
      if(nv.indexOf(q)!==-1 && nv!==q) out.push({value:val,rec:rec});
      if(out.length>=MAX_SHOW) break;
    }
    // prefix matches first
    out.sort((a,b)=>(norm(b.value).startsWith(q)?1:0)-(norm(a.value).startsWith(q)?1:0));
    return out;
  }

  function highlight(val,query){
    const i=val.toLowerCase().indexOf(String(query).trim().toLowerCase());
    if(i<0||!query.trim()) return esc(val);
    return esc(val.slice(0,i))+'<b>'+esc(val.slice(i,i+query.trim().length))+'</b>'+esc(val.slice(i+query.trim().length));
  }

  function position(input){
    const r=input.getBoundingClientRect();
    dd.style.left=r.left+'px';
    dd.style.width=r.width+'px';
    const spaceBelow=window.innerHeight-r.bottom;
    if(spaceBelow<200 && r.top>spaceBelow){
      dd.style.top='auto';
      dd.style.bottom=(window.innerHeight-r.top+4)+'px';
    }else{
      dd.style.bottom='auto';
      dd.style.top=(r.bottom+4)+'px';
    }
  }

  function hide(){ dd.style.display='none'; dd.innerHTML=''; activeInput=null; }

  function fillOthers(id,rec){
    // Vehicle ya Vendor select karne par baqi khali fields history se bhar do
    const order=['ul_vendor','ul_vehicle','ul_driver','ul_contact'];
    order.forEach(fid=>{
      if(fid===id) return;
      const el=document.getElementById(fid);
      if(el && !el.value.trim() && rec[FIELDS[fid]]) el.value=rec[FIELDS[fid]];
    });
  }

  function show(input){
    const key=FIELDS[input.id];
    const items=getSuggestions(key,input.value);
    if(!items.length){ hide(); return; }
    activeInput=input;
    dd.innerHTML=items.map((it,idx)=>{
      let sub='';
      if(input.id==='ul_vehicle') sub=[it.rec.vendor,it.rec.driver].filter(Boolean).join(' • ');
      else if(input.id==='ul_vendor') sub=[it.rec.vehicle,it.rec.driver].filter(Boolean).join(' • ');
      else if(input.id==='ul_driver') sub=[it.rec.vehicle,it.rec.contact].filter(Boolean).join(' • ');
      return '<button type="button" class="ac-item" data-i="'+idx+'">'+highlight(it.value,input.value)+(sub?'<span class="ac-sub">'+esc(sub)+'</span>':'')+'</button>';
    }).join('');
    dd._items=items;
    dd.style.display='block';
    position(input);
  }

  // pointerdown + preventDefault: input focus na jaye aur tap foran register ho
  dd.addEventListener('pointerdown',function(e){
    const btn=e.target.closest('.ac-item');
    if(!btn||!activeInput) return;
    e.preventDefault();
    const it=dd._items[Number(btn.getAttribute('data-i'))];
    const input=activeInput;
    input.value=it.value;
    if(input.id==='ul_vehicle'||input.id==='ul_vendor') fillOthers(input.id,it.rec);
    hide();
    if(typeof calcUnload==='function') calcUnload();
  });

  Object.keys(FIELDS).forEach(id=>{
    const el=document.getElementById(id);
    if(!el) return;
    el.setAttribute('autocomplete','off');
    el.addEventListener('input',()=>show(el));
    el.addEventListener('focus',()=>{ if(el.value.trim()) show(el); });
    el.addEventListener('blur',()=>setTimeout(()=>{ if(activeInput===el) hide(); },150));
  });
  window.addEventListener('scroll',()=>{ if(activeInput) hide(); },true);
  window.addEventListener('resize',hide);
})();


/* ---------- One-time migration: tag old saved entries with a tank id so a later rename updates them too ---------- */
(function migrateTankIds(){
  function mig(key,labelField){
    let list;
    try{ list=JSON.parse(localStorage.getItem(key)); }catch(e){ return false; }
    if(!Array.isArray(list)) return false;
    let changed=false;
    list.forEach(function(e){
      if(e && !e.tankId){
        const id=tankIdFromLabel(e[labelField]);
        if(id){ e.tankId=id; changed=true; }
      }
    });
    if(changed){ try{ localStorage.setItem(key,JSON.stringify(list)); }catch(e){} }
    return changed;
  }
  const a=mig('fuelDipHistory','tank');
  const b=mig('fuelTankerUnloadHistory','tankLabel');
  if(a||b){
    try{ renderHistory(); }catch(e){}
    try{ renderUnloadHistory(); }catch(e){}
  }
})();
