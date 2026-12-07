// The Last Light of Gull Rock — a point & click adventure.
// Maren, the lighthouse keeper, has one night to relight the lamp before the
// fishing boats come home. Find the oil, light the lamp, bring the boats home.
//
// Play: click a hotspot to look or talk; click an inventory item to pick it
// up, then click a hotspot to use it on. Esc deselects, H hints, R restarts,
// M mutes. Screenshots: ?shot=start|play|puzzle|end renders a fixed scene.

import { sfx, toggleMute, isMuted } from './audio.js';
import { applyShot } from './shots.js';

export const W = 1280;
export const H = 960;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const tip = document.getElementById('tip');

// Deterministic RNG so screenshots are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const state = {
  screen: 'title', // title | play | won
  t: 0,            // animation clock (seconds); frozen in shot mode
  shot: null,      // ?shot= name when set
  hover: null,     // hotspot id under the mouse
  selected: null,  // inventory item id selected, or null
  inventory: ['key', 'matches'],
  flags: { chestOpen: false, lampOiled: false, lampLit: false, metMaren: false, won: false },
  dialogue: '',
  dialogueAt: 0,
  hint: '',
  clicks: 0,
  startedAt: 0,
  winAt: 0,
  beamAngle: -0.5,
};

export const ITEMS = {
  key: { name: 'Brass Key', blurb: 'Heavy, warm from Maren\u2019s pocket. It smells faintly of the sea.' },
  matches: { name: 'Box of Matches', blurb: '“Storm-proof,” the box claims. Maren has never once believed it.' },
  oil: { name: 'Oil Can', blurb: 'Lamp oil, sloshing gently. Enough for one long, bright night.' },
};

// Hotspots: id, label, hit test (x, y, w, h), and what they do.
export const HOTSPOTS = [
  { id: 'lamp', label: 'The lighthouse lamp', x: 880, y: 60, w: 130, h: 150 },
  { id: 'chest', label: 'The old sea chest', x: 250, y: 668, w: 150, h: 92 },
  { id: 'maren', label: 'Maren, the keeper', x: 560, y: 470, w: 110, h: 250 },
  { id: 'door', label: 'The cottage door', x: 380, y: 560, w: 90, h: 160 },
  { id: 'cat', label: 'Pip the cat', x: 700, y: 660, w: 80, h: 60 },
];

const DIALOGUE = {
  intro: 'Maren: “The lamp went out at dusk, and the boats are due back by midnight. Help me relight it, will you?”',
  lampDark: 'The lamp room is dark and cold. The wick is dry — it needs oil first, then a flame.',
  lampOiled: 'The wick glistens with fresh oil. One strike of a match and she\u2019ll burn.',
  lampLit: 'The lamp is burning bright! The beam is sweeping the bay — the boats will see it for miles.',
  chestLocked: 'Locked tight. The brass key Maren gave you should fit — select it in your inventory first.',
  chestOpen: 'Inside: a full can of lamp oil, wrapped in an old fisherman\u2019s scarf. Take it!',
  maren1: 'Maren: “My grandfather kept this light for forty years. I\u2019ve kept it for thirty. It does not go out on my watch.”',
  maren2: 'Maren: “The chest by the cottage holds the oil. The key is yours — I trust you with it.”',
  maren3: 'Maren: “When the lamp is oiled, strike a match. Mind the wind — cup it with your hand.”',
  door: 'The cottage door is warm to the touch. Inside smells of tea, rope and old maps.',
  cat: 'Pip the cat blinks at you slowly, then looks pointedly at the dark lighthouse. Even the cat knows.',
  matchDry: 'You strike a match — it flares, then gutters out against the cold glass. The wick is dry; it needs oil first.',
  needKey: 'The chest won\u2019t budge. You need the brass key.',
  oilUsed: 'You pour the oil into the lamp\u2019s reservoir. The wick drinks it up, dark and glossy.',
  win: 'The beam sweeps out across the bay — and far below, the fishing boats turn for home.',
};

export function say(text) {
  state.dialogue = text;
  state.dialogueAt = state.t;
}

export function hint(text) {
  state.hint = text;
  setTimeout(() => { if (state.hint === text) state.hint = ''; }, 6000);
}

