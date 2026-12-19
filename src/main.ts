import './style.css';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

app.innerHTML = `
<header class="top">
  <div>
    <h1>The <em>Germs</em>™</h1>
    <p class="sub">Your own Sims, if your Sims were germs in a dollhouse. No human interactions —
    germs gossip in Simlish, spread ridiculous strains, divide when happy, and fear soap.</p>
  </div>
  <div class="clock"><b id="clock">Day 1 · 08:00</b><span id="moodline">The colony is vibing</span></div>
</header>
<div class="layout">
  <section class="stage">
    <canvas id="dish" width="960" height="720" aria-label="Germ dollhouse"></canvas>
    <p class="hint">👆 Click any germ to inspect its tragic little life. Its plumbob shows its mood. Watch speech bubbles — that gossip is contagious, literally.</p>
    <div class="row" style="margin-top:10px">
      <button data-speed="0">⏸ Pause</button><button data-speed="1" class="active">▶ 1×</button>
      <button data-speed="2">⏩ 2×</button><button data-speed="4">🚀 4×</button>
      <span class="small" style="align-self:center">Speed of slime</span>
    </div>
  </section>
  <aside>
    <div class="card">
      <h2>🎛️ Torment / Treat</h2>
      <div class="row">
        <button id="btn-sneeze" class="fun">🤧 Sneeze!</button>
        <button id="btn-pizza">🍕 Drop pizza</button>
        <button id="btn-add">🦠 Add germ</button>
        <button id="btn-party" class="fun">🪩 Doorknob party</button>
        <button id="btn-wash" class="danger">🧼 HANDWASH</button>
        <button id="btn-spray" class="danger">🧴 Disinfectant</button>
      </div>
      <p class="small">Humans are not characters here. Humans are weather. Handwash is a flood. Disinfectant is a meteor.</p>
    </div>
    <div class="card">
      <h2>🔬 Selected germ</h2>
      <div id="selected"></div>
    </div>
    <div class="card">
      <h2>📊 Colony</h2>
      <div class="stats">
        <div class="stat"><b id="st-pop">0</b><span>germs alive</span></div>
        <div class="stat"><b id="st-inf">0</b><span>infections caused</span></div>
        <div class="stat"><b id="st-mut">0</b><span>mutations</span></div>
        <div class="stat"><b id="st-deaths">0</b><span>cleaned away</span></div>
      </div>
      <h3>Strains in the house</h3><div id="strains"></div>
      <h3>Population</h3><canvas id="chart" width="300" height="74"></canvas>
    </div>
    <div class="card"><h2>📰 Household news</h2><ul class="log" id="log"></ul></div>
  </aside>
</div>
<footer>Built for Advent of AI Slop Day 19, “Your own Sims”. No germs were harmed — several were moisturised to death. Everything is simulated locally in your browser; any resemblance to your kitchen sponge is your problem.</footer>`;

const canvas = document.querySelector<HTMLCanvasElement>('#dish')!;
const ctx = canvas.getContext('2d')!;
const chart = document.querySelector<HTMLCanvasElement>('#chart')!;
const chx = chart.getContext('2d')!;
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;

// ---------- data ----------
type NeedKey = 'hunger' | 'filth' | 'energy' | 'social' | 'fun';
type Needs = Record<NeedKey, number>;
interface Strain { id: number; name: string; color: string; }
interface Place { name: string; icon: string; x: number; y: number; room: string; gives: Partial<Needs>; line: string; }
interface Germ {
  x: number; y: number; tx: number; ty: number; vx: number; vy: number;
  name: string; strain: number; needs: Needs; health: number; age: number; maxAge: number;
  state: string; busy: number; place: Place | null; bubble: string; bubbleT: number;
  socialCd: number; reproCd: number; caused: number; wobble: number; size: number;
}
interface Particle { x: number; y: number; vx: number; vy: number; life: number; text: string; color: string; }

