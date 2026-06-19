/* ============================================================
   GroeiMaatje — app.js
   Alle data wordt lokaal opgeslagen via localStorage, dus
   alles werkt offline en blijft bewaard tussen bezoekjes.
   ============================================================ */

const STORAGE_KEY = "groeimaatje_data_v1";

const DEFAULT_DATA = {
  name: "",
  points: 0,
  totalPointsEver: 0,
  streak: 0,
  lastActiveDate: null,
  mealsLogged: 0,
  moveMinutesTotal: 0,
  questsDoneToday: {},      // { questId: true }
  questsDate: null,         // datum waarvoor questsDoneToday geldt
  history: [],              // [{type, label, points, ts, minutes?}]
};

let data = loadData();

function loadData(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    return Object.assign(structuredClone(DEFAULT_DATA), parsed);
  }catch(e){
    console.warn("Kon data niet laden, begin opnieuw.", e);
    return structuredClone(DEFAULT_DATA);
  }
}

function saveData(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }catch(e){
    console.warn("Kon data niet opslaan.", e);
  }
}

const todayStr = () => new Date().toISOString().slice(0,10);

function ensureQuestsForToday(){
  const t = todayStr();
  if(data.questsDate !== t){
    data.questsDate = t;
    data.questsDoneToday = {};
  }
}

function ensureStreak(){
  const t = todayStr();
  if(data.lastActiveDate === t) return; // al geteld vandaag
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0,10);
  if(data.lastActiveDate === yesterday){
    data.streak += 1;
  } else if(data.lastActiveDate !== t){
    data.streak = data.streak === 0 ? 1 : 1; // reset, vandaag is dag 1
  }
  data.lastActiveDate = t;
}

/* ============================================================
   LEVELS — elk level = nieuw stuk van het ruimteschip
   ============================================================ */
const LEVELS = [
  { min: 0,    name: "Net geland",        ship: "Schip kapot" },
  { min: 200,  name: "Eerste reparatie",  ship: "Motor gefikst" },
  { min: 500,  name: "Halverwege!",       ship: "Vleugel klaar" },
  { min: 900,  name: "Bijna klaar",       ship: "Cockpit licht aan" },
  { min: 1400, name: "Topvorm!",          ship: "Schip start bijna" },
  { min: 2000, name: "Ruimteheld",        ship: "Klaar voor lancering!" },
];
function levelForPoints(totalEver){
  let idx = 0;
  for(let i=0;i<LEVELS.length;i++){ if(totalEver >= LEVELS[i].min) idx = i; }
  return idx;
}
function pointsForLevel(idx){ return LEVELS[idx].min; }
function nextLevelTarget(idx){ return idx < LEVELS.length-1 ? LEVELS[idx+1].min : LEVELS[idx].min; }

/* ============================================================
   GLOP — SVG in verschillende stemmingen/groeistadia
   ============================================================ */