function useItemOn(item, hotspot) {
  if (hotspot === 'chest') {
    if (item === 'key') {
      if (state.flags.chestOpen) { say(DIALOGUE.chestOpen); return; }
      state.flags.chestOpen = true;
      if (!state.inventory.includes('oil')) state.inventory.push('oil');
      sfx.chest();
      say('The key turns with a satisfying clunk. Inside: a full can of lamp oil!');
      return;
    }
    say(DIALOGUE.needKey);
    sfx.denied();
    return;
  }
  if (hotspot === 'lamp') {
    if (item === 'oil') {
      if (state.flags.lampOiled) { say(DIALOGUE.lampOiled); return; }
      state.flags.lampOiled = true;
      state.inventory = state.inventory.filter((i) => i !== 'oil');
      sfx.pickup();
      say(DIALOGUE.oilUsed);
      return;
    }
    if (item === 'matches') {
      if (state.flags.lampLit) { say(DIALOGUE.lampLit); return; }
      if (!state.flags.lampOiled) { say(DIALOGUE.matchDry); sfx.denied(); return; }
      state.flags.lampLit = true;
      state.flags.won = true;
      state.winAt = state.t;
      sfx.match();
      setTimeout(() => sfx.lamp(), 250);
      setTimeout(() => { sfx.win(); state.screen = 'won'; }, 1400);
      say(DIALOGUE.win);
      return;
    }
    say('That doesn\u2019t belong on the lamp.');
    sfx.denied();
    return;
  }
  say('Nothing to use that on here.');
  sfx.denied();
}

function lookAt(hotspot) {
  switch (hotspot) {
    case 'lamp':
      say(state.flags.lampLit ? DIALOGUE.lampLit : state.flags.lampOiled ? DIALOGUE.lampOiled : DIALOGUE.lampDark);
      break;
    case 'chest':
      say(state.flags.chestOpen ? DIALOGUE.chestOpen : DIALOGUE.chestLocked);
      break;
    case 'maren':
      if (!state.flags.metMaren) { state.flags.metMaren = true; say(DIALOGUE.maren1); }
      else if (!state.flags.chestOpen) say(DIALOGUE.maren2);
      else say(DIALOGUE.maren3);
      break;
    case 'door': say(DIALOGUE.door); break;
    case 'cat': say(DIALOGUE.cat); break;
    default: break;
  }
}

