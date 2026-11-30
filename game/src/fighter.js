// Ember Clash — fighter.js
// One fighter: movement, jumps, blocking and the three attacks. Every move
// carries its own reach, startup, active frames and recovery, so the two
// fighters play differently: Ash is fast with long, light pokes, Rook is
// slow with short, heavy ones. All numbers are frames at 60 fps.

export const GROUND_Y = 600;
export const ARENA_LEFT = 60;
export const ARENA_RIGHT = 1220;
const GRAVITY = 0.7;
const JUMP_V = -13.5;

// Move table: startup / active / recovery in frames, reach in pixels from
// the fighter's front edge, damage, hitstun / blockstun, knockback and the
// meter gained on landing a hit (specials spend meter instead).
export const MOVES = {
  ash: {
    jab:     { name: 'Ember Jab',   startup: 4,  active: 3, recover: 8,  reach: 74,  dmg: 4,  hitstun: 10, blockstun: 6,  kb: 2, meter: 6,  cost: 0,  lunge: 0 },
    kick:    { name: 'Fox Kick',    startup: 8,  active: 4, recover: 13, reach: 112, dmg: 7,  hitstun: 14, blockstun: 9,  kb: 5, meter: 9,  cost: 0,  lunge: 0 },
    special: { name: 'Ember Rush',  startup: 13, active: 5, recover: 20, reach: 162, dmg: 12, hitstun: 20, blockstun: 12, kb: 9, meter: 0,  cost: 50, lunge: 9 },
  },
  rook: {
    jab:     { name: 'Stone Jab',   startup: 5,  active: 3, recover: 10, reach: 68,  dmg: 5,  hitstun: 11, blockstun: 7,  kb: 3, meter: 6,  cost: 0,  lunge: 0 },
    kick:    { name: 'Boulder Kick',startup: 10, active: 4, recover: 16, reach: 106, dmg: 9,  hitstun: 16, blockstun: 10, kb: 7, meter: 9,  cost: 0,  lunge: 0 },
    special: { name: 'Stone Slam',  startup: 16, active: 6, recover: 24, reach: 144, dmg: 15, hitstun: 22, blockstun: 13, kb: 12, meter: 0, cost: 50, lunge: 6 },
  },
};

export const FIGHTER_DEFS = {
  ash: {
    id: 'ash', name: 'ASH', title: 'the Ember Fox',
    color: '#ff7a2f', dark: '#c2410c', accent: '#ffd166',
    width: 66, height: 178, walk: 4.4, hp: 100,
  },
  rook: {
    id: 'rook', name: 'ROOK', title: 'the Stone Heron',
    color: '#2ec4b6', dark: '#0f766e', accent: '#a7f3d0',
    width: 98, height: 200, walk: 3.1, hp: 100,
  },
};

// States a fighter can be in. 'attack' covers startup/active/recovery;
// 'hit' and 'blockstun' are the defender's reactions; 'ko' is lying down.
export class Fighter {
  constructor(defId, x, facing) {
    const def = FIGHTER_DEFS[defId];
    this.def = def;
    this.id = defId;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.meter = 0;
    this.roundsWon = 0;
    this.state = 'idle'; // idle | walk | jump | crouch | block | attack | hit | blockstun | ko | win
    this.stateFrame = 0;
    this.move = null; // active move key: 'jab' | 'kick' | 'special'
    this.moveHitDone = false;
    this.blocking = false;
    this.onGround = true;
    this.walkPhase = 0;
    this.attackLungeDone = false;
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }

  // Front edge in the direction the fighter faces.
  frontEdge() { return this.x + (this.facing * this.width) / 2; }
  backEdge() { return this.x - (this.facing * this.width) / 2; }

  hurtbox() {
    const crouch = this.state === 'crouch' || this.state === 'block';
    const h = this.state === 'ko' ? 34 : (crouch ? this.height * 0.72 : this.height);
    return { x: this.x - this.width / 2, y: this.y - h, w: this.width, h };
  }

  // The strike zone of the current attack, only while its active frames run.
  attackBox() {
    if (this.state !== 'attack' || !this.move) return null;
    const m = MOVES[this.id][this.move];
    const f = this.stateFrame;
    if (f < m.startup || f >= m.startup + m.active) return null;
    const front = this.frontEdge();
    const reach = m.reach + (this.move === 'special' ? 10 : 0);
    return {
      x: this.facing === 1 ? front : front - reach,
      y: this.y - this.height * 0.82,
      w: reach,
      h: this.height * 0.5,
    };
  }

  canAct() {
    return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch';
  }

  startMove(key) {
    const m = MOVES[this.id][key];
    if (key === 'special' && this.meter < m.cost) return false;
    if (key === 'special') this.meter -= m.cost;
    this.move = key;
    this.state = 'attack';
    this.stateFrame = 0;
    this.moveHitDone = false;
    this.attackLungeDone = false;
    return true;
  }

  // Returns 'hit' when the defender was struck, 'blocked' when the strike
  // was blocked, null when the attack missed or already landed.
  tryHit(defender) {
    const box = this.attackBox();
    if (!box || this.moveHitDone) return null;
    const hb = defender.hurtbox();
    const overlap = box.x < hb.x + hb.w && box.x + box.w > hb.x &&
      box.y < hb.y + hb.h && box.y + box.h > hb.y;
    if (!overlap) return null;
    this.moveHitDone = true;
    const m = MOVES[this.id][this.move];
    this.meter = Math.min(100, this.meter + m.meter);
    if (defender.state === 'block' || (defender.state === 'crouch' && defender.blocking)) {
      defender.takeBlock(m);
      return 'blocked';
    }
    defender.takeHit(m, this.facing);
    return 'hit';
  }