function glopSVG(opts={}){
  const { mood="happy", size=84 } = opts;
  // kleur schip-onderdelen mee laten groeien is leuk maar houden we simpel:
  // body kleur verandert licht per mood, ogen/mond veranderen.
  const bodyColor = "#8B7FD6";
  const bellyColor = "#C9C2EC";
  let mouth, eyes, extra="";
  if(mood === "happy"){
    mouth = `<path d="M37 56 Q47 66 57 56" stroke="#2D3142" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    eyes = `<circle cx="36" cy="42" r="5.5" fill="#2D3142"/><circle cx="58" cy="42" r="5.5" fill="#2D3142"/>
            <circle cx="38" cy="40" r="1.6" fill="#fff"/><circle cx="60" cy="40" r="1.6" fill="#fff"/>`;
  } else if(mood === "excited"){
    mouth = `<ellipse cx="47" cy="58" rx="9" ry="11" fill="#2D3142"/>`;
    eyes = `<path d="M30 40 L42 44" stroke="#2D3142" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M64 40 L52 44" stroke="#2D3142" stroke-width="3.5" stroke-linecap="round"/>`;
    extra = `<g opacity="0.85"><circle cx="14" cy="30" r="3" fill="#FFC857"/><circle cx="80" cy="22" r="2.4" fill="#FFC857"/><circle cx="86" cy="50" r="2" fill="#FFC857"/></g>`;
  } else if(mood === "sleepy"){
    mouth = `<ellipse cx="47" cy="58" rx="5" ry="3" fill="#2D3142"/>`;
    eyes = `<path d="M30 42 Q36 38 42 42" stroke="#2D3142" stroke-width="3.5" fill="none" stroke-linecap="round"/>
            <path d="M52 42 Q58 38 64 42" stroke="#2D3142" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  } else { // neutral
    mouth = `<line x1="39" y1="58" x2="55" y2="58" stroke="#2D3142" stroke-width="3.5" stroke-linecap="round"/>`;
    eyes = `<circle cx="36" cy="42" r="5" fill="#2D3142"/><circle cx="58" cy="42" r="5" fill="#2D3142"/>`;
  }
  return `<svg width="${size}" height="${size*1.15}" viewBox="0 0 94 108" xmlns="http://www.w3.org/2000/svg">
    ${extra}
    <ellipse cx="47" cy="100" rx="22" ry="5" fill="#000" opacity="0.08"/>
    <path d="M47 8 C20 8 12 35 16 58 C19 80 30 100 47 100 C64 100 75 80 78 58 C82 35 74 8 47 8 Z" fill="${bodyColor}"/>
    <ellipse cx="47" cy="64" rx="20" ry="24" fill="${bellyColor}"/>
    <ellipse cx="22" cy="46" rx="6" ry="9" fill="${bodyColor}" transform="rotate(-15 22 46)"/>
    <ellipse cx="72" cy="46" rx="6" ry="9" fill="${bodyColor}" transform="rotate(15 72 46)"/>
    <circle cx="47" cy="6" r="4" fill="#FFC857"/>
    <line x1="47" y1="6" x2="47" y2="10" stroke="#FFC857" stroke-width="2.5"/>
    ${eyes}
    ${mouth}
  </svg>`;
}

function shipProgressSVG(pct){
  // simpele raket die meer compleet/helder wordt naarmate pct hoger is
  const opacityWindow = 0.3 + (pct/100)*0.7;
  const flameOn = pct >= 95;
  return `<svg width="60" height="60" viewBox="0 0 60 60">
    <path d="M30 4 C40 14 42 30 38 44 L22 44 C18 30 20 14 30 4 Z" fill="#D9D9E6" stroke="#9A9AB0" stroke-width="1.5"/>
    <circle cx="30" cy="24" r="7" fill="#7EC9E8" opacity="${opacityWindow}"/>
    <path d="M22 44 L16 54 L24 48 Z" fill="#8B7FD6"/>
    <path d="M38 44 L44 54 L36 48 Z" fill="#8B7FD6"/>
    ${flameOn ? `<path d="M25 46 L30 58 L35 46 Z" fill="#FFC857"/>` : `<path d="M26 46 L30 50 L34 46 Z" fill="#FFC857" opacity="0.4"/>`}
  </svg>`;
}

/* ============================================================
   QUESTS — dagelijkse uitdagingen
   ============================================================ */
const QUEST_DEFS = [
  { id:"veggie",  icon:"&#129382;", label:"Groente bij het eten", pts:30 },
  { id:"water",   icon:"&#128167;", label:"4 glazen water drinken", pts:20 },
  { id:"outside", icon:"&#127780;", label:"Even buiten zijn", pts:25 },
  { id:"sleep",   icon:"&#128564;", label:"Op tijd naar bed", pts:25 },
  { id:"fruit",   icon:"&#127815;", label:"Fruit als tussendoortje", pts:20 },
];

function renderQuests(){
  ensureQuestsForToday();
  const wrap = document.getElementById("questList");
  wrap.innerHTML = "";
  QUEST_DEFS.forEach(q=>{
    const done = !!data.questsDoneToday[q.id];
    const el = document.createElement("div");
    el.className = "quest" + (done ? " done" : "");
    el.onclick = () => toggleQuest(q.id);
    el.innerHTML = `
      <div class="quest-icon">${q.icon}</div>
      <div class="quest-text"><div class="t">${q.label}</div><div class="p">+${q.pts} sterrenstof</div></div>
      <div class="quest-check">${done ? "&#10003;" : ""}</div>
    `;
    wrap.appendChild(el);
  });
}

function toggleQuest(id){
  ensureQuestsForToday();
  const def = QUEST_DEFS.find(q=>q.id===id);
  const wasDone = !!data.questsDoneToday[id];
  if(!wasDone){
    data.questsDoneToday[id] = true;
    addPoints(def.pts, "quest", def.label);
    ensureStreak();
    showToast(`+${def.pts} sterrenstof! &#11088;`);
  } else {
    delete data.questsDoneToday[id];
    addPoints(-def.pts, null, null, true); // stil terugtrekken, geen geschiedenis-entry nodig
  }
  saveData();
  renderQuests();
  renderHome();
}

/* ============================================================
   PUNTEN & LEVELS
   ============================================================ */
