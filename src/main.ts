import './style.css';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

app.innerHTML = `
<header class="top">
  <div>
    <h1>The <em>Germs</em>™</h1>
    <p class="sub">Your own Sims, if your Sims were germs. No humans to befriend — humans are weather.
    Gossip spreads strains, happy germs divide, and at midnight comes <b>the BIG WASH</b>.</p>
  </div>
  <div class="clock"><b id="clock">Day 1 · 08:00</b><span id="moodline">The colony is vibing</span></div>
</header>
<div class="quest card" id="quest"></div>
<div class="layout">
  <section class="stage">
    <div class="dishwrap">
      <canvas id="dish" width="960" height="720" aria-label="Germ dollhouse"></canvas>
      <div id="banner" hidden></div>
      <div id="endcard" hidden></div>
    </div>
    <p class="hint">👆 Click a germ to meet it. 🖱️ <b>Drag</b> one somewhere rude — the shower, the doorknob.
    Speech bubbles are contagious, literally.</p>
    <div class="card selected-card">
      <h2>🔬 Your germ <button id="btn-next" style="float:right">Next germ ⏭</button></h2>
      <div id="selected"></div>
    </div>
    <div class="row" style="margin-top:10px">
      <button data-speed="0">⏸ Pause</button><button data-speed="1" class="active">▶ 1×</button>
      <button data-speed="2">⏩ 2×</button><button data-speed="4">🚀 4×</button>
    </div>
  </section>
  <aside>
    <div class="card">
      <h2>🎛️ Cause an event</h2>
      <div class="row bigbtns">
        <button id="btn-sneeze" class="fun">🤧 Sneeze!</button>
        <button id="btn-pizza">🍕 Drop pizza</button>
        <button id="btn-wash" class="danger">🧼 HANDWASH</button>
      </div>
      <p class="small">Three verbs. That's the game. Sneeze imports citizens, pizza starts a stampede,
      handwash is a bathroom flood — germs get a warning and flee. Use them to hit the quest before midnight.</p>
    </div>
    <div class="card">
      <h2>📊 Colony</h2>
      <div class="stats">
        <div class="stat"><b id="st-pop">0</b><span>germs</span></div>
        <div class="stat"><b id="st-inf">0</b><span>infections</span></div>
        <div class="stat"><b id="st-mut">0</b><span>mutations</span></div>
      </div>
      <h3>Strain race (only strains actually alive)</h3><div id="strains"></div>
    </div>
    <div class="card"><h2>📰 What actually happened</h2><ul class="log" id="log"></ul></div>
  </aside>
</div>
<footer>Built for Advent of AI Slop Day 19, “Your own Sims”. Everything is simulated locally; any resemblance to your kitchen sponge is your problem.</footer>`;

const canvas = document.querySelector<HTMLCanvasElement>('#dish')!;
const ctx = canvas.getContext('2d')!;
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;

// ---------- data ----------
type NeedKey = 'food' | 'filth' | 'energy';
type Needs = Record<NeedKey, number>;
type Power = 'none' | 'soap' | 'spread' | 'divide' | 'hardy';
interface Strain { id: number; name: string; color: string; spread: number; power: Power; powerLabel: string; }
interface Place { name: string; icon: string; x: number; y: number; gives: Partial<Needs>; line: string; }
interface Trait { icon: string; name: string; blurb: string; }
interface Germ {
  x: number; y: number; tx: number; ty: number;
  name: string; strain: number; trait: Trait; needs: Needs; health: number; age: number; maxAge: number;
  state: string; busy: number; place: Place | null; bubble: string; bubbleT: number;
  socialCd: number; reproCd: number; caused: number; wobble: number; size: number; immuneT: number;
}
interface Particle { x: number; y: number; vx: number; vy: number; life: number; text: string; }