  takeHit(m, dir) {
    if (this.state === 'ko') return;
    this.hp = Math.max(0, this.hp - m.dmg);
    this.vx = dir * m.kb;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateFrame = 0;
      this.vx = dir * 7;
      this.vy = -6;
      this.onGround = false;
      return;
    }
    this.state = 'hit';
    this.stateFrame = 0;
    this.hitstunLeft = m.hitstun;
  }

  takeBlock(m) {
    this.hp = Math.max(0, this.hp - 1); // chip damage: blocking is never free
    this.meter = Math.min(100, this.meter + 4);
    this.state = 'blockstun';
    this.stateFrame = 0;
    this.blockstunLeft = m.blockstun;
    this.vx = (m.kb * 0.4) * (this.facing === 1 ? -1 : 1);
  }

  // One fixed 60 fps step. `input` is {left, right, jump, block, jab, kick,
  // special} for this fighter; `foe` is the other fighter (for facing).
  update(input, foe) {
    this.stateFrame++;
    // Face the foe whenever free to turn.
    if (this.canAct() || this.state === 'jump') {
      this.facing = foe.x >= this.x ? 1 : -1;
    }
    switch (this.state) {
      case 'idle':
      case 'walk': {
        this.blocking = !!input.block;
        if (input.block && this.onGround) {
          this.state = 'block';
          this.stateFrame = 0;
          this.vx = 0;
          break;
        }
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (dir !== 0) {
          // Walking backwards is a touch slower; walking into the foe pushes.
          const speed = this.def.walk * (dir === -this.facing ? 0.8 : 1);
          this.vx = dir * speed;
          this.state = 'walk';
          this.walkPhase += 0.22;
        } else {
          this.vx = 0;
          this.state = 'idle';
        }
        if (input.jump && this.onGround) {
          this.vy = JUMP_V;
          this.onGround = false;
          this.state = 'jump';
          this.stateFrame = 0;
        } else if (input.jab) this.startMove('jab');
        else if (input.kick) this.startMove('kick');
        else if (input.special) this.startMove('special');
        break;
      }
      case 'block': {
        this.blocking = !!input.block;
        if (!input.block) {
          this.state = 'idle';
          this.stateFrame = 0;
        } else if (input.jump && this.onGround) {
          this.vy = JUMP_V;
          this.onGround = false;
          this.state = 'jump';
          this.stateFrame = 0;
          this.blocking = false;
        }
        break;
      }
      case 'crouch': {
        if (!input.block) { this.state = 'idle'; this.stateFrame = 0; }
        break;
      }
      case 'jump': {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        this.vx = dir * this.def.walk * 0.9;
        if (input.jab) this.startMove('jab');
        else if (input.kick) this.startMove('kick');
        break;
      }
      case 'attack': {
        const m = MOVES[this.id][this.move];
        // Specials lunge forward once, on their first active frame.
        if (this.move === 'special' && !this.attackLungeDone && this.stateFrame >= m.startup) {
          this.vx = this.facing * m.lunge;
          this.attackLungeDone = true;
        } else if (this.move !== 'special') {
          this.vx *= 0.6;
        }
        if (this.stateFrame >= m.startup + m.active + m.recover) {
          this.move = null;
          this.vx = 0;
          this.state = this.onGround ? 'idle' : 'jump';
          this.stateFrame = 0;
        }
        break;
      }
      case 'hit': {
        this.vx *= 0.82;
        if (--this.hitstunLeft <= 0) {
          this.state = this.onGround ? 'idle' : 'jump';
          this.stateFrame = 0;
          this.vx = 0;
        }
        break;
      }
      case 'blockstun': {
        this.vx *= 0.8;
        if (--this.blockstunLeft <= 0) {
          this.state = 'block';
          this.stateFrame = 0;
          this.vx = 0;
        }
        break;
      }
      case 'ko': {
        this.vx *= 0.86;
        break;
      }
      case 'win': {
        this.vx = 0;
        break;
      }
    }

    // Gravity and floor.
    if (!this.onGround || this.vy !== 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') { this.state = 'idle'; this.stateFrame = 0; }
        if (this.state === 'ko') { this.vx = 0; }
      }
    }
    this.x += this.vx;
    // Keep fighters inside the arena and apart from each other.
    const half = this.width / 2;
    this.x = Math.max(ARENA_LEFT + half, Math.min(ARENA_RIGHT - half, this.x));
    const foeHalf = foe.width / 2;
    const minGap = half + foeHalf + 4;
    if (this.onGround && foe.onGround && Math.abs(this.x - foe.x) < minGap && Math.abs(this.y - foe.y) < 40) {
      const push = (minGap - Math.abs(this.x - foe.x)) / 2;
      const dir = this.x < foe.x ? -1 : 1;
      this.x += dir * push;
      foe.x -= dir * push;
    }
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.meter = Math.max(0, this.meter - 25); // a little meter carries over
    this.state = 'idle';
    this.stateFrame = 0;
    this.move = null;
    this.blocking = false;
    this.onGround = true;
  }

  resetMatch(x, facing) {
    this.reset(x, facing);
    this.meter = 0;
    this.roundsWon = 0;
  }
}