function hotspotAt(x, y) {
  for (const h of HOTSPOTS) {
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

// Inventory strip: three slots centred at the bottom of the screen.
export const INV = { x: 430, y: 868, w: 420, h: 72, slot: 128, gap: 12 };
export function slotAt(x, y) {
  if (y < INV.y || y > INV.y + INV.h) return null;
  for (let i = 0; i < state.inventory.length; i += 1) {
    const sx = INV.x + i * (INV.slot + INV.gap);
    if (x >= sx && x <= sx + INV.slot) return state.inventory[i];
  }
  return null;
}

function onClick(e) {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const y = ((e.clientY - r.top) / r.height) * H;
  if (state.screen === 'title') {
    state.screen = 'play';
    state.startedAt = state.t;
    say(DIALOGUE.intro);
    sfx.click();
    return;
  }
  if (state.screen === 'won') {
    // Clicking the "Play again" button restarts.
    if (x >= 540 && x <= 740 && y >= 700 && y <= 760) restart();
    return;
  }
  state.clicks += 1;
  // Mute button (top right).
  if (x >= 1210 && x <= 1250 && y >= 16 && y <= 56) { toggleMute(); return; }
  const item = slotAt(x, y);
  if (item) {
    state.selected = state.selected === item ? null : item;
    sfx.click();
    return;
  }
  const h = hotspotAt(x, y);
  if (h) {
    if (state.selected) {
      useItemOn(state.selected, h.id);
      state.selected = null;
    } else {
      lookAt(h.id);
      sfx.click();
    }
    return;
  }
  state.selected = null;
}

function onMove(e) {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const y = ((e.clientY - r.top) / r.height) * H;
  const h = state.screen === 'play' ? hotspotAt(x, y) : null;
  state.hover = h ? h.id : null;
  const item = state.screen === 'play' ? slotAt(x, y) : null;
  canvas.style.cursor = h || item ? 'pointer' : 'default';
  if (h) {
    tip.hidden = false;
    tip.textContent = h.label;
    tip.style.left = `${e.clientX}px`;
    tip.style.top = `${e.clientY}px`;
  } else if (item) {
    tip.hidden = false;
    tip.textContent = `${ITEMS[item].name} — ${ITEMS[item].blurb}`;
    tip.style.left = `${e.clientX}px`;
    tip.style.top = `${e.clientY}px`;
  } else {
    tip.hidden = true;
  }
}

export function restart() {
  state.screen = 'play';
  state.flags = { chestOpen: false, lampOiled: false, lampLit: false, metMaren: false, won: false };
  state.inventory = ['key', 'matches'];
  state.selected = null;
  state.clicks = 0;
  state.startedAt = state.t;
  say(DIALOGUE.intro);
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') state.selected = null;
  if (e.key === 'm' || e.key === 'M') toggleMute();
  if (e.key === 'r' || e.key === 'R') restart();
  if (['1', '2', '3'].includes(e.key)) {
    const item = state.inventory[Number(e.key) - 1];
    if (item) { state.selected = state.selected === item ? null : item; sfx.click(); }
  }
  if (e.key === 'h' || e.key === 'H') {
    if (!state.flags.chestOpen) hint('Try the brass key on the old sea chest by the cottage.');
    else if (!state.flags.lampOiled) hint('The oil can goes into the lighthouse lamp.');
    else if (!state.flags.lampLit) hint('Strike a match at the lamp — the wick is oiled and waiting.');
    else hint('The light is lit. Well done, keeper.');
  }
});

canvas.addEventListener('click', onClick);
canvas.addEventListener('mousemove', onMove);

// Screenshot mode: ?shot=start|play|puzzle|end renders one fixed scene.
const params = new URLSearchParams(window.location.search);
state.shot = params.get('shot');
if (state.shot) applyShot(state.shot);

// ---- rendering: the painted scene ---------------------------------------

const rand = mulberry32(20261206);
const STARS = Array.from({ length: 90 }, () => ({ x: rand() * W, y: rand() * 420, r: 0.6 + rand() * 1.6, p: rand() * 6.28 }));
const FIREFLIES = Array.from({ length: 14 }, () => ({ x: 60 + rand() * 1160, y: 730 + rand() * 120, p: rand() * 6.28, s: 0.4 + rand() * 0.7 }));
const GULLS = [{ x: 300, y: 150, s: 1 }, { x: 520, y: 110, s: 0.8 }, { x: 760, y: 190, s: 0.9 }];
const FLOWERS = Array.from({ length: 26 }, () => ({ x: 40 + rand() * 1200, y: 730 + rand() * 120, c: ['#e86a8a', '#f2c14e', '#c9a0ff', '#ffffff'][Math.floor(rand() * 4)] }));

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(t) {
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#141b3d');
  g.addColorStop(0.45, '#3c2a5e');
  g.addColorStop(0.8, '#8a4a52');
  g.addColorStop(1, '#d97b4a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 560);
  for (const s of STARS) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + s.p));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Moon with glow.
  const mg = ctx.createRadialGradient(190, 120, 10, 190, 120, 130);
  mg.addColorStop(0, 'rgba(255,244,200,0.85)');
  mg.addColorStop(0.35, 'rgba(255,244,200,0.25)');
  mg.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(40, -30, 300, 300);
  ctx.fillStyle = '#ffefc0';
  ctx.beginPath();
  ctx.arc(190, 120, 46, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,190,140,0.5)';
  ctx.beginPath();
  ctx.arc(172, 108, 7, 0, 6.29);
  ctx.arc(208, 132, 9, 0, 6.29);
  ctx.arc(198, 98, 5, 0, 6.29);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(70,50,100,0.55)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((t * 6 + i * 480) % 1500) - 120;
    const cy = 90 + i * 70;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 110, 26, 0, 0, 6.29);
    ctx.ellipse(cx + 70, cy + 10, 80, 20, 0, 0, 6.29);
    ctx.fill();
  }
  // Gulls.
  ctx.strokeStyle = 'rgba(30,25,50,0.8)';
  ctx.lineWidth = 2.5;
  for (const gu of GULLS) {
    const gx = ((gu.x + t * 12) % 1400) - 60;
    const flap = Math.sin(t * 6 + gu.x) * 4;
    ctx.beginPath();
    ctx.moveTo(gx - 14 * gu.s, gu.y + flap);
    ctx.quadraticCurveTo(gx - 5 * gu.s, gu.y - 6 * gu.s + flap, gx, gu.y);
    ctx.quadraticCurveTo(gx + 5 * gu.s, gu.y - 6 * gu.s + flap, gx + 14 * gu.s, gu.y + flap);
    ctx.stroke();
  }
}