const PLACES: Place[] = [
  { name: 'Fridge (back)', icon: '🧀', x: 92, y: 92, gives: { food: 50 }, line: 'Ancient cheese! Vintage!' },
  { name: 'Kitchen sink', icon: '🚰', x: 300, y: 80, gives: { food: 16, filth: 24 }, line: 'Sink swimming! Spa day!' },
  { name: 'Bin of Glory', icon: '🗑️', x: 408, y: 268, gives: { food: 34, filth: 40 }, line: 'Five-second rule? Five-DAY rule.' },
  { name: 'Toilet of Dreams', icon: '🚽', x: 560, y: 92, gives: { filth: 55 }, line: 'This is our cathedral.' },
  { name: 'Shower (DANGER)', icon: '🚿', x: 850, y: 92, gives: { filth: -45 }, line: 'It burns! It cleans!' },
  { name: 'Toothbrush disco', icon: '🪥', x: 700, y: 268, gives: { filth: 18, energy: 24 }, line: 'Disco bristles, baby!' },
  { name: 'Sofa crumb canyon', icon: '🛋️', x: 110, y: 470, gives: { food: 36, energy: 14 }, line: 'A crisp! From 2024!' },
  { name: 'TV rug', icon: '📺', x: 300, y: 590, gives: { energy: 30, filth: 14 }, line: 'Static is our cinema.' },
  { name: 'Doorknob · Grand Central', icon: '🚪', x: 480, y: 360, gives: {}, line: 'Everyone touches this. Everyone.' },
  { name: 'Warm sponge bed', icon: '🧽', x: 590, y: 480, gives: { energy: 52, filth: 16 }, line: 'Warm. Damp. Perfect.' },
  { name: 'Damp pipe hotel', icon: '🔧', x: 850, y: 590, gives: { energy: 44, filth: 20 }, line: 'Five stars. All damp.' },
];
const TRAITS: Trait[] = [
  { icon: '🏃', name: 'Soap-dodger', blurb: 'Half as likely to die in a wash' },
  { icon: '💬', name: 'Doorknob gossip', blurb: 'Spreads strains 50% better' },
  { icon: '🍕', name: 'Crumb hoarder', blurb: 'Gets hungry half as fast' },
  { icon: '⚡', name: 'Fast divider', blurb: 'Divides twice as eagerly' },
];
const FIRST = ['Boris', 'Gertrude', 'Blob', 'Sneezy', 'Mabel', 'Kevin', 'Pustule Pete', 'Duchess', 'Nibbles', 'Professor', 'Wanda', 'Chunk'];
const LAST = ['von Sneeze', 'the Unwashed', 'McMucus', 'Ooze', 'von Doorknob', 'the Moist', 'Crumbs III', 'of the Sink', 'the Contagious', 'Fester'];
const SIMLISH = ['Blorp!', 'Sneeza wawa!', 'Sul sul… *cough*', 'Microbaba!', 'Whipna fleeba!', 'Germina germina!', 'Ach-oo baba!', 'No soap! No soap!', 'That doorknob knows everything.'];
const MUT_A = ['Disco', 'Turbo', 'Sleepy', 'Glitter', 'Banana', 'Midnight', 'Polka-dot', 'Dramatic', 'Extra-Moist'];
const MUT_B = ['Sniffles', 'Wiggles', 'Flu', 'Giggleplague', 'Sneezewave', 'Mucus', 'Boogie', 'Couchcough'];
const POWERS: { power: Power; label: string }[] = [
  { power: 'soap', label: '🧼 Soap-resistant!' },
  { power: 'spread', label: '🤧 Super-spreader!' },
  { power: 'divide', label: '👯 Divides like mad!' },
  { power: 'hardy', label: '🪨 Hardy — lives longer!' },
];
const CAP = 60, GOAL_POP = 30, GOAL_MUT = 2, GOAL_SURVIVORS = 10;

let strains: Strain[] = [];
let germs: Germ[] = [];
let particles: Particle[] = [];
let selected: Germ | null = null;
let speed = 1, simMinutes = 8 * 60, day = 1;
let totalInfections = 0, totalMutations = 0;
let extinctLogged = false, washWarn = -1, washBig = false, questDone = false;
let pizza: { x: number; y: number; t: number } | null = null;
let peakPop = 12;
let cooldowns = { sneeze: 0, pizza: 0, wash: 0 };
let dragging: Germ | null = null, dragMoved = false;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const strainOf = (g: Germ): Strain => strains.find((s) => s.id === g.strain) ?? strains[0]!;

