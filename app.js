
// ---- Data & storage ----
const VARIANTS = {
  Push: [
    ["Wyciskanie sztangi płasko (4x6-10)", "Wyciskanie hantli płasko (4x6-10)", "Maszyna chest press (4x6-10)"],
    ["Wyciskanie hantli skos górny (3x8-12)", "Wyciskanie sztangi skos górny (4x6-10)", "Maszyna incline press (3x8-12)"],
    ["Rozpiętki (3x12-15)", "Rozpiętki na linkach (3x12-15)", "Pec‑deck (3x12-15)"],
    ["Wyciskanie żołnierskie (4x6-10)", "Wyciskanie hantli siedząc (4x6-10)", "Maszyna shoulder press (4x6-10)"],
    ["Unoszenia bokiem (3x12-15)", "Unoszenia bokiem na linkach (3x12-15)"],
    ["Dipy (3x8-12)", "Prostowanie na wyciągu (3x10-15)", "Wyciskanie francuskie (3x8-12)"]
  ],
  Pull: [
    ["Podciąganie nachwytem (4x max 6-10)", "Ściąganie drążka szeroko (4x8-12)", "Podciąganie neutralne (4x max 6-10)"],
    ["Wiosłowanie sztangą (4x6-10)", "Wiosłowanie hantlami (4x8-12)", "T‑bar row (4x6-10)"],
    ["Ściąganie drążka (3x10-12)", "Pojedyncze ściąganie na wyciągu (3x10-12)", "Pulldown nachwytem (3x10-12)"],
    ["Wiosłowanie hantlem (3x8-12)", "Wiosłowanie na maszynie jednorącz (3x8-12)"],
    ["Face pull (3x12-15)", "Odwrócone rozpiętki na maszynie (3x12-15)"],
    ["Uginanie sztangą (3x8-12)", "Uginanie na modlitewniku (3x8-12)", "Uginanie z supinacją (3x10-12)"],
    ["Uginanie hantlami (3x10-15)", "Uginanie młotkowe (3x10-15)"]
  ],
  Legs: [
    ["Przysiady (4x6-10)", "Front squat (4x6-10)", "Goblet squat (4x10-12)"],
    ["Martwy ciąg rumuński (4x8-12)", "Hip thrust (4x8-12)", "Good morning (4x8-12)"],
    ["Wykroki chodzone (3x10-12)", "Bułgarskie przysiady (3x8-12)", "Split squat (3x8-12)"],
    ["Suwnica (3x10-12)", "Hack squat (3x8-12)"],
    ["Uginanie nóg leżąc (3x12-15)", "Uginanie siedząc (3x12-15)"],
    ["Wspięcia na palce stojąc (4x15-20)", "Wspięcia siedząc (4x15-20)"],
    ["Plank (3x max czasu)", "Brzuszki na wyciągu (3x15-20)", "Dead bug (3x12-15)"]
  ]
};

const KEY = 'ppl-tracker-v3';        // bump storage version
const BASE_KEY = 'ppl-baselines-v1'; // baselines per exercise name

function loadAll(){ try{ return JSON.parse(localStorage.getItem(KEY))||{entries:{}} }catch(e){ return {entries:{}} } }
function saveAll(db){ localStorage.setItem(KEY, JSON.stringify(db)); }
function loadBase(){ try{ return JSON.parse(localStorage.getItem(BASE_KEY))||{} }catch(e){ return {} } }
function saveBase(b){ localStorage.setItem(BASE_KEY, JSON.stringify(b)); }
function fmtKey(dateStr, day, week){ return `${dateStr}__${day}__w${week}`; }

