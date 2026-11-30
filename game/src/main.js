// Ember Clash — main.js
// Game loop and match state: title -> round intro -> fight -> round end ->
// next round or match end. Fixed 60 fps logic steps; hitstop freezes the
// action for a few frames on a clean hit; the round timer decides a draw
// when it runs out. `?shot=` stages a deterministic scene for screenshots
// (the same code paths the player uses — nothing is faked for the camera).

import { Fighter, GROUND_Y } from './fighter.js';
import { drawStage } from './stage.js';
import { Particles, drawFighter, drawHUD, drawBanner, drawTitle } from './render.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { SoundBank } from './audio.js';

const W = 1280, H = 720;
const ROUND_TIME = 60;
const ROUNDS_TO_WIN = 2;

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const sounds = new SoundBank();
const input = new Input(canvas);
const particles = new Particles();

const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // cover | brawl | ko | title | null

const game = {
  p1: new Fighter('ash', 420, 1),
  p2: new Fighter('rook', 860, -1),
  timer: ROUND_TIME,
  round: 1,
  phase: 'title', // title | intro | fight | roundEnd | matchEnd
  phaseFrame: 0,
  banner: null, // {text, sub, color, frames}
  hitstop: 0,
  shake: 0,
  cpuP2: false,
  winner: null,
  roundWinner: null,
  introCount: 0,
};

function setPhase(name) {
  game.phase = name;
  game.phaseFrame = 0;
}

function startMatch() {
  sounds.ensure();
  game.p1.resetMatch(420, 1);
  game.p2.resetMatch(860, -1);
  game.round = 1;
  game.timer = ROUND_TIME;
  game.winner = null;
  game.roundWinner = null;
  startRound();
}

function startRound() {
  game.p1.reset(420, 1);
  game.p2.reset(860, -1);
  game.timer = ROUND_TIME;
  game.hitstop = 0;
  game.shake = 0;
  game.banner = null;
  game.introCount = 0;
  setPhase('intro');
  sounds.count();
}

function endRound(winner) {
  game.roundWinner = winner;
  const loser = winner === game.p1 ? game.p2 : (winner === game.p2 ? game.p1 : null);
  if (winner) {
    winner.roundsWon++;
    winner.state = 'win';
    winner.stateFrame = 0;
    if (loser && loser.state !== 'ko') { loser.state = 'ko'; loser.stateFrame = 0; }
  }
  const ko = winner && loser.hp <= 0;
  game.banner = {
    text: ko ? 'K.O.!' : (winner ? 'TIME UP' : 'DRAW'),
    sub: winner ? `${winner.def.name} takes Round ${game.round}` : 'Nobody takes the round',
    color: ko ? '#ff5340' : '#ffd166',
    frames: 150,
  };
  sounds.ko();
  sounds.roundWin();
  setPhase('roundEnd');
}

function endMatch(winner) {
  game.winner = winner;
  game.banner = {
    text: `${winner.def.name} WINS!`,
    sub: 'Press R or click to fight again',
    color: winner.def.color,
    frames: 9999,
  };
  setPhase('matchEnd');
}

// A tiny CPU for P2: walks into range, blocks sometimes, picks the move
// whose reach fits the gap. Only for solo practice and headless tests.
function cpuInput() {
  const me = game.p2, foe = game.p1;
  const gap = Math.abs(me.x - foe.x);
  const dirToFoe = foe.x > me.x ? 1 : -1;
  const out = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
  if (!me.canAct()) return out;
  if (Math.random() < 0.02) out.jump = true;
  if (gap > 130) {
    if (dirToFoe === 1) out.right = true; else out.left = true;
  } else if (gap > 95) {
    if (Math.random() < 0.5) out.kick = true; else if (dirToFoe === 1) out.right = true; else out.left = true;
  } else if (gap > 60) {
    const r = Math.random();
    if (r < 0.45) out.jab = true;
    else if (r < 0.7) out.kick = true;
    else if (r < 0.8) out.block = true;
  } else {
    const r = Math.random();
    if (r < 0.4) out.jab = true;
    else if (r < 0.55 && me.meter >= 50) out.special = true;
    else if (r < 0.75) out.block = true;
  }
  if (foe.state === 'attack' && Math.random() < 0.35) out.block = true;
  return out;
}