const PLACES: Place[] = [
  { name: 'Fridge (back)', icon: '🧀', x: 92, y: 92, room: 'Kitchen', gives: { hunger: 48 }, line: 'Ancient cheese! Vintage!' },
  { name: 'Kitchen sink', icon: '🚰', x: 300, y: 80, room: 'Kitchen', gives: { fun: 34, hunger: 16 }, line: 'Sink swimming! Spa day!' },
  { name: 'Bin of Glory', icon: '🗑️', x: 408, y: 268, room: 'Kitchen', gives: { hunger: 32, filth: 42 }, line: 'Five-second rule? Five-DAY rule.' },
  { name: 'Toilet of Dreams', icon: '🚽', x: 560, y: 92, room: 'Bathroom', gives: { filth: 55, fun: 14 }, line: 'This is our cathedral.' },
  { name: 'Shower (DANGER)', icon: '🚿', x: 850, y: 92, room: 'Bathroom', gives: { fun: 22, filth: -38 }, line: 'It burns! It cleans!' },
  { name: 'Toothbrush disco', icon: '🪥', x: 700, y: 268, room: 'Bathroom', gives: { fun: 44, filth: 12 }, line: 'Disco bristles, baby!' },
  { name: 'Sofa crumb canyon', icon: '🛋️', x: 110, y: 470, room: 'Living room', gives: { hunger: 34, energy: 18 }, line: 'A crisp! From 2024!' },
  { name: 'TV rug', icon: '📺', x: 300, y: 590, room: 'Living room', gives: { fun: 42, social: 12 }, line: 'Static is our cinema.' },
  { name: 'Doorknob ( Grand Central )', icon: '🚪', x: 480, y: 360, room: 'Hallway', gives: { social: 38, fun: 16 }, line: 'Everyone touches this. Everyone.' },
  { name: 'Warm sponge bed', icon: '🧽', x: 590, y: 480, room: 'Nursery', gives: { energy: 52, filth: 18 }, line: 'Warm. Damp. Perfect.' },
  { name: 'Damp pipe hotel', icon: '🔧', x: 850, y: 590, room: 'Nursery', gives: { energy: 44, filth: 22 }, line: 'Five stars. All damp.' },
];
const FIRST = ['Boris', 'Gertrude', 'Blob', 'Sneezy', 'Mabel', 'Kevin', 'Pustule Pete', 'Duchess', 'Nibbles', 'Professor', 'Wanda', 'Chunk', 'Princess', 'Gary', 'Mouldy', 'Baron', 'Tiny', 'Agatha'];
const LAST = ['von Sneeze', 'the Unwashed', 'McMucus', 'Ooze', 'von Doorknob', 'the Moist', 'Crumbs III', 'Bacterium', 'of the Sink', 'the Contagious', 'Fester', 'von Sponge'];
const SIMLISH = ['Blorp!', 'Sneeza wawa!', 'Sul sul… *cough*', 'Microbaba!', 'Whipna fleeba!', 'Germina germina!', 'Ach-oo baba!', 'No soap! No soap!', 'Plumbob wawa!', 'Fleeba your hands? Never.'];
const NEWS = [
  'A toddler licked the doorknob. Morale soars.',
  'Someone left the sponge wet. Housing boom!',
  'A sneeze was heard three rooms away. Immigration wave expected.',
  'The fridge light turned on. Germs assume it is God.',
  'A crumb fell behind the sofa. New suburb founded.',
  'Hand-drying on the same towel again. Infrastructure!',
];
const MUT_A = ['Disco', 'Turbo', 'Sleepy', 'Glitter', 'Banana', 'Midnight', 'Polka-dot', 'Invisible-ish', 'Dramatic', 'Extra-Moist'];
const MUT_B = ['Sniffles', 'Wiggles', 'Flu', 'Giggleplague', 'Sneezewave', 'Mucus', 'Boogie', 'Couchcough'];