function addPoints(amount, histType, histLabel, silent){
  const beforeLevel = levelForPoints(data.totalPointsEver);
  data.points += amount;
  if(amount > 0) data.totalPointsEver += amount;
  if(data.points < 0) data.points = 0;

  if(!silent && histType){
    data.history.unshift({
      type: histType, label: histLabel, points: amount, ts: Date.now(),
    });
    data.history = data.history.slice(0, 80);
  }
  saveData();

  const afterLevel = levelForPoints(data.totalPointsEver);
  if(afterLevel > beforeLevel){
    setTimeout(()=> showLevelup(afterLevel), 400);
  }
}

function showLevelup(levelIdx){
  document.getElementById("levelupTitle").textContent = "Level omhoog! \u{1F680}";
  document.getElementById("levelupDesc").textContent = `${LEVELS[levelIdx].ship}! Glop is supertrots op jou.`;
  document.getElementById("levelupAlien").innerHTML = glopSVG({mood:"excited", size:120});
  document.getElementById("levelupOverlay").classList.add("show");
}
function closeLevelup(){
  document.getElementById("levelupOverlay").classList.remove("show");
}

/* ============================================================
   RENDER: HOME
   ============================================================ */
function moodForNow(){
  const hour = new Date().getHours();
  if(hour >= 21 || hour < 6) return "sleepy";
  const donePct = Object.keys(data.questsDoneToday||{}).length / QUEST_DEFS.length;
  if(donePct >= 0.6) return "excited";
  return "happy";
}

function renderHome(){
  const lvl = levelForPoints(data.totalPointsEver);
  const base = pointsForLevel(lvl);
  const target = nextLevelTarget(lvl);
  const span = Math.max(1, target - base);
  const within = Math.min(span, data.totalPointsEver - base);
  const pct = lvl === LEVELS.length-1 ? 100 : Math.round((within/span)*100);

  document.getElementById("homeGreet").textContent = data.name ? `Hoi ${data.name}!` : "Hoi!";
  document.getElementById("homeStageLabel").textContent = `Level ${lvl+1}`;
  document.getElementById("homeStageName").textContent = LEVELS[lvl].name;
  document.getElementById("homeBar").style.width = pct + "%";
  document.getElementById("homePointsLabel").textContent =
    lvl === LEVELS.length-1 ? `${data.totalPointsEver} sterrenstof verzameld — schip klaar! \u{1F680}` : `${within} / ${span} sterrenstof tot volgend level`;
  document.getElementById("homeAlienWrap").innerHTML = glopSVG({mood: moodForNow(), size:76});
  document.getElementById("chatAlienIcon").innerHTML = glopSVG({mood: moodForNow(), size:30});
  document.getElementById("streakNum").textContent = data.streak;

  renderChat();
}

const CHAT_LINES = [
  { cond: d => Object.keys(d.questsDoneToday||{}).length === 0,
    text: "Hoi! Ik kijk graag mee hoe het vandaag gaat. Wat gaan we als eerste doen?",
    opts: [["Een uitdaging doen", ()=>scrollToQuests()], ["Foto van mijn bord", ()=>runScan()]] },
  { cond: d => Object.keys(d.questsDoneToday||{}).length >= 1 && Object.keys(d.questsDoneToday||{}).length < QUEST_DEFS.length,
    text: "Goed bezig! Nog een paar uitdagingen te gaan vandaag. Zin om ook even te bewegen?",
    opts: [["Ja, naar Bewegen", ()=>goTo('move')], ["Zo terug"]] },
  { cond: d => Object.keys(d.questsDoneToday||{}).length === QUEST_DEFS.length,
    text: "WOW, alle uitdagingen van vandaag zijn klaar! Mijn schip wordt steeds beter. Top gedaan!",
    opts: [["Bekijk mijn schip", ()=>goTo('buddy')]] },
];
function renderChat(){
  const line = CHAT_LINES.find(l => l.cond(data)) || CHAT_LINES[0];
  document.getElementById("chatText").textContent = line.text;
  const optWrap = document.getElementById("chatOptions");
  optWrap.innerHTML = "";
  (line.opts||[]).forEach(([label, fn])=>{
    const b = document.createElement("button");
    b.className = "chat-opt";
    b.textContent = label;
    if(fn) b.onclick = fn;
    optWrap.appendChild(b);
  });
}
function scrollToQuests(){
  document.getElementById("questList").scrollIntoView({behavior:"smooth", block:"center"});
}

/* ============================================================
   MAALTIJD SCAN (gesimuleerde AI — leert van correcties)
   ============================================================ */
