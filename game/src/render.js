// Ember Clash — render.js
// Everything the eye sees of a fight: the fighters (procedural, drawn from
// their state — no borrowed sprites), the health/timer/meter HUD, hit
// sparks, dust and embers, and the big round banners. Fighters are drawn
// facing right and mirrored by the canvas transform.

import { MOVES } from './fighter.js';

export class Particles {
  constructor() { this.list = []; }
  spark(x, y, color, n = 14, speed = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.list.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 14 + Math.random() * 8, max: 22, color, size: 2 + Math.random() * 2 });
    }
  }
  dust(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      this.list.push({ kind: 'dust', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 6, vx: (Math.random() - 0.5) * 2.4, vy: -0.4 - Math.random() * 0.8, life: 20 + Math.random() * 10, max: 30, color: '#c9a37e', size: 3 + Math.random() * 4 });
    }
  }
  ember(x, y, color, n = 10) {
    for (let i = 0; i < n; i++) {
      this.list.push({ kind: 'ember', x: x + (Math.random() - 0.5) * 24, y, vx: (Math.random() - 0.5) * 1, vy: -1 - Math.random() * 2, life: 26 + Math.random() * 14, max: 40, color, size: 2 + Math.random() * 3 });
    }
  }
  ring(x, y, color) {
    this.list.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 12, max: 12, color, size: 6 });
  }
  update() {
    for (const p of this.list) {
      p.x += p.vx; p.y += p.vy; p.life--;
      if (p.kind === 'spark') { p.vy += 0.25; p.vx *= 0.96; }
      if (p.kind === 'dust') { p.vx *= 0.94; p.vy *= 0.94; }
      if (p.kind === 'ring') p.size += 7;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
        ctx.stroke();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a * 0.8;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? (1.6 - a * 0.6) : 1), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// ---- fighters -----------------------------------------------------------

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Pose numbers for the current state, in fighter-local space (origin at the
// feet, +x forward). Returns joints for the two legs, two arms and torso lean.
function poseFor(f) {
  const t = f.stateFrame;
  const P = {
    lean: 0, crouch: 0, frontLeg: [0, 0], backLeg: [0, 0],
    frontArm: [0, 0], backArm: [0, 0], headY: 0, headTilt: 0,
  };
  const walkSwing = Math.sin(f.walkPhase) * 14;
  switch (f.state) {
    case 'idle': {
      const bob = Math.sin(t * 0.06) * 2;
      P.headY = bob;
      P.frontLeg = [10, 0]; P.backLeg = [-10, 0];
      P.frontArm = [14, 26]; P.backArm = [-12, 24];
      break;
    }
    case 'walk': {
      P.frontLeg = [walkSwing, 0]; P.backLeg = [-walkSwing, 0];
      P.frontArm = [-walkSwing * 0.6, 26]; P.backArm = [walkSwing * 0.6, 24];
      P.lean = 4;
      break;
    }
    case 'jump': {
      P.frontLeg = [12, -22]; P.backLeg = [-8, -18];
      P.frontArm = [16, 8]; P.backArm = [-14, 4];
      break;
    }
    case 'block': case 'crouch': case 'blockstun': {
      P.crouch = 22;
      P.lean = -6;
      P.frontArm = [20, 6]; P.backArm = [16, 30];
      P.frontLeg = [12, 0]; P.backLeg = [-14, 0];
      P.headY = 10;
      break;
    }
    case 'attack': {
      const m = MOVES[f.id][f.move];
      const phase = t < m.startup ? 'wind' : (t < m.startup + m.active ? 'strike' : 'recover');
      if (f.move === 'jab') {
        if (phase === 'wind') { P.frontArm = [6, 20]; P.lean = -4; }
        else if (phase === 'strike') { P.frontArm = [60, 6]; P.lean = 10; P.frontLeg = [16, 0]; }
        else { P.frontArm = [34, 16]; P.lean = 4; }
        P.backArm = [-14, 28];
      } else if (f.move === 'kick') {
        if (phase === 'wind') { P.frontLeg = [4, -14]; P.lean = -6; P.frontArm = [-8, 20]; }
        else if (phase === 'strike') { P.frontLeg = [72, -6]; P.lean = -10; P.frontArm = [-16, 18]; P.backArm = [18, 10]; }
        else { P.frontLeg = [38, -8]; P.lean = -4; }
        P.backLeg = [-16, 0];
      } else { // special: a lunging overhead smash
        if (phase === 'wind') { P.frontArm = [-6, -26]; P.backArm = [-18, -10]; P.lean = -10; P.frontLeg = [-6, 0]; }
        else if (phase === 'strike') { P.frontArm = [66, 38]; P.backArm = [50, 44]; P.lean = 16; P.frontLeg = [26, 0]; P.headY = 4; }
        else { P.frontArm = [28, 22]; P.lean = 8; }
        P.backLeg = [-18, 0];
      }
      break;
    }
    case 'hit': {
      P.lean = -16;
      P.headTilt = -0.3;
      P.frontArm = [-10, 10]; P.backArm = [-18, 26];
      P.frontLeg = [6, 0]; P.backLeg = [-16, 0];
      break;
    }
    case 'ko': {
      // Lying flat: the whole body is drawn rotated by the caller.
      break;
    }
    case 'win': {
      const pump = Math.sin(t * 0.12) * 6;
      P.frontArm = [10, -34 + pump]; P.backArm = [-6, -30 + pump];
      P.frontLeg = [10, 0]; P.backLeg = [-10, 0];
      P.headY = -2;
      break;
    }
  }
  return P;
}

export function drawFighter(ctx, f) {
  const def = f.def;
  const P = poseFor(f);
  ctx.save();
  ctx.translate(f.x, f.y);
  // Contact shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, def.width * 0.62, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.state === 'ko') {
    // Lying on the floor, facing up.
    ctx.rotate(f.facing * -Math.PI / 2 * 0.94);
    ctx.translate(0, -def.height * 0.28);
    drawBody(ctx, f, P, true);
    ctx.restore();
    return;
  }
  ctx.scale(f.facing, 1);
  ctx.translate(0, -P.crouch);
  ctx.rotate((P.lean * Math.PI) / 180);
  drawBody(ctx, f, P, false);
  ctx.restore();
}

function drawBody(ctx, f, P, lying) {
  const def = f.def;
  const H = def.height;
  const hipY = -H * 0.52;
  const shoulderY = -H * 0.86;
  const headR = def.id === 'ash' ? 19 : 21;
  const headY = shoulderY - headR - 4 + P.headY;
  const dark = def.dark;

  // Ash's tail, behind everything, swaying with the state.
  if (def.id === 'ash') {
    ctx.strokeStyle = '#ff7a2f';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, hipY + 6);
    ctx.quadraticCurveTo(-34, hipY + 10, -40, hipY - 16 + Math.sin(f.stateFrame * 0.08) * 5);
    ctx.stroke();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-34, hipY - 8 + Math.sin(f.stateFrame * 0.08) * 5);
    ctx.quadraticCurveTo(-38, hipY - 12, -40, hipY - 16 + Math.sin(f.stateFrame * 0.08) * 5);
    ctx.stroke();
  }
  // Back leg, back arm first (behind the torso).
  limb(ctx, -6, hipY, -6 + P.backLeg[0], -4, 15, dark);
  limb(ctx, -4, shoulderY + 6, -4 + P.backArm[0], shoulderY + 6 + P.backArm[1], 12, dark);
  // Torso: a broad tapered gi top, belt at the waist, chest stripe.
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(-22, shoulderY);
  ctx.lineTo(22, shoulderY);
  ctx.lineTo(16, hipY + 6);
  ctx.lineTo(-16, hipY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-4, shoulderY + 2, 8, hipY - shoulderY);
  ctx.fillStyle = def.accent;
  ctx.fillRect(-18, hipY - 2, 36, 8); // belt
  // Front leg + shoe.
  limb(ctx, 6, hipY, 6 + P.frontLeg[0], -4, 16, def.color);
  ctx.fillStyle = '#2a1608';
  ctx.beginPath();
  ctx.ellipse(6 + P.frontLeg[0] + 4, -4, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rook's shoulder pads, in body space.
  if (def.id === 'rook') {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(-16, shoulderY + 10, 11, 0, Math.PI * 2);
    ctx.arc(16, shoulderY + 10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Head.
  ctx.save();
  ctx.translate(2, headY);
  ctx.rotate(P.headTilt || 0);
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  if (def.id === 'ash') {
    // Fox ears + scarf.
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath();
    ctx.moveTo(-12, -10); ctx.lineTo(-18, -32); ctx.lineTo(-4, -16); ctx.closePath();
    ctx.moveTo(10, -12); ctx.lineTo(16, -32); ctx.lineTo(20, -10); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-12, -10); ctx.lineTo(-15, -24); ctx.lineTo(-6, -14); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.quadraticCurveTo(-26, 20, -34, 12 + Math.sin(f.stateFrame * 0.1) * 3);
    ctx.stroke();
  } else {
    // Headband + topknot.
    ctx.fillStyle = '#a7f3d0';
    ctx.fillRect(-headR, -headR + 2, headR * 2, 6);
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(-2, -headR - 4, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyes: determined, looking forward.
  ctx.fillStyle = '#1c1010';
  ctx.beginPath();
  ctx.arc(7, -2, 2.8, 0, Math.PI * 2);
  ctx.arc(14, -2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Front arm (in front of the torso).
  limb(ctx, 6, shoulderY + 6, 6 + P.frontArm[0], shoulderY + 6 + P.frontArm[1], 13, def.color);
  // Fist.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(6 + P.frontArm[0], shoulderY + 6 + P.frontArm[1], 9, 0, Math.PI * 2);
  ctx.fill();
  // Special ready: the fighter's accent colour glows at the fist.
  if (f.meter >= 50 && f.state !== 'ko') {
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(f.stateFrame * 0.15);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(6 + P.frontArm[0], shoulderY + 6 + P.frontArm[1], 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (lying) return;
}

// ---- HUD ----------------------------------------------------------------

export function drawHUD(ctx, game) {
  const W = 1280;
  const { p1, p2, timer, round } = game;
  // Name plates + health bars.
  bar(ctx, 40, 26, 480, 26, p1.hp / p1.maxHp, p1.def.color, false, p1.def.name);
  bar(ctx, 760, 26, 480, 26, p2.hp / p2.maxHp, p2.def.color, true, p2.def.name);
  // Meter bars (special gauge) under the health bars.
  meterBar(ctx, 40, 58, 480, 9, p1.meter / 100, p1.def.accent, false);
  meterBar(ctx, 760, 58, 480, 9, p2.meter / 100, p2.def.accent, true);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SPECIAL — 50 METER', 42, 84);
  ctx.textAlign = 'right';
  ctx.fillText('SPECIAL — 50 METER', 1238, 84);
  // Timer.
  ctx.fillStyle = '#1b1035';
  ctx.beginPath();
  ctx.arc(640, 44, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, Math.ceil(timer))), 640, 46);
  // Round pips.
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(56 + i * 24, 100, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1224 - i * 24, 100, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${round}`, 640, 100);
}

function bar(ctx, x, y, w, h, frac, color, flip, name) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  // Damage flash edge when low.
  if (frac < 0.25) {
    ctx.strokeStyle = `rgba(255,60,60,${0.5 + 0.5 * Math.sin(Date.now() / 120)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(name, flip ? x + w : x, y - 6);
}

function meterBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = frac >= 0.5 ? color : 'rgba(255,255,255,0.35)';
  const fw = Math.max(0, w * frac);
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
}

// ---- banners ------------------------------------------------------------

export function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10, 4, 24, 0.45)';
  ctx.fillRect(0, 240, 1280, 150);
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(text, 640, 300);
  ctx.fillStyle = color;
  ctx.fillText(text, 640, 300);
  if (sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(sub, 640, 358);
  }
  ctx.restore();
}

export function drawTitle(ctx, t) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 4, 24, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText('EMBER CLASH', 640, 190);
  const grad = ctx.createLinearGradient(380, 120, 900, 220);
  grad.addColorStop(0, '#ff7a2f');
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 640, 190);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('ASH the Ember Fox  vs  ROOK the Stone Heron', 640, 250);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Best of 3 rounds — first to 2 round wins takes the match', 640, 288);
  // Blinking start prompt.
  if (Math.floor(t / 30) % 2 === 0) {
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Press ENTER or click FIGHT to start', 640, 350);
  }
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('P1 — A/D move · W jump · S block · F jab · G kick · H special', 640, 420);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', 640, 448);
  ctx.fillText('Mouse — click FIGHT, or click a side of the arena to jab', 640, 476);
  ctx.fillText('C toggles a CPU opponent for P2 · M music · R rematch', 640, 504);
  ctx.restore();
}