let strains: Strain[] = [
  { id: 0, name: 'Common Sniffles', color: '#6ee7de' },
  { id: 1, name: 'Disco Flu', color: '#ff7ad9' },
  { id: 2, name: 'Belly-Laugh Bug', color: '#b6f09c' },
];
let nextStrain = 3;
let germs: Germ[] = [];
let particles: Particle[] = [];
let selected: Germ | null = null;
let speed = 1, simMinutes = 8 * 60, day = 1;
let totalInfections = 0, totalMutations = 0, totalDeaths = 0, totalBirths = 0;
let history: number[] = [];
let histT = 0, newsT = 14;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const strainOf = (g: Germ) => strains.find((s) => s.id === g.strain) ?? strains[0]!;

function log(msg: string) {
  const el = document.createElement('li');
  el.textContent = msg;
  const list = $('#log');
  list.prepend(el);
  while (list.children.length > 6) list.lastElementChild?.remove();
}
function newGerm(x?: number, y?: number, strain?: number): Germ {
  const g: Germ = {
    x: x ?? rnd(120, 840), y: y ?? rnd(120, 620), tx: 0, ty: 0, vx: 0, vy: 0,
    name: `${pick(FIRST)} ${pick(LAST)}`,
    strain: strain ?? Math.floor(rnd(0, 3)),
    needs: { hunger: rnd(45, 90), filth: rnd(45, 90), energy: rnd(45, 90), social: rnd(40, 90), fun: rnd(45, 90) },
    health: 100, age: rnd(0, 1.5), maxAge: rnd(4, 9), state: 'Wandering', busy: 0, place: null,
    bubble: '', bubbleT: 0, socialCd: rnd(0, 3), reproCd: rnd(4, 12), caused: 0, wobble: rnd(0, 9), size: rnd(11, 16),
  };
  g.tx = g.x; g.ty = g.y;
  germs.push(g);
  return g;
}
for (let i = 0; i < 26; i++) newGerm();
germs.forEach((g, i) => { if (i % 3 === 0) { g.bubble = pick(SIMLISH); g.bubbleT = rnd(4, 9); } });
selected = germs[0] ?? null;
log('26 germs moved into the dollhouse. The sponge was claimed within seconds.');
log('Local germ elected mayor of the doorknob by standing on it longest.');

function mood(g: Germ) { const n = g.needs; return (n.hunger + n.filth + n.energy + n.social + n.fun) / 5; }
function lowestNeed(g: Germ): NeedKey {
  let k: NeedKey = 'hunger', v = 101;
  (Object.keys(g.needs) as NeedKey[]).forEach((key) => { if (g.needs[key] < v) { v = g.needs[key]; k = key; } });
  return k;
}
function choosePlace(g: Germ) {
  const need = lowestNeed(g);
  const candidates = PLACES.filter((p) => (p.gives[need] ?? 0) > 0);
  const p = pick(candidates.length ? candidates : PLACES);
  g.place = p; g.tx = p.x + rnd(-34, 34); g.ty = p.y + rnd(-24, 30); g.state = `Going to ${p.name}`;
}
function burst(x: number, y: number, text: string, color: string, n = 8) {
  for (let i = 0; i < n; i++) particles.push({ x, y, vx: rnd(-45, 45), vy: rnd(-60, 10), life: rnd(.7, 1.6), text, color });
}
function mutate(donor: Germ, recipient: Germ) {
  const color = `hsl(${Math.floor(rnd(0, 360))} 90% 68%)`;
  const s: Strain = { id: nextStrain++, name: `${pick(MUT_A)} ${pick(MUT_B)}`, color };
  strains.push(s); if (strains.length > 7) strains = strains.slice(-7);
  recipient.strain = s.id; donor.caused++; totalInfections++; totalMutations++;
  recipient.bubble = '✨ I feel… sparkly?'; recipient.bubbleT = 2.6;
  burst(recipient.x, recipient.y - 14, '✨', color, 10);
  log(`✨ MUTATION! ${recipient.name} evolved “${s.name}”. Science is thrilled and slightly ill.`);
}
function socialize(g: Germ) {
  const other = germs.find((o) => o !== g && Math.hypot(o.x - g.x, o.y - g.y) < 52);
  if (!other) return;
  g.needs.social = clamp(g.needs.social + 22); other.needs.social = clamp(other.needs.social + 18);
  g.bubble = pick(SIMLISH); g.bubbleT = 2.2;
  if (Math.random() < .6) other.bubble = pick(SIMLISH), other.bubbleT = 2;
  // gossip = transmission
  if (g.strain !== other.strain && Math.random() < .5) {
    const donor = Math.random() < .5 ? g : other;
    const recipient = donor === g ? other : g;
    if (Math.random() < .14) mutate(donor, recipient);
    else {
      recipient.strain = donor.strain; donor.caused++; totalInfections++;
      recipient.bubble = `🤧 got ${strainOf(recipient).name}!`; recipient.bubbleT = 2.4;
      if (totalInfections % 10 === 0) log(`🤧 ${donor.name} has now infected ${donor.caused} germs. Influencer status achieved.`);
    }
  }
  g.socialCd = rnd(3, 7);
}

