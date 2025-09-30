
const DEFAULT_PLAN = {
  Push: [
    "Wyciskanie sztangi płasko (4x6-10)",
    "Wyciskanie hantli skos górny (3x8-12)",
    "Rozpiętki (3x12-15)",
    "Wyciskanie żołnierskie (4x6-10)",
    "Unoszenia bokiem (3x12-15)",
    "Dipy / prostowanie na wyciągu (3x8-12)"
  ],
  Pull: [
    "Podciąganie nachwytem (4x max 6-10)",
    "Wiosłowanie sztangą (4x6-10)",
    "Ściąganie drążka (3x10-12)",
    "Wiosłowanie hantlem (3x8-12)",
    "Face pull (3x12-15)",
    "Uginanie sztangą (3x8-12)",
    "Uginanie hantlami (3x10-15)"
  ],
  Legs: [
    "Przysiady (4x6-10)",
    "Martwy ciąg rumuński (4x8-12)",
    "Wykroki / bułgarskie (3x10-12)",
    "Suwnica (3x10-12)",
    "Uginanie nóg (3x12-15)",
    "Wspięcia na palce (4x15-20)",
    "Plank (3x max czasu)"
  ]
};

const KEY = 'ppl-tracker-v2';
const BASE_KEY = 'ppl-baselines-v1';

function loadAll(){ try{ return JSON.parse(localStorage.getItem(KEY))||{entries:{}} }catch(e){ return {entries:{}} } }
function saveAll(db){ localStorage.setItem(KEY, JSON.stringify(db)); }
function loadBase(){ try{ return JSON.parse(localStorage.getItem(BASE_KEY))||{} }catch(e){ return {} } }
function saveBase(b){ localStorage.setItem(BASE_KEY, JSON.stringify(b)); }

function fmtKey(dateStr, day, week){ return `${dateStr}__${day}__w${week}`; }
function $(q, el=document){ return el.querySelector(q); }
function $all(q, el=document){ return Array.from(el.querySelectorAll(q)); }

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

function createExercise(name, saved){
  const baseDB = loadBase();
  const baseline = baseDB[name] ?? "";

  const wrap = document.createElement('div');
  wrap.className = 'card';
  wrap.innerHTML = `
    <div class="exercise">
      <div class="name">${name}</div>
      <div class="badge">Ciężar</div>
      <div class="badge">Powtórzenia</div>
      <div class="badge">Notatka</div>
      <div></div>
      <header>Serie</header>
    </div>
    <div class="small">
      Baza (T1): <input style="width:100px" inputmode="decimal" class="baseline" placeholder="np. 60" value="${baseline}">
      <span class="badge">Target: <span class="repwin"></span></span>
      <span class="badge">Sugestia kg: <span class="sugg"></span></span>
    </div>
    <div class="sets"></div>
    <div class="footer">
      <button class="ghost add-set">+ Dodaj serię</button>
      <button class="ghost auto-fill">Auto‑wypełnij</button>
      <button class="ghost clear-ex">Wyczyść ćwiczenie</button>
    </div>
  `;

  const setsBox = wrap.querySelector('.sets');
  const addBtn = wrap.querySelector('.add-set');
  const clearBtn = wrap.querySelector('.clear-ex');
  const autoBtn = wrap.querySelector('.auto-fill');

  const sets = saved?.sets?.length ? saved.sets : [{},{},{},{}];
  sets.forEach(s=> setsBox.appendChild(createSetRow(s)));

  addBtn.addEventListener('click', ()=> setsBox.appendChild(createSetRow({})));
  clearBtn.addEventListener('click', ()=> setsBox.innerHTML='');

  function refreshBadges(){
    const week = Number($('#week').value);
    const bInput = wrap.querySelector('.baseline');
    const bVal = bInput.value;
    const repwin = repWindow(name, week);
    const sugg = weightForWeek(name, week, bVal);
    wrap.querySelector('.repwin').textContent = repwin;
    wrap.querySelector('.sugg').textContent = (sugg !== "" ? `${sugg} kg` : "—");
  }
  refreshBadges();

  wrap.querySelector('.baseline').addEventListener('change', (e)=>{
    const baseDB2 = loadBase();
    const v = e.target.value.trim();
    if(v === "") delete baseDB2[name];
    else baseDB2[name] = v;
    saveBase(baseDB2);
    refreshBadges();
  });

  autoBtn.addEventListener('click', ()=>{
    const week = Number($('#week').value);
    const bVal = (loadBase()[name] ?? "");
    const sugg = weightForWeek(name, week, bVal);
    $all('.set-row', wrap).forEach(r=>{
      const [w, reps] = r.querySelectorAll('input');
      if(sugg !== "") w.value = sugg;
      const target = repWindow(name, week);
      // set midpoint of target window
      if(target.includes("6–8")) reps.value = 7;
      else if(target.includes("8–10")) reps.value = 9;
      else if(target.includes("10–12")) reps.value = 11;
      else reps.value = "";
    });
  });

  return wrap;
}