function playerInput(map, mouseSide, fighter) {
  const held = input.held(map);
  const atk = input.attacks(map);
  const out = { ...held, ...atk };
  if (mouseSide && input.mouseJab === mouseSide) out.jab = true;
  return out;
}

function stepFight() {
  // Round timer (whole seconds, 60 fps).
  if (game.phaseFrame % 60 === 0 && game.phaseFrame > 0) {
    game.timer--;
    if (game.timer <= 0) {
      game.timer = 0;
      const winner = game.p1.hp === game.p2.hp ? null : (game.p1.hp > game.p2.hp ? game.p1 : game.p2);
      endRound(winner);
      return;
    }
  }
  if (game.hitstop > 0) {
    game.hitstop--;
    return;
  }
  const in1 = playerInput(P1_KEYS, 'p1', game.p1);
  const in2 = game.cpuP2 ? cpuInput() : playerInput(P2_KEYS, 'p2', game.p2);
  const p1y = game.p1.y, p2y = game.p2.y;
  game.p1.update(in1, game.p2);
  game.p2.update(in2, game.p1);
  if (game.p1.onGround && p1y < GROUND_Y - 1 && game.p1.y >= GROUND_Y) particles.dust(game.p1.x, GROUND_Y, 6);
  if (game.p2.onGround && p2y < GROUND_Y - 1 && game.p2.y >= GROUND_Y) particles.dust(game.p2.x, GROUND_Y, 6);

  // Resolve strikes, one hit per swing.
  for (const [atk, def, snd] of [[game.p1, game.p2], [game.p2, game.p1]]) {
    const res = atk.tryHit(def);
    if (res === 'hit') {
      const box = atk.attackBox();
      const hx = box ? box.x + (atk.facing === 1 ? box.w : 0) : def.x;
      particles.spark(hx, def.y - def.height * 0.62, atk.move === 'special' ? atk.def.accent : '#ffe066', atk.move === 'special' ? 22 : 14);
      if (atk.move === 'special') particles.ring(hx, def.y - def.height * 0.6, atk.def.accent);
      game.hitstop = atk.move === 'special' ? 7 : atk.move === 'kick' ? 5 : 3;
      game.shake = atk.move === 'special' ? 9 : atk.move === 'kick' ? 5 : 2;
      if (atk.move === 'special') sounds.special();
      else if (atk.move === 'kick') sounds.kick();
      else sounds.jab();
      if (def.hp <= 0) { endRound(atk); return; }
    } else if (res === 'blocked') {
      const box = atk.attackBox();
      const hx = box ? box.x + (atk.facing === 1 ? box.w : 0) : def.x;
      particles.spark(hx, def.y - def.height * 0.62, '#9fd8ff', 8, 4);
      sounds.block();
      game.hitstop = 2;
    }
  }
  // Specials leave an ember trail while lunging.
  for (const f of [game.p1, game.p2]) {
    if (f.state === 'attack' && f.move === 'special' && f.stateFrame % 3 === 0) {
      particles.ember(f.x - f.facing * 20, f.y - 60, f.def.accent, 3);
    }
  }
}

function step() {
  game.phaseFrame++;
  switch (game.phase) {
    case 'title': break;
    case 'intro': {
      if (game.phaseFrame === 1) {
        game.banner = { text: `ROUND ${game.round}`, sub: 'ASH  vs  ROOK', color: '#ffd166', frames: 60 };
      }
      if (game.phaseFrame === 62) {
        game.banner = { text: 'FIGHT!', sub: '', color: '#ff5340', frames: 40 };
        sounds.bell();
      }
      if (game.phaseFrame > 100) {
        game.banner = null;
        setPhase('fight');
      }
      break;
    }
    case 'fight': stepFight(); break;
    case 'roundEnd': {
      if (game.banner) game.banner.frames--;
      if (game.banner && game.banner.frames <= 0) game.banner = null;
      game.p1.update({ left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false }, game.p2);
      game.p2.update({ left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false }, game.p1);
      if (game.phaseFrame > 170) {
        if (game.roundWinner && game.roundWinner.roundsWon >= ROUNDS_TO_WIN) endMatch(game.roundWinner);
        else {
          game.round++;
          startRound();
        }
      }
      break;
    }
    case 'matchEnd': break;
  }
  particles.update();
  if (game.shake > 0) game.shake--;
}