function runScan(){
  goTo('home');
  const btn = document.getElementById("scanBtn");
  const result = document.getElementById("mealResult");
  btn.textContent = "Bezig met herkennen...";
  setTimeout(()=>{
    btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M4 7h2l1.5-2h9L18 7h2a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2z"/><circle cx="12" cy="13" r="3.5"/></svg> Nieuwe foto`;
    result.classList.add("show");
    result.scrollIntoView({behavior:"smooth", block:"center"});
  }, 800);
}
function confirmMeal(){
  data.mealsLogged += 1;
  addPoints(15, "meal", "Maaltijd gelogd");
  ensureStreak();
  showToast("+15 sterrenstof voor je maaltijd! &#127869;");
  document.getElementById("mealResult").classList.remove("show");
  renderHome();
  renderBuddy();
}

/* ============================================================
   BEWEGEN — activiteiten + live timer
   ============================================================ */
const ACTIVITIES = [
  { id:"buiten",  icon:"&#127780;", name:"Buitenspelen", ptsPerMin:2 },
  { id:"fiets",   icon:"&#128692;", name:"Fietsen", ptsPerMin:2.5 },
  { id:"voetbal", icon:"&#9917;",   name:"Voetballen", ptsPerMin:2.5 },
  { id:"dans",    icon:"&#128131;", name:"Dansen", ptsPerMin:2 },
  { id:"zwemmen", icon:"&#127946;", name:"Zwemmen", ptsPerMin:3 },
  { id:"wandel",  icon:"&#128694;", name:"Wandelen", ptsPerMin:1.5 },
];

function renderActivityGrid(){
  const wrap = document.getElementById("activityGrid");
  wrap.innerHTML = "";
  ACTIVITIES.forEach(a=>{
    const el = document.createElement("div");
    el.className = "act-card";
    el.onclick = () => openTimer(a);
    el.innerHTML = `<div class="ic">${a.icon}</div><div class="name">${a.name}</div><div class="pts">+${a.ptsPerMin}/min</div>`;
    wrap.appendChild(el);
  });

  // weekstatistieken
  const weekAgo = Date.now() - 7*86400000;
  const moveEntries = data.history.filter(h=>h.type==="move" && h.ts >= weekAgo);
  const totalMin = moveEntries.reduce((s,h)=> s + (h.minutes||0), 0);
  document.getElementById("weekMinutes").textContent = Math.round(totalMin);
  document.getElementById("weekSessions").textContent = moveEntries.length;
}

let timerState = { activity:null, seconds:0, running:false, intervalId:null };

function openTimer(activity){
  timerState = { activity, seconds:0, running:false, intervalId:null };
  document.getElementById("timerIcon").innerHTML = activity.icon;
  document.getElementById("timerActivityName").textContent = activity.name;
  document.getElementById("timerClock").textContent = "00:00";
  renderTimerControls();
  goTo('timer');
}

function fmtClock(totalSec){
  const m = Math.floor(totalSec/60).toString().padStart(2,"0");
  const s = Math.floor(totalSec%60).toString().padStart(2,"0");
  return `${m}:${s}`;
}

function renderTimerControls(){
  const row = document.getElementById("timerControlsRow");
  row.innerHTML = "";
  if(!timerState.running && timerState.seconds === 0){
    row.innerHTML = `<button class="start" onclick="timerStart()">Start</button>`;
  } else if(timerState.running){
    row.innerHTML = `
      <button class="pause" onclick="timerPause()">Pauze</button>
      <button class="stop" onclick="timerStop()">Klaar</button>`;
  } else {
    row.innerHTML = `
      <button class="start" onclick="timerStart()">Verder</button>
      <button class="stop" onclick="timerStop()">Klaar</button>`;
  }
}

function timerStart(){
  timerState.running = true;
  renderTimerControls();
  timerState.intervalId = setInterval(()=>{
    timerState.seconds += 1;
    document.getElementById("timerClock").textContent = fmtClock(timerState.seconds);
  }, 1000);
}
function timerPause(){
  timerState.running = false;
  clearInterval(timerState.intervalId);
  renderTimerControls();
}
function timerStop(){
  clearInterval(timerState.intervalId);
  const minutes = timerState.seconds / 60;
  if(minutes >= 0.5){
    const earned = Math.round(minutes * timerState.activity.ptsPerMin);
    data.moveMinutesTotal += minutes;
    data.history.unshift({
      type:"move", label: timerState.activity.name, points: earned, ts: Date.now(), minutes: minutes,
    });
    data.history = data.history.slice(0,80);
    addPoints(earned, null, null, true); // history-entry hierboven al toegevoegd met juiste vorm
    ensureStreak();
    showToast(`+${earned} sterrenstof voor ${Math.round(minutes)} min ${timerState.activity.name.toLowerCase()}! &#127942;`);
  }
  timerState = { activity:null, seconds:0, running:false, intervalId:null };
  goTo('move');
  renderActivityGrid();
  renderHome();
  renderBuddy();
}
function timerCancel(){
  clearInterval(timerState.intervalId);
  timerState = { activity:null, seconds:0, running:false, intervalId:null };
  goTo('move');
}