function update(dt: number) {
  simMinutes += dt * 6; // 1 real sec ≈ 6 sim-min at 1x
  if (simMinutes >= 1440) { simMinutes -= 1440; day++; log(`🌅 Day ${day} in the dollhouse. Nobody cleaned. A golden age.`); }
  newsT -= dt; if (newsT < 0) { newsT = rnd(16, 28); log(pick(NEWS)); }
  histT -= dt; if (histT < 0) { histT = 1; history.push(germs.length); if (history.length > 90) history.shift(); drawChart(); }

  for (const g of [...germs]) {
    g.age += dt / 90;
    g.wobble += dt * 5; g.socialCd -= dt; g.reproCd -= dt;
    if (g.bubbleT > 0) g.bubbleT -= dt;
    (Object.keys(g.needs) as NeedKey[]).forEach((k) => { g.needs[k] = clamp(g.needs[k] - dt * (k === 'energy' ? .55 : .78)); });
    const low = g.needs[lowestNeed(g)];
    g.health = clamp(g.health + (low < 14 ? -dt * 3.4 : dt * 1.6));

    if (g.busy > 0) {
      g.busy -= dt;
      if (g.place) (Object.keys(g.place.gives) as NeedKey[]).forEach((k) => { g.needs[k] = clamp(g.needs[k] + (g.place!.gives[k] ?? 0) * dt * .55); });
      if (g.busy <= 0 && g.place) { g.bubble = g.place.line; g.bubbleT = 2.2; g.place = null; }
    } else {
      const dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy);
      if (d < 12) {
        if (g.place) { g.state = `At ${g.place.name}`; g.busy = rnd(2.2, 4.2); }
        else if (g.socialCd <= 0) socialize(g);
        else choosePlace(g);
      } else {
        const sp = 68 + g.size * 2;
        g.x += (dx / d) * sp * dt; g.y += (dy / d) * sp * dt; g.state = g.place ? `Going to ${g.place.name}` : 'Wandering';
      }
      if (!g.place && Math.random() < dt * .25) { g.tx = rnd(50, 910); g.ty = rnd(50, 670); }
      if (g.socialCd <= 0 && Math.random() < dt * .5) socialize(g);
    }
    // happy mitosis
    if (mood(g) > 74 && g.reproCd <= 0 && germs.length < 110) {
      g.reproCd = rnd(14, 26);
      const baby = newGerm(g.x + rnd(-18, 18), g.y + rnd(-18, 18), Math.random() < .12 ? pick(strains).id : g.strain);
      baby.name = `Mini ${g.name.split(' ')[0]}`; baby.age = 0; totalBirths++;
      burst(g.x, g.y, '💚', '#b6f09c', 6);
      if (totalBirths % 8 === 0) log(`💚 ${g.name} felt great and divided. Classic germ parenting: suddenly there are two.`);
    }
    if (g.health <= 0 || g.age > g.maxAge) {
      germs = germs.filter((o) => o !== g); totalDeaths++;
      burst(g.x, g.y, '👻', '#d8f3dc', 7);
      log(g.health <= 0 ? `🧼 ${g.name} got too clean and faded away. Tragic. Hydrated, but tragic.` : `👻 ${g.name} died of old age (${g.age.toFixed(1)} days), surrounded by crumbs.`);
      if (selected === g) selected = germs[0] ?? null;
    }
  }
  particles = particles.filter((p) => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 55 * dt; }
  if (germs.length === 0) log('☠️ Total sterilisation. Click “Add germ” or “Sneeze!” to restart civilisation.');
}