function drawSea(t) {
  const g = ctx.createLinearGradient(0, 560, 0, 760);
  g.addColorStop(0, '#c65d3a');
  g.addColorStop(0.25, '#5a3a5e');
  g.addColorStop(1, '#1c2a52');
  ctx.fillStyle = g;
  ctx.fillRect(0, 560, W, 200);
  // Moonlight path on the water.
  ctx.fillStyle = 'rgba(255,220,150,0.16)';
  ctx.beginPath();
  ctx.moveTo(150, 560);
  ctx.lineTo(230, 560);
  ctx.lineTo(300, 760);
  ctx.lineTo(80, 760);
  ctx.closePath();
  ctx.fill();
  // Waves.
  ctx.strokeStyle = 'rgba(255,210,160,0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row += 1) {
    const y = 600 + row * 42;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = y + Math.sin(x * 0.02 + t * 1.4 + row * 1.7) * 5;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Distant fishing boat, bobbing.
  const bx = 330 + Math.sin(t * 0.5) * 8;
  const by = 596 + Math.sin(t * 0.9) * 3;
  ctx.fillStyle = '#14102a';
  ctx.beginPath();
  ctx.moveTo(bx - 46, by);
  ctx.lineTo(bx + 46, by);
  ctx.lineTo(bx + 34, by + 14);
  ctx.lineTo(bx - 34, by + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(bx - 3, by - 34, 5, 34);
  ctx.beginPath();
  ctx.moveTo(bx - 3, by - 34);
  ctx.lineTo(bx + 26, by - 8);
  ctx.lineTo(bx - 3, by - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb85c';
  ctx.beginPath();
  ctx.arc(bx + 8, by - 4, 3.5, 0, 6.29);
  ctx.fill();
}

function drawCliffAndLighthouse(t) {
  // Rocky headland on the right.
  ctx.fillStyle = '#2c2338';
  ctx.beginPath();
  ctx.moveTo(830, 760);
  ctx.lineTo(880, 470);
  ctx.lineTo(940, 420);
  ctx.lineTo(1010, 420);
  ctx.lineTo(1080, 480);
  ctx.lineTo(1180, 520);
  ctx.lineTo(1280, 500);
  ctx.lineTo(1280, 760);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,120,0.25)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(880 + i * 60, 500 + i * 30);
    ctx.lineTo(940 + i * 55, 560 + i * 26);
    ctx.stroke();
  }
  // Lighthouse tower: tapered, red and white bands.
  const bx = 905;
  const bw = 100;
  const top = 150;
  const base = 440;
  ctx.fillStyle = '#f3ead8';
  ctx.beginPath();
  ctx.moveTo(bx, base);
  ctx.lineTo(bx + 14, top);
  ctx.lineTo(bx + bw - 14, top);
  ctx.lineTo(bx + bw, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b23a3a';
  for (let i = 0; i < 3; i += 1) {
    const y0 = top + 40 + i * 82;
    const y1 = y0 + 46;
    const f0 = (y0 - top) / (base - top);
    const f1 = (y1 - top) / (base - top);
    const x0 = bx + 14 * f0;
    const x1 = bx + 14 * f1;
    const w0 = bw - 28 * f0;
    const w1 = bw - 28 * f1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + w0, y0);
    ctx.lineTo(x1 + w1, y1);
    ctx.lineTo(x1, y1);
    ctx.closePath();
    ctx.fill();
  }
  // Gallery railing.
  ctx.fillStyle = '#2c2338';
  ctx.fillRect(bx + 2, 132, bw + 6, 18);
  ctx.fillStyle = '#1c1830';
  for (let i = 0; i < 9; i += 1) ctx.fillRect(bx + 8 + i * 11, 118, 3, 16);
  // Lamp room.
  const lit = state.flags.lampLit;
  const lampGlow = ctx.createRadialGradient(955, 105, 4, 955, 105, 90);
  lampGlow.addColorStop(0, lit ? 'rgba(255,230,130,0.95)' : 'rgba(120,140,180,0.25)');
  lampGlow.addColorStop(1, 'rgba(255,230,130,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(855, 5, 200, 200);
  ctx.fillStyle = '#232038';
  ctx.fillRect(922, 66, 66, 58);
  ctx.fillStyle = lit ? '#ffe98a' : '#5a6a8a';
  ctx.fillRect(930, 74, 50, 42);
  ctx.strokeStyle = '#232038';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(955, 74);
  ctx.lineTo(955, 116);
  ctx.stroke();
  // Roof cap.
  ctx.fillStyle = '#b23a3a';
  ctx.beginPath();
  ctx.moveTo(916, 66);
  ctx.lineTo(955, 38);
  ctx.lineTo(994, 66);
  ctx.closePath();
  ctx.fill();
  // Beam when lit.
  if (lit) {
    const a = state.beamAngle;
    ctx.save();
    ctx.translate(955, 100);
    ctx.rotate(a);
    const beam = ctx.createLinearGradient(0, 0, 760, 0);
    beam.addColorStop(0, 'rgba(255,240,170,0.55)');
    beam.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(760, -90);
    ctx.lineTo(760, 90);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawCottage(t) {
  // Chimney smoke.
  for (let i = 0; i < 4; i += 1) {
    const ph = ((t * 0.25 + i * 0.25) % 1);
    ctx.fillStyle = `rgba(200,190,210,${0.35 * (1 - ph)})`;
    ctx.beginPath();
    ctx.arc(438 + ph * 26, 528 - ph * 90, 10 + ph * 16, 0, 6.29);
    ctx.fill();
  }
  // Walls.
  ctx.fillStyle = '#8a7a68';
  ctx.fillRect(300, 600, 180, 120);
  ctx.strokeStyle = 'rgba(60,45,35,0.6)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(300, 622 + i * 28);
    ctx.lineTo(480, 622 + i * 28);
    ctx.stroke();
  }
  // Thatch roof.
  ctx.fillStyle = '#a8763e';
  ctx.beginPath();
  ctx.moveTo(284, 606);
  ctx.lineTo(390, 512);
  ctx.lineTo(496, 606);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,20,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(310 + i * 34, 590 - i * 14);
    ctx.lineTo(330 + i * 34, 606 - i * 12);
    ctx.stroke();
  }
  // Windows, warm and glowing.
  for (const wx of [322, 428]) {
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(wx, 630, 34, 44);
    ctx.fillStyle = '#ffc95e';
    ctx.fillRect(wx + 4, 634, 26, 36);
    ctx.strokeStyle = '#3a2c1c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + 17, 634);
    ctx.lineTo(wx + 17, 670);
    ctx.moveTo(wx + 4, 652);
    ctx.lineTo(wx + 30, 652);
    ctx.stroke();
    const wg = ctx.createRadialGradient(wx + 17, 652, 4, wx + 17, 652, 60);
    wg.addColorStop(0, 'rgba(255,200,90,0.35)');
    wg.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(wx - 43, 592, 120, 120);
  }
  // Door.
  ctx.fillStyle = '#5a3a22';
  rr(380, 560, 90, 160, 6);
  ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(392, 572, 66, 148);
  ctx.fillStyle = '#e8c25a';
  ctx.beginPath();
  ctx.arc(452, 648, 5, 0, 6.29);
  ctx.fill();
  // Chimney.
  ctx.fillStyle = '#6a5a52';
  ctx.fillRect(424, 516, 28, 60);
  ctx.fillStyle = '#4a3e38';
  ctx.fillRect(420, 510, 36, 10);
}

function drawChest(t) {
  const open = state.flags.chestOpen;
  ctx.fillStyle = '#4a2e18';
  rr(250, 668, 150, 76, 8);
  ctx.fill();
  ctx.fillStyle = '#6a4426';
  ctx.fillRect(258, 676, 134, 60);
  ctx.fillStyle = '#2c1a0c';
  ctx.fillRect(250, 700, 150, 6);
  // Metal bands.
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(268, 668, 10, 76);
  ctx.fillRect(372, 668, 10, 76);
  // Lid: closed, it sits on top; open, it lies on the grass beside the chest.
  ctx.save();
  if (open) {
    ctx.translate(196, 734);
    ctx.rotate(-0.1);
    ctx.fillStyle = '#5a3820';
    rr(-75, -14, 150, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-57, -14, 10, 28);
    ctx.fillRect(47, -14, 10, 28);
  } else {
    ctx.translate(250, 668);
    ctx.fillStyle = '#5a3820';
    rr(0, -26, 150, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(18, -26, 10, 30);
    ctx.fillRect(122, -26, 10, 30);
  }
  ctx.restore();
  if (!open) {
    ctx.fillStyle = '#e8c25a';
    ctx.beginPath();
    ctx.arc(325, 706, 9, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#2c1a0c';
    ctx.beginPath();
    ctx.arc(325, 706, 4, 0, 6.29);
    ctx.fill();
  } else {
    // Golden glow from inside the open chest.
    const og = ctx.createRadialGradient(325, 700, 4, 325, 700, 70);
    og.addColorStop(0, 'rgba(255,210,110,0.8)');
    og.addColorStop(1, 'rgba(255,210,110,0)');
    ctx.fillStyle = og;
    ctx.fillRect(255, 630, 140, 140);
  }
}

function drawMaren(t) {
  const bob = Math.sin(t * 1.2) * 2;
  const x = 560;
  const y = 470 + bob;
  // Lantern glow.
  const lg = ctx.createRadialGradient(x + 118, y + 170, 4, x + 118, y + 170, 80);
  lg.addColorStop(0, 'rgba(255,200,100,0.5)');
  lg.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(x + 28, y + 80, 180, 180);
  // Cloak.
  ctx.fillStyle = '#2e5a5a';
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 250);
  ctx.quadraticCurveTo(x + 20, y + 140, x + 48, y + 96);
  ctx.lineTo(x + 78, y + 96);
  ctx.quadraticCurveTo(x + 106, y + 140, x + 96, y + 250);
  ctx.closePath();
  ctx.fill();
  // Shawl.
  ctx.fillStyle = '#7a4a6a';
  ctx.beginPath();
  ctx.moveTo(x + 44, y + 100);
  ctx.quadraticCurveTo(x + 63, y + 118, x + 82, y + 100);
  ctx.lineTo(x + 88, y + 128);
  ctx.quadraticCurveTo(x + 63, y + 146, x + 38, y + 128);
  ctx.closePath();
  ctx.fill();
  // Head + grey bun.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x + 63, y + 72, 24, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#d8d8d8';
  ctx.beginPath();
  ctx.arc(x + 63, y + 48, 20, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 63, y + 46, 10, 0, 6.29);
  ctx.fill();
  // Face.
  ctx.fillStyle = '#2c2338';
  ctx.beginPath();
  ctx.arc(x + 55, y + 70, 2.6, 0, 6.29);
  ctx.arc(x + 71, y + 70, 2.6, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#2c2338';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 63, y + 80, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Arm + lantern.
  ctx.strokeStyle = '#2e5a5a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x + 84, y + 130);
  ctx.lineTo(x + 112, y + 162);
  ctx.stroke();
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(x + 104, y + 158, 16, 26);
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(x + 107, y + 162, 10, 18);
  // Boots.
  ctx.fillStyle = '#2c1a0c';
  ctx.fillRect(x + 34, y + 244, 20, 10);
  ctx.fillRect(x + 72, y + 244, 20, 10);
}

function drawCat(t) {
  const x = 700;
  const y = 660;
  // Fence.
  ctx.fillStyle = '#5a4426';
  ctx.fillRect(660, 700, 190, 8);
  ctx.fillRect(668, 672, 10, 48);
  ctx.fillRect(836, 672, 10, 48);
  // Cat body, sitting, tail swaying.
  const wag = Math.sin(t * 2.2) * 8;
  ctx.fillStyle = '#1c1830';
  ctx.beginPath();
  ctx.ellipse(x + 40, y + 36, 26, 20, 0, 0, 6.29);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 40, y + 8, 15, 0, 6.29);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 28, y - 2);
  ctx.lineTo(x + 30, y - 14);
  ctx.lineTo(x + 38, y - 4);
  ctx.closePath();
  ctx.moveTo(x + 42, y - 4);
  ctx.lineTo(x + 50, y - 14);
  ctx.lineTo(x + 52, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1c1830';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 62, y + 44);
  ctx.quadraticCurveTo(x + 84, y + 40 + wag, x + 78, y + 18 + wag);
  ctx.stroke();
  // Eyes.
  ctx.fillStyle = '#ffe98a';
  ctx.beginPath();
  ctx.arc(x + 34, y + 6, 2.4, 0, 6.29);
  ctx.arc(x + 46, y + 6, 2.4, 0, 6.29);
  ctx.fill();
}

function drawForeground(t) {
  // Grass.
  const g = ctx.createLinearGradient(0, 720, 0, 868);
  g.addColorStop(0, '#3a5a34');
  g.addColorStop(1, '#1e3320');
  ctx.fillStyle = g;
  ctx.fillRect(0, 720, W, 148);
  // Path stones from cottage to lighthouse.
  ctx.fillStyle = '#8a7a68';
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.ellipse(500 + i * 62, 800 + (i % 2) * 14 - i * 4, 26, 10, 0, 0, 6.29);
    ctx.fill();
  }
  // Grass tufts.
  ctx.strokeStyle = '#557a48';
  ctx.lineWidth = 2;
  for (let i = 0; i < 40; i += 1) {
    const gx = (i * 97) % 1280;
    const gy = 736 + ((i * 53) % 110);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 4, gy - 12);
    ctx.moveTo(gx + 4, gy);
    ctx.lineTo(gx + 6, gy - 14);
    ctx.stroke();
  }
  // Flowers.
  for (const f of FLOWERS) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.4, 0, 6.29);
    ctx.fill();
  }
  // Fireflies.
  for (const f of FIREFLIES) {
    const fx = f.x + Math.sin(t * f.s + f.p) * 18;
    const fy = f.y + Math.cos(t * f.s * 0.8 + f.p) * 10;
    const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + f.p));
    ctx.fillStyle = `rgba(255,240,140,${a})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.6, 0, 6.29);
    ctx.fill();
  }
}

// ---- inventory, dialogue, screens ---------------------------------------

function drawItemIcon(item, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'key') {
    ctx.strokeStyle = '#e8c25a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-14, 0, 10, 0, 6.29);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(22, 0);
    ctx.moveTo(14, 0);
    ctx.lineTo(14, 9);
    ctx.moveTo(21, 0);
    ctx.lineTo(21, 9);
    ctx.stroke();
  } else if (item === 'matches') {
    ctx.fillStyle = '#b23a3a';
    rr(-26, -14, 52, 28, 4);
    ctx.fill();
    ctx.fillStyle = '#f3ead8';
    ctx.fillRect(-26, -6, 52, 12);
    ctx.fillStyle = '#2c2338';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('MATCHES', 0, -2);
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = '#e8c25a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14 + i * 12, 10);
      ctx.lineTo(-10 + i * 12, 18);
      ctx.stroke();
    }
  } else if (item === 'oil') {
    ctx.fillStyle = '#7a6a52';
    rr(-16, -14, 32, 40, 6);
    ctx.fill();
    ctx.fillStyle = '#5a4a38';
    ctx.fillRect(-5, -24, 10, 12);
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(5, -20);
    ctx.quadraticCurveTo(22, -16, 20, -2);
    ctx.stroke();
    ctx.fillStyle = '#e8c25a';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('OIL', 0, 12);
  }
  ctx.restore();
}

function drawInventory() {
  // Wooden strip.
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(0, 868, W, 92);
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(0, 868, W, 6);
  ctx.fillStyle = '#f3e2c0';
  ctx.font = 'italic 600 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Satchel', 36, 910);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(243,226,192,0.75)';
  ctx.fillText(state.selected ? `Holding: ${ITEMS[state.selected].name} — click a hotspot to use it` : 'Click an item, then click where to use it', 36, 934);
  for (let i = 0; i < state.inventory.length; i += 1) {
    const item = state.inventory[i];
    const sx = INV.x + i * (INV.slot + INV.gap);
    const sel = state.selected === item;
    ctx.fillStyle = sel ? '#6a4a2a' : '#4a2e1c';
    rr(sx, INV.y, INV.slot, INV.h, 10);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffd97a' : '#8a6a42';
    ctx.lineWidth = sel ? 3 : 2;
    ctx.stroke();
    drawItemIcon(item, sx + 64, INV.y + 30);
    ctx.fillStyle = '#f3e2c0';
    ctx.font = '600 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEMS[item].name, sx + 64, INV.y + 62);
  }
  // Hint / help line, right side.
  ctx.fillStyle = 'rgba(243,226,192,0.6)';
  ctx.font = '14px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('H hint · R restart · M sound', 1244, 934);
  if (state.hint) {
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'italic 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.hint, 640, 762);
  }
}

function drawDialogue() {
  if (!state.dialogue || state.screen !== 'play') return;
  ctx.fillStyle = 'rgba(20,16,38,0.88)';
  rr(140, 776, 1000, 76, 12);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.textAlign = 'left';
  wrapText(state.dialogue, 164, 802, 952, 24);
}

function wrapText(text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lh;
    } else line = test;
  }
  ctx.fillText(line, x, cy);
}

function drawHover(t) {
  if (!state.hover || state.screen !== 'play') return;
  const h = HOTSPOTS.find((x) => x.id === state.hover);
  if (!h) return;
  const pulse = 0.5 + 0.3 * Math.sin(t * 5);
  ctx.strokeStyle = `rgba(255,217,122,${pulse})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  rr(h.x - 8, h.y - 8, h.w + 16, h.h + 16, 14);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawMute() {
  ctx.fillStyle = 'rgba(20,16,38,0.7)';
  rr(1210, 16, 40, 40, 8);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(isMuted() ? '✕' : '♪', 1230, 44);
}