function draw() {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawStage(ctx, game.phaseFrame, W, H);
  if (game.phase !== 'title') {
    drawFighter(ctx, game.p2);
    drawFighter(ctx, game.p1);
    particles.draw(ctx);
    drawHUD(ctx, game);
  }
  if (game.phase === 'title') {
    drawFighter(ctx, game.p2);
    drawFighter(ctx, game.p1);
    drawTitle(ctx, game.phaseFrame);
    // The FIGHT button (also clickable).
    const bw = 260, bh = 64, bx = 640 - bw / 2, by = 560;
    input.fightRect = { x: bx, y: by, w: bw, h: bh };
    ctx.fillStyle = '#ff7a2f';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▶  FIGHT', 640, by + bh / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  } else {
    input.fightRect = null;
  }
  if (game.banner) {
    drawBanner(ctx, game.banner.text, game.banner.sub, game.banner.color);
  }
  ctx.restore();
}

input.onStart = () => {
  if (game.phase === 'title') startMatch();
  else if (game.phase === 'matchEnd') startMatch();
};
input.onRematch = () => { if (game.phase === 'matchEnd' || game.phase === 'roundEnd') startMatch(); };
input.onToggleCpu = () => { game.cpuP2 = !game.cpuP2; };
input.onToggleMusic = () => { sounds.toggleMusic(); };

// ---- deterministic screenshot scenes ------------------------------------
// ?shot=cover  — both fighters mid-fight, Ash's kick landing on Rook.
// ?shot=brawl  — both fighters attacking at once, sparks flying.
// ?shot=ko     — Rook knocked out, K.O. banner, Ash victorious.
// ?shot=title  — the title screen with both fighters idle.
function stageShot(name) {
  game.p1.resetMatch(420, 1);
  game.p2.resetMatch(860, -1);
  if (name === 'title') {
    setPhase('title');
    return;
  }
  game.round = 1;
  game.timer = 47;
  setPhase('fight');
  game.p1.x = 560; game.p2.x = 700;
  game.p1.facing = 1; game.p2.facing = -1;
  if (name === 'cover') {
    game.p1.hp = 78; game.p2.hp = 64;
    game.p1.meter = 62; game.p2.meter = 30;
    game.p1.startMove('kick');
    game.p1.stateFrame = 9; // first active frame: leg extended
    game.p2.state = 'hit'; game.p2.stateFrame = 2; game.p2.hitstunLeft = 12;
    particles.spark(660, 480, '#ffe066', 16);
    particles.dust(560, GROUND_Y, 5);
  } else if (name === 'brawl') {
    game.p1.hp = 84; game.p2.hp = 71;
    game.p1.meter = 40; game.p2.meter = 55;
    game.p1.startMove('jab');
    game.p1.stateFrame = 5;
    game.p2.startMove('kick');
    game.p2.stateFrame = 11;
    particles.spark(636, 470, '#ffe066', 18);
  } else if (name === 'ko') {
    game.p1.hp = 52; game.p2.hp = 0;
    game.p1.meter = 100; game.p2.meter = 20;
    game.p2.state = 'ko'; game.p2.stateFrame = 30;
    game.p2.x = 820; game.p2.y = GROUND_Y;
    game.p1.state = 'win'; game.p1.stateFrame = 20;
    game.p1.roundsWon = 1;
    game.banner = { text: 'K.O.!', sub: 'ASH takes Round 1', color: '#ff5340', frames: 9999 };
    particles.spark(700, 500, '#ffe066', 10);
  }
  // In shot mode the scene is frozen: no timer, no stepping, so the frame
  // is exactly reproducible. The loop still draws every frame.
  game.frozen = true;
}

if (shot) stageShot(shot);

// Expose the live state for headless play-tests (CDP scripts drive it).
window.__emberClash = { game, startMatch, sounds, input };

let last = performance.now();
let acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(100, now - last);
  last = now;
  if (!game.frozen) {
    acc += dt;
    while (acc >= 1000 / 60) {
      acc -= 1000 / 60;
      step();
    }
  }
  draw();
  input.endFrame();
}
requestAnimationFrame(loop);