function gatherExercise(card){
  const name = card.querySelector('.name').textContent;
  const sets = Array.from(card.querySelectorAll('.set-row')).map(r => {
    const [w,rp,notes] = r.querySelectorAll('input');
    return {w:w.value.trim(), r:rp.value.trim(), notes:notes.value.trim()};
  });
  return {name, sets};
}

function render(){
  const date = $('#date').value;
  const day = $('#day').value;
  const week = Number($('#week').value);
  const root = $('#root');
  root.innerHTML='';
  const db = loadAll();
  const key = fmtKey(date, day, week);
  const saved = db.entries[key] || {};
  (DEFAULT_PLAN[day]||[]).forEach(exName => {
    root.appendChild(createExercise(exName, saved[exName]));
  });
  // Update small badges (depends on week)
  Array.from(root.querySelectorAll('.card')).forEach(card => {
    const baseline = card.querySelector('.baseline');
    baseline && baseline.dispatchEvent(new Event('change'));
  });
}

function saveToday(){
  const date = $('#date').value;
  const day = $('#day').value;
  const week = Number($('#week').value);
  const db = loadAll();
  const key = fmtKey(date, day, week);
  const entry = {};
  Array.from(document.querySelectorAll('#root .card')).forEach(card => {
    const ex = gatherExercise(card);
    entry[ex.name] = ex;
  });
  db.entries[key] = entry;
  saveAll(db);
  toast('Zapisano ✅');
}

function toast(msg){
  let t = document.getElementById('toast');
  if(!t){
    t = document.createElement('div');
    t.id='toast';
    t.style.position='fixed';
    t.style.left='50%';
    t.style.bottom='24px';
    t.style.transform='translateX(-50%)';
    t.style.background='var(--accent)';
    t.style.color='#fff';
    t.style.padding='10px 14px';
    t.style.borderRadius='12px';
    t.style.boxShadow='0 8px 30px rgba(0,0,0,.35)';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity='1';
  setTimeout(()=>t.style.opacity='0', 1800);
}

function exportData(){
  const db = loadAll();
  const blob = new Blob([JSON.stringify(db, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ppl_backup.json';
  a.click();
}

function importData(file){
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const db = JSON.parse(reader.result);
      saveAll(db);
      render();
      toast('Zaimportowano ✅');
    }catch(e){ alert('Błąd importu: nieprawidłowy plik'); }
  };
  reader.readAsText(file);
}

function init(){
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth()+1).padStart(2,'0');
  const dd = String(today.getDate()).padStart(2,'0');
  document.getElementById('date').value = `${yyyy}-${mm}-${dd}`;

  document.getElementById('day').addEventListener('change', render);
  document.getElementById('week').addEventListener('change', render);
  document.getElementById('date').addEventListener('change', render);
  document.getElementById('save').addEventListener('click', saveToday);
  document.getElementById('auto').addEventListener('click', ()=>{
    document.querySelectorAll('#root .card .auto-fill').forEach(b => b.click());
    toast('Auto‑progresja zastosowana 💪');
  });
  document.getElementById('export').addEventListener('click', exportData);
  document.getElementById('import').addEventListener('change', (e)=> importData(e.target.files[0]));

  render();

  if('serviceWorker' in navigator){ navigator.serviceWorker.register('./sw.js'); }
}

document.addEventListener('DOMContentLoaded', init);