// ---------- drawing ----------
const ROOMS = [
  { name: '🍳 KITCHEN', x: 0, y: 0, w: 480, h: 360, c: '#314d2a' },
  { name: '🛁 BATHROOM · DANGER: SOAP', x: 480, y: 0, w: 480, h: 360, c: '#274b52' },
  { name: '🛋️ LIVING ROOM', x: 0, y: 360, w: 480, h: 360, c: '#4d3d27' },
  { name: '🧽 NURSERY / SPONGE DISTRICT', x: 480, y: 360, w: 480, h: 360, c: '#3d2b4d' },
];
function draw() {
  ctx.clearRect(0, 0, 960, 720);
  for (const r of ROOMS) {
    ctx.fillStyle = r.c; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#101812'; ctx.lineWidth = 10; ctx.strokeRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
    ctx.fillStyle = '#ffffffb8'; ctx.font = '700 17px system-ui'; ctx.fillText(r.name, r.x + 18, r.y + 30);
  }
  ctx.fillStyle = '#5a4632'; ctx.fillRect(462, 330, 36, 60); // doorknob hallway blob
  for (const p of PLACES) {
    ctx.font = '30px system-ui'; ctx.textAlign = 'center'; ctx.fillText(p.icon, p.x, p.y);
    ctx.font = '600 11px system-ui'; ctx.fillStyle = '#ffffffe0';
    const label = p.name.replace(' ( Grand Central )', '');
    ctx.fillText(label, p.x, p.y + 20); ctx.textAlign = 'left';
  }
  // particles under germs? draw germs
  for (const g of germs) {
    const s = strainOf(g), isSel = g === selected;
    const wob = Math.sin(g.wobble) * 1.6;
    // plumbob
    const moodC = mood(g) > 66 ? '#59e35f' : mood(g) > 38 ? '#ffd166' : '#ff5252';
    ctx.save(); ctx.translate(g.x, g.y - g.size - 16 + wob * .4); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = moodC; ctx.globalAlpha = isSel ? 1 : .72;
    const ps = isSel ? 9 : 6; ctx.fillRect(-ps / 2, -ps / 2, ps, ps); ctx.restore();
    // spiky blob
    ctx.fillStyle = s.color; ctx.strokeStyle = '#102012'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + g.wobble * .12;
      const r = g.size + (i % 2 ? 3.5 : 0) + wob * .3;
      const px = g.x + Math.cos(a) * r, py = g.y + Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(g.x - 4.5, g.y - 2, 3.4, 0, 7); ctx.arc(g.x + 4.5, g.y - 2, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#142014'; ctx.beginPath(); ctx.arc(g.x - 4.5, g.y - 2, 1.7, 0, 7); ctx.arc(g.x + 4.5, g.y - 2, 1.7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#142014'; ctx.beginPath(); ctx.arc(g.x, g.y + 3.5, 3.6, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    if (isSel) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(g.x, g.y, g.size + 10, 0, 7); ctx.stroke(); }
    if (g.bubbleT > 0 && g.bubble) {
      ctx.font = '600 12px system-ui';
      const w = Math.min(190, ctx.measureText(g.bubble).width + 16);
      const bx = Math.max(6, Math.min(954 - w, g.x - w / 2)), by = Math.max(34, g.y - g.size - 52);
      ctx.fillStyle = '#fffffff2'; ctx.strokeStyle = '#203020';
      ctx.beginPath(); ctx.roundRect(bx, by, w, 24, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#182418'; ctx.fillText(g.bubble, bx + 8, by + 16);
    }
  }
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life); ctx.font = '16px system-ui'; ctx.fillText(p.text, p.x, p.y); ctx.globalAlpha = 1; }
}
function drawChart() {
  chx.clearRect(0, 0, 300, 74); chx.strokeStyle = '#b6f09c'; chx.lineWidth = 2; chx.beginPath();
  history.forEach((v, i) => { const x = (i / 89) * 296, y = 70 - (v / 110) * 62; i ? chx.lineTo(x, y) : chx.moveTo(x, y); });
  chx.stroke();
}