// ---- Utils ----
function $(q, el=document){ return el.querySelector(q); }
function $all(q, el=document){ return Array.from(el.querySelectorAll(q)); }
function todayISO(){ const t=new Date(); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`; }

function isBaseLift(name){
  const needles = ["Wyciskanie sztangi", "Wyciskanie żołnierskie", "Przysiady", "Martwy ciąg", "Wiosłowanie sztangą"];
  return needles.some(n => name.includes(n));
}
function repWindow(name, week){
  if(week === 8) return isBaseLift(name) ? "6–8 (deload)" : "10–12 (deload)";
  if(isBaseLift(name)) return ([1,3,5,7].includes(week)) ? "6–8" : "8–10";
  return "12–15";
}
function weightForWeek(name, week, baseline){
  const base = Number(baseline || 0);
  if(!base) return "";
  let inc = 0;
  if(isBaseLift(name)){
    if(week >= 3) inc += 2.5;
    if(week >= 5) inc += 2.5;
    if(week >= 7) inc += 2.5;
  }else{
    if(week >= 3) inc += 1;
    if(week >= 5) inc += 1;
    if(week >= 7) inc += 1;
  }
  let w = base + inc;
  if(week === 8){ w = Math.max(0, Math.round((base * 0.8)*2)/2); }
  return Math.round(w*2)/2;
}

// ---- Journal with slot variants ----
function createSetRow(data={w:'', r:'', notes:''}){
  const row = document.createElement('div');
  row.className = 'set-row';
  row.innerHTML = `
    <input inputmode="decimal" placeholder="Ciężar" value="${data.w ?? ''}">
    <input inputmode="numeric" placeholder="Powtórzenia" value="${data.r ?? ''}">
    <input placeholder="Notatka (tempo, RPE...)" value="${data.notes ?? ''}">
    <button class="ghost remove">✕</button>
  `;
  row.querySelector('.remove').addEventListener('click', () => row.remove());
  return row;
}

function createSlot(day, slotIdx, savedSlot){
  const options = VARIANTS[day][slotIdx];
  const chosen = (savedSlot && savedSlot.name && options.includes(savedSlot.name)) ? savedSlot.name : options[0];
  const baseDB = loadBase();
  const baseline = baseDB[chosen] ?? "";

  const wrap = document.createElement('div');
  wrap.className = 'card';
  wrap.innerHTML = `
    <div class="exercise">
      <div class="name">Slot ${slotIdx+1}</div>
      <div class="badge">Ciężar</div>
      <div class="badge">Powtórzenia</div>
      <div class="badge">Notatka</div>
      <div></div>
      <header>Serie</header>
    </div>
    <div class="select-ex">
      <span class="small">Zmień ćwiczenie:</span>
      <select class="chooser"></select>
      <span class="badge">Target: <span class="repwin"></span></span>
      <span class="badge">Sugestia kg: <span class="sugg"></span></span>
    </div>
    <div class="small">Baza (T1): <input style="width:100px" inputmode="decimal" class="baseline" placeholder="np. 60" value="${baseline}">
      <span class="small" style="margin-left:6px;color:#9ca3af">Ćwiczenie: <b class="exname"></b></span>
    </div>
    <div class="sets"></div>
    <div class="footer">
      <button class="ghost add-set">+ Dodaj serię</button>
      <button class="ghost auto-fill">Auto‑wypełnij</button>
      <button class="ghost clear-ex">Wyczyść ćwiczenie</button>
    </div>
  `;

  // Fill chooser
  const chooser = wrap.querySelector('.chooser');
  options.forEach(n => {
    const opt = document.createElement('option');
    opt.textContent = n; opt.value = n;
    if(n === chosen) opt.selected = true;
    chooser.appendChild(opt);
  });
  wrap.querySelector('.exname').textContent = chosen;

  const setsBox = wrap.querySelector('.sets');
  const addBtn = wrap.querySelector('.add-set');
  const clearBtn = wrap.querySelector('.clear-ex');
  const autoBtn = wrap.querySelector('.auto-fill');

  const sets = savedSlot?.sets?.length ? savedSlot.sets : [{},{},{},{}];
  sets.forEach(s=> setsBox.appendChild(createSetRow(s)));

  function refreshBadges(){
    const week = Number($('#week').value);
    const name = chooser.value;
    const bInput = wrap.querySelector('.baseline');
    const bVal = bInput.value;
    const repwin = repWindow(name, week);
    const sugg = weightForWeek(name, week, bVal);
    wrap.querySelector('.repwin').textContent = repwin;
    wrap.querySelector('.sugg').textContent = (sugg !== "" ? `${sugg} kg` : "—");
    wrap.querySelector('.exname').textContent = name;
  }
  refreshBadges();

  addBtn.addEventListener('click', ()=> setsBox.appendChild(createSetRow({})));
  clearBtn.addEventListener('click', ()=> setsBox.innerHTML='');

  // Baseline save per exercise name
  wrap.querySelector('.baseline').addEventListener('change', (e)=>{
    const baseDB2 = loadBase();
    const name = chooser.value;
    const v = e.target.value.trim();
    if(v === "") delete baseDB2[name];
    else baseDB2[name] = v;
    saveBase(baseDB2);
    refreshBadges();
  });

  // When changing exercise, clear sets and load baseline for that name
  chooser.addEventListener('change', ()=>{
    setsBox.innerHTML='';
    [{},{},{},{}].forEach(s=> setsBox.appendChild(createSetRow(s)));
    const baseDB2 = loadBase();
    const name = chooser.value;
    const b = baseDB2[name] || "";
    wrap.querySelector('.baseline').value = b;
    refreshBadges();
    toast('Zmieniono ćwiczenie w slocie — wyczyściłem serie.');
  });

  // Auto fill based on suggestion
  autoBtn.addEventListener('click', ()=>{
    const week = Number($('#week').value);
    const name = chooser.value;
    const bVal = loadBase()[name] ?? "";
    const sugg = weightForWeek(name, week, bVal);
    Array.from(setsBox.querySelectorAll('.set-row')).forEach(r=>{
      const inputs = r.querySelectorAll('input');
      const w = inputs[0], reps = inputs[1];
      if(sugg !== "") w.value = sugg;
      const target = repWindow(name, week);
      if(target.includes("6–8")) reps.value = 7;
      else if(target.includes("8–10")) reps.value = 9;
      else if(target.includes("10–12")) reps.value = 11;
      else reps.value = "";
    });
  });

  return wrap;
}

function renderJournal(){
  const date = document.getElementById('date').value;
  const day = document.getElementById('day').value;
  const week = Number(document.getElementById('week').value);
  const root = document.getElementById('root');
  root.innerHTML='';
  const db = loadAll();
  const key = fmtKey(date, day, week);
  const saved = db.entries[key] || {};
  const slots = saved.slots || [];
  VARIANTS[day].forEach((_, idx) => {
    const savedSlot = slots[idx];
    root.appendChild(createSlot(day, idx, savedSlot));
  });
}

function saveToday(){
  const date = document.getElementById('date').value;
  const day = document.getElementById('day').value;
  const week = Number(document.getElementById('week').value);
  const db = loadAll();
  const key = fmtKey(date, day, week);
  const slots = [];
  Array.from(document.querySelectorAll('#root .card')).forEach(card => {
    const chooser = card.querySelector('.chooser');
    const name = chooser.value;
    const sets = Array.from(card.querySelectorAll('.set-row')).map(r => {
      const inputs = r.querySelectorAll('input');
      const w=inputs[0], rp=inputs[1], notes=inputs[2];
      return {w:w.value.trim(), r:rp.value.trim(), notes:notes.value.trim()};
    });
    slots.push({name, sets});
  });
  db.entries[key] = { slots };
  saveAll(db);
  toast('Zapisano ✅');
}

// ---- Progress (charts) ----
let chart;
function listAllExerciseNames(){
  const names = new Set();
  Object.values(VARIANTS).flat().forEach(slotList => slotList.forEach(arr => arr.forEach(n => names.add(n))));
  return Array.from(names);
}
function calcMetrics(exName){
  const db = loadAll();
  const points = [];
  for(const k of Object.keys(db.entries)){
    const entry = db.entries[k];
    const date = k.split('__')[0];
    // new format: entry.slots: [{name, sets}]
    if(entry.slots){
      entry.slots.forEach(s => {
        if(s.name !== exName) return;
        let topW = 0, topReps = 0, vol = 0;
        (s.sets||[]).forEach(a => {
          const w = parseFloat(a.w || '0'); const r = parseInt(a.r || '0',10);
          if(w>0 && r>0){
            vol += w*r;
            if(w > topW){ topW = w; topReps = r; }
          }
        });
        const e1rm = (topW>0 && topReps>0) ? Math.round((topW*(1+topReps/30))*2)/2 : 0;
        points.push({date, top_weight: topW, top_reps: topReps, volume: vol, e1rm});
      });
    } else {
      // backward compatibility (old format keyed by exercise name)
      const ex = entry[exName];
      if(ex){
        let topW = 0, topReps = 0, vol = 0;
        (ex.sets||[]).forEach(s => {
          const w = parseFloat(s.w || '0'); const r = parseInt(s.r || '0',10);
          if(w>0 && r>0){
            vol += w*r;
            if(w > topW){ topW = w; topReps = r; }
          }
        });
        const e1rm = (topW>0 && topReps>0) ? Math.round((topW*(1+topReps/30))*2)/2 : 0;
        points.push({date, top_weight: topW, top_reps: topReps, volume: vol, e1rm});
      }
    }
  }
  points.sort((a,b)=> a.date.localeCompare(b.date));
  return points;
}
function renderChart(){
  const ex = document.getElementById('exSelect').value;
  const metric = document.getElementById('metric').value;
  const pts = calcMetrics(ex);
  const labels = pts.map(p=>p.date);
  const data = pts.map(p=>p[metric]);
  const ctx = document.getElementById('chart').getContext('2d');
  if(chart) chart.destroy();
  chart = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [{ label: ex + ' — ' + document.querySelector(`#metric option[value="${metric}"]`).textContent, data }] },
    options: {
      responsive: true,
      plugins: { legend: { display: true } },
      scales: { x: { ticks: { autoSkip: true, maxTicksLimit: 10 } } }
    }
  });
}
function exportCSV(){
  const ex = document.getElementById('exSelect').value;
  const pts = calcMetrics(ex);
  let csv = "date,top_weight,top_reps,e1rm,volume\n";
  pts.forEach(p=> csv += `${p.date},${p.top_weight},${p.top_reps},${p.e1rm},${p.volume}\n`);
  const blob = new Blob([csv], {type:'text/csv'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'progress_'+ex.replace(/\s+/g,'_')+'.csv'; a.click();
}

// ---- Harmonogram (ICS) ----
function pad2(n){ return String(n).padStart(2,'0'); }
function dtLocalToICS(dt){ return dt.getFullYear()+pad2(dt.getMonth()+1)+pad2(dt.getDate())+'T'+pad2(dt.getHours())+pad2(dt.getMinutes())+'00'; }
function makeICS(){
  const dateStr = document.getElementById('schedDate').value || todayISO();
  const timeStr = document.getElementById('schedTime').value || '18:00';
  const [hh,mm] = timeStr.split(':').map(x=>parseInt(x,10));
  const chosen = Array.from(document.querySelectorAll('.wd:checked')).map(c => c.value);
  const mapName = {MO:'Push', WE:'Pull', FR:'Legs', TU:'Push', TH:'Pull', SA:'Legs', SU:'Push'};
  let ics = "BEGIN:VCALENDAR\\nVERSION:2.0\\nCALSCALE:GREGORIAN\\nPRODID:-//PPL Pro//PL\\n";
  chosen.forEach(day => {
    const start = new Date(dateStr+"T00:00:00");
    const wanted = ['SU','MO','TU','WE','TH','FR','SA'].indexOf(day);
    let d = new Date(start);
    while(d.getDay() !== wanted){ d.setDate(d.getDate()+1); }
    d.setHours(hh,mm,0,0);
    const dtstart = dtLocalToICS(d);
    const title = "Trening: "+(mapName[day]||'PPL');
    ics += "BEGIN:VEVENT\\n";
    ics += "DTSTART:"+dtstart+"\\n";
    ics += "DURATION:PT90M\\n";
    ics += "RRULE:FREQ=WEEKLY;BYDAY="+day+"\\n";
    ics += "SUMMARY:"+title+"\\n";
    ics += "DESCRIPTION:PPL Tracker Pro — Push/Pull/Legs\\n";
    ics += "BEGIN:VALARM\\nTRIGGER:-PT15M\\nACTION:DISPLAY\\nDESCRIPTION:Przypomnienie treningu\\nEND:VALARM\\n";
    ics += "END:VEVENT\\n";
  });
  ics += "END:VCALENDAR";
  const blob = new Blob([ics], {type:'text/calendar'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ppl_harmonogram.ics'; a.click();
}

// ---- Notifications (when app is open) ----
function requestNotifs(){
  if(!('Notification' in window)) return alert('Twoja przeglądarka nie wspiera powiadomień.');
  Notification.requestPermission().then(p => {
    if(p!=='granted') return alert('Powiadomienia wyłączone.');
    toast('Powiadomienia włączone ✅');
    localStorage.setItem('ppl-notif','1');
  });
}
function maybeNotifyTomorrow(){
  if(Notification.permission!=='granted' || !localStorage.getItem('ppl-notif')) return;
  const t = new Date(); t.setDate(t.getDate()+1);
  const weekday = ['SU','MO','TU','WE','TH','FR','SA'][t.getDay()];
  const mapName = {MO:'Push', WE:'Pull', FR:'Legs', TU:'Push', TH:'Pull', SA:'Legs', SU:'Push'};
  const chosen = Array.from(document.querySelectorAll('.wd')).filter(c=>c.checked).map(c=>c.value);
  if(chosen.includes(weekday)){
    const name = mapName[weekday]||'PPL';
    new Notification('PPL — przypomnienie', { body: 'Jutro: '+name, icon:'icon-192.png' });
  }
}

// ---- Tabs & init ----
function showTab(id){
  ['dziennik','progres','harmonogram'].forEach(t => {
    document.getElementById('tab-'+t).classList.toggle('hidden', t!==id);
    document.querySelector(`.tab[data-tab="${t}"]`).classList.toggle('active', t===id);
  });
  if(id==='progres') populateExercises();
}
function listAllNames(){ return listAllExerciseNames(); }
function populateExercises(){
  const select = document.getElementById('exSelect');
  select.innerHTML = listAllNames().map(n => `<option>${n}</option>`).join('');
}

// Export/Import
function exportData(){
  const db = loadAll();
  const blob = new Blob([JSON.stringify(db, null, 2)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ppl_backup.json'; a.click();
}
function importData(file){
  const reader = new FileReader();
  reader.onload = () => {
    try{ const db = JSON.parse(reader.result); saveAll(db); renderJournal(); toast('Zaimportowano ✅'); }
    catch(e){ alert('Błąd importu: nieprawidłowy plik'); }
  };
  reader.readAsText(file);
}
function toast(msg){
  let t = document.getElementById('toast');
  if(!t){
    t = document.createElement('div');
    t.id='toast';
    t.style.position='fixed'; t.style.left='50%'; t.style.bottom='24px';
    t.style.transform='translateX(-50%)'; t.style.background='var(--accent)';
    t.style.color='#fff'; t.style.padding='10px 14px'; t.style.borderRadius='12px'; t.style.boxShadow='0 8px 30px rgba(0,0,0,.35)';
    document.body.appendChild(t);
  }
  t.textContent = msg; t.style.opacity='1'; setTimeout(()=>t.style.opacity='0', 1800);
}

function init(){
  document.getElementById('date').value = todayISO();

  document.querySelectorAll('.tab').forEach(el => el.addEventListener('click', ()=> showTab(el.dataset.tab)));

  document.getElementById('day').addEventListener('change', renderJournal);
  document.getElementById('week').addEventListener('change', renderJournal);
  document.getElementById('date').addEventListener('change', renderJournal);
  document.getElementById('save').addEventListener('click', saveToday);
  document.getElementById('auto').addEventListener('click', ()=>{
    document.querySelectorAll('#root .card .auto-fill').forEach(b => b.click());
    toast('Auto‑progresja zastosowana 💪');
  });

  document.getElementById('refreshChart').addEventListener('click', renderChart);
  document.getElementById('csv').addEventListener('click', exportCSV);

  document.getElementById('schedDate').value = todayISO();
  document.getElementById('makeICS').addEventListener('click', makeICS);

  document.getElementById('export').addEventListener('click', exportData);
  document.getElementById('import').addEventListener('change', (e)=> importData(e.target.files[0]));
  document.getElementById('notif').addEventListener('click', requestNotifs);

  renderJournal();
  populateExercises();

  if('serviceWorker' in navigator){ navigator.serviceWorker.register('./sw.js'); }
  setTimeout(maybeNotifyTomorrow, 2000);
}
document.addEventListener('DOMContentLoaded', init);
