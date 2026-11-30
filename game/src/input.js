// Ember Clash — input.js
// Keyboard for both players on one keyboard, plus mouse: clicking FIGHT on
// the title screen, or clicking a side of the arena during a fight throws
// that side's jab. Keys are edge-triggered for attacks (a held key does not
// auto-repeat a jab) and level-triggered for movement and blocking.

export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], block: ['KeyS'],
  jab: ['KeyF'], kick: ['KeyG'], special: ['KeyH'],
};
export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], block: ['ArrowDown'],
  jab: ['Comma'], kick: ['Period'], special: ['Slash'],
};

const GAME_CODES = new Set([
  ...Object.values(P1_KEYS).flat(), ...Object.values(P2_KEYS).flat(),
  'Space', 'Enter', 'KeyR', 'KeyC', 'KeyM',
]);

export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set(); // edge-triggered: cleared after each frame
    this.mouseJab = null; // 'p1' | 'p2' | null, set by a canvas click
    this.onStart = null; // called on Enter / Space / FIGHT click
    this.onRematch = null;
    this.onToggleCpu = null;
    this.onToggleMusic = null;
    this.fightRect = null; // {x, y, w, h} of the FIGHT button, title screen
    window.addEventListener('keydown', (e) => {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
      if (e.code === 'Enter' || e.code === 'Space') this.onStart?.();
      if (e.code === 'KeyR') this.onRematch?.();
      if (e.code === 'KeyC') this.onToggleCpu?.();
      if (e.code === 'KeyM') this.onToggleMusic?.();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (canvas.width / r.width);
      const y = (e.clientY - r.top) * (canvas.height / r.height);
      if (this.fightRect && x >= this.fightRect.x && x <= this.fightRect.x + this.fightRect.w &&
          y >= this.fightRect.y && y <= this.fightRect.y + this.fightRect.h) {
        this.onStart?.();
        return;
      }
      this.mouseJab = x < canvas.width / 2 ? 'p1' : 'p2';
    });
  }

  // The held state for one player's movement/block keys.
  held(map) {
    return {
      left: map.left.some((c) => this.down.has(c)),
      right: map.right.some((c) => this.down.has(c)),
      jump: map.jump.some((c) => this.down.has(c)),
      block: map.block.some((c) => this.down.has(c)),
      jab: false, kick: false, special: false, // attacks are edge-triggered
    };
  }

  // Edge-triggered attacks for one player, consumed once per frame.
  attacks(map) {
    const hit = (codes) => codes.some((c) => this.pressed.has(c));
    return {
      jab: hit(map.jab), kick: hit(map.kick), special: hit(map.special),
    };
  }

  endFrame() {
    this.pressed.clear();
    this.mouseJab = null;
  }
}