// ---------- UI ----------
function renderPanel() {
  const hh = String(Math.floor(simMinutes / 60)).padStart(2, '0'), mm = String(Math.floor(simMinutes % 60)).padStart(2, '0');
  $('#clock').textContent = `Day ${day} · ${hh}:${mm}`;
  $('#moodline').textContent = germs.length === 0 ? 'Sterile. Depressing.' : `Avg mood ${Math.round(germs.reduce((a, g) => a + mood(g), 0) / germs.length)}% · ${strains.length} strains partying`;
  $('#st-pop').textContent = String(germs.length);
  $('#st-inf').textContent = String(totalInfections);
  $('#st-mut').textContent = String(totalMutations);
  $('#st-deaths').textContent = String(totalDeaths);
  const counts = new Map<number, number>();
  germs.forEach((g) => counts.set(g.strain, (counts.get(g.strain) ?? 0) + 1));
  $('#strains').innerHTML = strains.map((s) => `<div class="strain"><span class="dot" style="background:${s.color};color:${s.color}"></span>${s.name}<span class="small">× ${counts.get(s.id) ?? 0}</span></div>`).join('') || '<p class="small">None. A clean slate. Awful.</p>';
  if (!selected) { $('#selected').innerHTML = '<p class="small">No germ selected. Civilisation may have ended. Sneeze to restart.</p>'; return; }
  const g = selected, s = strainOf(g);
  const needRow = (label: string, key: NeedKey) => `<div class="need"><span>${label}</span><div class="bar"><i style="width:${Math.round(g.needs[key])}%"></i></div><b>${Math.round(g.needs[key])}</b></div>`;
  $('#selected').innerHTML = `
    <div class="selected-name"><span class="dot" style="background:${s.color};color:${s.color};display:inline-block"></span> ${g.name}</div>
    <div class="thought">“${g.bubble || ['I live for crumbs.', 'Soap is a myth invented by Big Towel.', 'That doorknob knows everything.'][g.name.length % 3]}”</div>
    <p class="small">Strain: <b style="color:${s.color}">${s.name}</b> · Age ${g.age.toFixed(1)} days · Health ${Math.round(g.health)}%<br>
    Doing: ${g.state} · Infected ${g.caused} others · Mood ${Math.round(mood(g))}%</p>
    ${needRow('🍔 Hunger', 'hunger')}${needRow('💩 Filth', 'filth')}${needRow('😴 Energy', 'energy')}${needRow('💬 Social', 'social')}${needRow('🎉 Fun', 'fun')}
    <p class="small">Sims logic, inverted: showers are trauma, bins are restaurants, and gossip literally spreads disease.</p>`;
}

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 960, y = ((e.clientY - r.top) / r.height) * 720;
  let best: Germ | null = null, bd = 42;
  for (const g of germs) { const d = Math.hypot(g.x - x, g.y - y); if (d < bd) { bd = d; best = g; } }
  if (best) { selected = best; renderPanel(); }
});
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => b.addEventListener('click', () => {
  speed = Number(b.dataset.speed);
  document.querySelectorAll('[data-speed]').forEach((o) => o.classList.toggle('active', o === b));
}));
$('#btn-sneeze').addEventListener('click', () => {
  const x = rnd(380, 580), y = rnd(300, 420);
  for (let i = 0; i < 6; i++) { const g = newGerm(x + rnd(-50, 50), y + rnd(-40, 40)); g.bubble = 'Gesundheit, us!'; g.bubbleT = 2.4; }
  burst(x, y, '💦', '#6ee7de', 18); log('🤧 ACHOO! A human sneezed into the hallway. Six new citizens arrive, damp and ambitious.');
});
$('#btn-pizza').addEventListener('click', () => {
  germs.forEach((g) => { g.needs.hunger = clamp(g.needs.hunger + 16); });
  const p = PLACES[2]!; burst(p.x, p.y, '🍕', '#ffd166', 14);
  log('🍕 Pizza dropped. The Bin of Glory declares a national holiday. Hunger falls, dignity was never present.');
});
$('#btn-add').addEventListener('click', () => { const g = newGerm(); selected = g; g.bubble = 'Sul sul! I mean… blorp.'; g.bubbleT = 2.5; log(`🦠 ${g.name} moved in carrying ${strainOf(g).name} and zero belongings.`); });
$('#btn-party').addEventListener('click', () => {
  germs.forEach((g) => { g.tx = 480 + rnd(-130, 130); g.ty = 360 + rnd(-100, 100); g.place = null; g.needs.social = clamp(g.needs.social + 8); });
  burst(480, 360, '🪩', '#ff7ad9', 16); log('🪩 DOORKNOB PARTY! Every germ rushes to touch the same knob. Epidemiologists faint with joy.');
});
$('#btn-wash').addEventListener('click', () => {
  let victims = 0;
  for (const g of [...germs]) if (g.x > 480 && g.y < 360) {
    g.needs.filth = 4; g.health -= 58;
    if (Math.random() < .45) { germs = germs.filter((o) => o !== g); victims++; burst(g.x, g.y, '🧼', '#fff', 5); if (selected === g) selected = germs[0] ?? null; }
    else { g.bubble = 'THE SOAP! IT KNOWS MY NAME!'; g.bubbleT = 3; }
  }
  totalDeaths += victims; burst(700, 150, '🫧', '#ffffff', 22);
  log(victims ? `🧼 HANDWASH in the bathroom. ${victims} germ(s) moisturised out of existence. Survivors will tell the tale forever.` : '🧼 HANDWASH! Nobody was in the bathroom. The soap feels disrespected.');
});
$('#btn-spray').addEventListener('click', () => {
  const cx = rnd(200, 760), cy = rnd(180, 540); let victims = 0;
  for (const g of [...germs]) if (Math.hypot(g.x - cx, g.y - cy) < 150) {
    if (Math.random() < .55) { germs = germs.filter((o) => o !== g); victims++; if (selected === g) selected = germs[0] ?? null; }
    else { g.health -= 35; g.bubble = 'It smells like lemon doom!'; g.bubbleT = 2.5; }
  }
  totalDeaths += victims; burst(cx, cy, '🧴', '#ffd166', 20);
  log(`🧴 Disinfectant strike! ${victims} germ(s) cleaned away. The survivors now fear the colour lemon.`);
});

// ---------- loop ----------
let last = performance.now(), panelT = 0;
function frame(now: number) {
  const raw = Math.min(.05, (now - last) / 1000); last = now;
  if (speed > 0) update(raw * speed);
  draw();
  panelT -= raw; if (panelT < 0) { panelT = .25; renderPanel(); }
  requestAnimationFrame(frame);
}
renderPanel(); drawChart();
requestAnimationFrame(frame);