function log(msg: string) {
  const el = document.createElement('li');
  el.textContent = msg;
  const list = $('#log');
  list.prepend(el);
  while (list.children.length > 7) list.lastElementChild?.remove();
}
function banner(html: string, ms = 3400) {
  const b = $('#banner');
  b.innerHTML = html; b.hidden = false;
  window.setTimeout(() => { b.hidden = true; }, ms);
}
function newGerm(x?: number, y?: number, strain?: number, parent?: Germ): Germ | null {
  if (germs.length >= CAP) return null;
  const g: Germ = {
    x: x ?? rnd(120, 840), y: y ?? rnd(120, 620), tx: 0, ty: 0,
    name: `${pick(FIRST)} ${pick(LAST)}`,
    strain: strain ?? Math.floor(rnd(0, 3)),
    trait: parent && Math.random() < .5 ? parent.trait : pick(TRAITS),
    needs: { food: rnd(50, 92), filth: rnd(50, 92), energy: rnd(50, 92) },
    health: 100, age: 0, maxAge: rnd(3, 6), state: 'Wandering', busy: 0, place: null,
    bubble: '', bubbleT: 0, socialCd: rnd(0, 3), reproCd: rnd(8, 18), caused: 0, wobble: rnd(0, 9), size: rnd(16, 21), immuneT: 0,
  };
  g.tx = g.x; g.ty = g.y;
  germs.push(g);
  return g;
}
function resetColony() {
  strains = [
    { id: 0, name: 'Common Sniffles', color: '#6ee7de', spread: .45, power: 'none', powerLabel: 'Perfectly ordinary' },
    { id: 1, name: 'Disco Flu', color: '#ff7ad9', spread: .62, power: 'none', powerLabel: 'Perfectly ordinary' },
    { id: 2, name: 'Belly-Laugh Bug', color: '#b6f09c', spread: .34, power: 'none', powerLabel: 'Perfectly ordinary' },
  ];
  germs = []; particles = []; totalInfections = 0; totalMutations = 0;
  simMinutes = 8 * 60; day = 1; extinctLogged = false; washWarn = -1; questDone = false; pizza = null; peakPop = 12;
  cooldowns = { sneeze: 0, pizza: 0, wash: 0 };
  for (let i = 0; i < 12; i++) newGerm();
  germs.forEach((g, i) => { if (i % 3 === 0) { g.bubble = pick(SIMLISH); g.bubbleT = rnd(4, 9); } });
  selected = germs[0] ?? null;
  $('#endcard').hidden = true;
  $('#log').innerHTML = '';
  log('12 germs moved in. Quest: grow, mutate, and survive midnight. The sponge was claimed within seconds.');
}
function mood(g: Germ) { return (g.needs.food + g.needs.filth + g.needs.energy) / 3; }
function lowestNeed(g: Germ): NeedKey {
  let k: NeedKey = 'food', v = 101;
  (Object.keys(g.needs) as NeedKey[]).forEach((key) => { if (g.needs[key] < v) { v = g.needs[key]; k = key; } });
  return k;
}
function choosePlace(g: Germ) {
  if (pizza && Math.random() < .75) { g.place = null; g.tx = pizza.x + rnd(-36, 36); g.ty = pizza.y + rnd(-24, 24); g.state = 'STAMPEDING TO PIZZA'; return; }
  if (Math.random() < .16) { const d = PLACES[8]!; g.place = d; g.tx = d.x + rnd(-44, 44); g.ty = d.y + rnd(-30, 30); g.state = 'Hanging out at the Doorknob'; return; }
  const need = lowestNeed(g);
  const candidates = PLACES.filter((p) => (p.gives[need] ?? 0) > 0);
  const p = pick(candidates.length ? candidates : PLACES);
  g.place = p; g.tx = p.x + rnd(-34, 34); g.ty = p.y + rnd(-24, 30); g.state = `Going to ${p.name}`;
}
function burst(x: number, y: number, text: string, n = 8) {
  for (let i = 0; i < n; i++) particles.push({ x, y, vx: rnd(-45, 45), vy: rnd(-60, 10), life: rnd(.7, 1.6), text });
}
function mutate(donor: Germ, recipient: Germ) {
  const pw = pick(POWERS);
  const s: Strain = {
    id: Math.max(...strains.map((x) => x.id)) + 1, name: `${pick(MUT_A)} ${pick(MUT_B)}`,
    color: `hsl(${Math.floor(rnd(0, 360))} 90% 68%)`,
    spread: pw.power === 'spread' ? .88 : clamp(rnd(.3, .7) * 100) / 100,
    power: pw.power, powerLabel: pw.label,
  };
  strains.push(s);
  recipient.strain = s.id; donor.caused++; totalInfections++; totalMutations++;
  recipient.bubble = '✨ I feel… sparkly?'; recipient.bubbleT = 3;
  burst(recipient.x, recipient.y - 14, '✨', 12);
  banner(`✨ <b>MUTATION!</b><br>${recipient.name} evolved <b>“${s.name}”</b><br><span>${pw.label}</span>`);
  log(`✨ MUTATION! ${recipient.name} evolved “${s.name}” — ${pw.label} (${totalMutations}/${GOAL_MUT} for the quest)`);
}
function socialize(g: Germ) {
  const other = germs.find((o) => o !== g && Math.hypot(o.x - g.x, o.y - g.y) < 58);
  g.socialCd = rnd(3, 7);
  if (!other) return;
  g.bubble = pick(SIMLISH); g.bubbleT = 2.2;
  if (Math.random() < .6) { other.bubble = pick(SIMLISH); other.bubbleT = 2; }
  if (g.strain !== other.strain) {
    const donor = Math.random() < .5 ? g : other;
    const recipient = donor === g ? other : g;
    const chance = Math.min(.95, strainOf(donor).spread * (donor.trait.name === 'Doorknob gossip' ? 1.5 : 1) * (Math.hypot(g.x - 480, g.y - 360) < 90 ? 1.35 : 1));
    if (recipient.immuneT <= 0 && Math.random() < chance) {
      recipient.immuneT = 25;
      if (Math.random() < .05) mutate(donor, recipient);
      else {
        recipient.strain = donor.strain; donor.caused++; totalInfections++;
        recipient.bubble = `🤧 got ${strainOf(recipient).name}!`; recipient.bubbleT = 2.4;
        if (donor.caused > 0 && donor.caused % 5 === 0) log(`🤧 ${donor.name} has infected ${donor.caused} germs. Influencer status achieved.`);
      }
    }
  }
}
function scheduleWash(big: boolean) {
  if (washWarn >= 0) return;
  washBig = big; washWarn = big ? Math.max(2, (1440 - simMinutes) / 8) : 3;
  banner(big ? '🧼 <b>THE BIG WASH IS COMING!</b><br>Everyone out of the bathroom!' : '🧼 <b>SOAP INCOMING!</b><br>Bathroom germs are fleeing!', big ? 5000 : 2800);
  log(big ? '🧼 Midnight approaches. THE BIG WASH. Germs are saying their goodbyes to the toilet.' : '🧼 A human is running the tap. Bathroom germs scatter!');
  for (const g of germs) if (g.x > 480 && g.y < 360) { g.place = null; g.busy = 0; g.tx = rnd(80, 420); g.ty = rnd(430, 660); g.state = 'FLEEING THE SOAP'; g.bubble = 'THE SOAP! IT KNOWS MY NAME!'; g.bubbleT = 3; }
}
function executeWash() {
  let victims = 0;
  for (const g of [...germs]) {
    const inBath = g.x > 480 && g.y < 360;
    if (!washBig && !inBath) { g.bubble = 'Phew. Dry land.'; continue; }
    let death = washBig ? (inBath ? .9 : .35) : .5;
    if (strainOf(g).power === 'soap') death /= 2;
    if (g.trait.name === 'Soap-dodger') death /= 2;
    if (Math.random() < death) { germs = germs.filter((o) => o !== g); victims++; burst(g.x, g.y, '🫧', 5); if (selected === g) selected = germs[0] ?? null; }
    else { g.health -= 28; g.needs.filth = 6; g.bubble = 'I SURVIVED THE WASH!'; g.bubbleT = 3; }
  }
  burst(700, 150, '🫧', 24);
  if (washBig && !questDone) {
    questDone = true;
    const won = germs.length >= GOAL_SURVIVORS && totalMutations >= GOAL_MUT && peakPop >= GOAL_POP;
    const reachedPop = peakPop >= GOAL_POP;
    const title = won ? '🏆 OUTBREAK ACHIEVED!' : '🧼 So clean. So quiet.';
    const text = won
      ? `You grew the colony, discovered ${totalMutations} mutation(s), and ${germs.length} germs survived the Big Wash. The house is officially minging.`
      : `${germs.length} germ(s) survived. Quest needed: ${GOAL_POP} germs before the wash (got ${peakPop}), ${GOAL_MUT} mutations (got ${totalMutations}), ${GOAL_SURVIVORS} survivors. The house smells of lemon.`;
    $('#endcard').innerHTML = `<h2>${title}</h2><p>${text}</p><p>Final score: ${germs.length * 10 + totalInfections + totalMutations * 50} pts (${totalInfections} infections, ${totalMutations} mutations)</p><button id="btn-again">↻ New colony</button>`;
    $('#endcard').hidden = false;
    log(won ? '🏆 OUTBREAK ACHIEVED! Somewhere, a disinfection company weeps.' : '🧼 The Big Wash won this round. Hit “New colony” and be filthier, faster.');
  } else {
    log(victims ? `🧼 Wash over. ${victims} germ(s) moisturised out of existence.` : '🧼 Wash over. Nobody died. The soap is furious.');
  }
  washWarn = -1;
}