/* ============================================================
   GESCHIEDENIS
   ============================================================ */
const TYPE_ICON = { quest:"&#9989;", meal:"&#127869;", move:"&#127939;" };
function renderHistory(){
  const wrap = document.getElementById("historyList");
  wrap.innerHTML = "";
  if(data.history.length === 0){
    wrap.innerHTML = `<div class="empty-state"><div class="ic">&#128194;</div><div>Nog niets gelogd. Ga naar de Tuin of Bewegen om te beginnen!</div></div>`;
    return;
  }
  data.history.forEach(h=>{
    const d = new Date(h.ts);
    const dateLabel = d.toLocaleDateString("nl-NL", {day:"numeric", month:"short"}) + " · " + d.toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"});
    const extra = h.minutes ? ` (${Math.round(h.minutes)} min)` : "";
    const el = document.createElement("div");
    el.className = "hist-item";
    el.innerHTML = `
      <div class="ic">${TYPE_ICON[h.type]||"&#11088;"}</div>
      <div class="main"><div class="t">${h.label}${extra}</div><div class="d">${dateLabel}</div></div>
      <div class="pts">+${h.points}</div>
    `;
    wrap.appendChild(el);
  });
}

/* ============================================================
   GLOP / BUDDY SCHERM
   ============================================================ */
function renderBuddy(){
  const lvl = levelForPoints(data.totalPointsEver);
  const base = pointsForLevel(lvl);
  const target = nextLevelTarget(lvl);
  const span = Math.max(1, target - base);
  const within = Math.min(span, data.totalPointsEver - base);
  const pct = lvl === LEVELS.length-1 ? 100 : Math.round((within/span)*100);

  document.getElementById("buddyName").textContent = "Glop";
  document.getElementById("buddyMood").textContent = LEVELS[lvl].ship;
  document.getElementById("buddyAlienWrap").innerHTML = glopSVG({mood: moodForNow(), size:130});
  document.getElementById("buddyBar").style.width = pct + "%";
  document.getElementById("buddyPointsLabel").textContent =
    lvl === LEVELS.length-1 ? `${data.totalPointsEver} sterrenstof — schip helemaal klaar!` : `${within} / ${span} sterrenstof tot level ${lvl+2}`;

  document.getElementById("statTotalPoints").textContent = data.totalPointsEver;
  document.getElementById("statStreak").textContent = data.streak;
  document.getElementById("statMeals").textContent = data.mealsLogged;
  document.getElementById("statMoveMinutes").textContent = Math.round(data.moveMinutesTotal);
}

/* ============================================================
   NAVIGATIE
   ============================================================ */
function goTo(viewName){
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  document.getElementById("view-"+viewName).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(n=>{
    n.classList.toggle("active", n.dataset.nav === viewName);
  });
  if(viewName === "home") renderHome();
  if(viewName === "move") renderActivityGrid();
  if(viewName === "history") renderHistory();
  if(viewName === "buddy") renderBuddy();
}

function showToast(msg){
  const t = document.getElementById("toast");
  t.innerHTML = msg;
  t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"), 1900);
}

function resetAll(){
  if(!confirm("Weet je zeker dat je alles wilt wissen? Dit kan niet ongedaan gemaakt worden.")) return;
  localStorage.removeItem(STORAGE_KEY);
  data = structuredClone(DEFAULT_DATA);
  saveData();
  location.reload();
}

/* ============================================================
   OPSTARTEN
   ============================================================ */
function init(){
  document.getElementById("setupAlien").innerHTML = glopSVG({mood:"excited", size:110});

  const nameInput = document.getElementById("nameInput");
  const startBtn = document.getElementById("startBtn");
  nameInput.addEventListener("input", ()=>{
    startBtn.disabled = nameInput.value.trim().length === 0;
  });
  startBtn.addEventListener("click", ()=>{
    data.name = nameInput.value.trim();
    saveData();
    document.getElementById("view-setup").classList.remove("active");
    goTo("home");
  });

  if(data.name){
    goTo("home");
  } else {
    document.getElementById("view-setup").classList.add("active");
  }

  renderQuests();
  renderHome();
}

document.addEventListener("DOMContentLoaded", init);