function drawTitle(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(16,20,48,0.55)');
  g.addColorStop(1, 'rgba(16,20,48,0.88)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'italic 600 30px Georgia, serif';
  ctx.fillText('A point & click adventure', 640, 250);
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillStyle = '#ffdf8a';
  ctx.shadowColor = 'rgba(255,200,90,0.8)';
  ctx.shadowBlur = 30;
  ctx.fillText('The Last Light', 640, 340);
  ctx.fillText('of Gull Rock', 640, 415);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#f3e2c0';
  ctx.fillText('The lamp went out at dusk. The boats come home at midnight.', 640, 480);
  ctx.fillText('Help Maren the keeper relight it — before the dark wins.', 640, 512);
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('— Click to begin —', 640, 620);
  ctx.globalAlpha = 1;
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = 'rgba(243,226,192,0.8)';
  ctx.fillText('Click hotspots to look and talk · Click an item, then a hotspot, to use it · H for a hint', 640, 700);
}

function drawWon(t) {
  ctx.fillStyle = 'rgba(16,20,48,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffdf8a';
  ctx.shadowColor = 'rgba(255,200,90,0.9)';
  ctx.shadowBlur = 34;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('The light is back on!', 640, 420);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = '#f3e2c0';
  ctx.fillText('The beam sweeps the bay — and far below, the fishing boats turn for home.', 640, 470);
  const mins = Math.max(0, Math.floor((state.winAt - state.startedAt) / 60));
  const secs = Math.max(0, Math.floor((state.winAt - state.startedAt) % 60));
  ctx.font = '19px Georgia, serif';
  ctx.fillText(`Lit in ${mins}m ${String(secs).padStart(2, '0')}s · ${state.clicks} clicks · Maren owes you a pot of tea`, 640, 520);
  // Stars.
  ctx.font = '44px Georgia, serif';
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('★ ★ ★', 640, 600);
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#2e5a5a';
  rr(540, 700, 200, 60, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd97a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Play again', 640, 738);
}

// ---- main loop ------------------------------------------------------------

function render() {
  const t = state.t;
  drawSky(t);
  drawSea(t);
  drawCliffAndLighthouse(t);
  drawCottage(t);
  drawChest(t);
  drawCat(t);
  drawMaren(t);
  drawForeground(t);
  if (state.screen === 'play') {
    drawHover(t);
    drawDialogue();
    drawInventory();
    drawMute();
  } else if (state.screen === 'title') {
    drawTitle(t);
  } else if (state.screen === 'won') {
    drawInventory();
    drawWon(t);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!state.shot) {
    state.t += dt;
    if (state.flags.lampLit) state.beamAngle = -0.9 + 1.8 * (0.5 + 0.5 * Math.sin(state.t * 0.45));
  } else {
    state.beamAngle = 0.35;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