function update(dt: number) {
  peakPop = Math.max(peakPop, germs.length);
  simMinutes += dt * 8; // full day ≈ 3 min at 1x; midnight (Big Wash) ≈ 2 min in
  if (simMinutes >= 1440) { simMinutes -= 1440; day++; log(`🌅 Day ${day}. Nobody cleaned up the… actually, somebody did. Tragic.`); }
  if (!questDone && simMinutes > 23.2 * 60 && washWarn < 0 && day === 1) scheduleWash(true);
  if (washWarn >= 0) { washWarn -= dt; if (washWarn < 0) executeWash(); }
  (Object.keys(cooldowns) as (keyof typeof cooldowns)[]).forEach((k) => { cooldowns[k] = Math.max(0, cooldowns[k] - dt); });
  if (pizza) { pizza.t -= dt; if (pizza.t <= 0) { pizza = null; log('🍕 The pizza is gone. Germ historians will debate its existence.'); } }

  for (const g of [...germs]) {
    g.age += dt / 180; g.immuneT = Math.max(0, g.immuneT - dt); // matches the clock: 1 age-day per calendar day
    g.wobble += dt * 5; g.socialCd -= dt; g.reproCd -= dt;
    if (g.bubbleT > 0) g.bubbleT -= dt;
    g.needs.food = clamp(g.needs.food - dt * (g.trait.name === 'Crumb hoarder' ? .45 : .9));
    g.needs.filth = clamp(g.needs.filth - dt * .8);
    g.needs.energy = clamp(g.needs.energy - dt * .6);
    if (strainOf(g).power === 'hardy') g.maxAge = Math.max(g.maxAge, 7);
    const low = g.needs[lowestNeed(g)];
    g.health = clamp(g.health + (low < 14 ? -dt * 3.4 : dt * 1.7));

    if (g === dragging) { /* held by the god-hand */ }
    else if (g.busy > 0) {
      g.busy -= dt;
      if (pizza && Math.hypot(g.x - pizza.x, g.y - pizza.y) < 46) g.needs.food = clamp(g.needs.food + 46 * dt);
      else if (g.place) (Object.keys(g.place.gives) as NeedKey[]).forEach((k) => { g.needs[k] = clamp(g.needs[k] + (g.place!.gives[k] ?? 0) * dt * .6); });
      if (g.busy <= 0 && g.place) { g.bubble = g.place.line; g.bubbleT = 2.2; g.place = null; }
    } else {
      const dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy);
      if (d < 14) {
        if (pizza && Math.hypot(g.x - pizza.x, g.y - pizza.y) < 50) { g.state = 'Eating pizza, obviously'; g.busy = rnd(1.6, 3); }
        else if (g.place) { g.state = `At ${g.place.name}`; g.busy = rnd(2.2, 4); }
        else if (g.socialCd <= 0) socialize(g);
        else choosePlace(g);
      } else {
        const sp = 74 + g.size * 2;
        g.x += (dx / d) * sp * dt; g.y += (dy / d) * sp * dt;
      }
      if (!g.place && !pizza && Math.random() < dt * .25) { g.tx = rnd(50, 910); g.ty = rnd(50, 670); }
      if (g.socialCd <= 0 && Math.random() < dt * .5) socialize(g);
    }
    const divideCd = (g.trait.name === 'Fast divider' || strainOf(g).power === 'divide') ? .5 : 1;
    if (mood(g) > 74 && g.reproCd <= 0 && germs.length < CAP) {
      g.reproCd = rnd(18, 32) * divideCd;
      const baby = newGerm(g.x + rnd(-18, 18), g.y + rnd(-18, 18), g.strain, g);
      if (baby) { baby.name = g.name.startsWith('Mini ') ? `${pick(FIRST)} ${pick(LAST)}` : `Mini ${g.name.split(' ')[0]}`; burst(g.x, g.y, '💚', 6); }
    }
    if (g.health <= 0 || g.age > g.maxAge) {
      germs = germs.filter((o) => o !== g);
      burst(g.x, g.y, '👻', 7);
      log(g.health <= 0 ? `🧼 ${g.name} got too clean and faded away. Hydrated, but tragic.` : `👻 ${g.name} died of old age, surrounded by crumbs.`);
      if (selected === g) selected = germs[0] ?? null;
    }
  }
  particles = particles.filter((p) => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 55 * dt; }
  if (germs.length === 0 && !extinctLogged) { extinctLogged = true; log('☠️ Total sterilisation. Press 🤧 Sneeze! to restart civilisation.'); }
  if (germs.length > 0) extinctLogged = false;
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
    ctx.fillStyle = washWarn >= 0 && r.x > 0 && r.y === 0 ? '#5a2d35' : r.c; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#101812'; ctx.lineWidth = 10; ctx.strokeRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
    ctx.fillStyle = '#ffffffb8'; ctx.font = '700 17px system-ui'; ctx.fillText(r.name, r.x + 18, r.y + 30);
  }
  for (const p of PLACES) {
    ctx.font = '30px system-ui'; ctx.textAlign = 'center'; ctx.fillText(p.icon, p.x, p.y);
    ctx.font = '600 11px system-ui'; ctx.fillStyle = '#ffffffe0';
    ctx.fillText(p.name, p.x, p.y + (p.name.includes('Doorknob') ? -26 : 20)); ctx.textAlign = 'left';
  }
  if (pizza) {
    ctx.font = '52px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('🍕', pizza.x, pizza.y);
    ctx.font = '700 12px system-ui'; ctx.fillStyle = '#ffd166';
    ctx.fillText(`PIZZA! ${Math.ceil(pizza.t)}s`, pizza.x, pizza.y + 24); ctx.textAlign = 'left';
  }
  for (const g of germs) {
    const s = strainOf(g), isSel = g === selected;
    const wob = Math.sin(g.wobble) * 1.6;
    const moodC = mood(g) > 66 ? '#59e35f' : mood(g) > 38 ? '#ffd166' : '#ff5252';
    ctx.save(); ctx.translate(g.x, g.y - g.size - 16 + wob * .4); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = moodC; ctx.globalAlpha = isSel ? 1 : .75;
    const ps = isSel ? 10 : 7; ctx.fillRect(-ps / 2, -ps / 2, ps, ps); ctx.restore();
    ctx.fillStyle = s.color; ctx.strokeStyle = '#102012'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + g.wobble * .12;
      const r = g.size + (i % 2 ? 4 : 0) + wob * .3;
      const px = g.x + Math.cos(a) * r, py = g.y + Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(g.x - 5, g.y - 2, 3.8, 0, 7); ctx.arc(g.x + 5, g.y - 2, 3.8, 0, 7); ctx.fill();
    ctx.fillStyle = '#142014'; ctx.beginPath(); ctx.arc(g.x - 5, g.y - 2, 1.9, 0, 7); ctx.arc(g.x + 5, g.y - 2, 1.9, 0, 7); ctx.fill();
    ctx.strokeStyle = '#142014'; ctx.beginPath(); ctx.arc(g.x, g.y + 4, 4, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    if (isSel) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(g.x, g.y, g.size + 11, 0, 7); ctx.stroke(); }
    if (g.bubbleT > 0 && g.bubble) {
      ctx.font = '600 12px system-ui';
      const w = Math.min(200, ctx.measureText(g.bubble).width + 16);
      const bx = Math.max(6, Math.min(954 - w, g.x - w / 2)), by = Math.max(34, g.y - g.size - 54);
      ctx.fillStyle = '#fffffff2'; ctx.strokeStyle = '#203020';
      ctx.beginPath(); ctx.roundRect(bx, by, w, 24, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#182418'; ctx.fillText(g.bubble, bx + 8, by + 16);
    }
  }
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life); ctx.font = '16px system-ui'; ctx.fillText(p.text, p.x, p.y); ctx.globalAlpha = 1; }
}

// ---------- UI ----------
function renderPanel() {
  const hh = String(Math.floor(simMinutes / 60)).padStart(2, '0'), mm = String(Math.floor(simMinutes % 60)).padStart(2, '0');
  $('#clock').textContent = `Day ${day} · ${hh}:${mm}`;
  $('#moodline').textContent = germs.length === 0 ? 'Sterile. Depressing.' : `Avg mood ${Math.round(germs.reduce((a, g) => a + mood(g), 0) / germs.length)}%`;
  $('#st-pop').textContent = String(germs.length);
  $('#st-inf').textContent = String(totalInfections);
  $('#st-mut').textContent = String(totalMutations);
  const minsToWash = Math.max(0, Math.round(((23.2 * 60 - simMinutes + 1440) % 1440) / 8));
  $('#quest').innerHTML = questDone
    ? `<b>Quest over.</b> The colony lives on in free play — or start a <button id="q-again">new colony</button>.`
    : `<b>🏆 Quest — beat the BIG WASH (in ~${minsToWash}s):</b>
       <span class="qp">Germs <b>${germs.length}/${GOAL_POP}</b></span>
       <span class="qp">Mutations <b>${totalMutations}/${GOAL_MUT}</b></span>
       <span class="qp">Then survive with <b>${GOAL_SURVIVORS}+</b></span>
       <span class="small">Tip: 🍕 + 🤧 to grow, park germs at the 🚪 Doorknob to mutate, keep them out of the bathroom at midnight.</span>`;
  const counts = new Map<number, number>();
  germs.forEach((g) => counts.set(g.strain, (counts.get(g.strain) ?? 0) + 1));
  const alive = strains.filter((s) => (counts.get(s.id) ?? 0) > 0).sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
  $('#strains').innerHTML = alive.map((s) => `<div class="strain"><span class="dot" style="background:${s.color};color:${s.color}"></span><span><b>${s.name}</b> × ${counts.get(s.id)}<br><span class="small">spreads ${Math.round(s.spread * (s.power === 'spread' ? 100 : 100))}% · ${s.powerLabel}</span></span></div>`).join('') || '<p class="small">None. A clean slate. Awful.</p>';
  const setCd = (id: string, label: string, cd: number) => { const b = document.querySelector<HTMLButtonElement>(id)!; b.disabled = cd > 0; b.textContent = cd > 0 ? `${label} (${Math.ceil(cd)}s)` : label; };
  setCd('#btn-sneeze', '🤧 Sneeze!', cooldowns.sneeze);
  setCd('#btn-pizza', '🍕 Drop pizza', cooldowns.pizza);
  setCd('#btn-wash', '🧼 HANDWASH', cooldowns.wash);
  if (!selected || !germs.includes(selected)) { $('#selected').innerHTML = '<p class="small">No germ selected. Civilisation may have ended. Sneeze to restart.</p>'; return; }
  const g = selected, s = strainOf(g);
  const needRow = (label: string, key: NeedKey) => `<div class="need"><span>${label}</span><div class="bar"><i style="width:${Math.round(g.needs[key])}%"></i></div><b>${Math.round(g.needs[key])}</b></div>`;
  $('#selected').innerHTML = `
    <div class="selected-name"><span class="dot" style="background:${s.color};color:${s.color};display:inline-block"></span> ${g.name}</div>
    <div class="thought">“${g.bubble || ['I live for crumbs.', 'Soap is a myth invented by Big Towel.', 'That doorknob knows everything.'][g.name.length % 3]}”</div>
    <p class="small">${g.trait.icon} <b>${g.trait.name}</b> — ${g.trait.blurb}<br>
    Strain: <b style="color:${s.color}">${s.name}</b> (${s.powerLabel}) · Age ${g.age.toFixed(1)}d · Health ${Math.round(g.health)}%<br>
    Doing: ${g.state} · Infected ${g.caused} others · Mood ${Math.round(mood(g))}%</p>
    ${needRow('🍔 Food', 'food')}${needRow('💩 Filth', 'filth')}${needRow('😴 Energy', 'energy')}`;
}

function canvasPos(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * 960, y: ((e.clientY - r.top) / r.height) * 720 };
}
canvas.addEventListener('pointerdown', (e) => {
  const { x, y } = canvasPos(e);
  let best: Germ | null = null, bd = 46;
  for (const g of germs) { const d = Math.hypot(g.x - x, g.y - y); if (d < bd) { bd = d; best = g; } }
  if (best) { selected = best; dragging = best; dragMoved = false; canvas.setPointerCapture(e.pointerId); renderPanel(); }
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const { x, y } = canvasPos(e);
  if (Math.hypot(x - dragging.x, y - dragging.y) > 4) dragMoved = true;
  dragging.x = x; dragging.y = y; dragging.tx = x; dragging.ty = y; dragging.busy = 0; dragging.place = null; dragging.state = 'Being god-handled';
});
canvas.addEventListener('pointerup', () => {
  if (dragging && dragMoved) {
    const g = dragging;
    if (Math.hypot(g.x - 850, g.y - 92) < 95) { g.needs.filth = 4; g.health -= 22; g.bubble = 'YOU PUT ME IN THE SHOWER?!'; g.bubbleT = 3; burst(g.x, g.y, '🚿', 8); log(`🚿 You dunked ${g.name} in the shower. Filth: gone. Trust: also gone.`); }
    else if (Math.hypot(g.x - 480, g.y - 360) < 80) { g.bubble = 'Doorknob party, by force!'; g.bubbleT = 2.5; socialize(g); }
    else { g.bubble = 'Put me down! …Actually, nice here.'; g.bubbleT = 2; choosePlace(g); }
  }
  dragging = null;
});
$('#btn-next').addEventListener('click', () => {
  if (!germs.length) return;
  const i = selected ? germs.indexOf(selected) : -1;
  selected = germs[(i + 1) % germs.length]!;
  renderPanel();
});
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => b.addEventListener('click', () => {
  speed = Number(b.dataset.speed);
  document.querySelectorAll('[data-speed]').forEach((o) => o.classList.toggle('active', o === b));
}));
$('#btn-sneeze').addEventListener('click', () => {
  if (cooldowns.sneeze > 0) return; cooldowns.sneeze = 15;
  const x = rnd(380, 580), y = rnd(300, 420); let n = 0;
  for (let i = 0; i < 6; i++) { const g = newGerm(x + rnd(-50, 50), y + rnd(-40, 40)); if (g) { g.bubble = 'Gesundheit, us!'; g.bubbleT = 2.4; n++; } }
  burst(x, y, '💦', 16);
  log(n ? `🤧 ACHOO! ${n} new citizen(s) arrive, damp and ambitious. (${germs.length}/${GOAL_POP} for the quest)` : `🤧 ACHOO! …but the house is full (${CAP} max). Even germs have housing law.`);
});
$('#btn-pizza').addEventListener('click', () => {
  if (cooldowns.pizza > 0) return; cooldowns.pizza = 20;
  pizza = { x: rnd(140, 820), y: rnd(140, 640), t: 25 };
  for (const g of germs) if (Math.random() < .8) { g.place = null; g.busy = 0; g.tx = pizza.x + rnd(-36, 36); g.ty = pizza.y + rnd(-24, 24); g.state = 'STAMPEDING TO PIZZA'; }
  burst(pizza.x, pizza.y, '🍕', 14);
  log('🍕 PIZZA HAS FALLEN. A stampede forms. Food economists are stunned.');
});
$('#btn-wash').addEventListener('click', () => {
  if (cooldowns.wash > 0 || washWarn >= 0) return; cooldowns.wash = 30;
  scheduleWash(false);
});

app.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).id === 'q-again' || (e.target as HTMLElement).id === 'btn-again') resetColony();
});

// ---------- loop ----------
resetColony();
let last = performance.now(), panelT = 0;
function frame(now: number) {
  const raw = Math.min(.05, (now - last) / 1000); last = now;
  if (speed > 0) update(raw * speed);
  draw();
  panelT -= raw; if (panelT < 0) { panelT = .25; renderPanel(); }
  requestAnimationFrame(frame);
}
renderPanel();
requestAnimationFrame(frame);
