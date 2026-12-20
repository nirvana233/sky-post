// Distances are measured up from the starting island. The course width and
// jump physics stay the same on a phone, a tablet and a widescreen monitor.
export const WIDTH = 420;
export const METRE = 10;
export const GRAVITY = 1540;
export const JUMP = 694;
export const SPRING = 1030;
export const MAX_SPEED = 336;
export const ACCELERATION = 3300;
export const STEP = 1 / 120;
export const ROUTE_LENGTH = 1100;
export const WORLDS = [
  { from: 0, stamp: 50, name: '风车小镇', sky: 'sky', island: 'village', ground: 'grass' },
  { from: 200, stamp: 200, name: '樱花云海', sky: 'peach', island: 'temple', ground: 'blossom' },
  { from: 450, stamp: 450, name: '星月之城', sky: 'night', island: 'lunar', ground: 'crystal' },
  { from: 750, stamp: 750, name: '极光雪境', sky: 'aurora', island: 'ice', ground: 'puff' }
];

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const wrap = x => ((x % WIDTH) + WIDTH) % WIDTH;
export const distance = (from, to) => wrap(to - from + WIDTH / 2) - WIDTH / 2;
export const smooth = t => t * t * (3 - 2 * t);

export function region(metres) {
  const h = metres % ROUTE_LENGTH;
  for (let i = WORLDS.length - 1; i > 0; i--) {
    if (h >= WORLDS[i].from) return i;
  }
  return 0;
}

export function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function platformX(p, time) {
  return p.origin + p.swing * Math.sin(time * p.rate + p.phase);
}

export function makePlatform(id, x, y, width, kind) {
  return {
    id, x, y, width, kind, origin: x, swing: 0, rate: 0, phase: 0,
    extra: false, broken: false, pressed: 0, receiver: false
  };
}

function collectible(kind, p, offset = 0) {
  const rise = kind === 'star' ? 30 : 38;
  return { kind, x: p.x + offset, y: p.y + rise, support: p, offset, drawn: false };
}

// The opening deliberately catches a new player twice before asking for
// lateral input. Everything after the first few jumps varies between runs.
const START = [
  [242, 94, 126, 'grass', 'star'],
  [160, 187, 119, 'garden', 'letter'],
  [73, 278, 105, 'grass', 'star'],
  [186, 378, 108, 'garden', 'star'],
  [292, 478, 102, 'grass', 'letter'],
  [352, 573, 98, 'spring', 'star']
];

export class Course {
  constructor(seed) {
    this.random = randomSource(seed);
    this.last = makePlatform(0, WIDTH / 2, 0, 186, 'nest');
    this.platforms = [this.last];
    this.pickups = [];
    // A first swipe to either extreme gets a single recovery jump, and
    // introduces the crumbling platforms before the route starts to move.
    for (const x of [51, WIDTH - 51]) {
      const ledge = makePlatform(1, x, 49, 92, 'crack');
      ledge.extra = true;
      this.platforms.push(ledge);
      this.pickups.push(collectible('star', ledge));
    }
    this.storms = [];
    this.direction = -1;
    this.nextLetter = 9;
    this.nextTool = 12;
    this.nextStorm = 20;
    this.nextSpring = 16;
    this.nextSide = 7;
  }

  extendTo(y) {
    while (this.last.y < y) {
      const row = this.last.id + 1;
      if (row <= START.length) {
        const [x, level, width, kind, item] = START[row - 1];
        this.last = makePlatform(row, x, level, width, kind);
        this.platforms.push(this.last);
        this.pickups.push(collectible(item, this.last));
      } else {
        this.generate(row);
      }
    }
  }

  generate(row) {
    const r = this.random;
    const prev = this.last;
    const difficulty = 1 - Math.exp(-prev.y / (METRE * 590));
    const gap = 84 + r() * 19 + difficulty * 30;
    const y = prev.y + gap;
    const width = 100 - difficulty * 34 + r() * 10;
    const world = region(y / METRE);
    let kind = WORLDS[world].ground;
    if (kind === 'grass' && row % 2 === 0) kind = 'garden';
    const roll = r();
    if (row === this.nextSpring) {
      kind = 'spring';
      this.nextSpring += 9 + Math.floor(r() * 7);
    } else if (row > 10 && roll < 0.10 + 0.15 * difficulty) {
      kind = 'wing';
    } else if (row > 14 && roll < 0.20 + 0.24 * difficulty) {
      kind = 'crack';
    }

    // Budget for both ends of a moving platform's travel. Even the largest
    // vertical gap allows a player starting at rest to cover this displacement.
    const swing = kind === 'wing' ? 21 + 11 * difficulty : 0;
    const reach = 153 - swing - prev.swing;
    const stride = Math.min(reach, 69 + 29 * difficulty + r() * 57);
    const edge = width / 2 + swing + 5;
    if (r() < 0.29) this.direction *= -1;
    let x = prev.origin + this.direction * stride;
    if (x < edge || x > WIDTH - edge) {
      this.direction *= -1;
      x = prev.origin + this.direction * stride;
    }
    x = clamp(x, edge, WIDTH - edge);
    const p = makePlatform(row, x, y, width, kind);
    if (swing) {
      p.swing = swing;
      p.phase = r() * Math.PI * 2;
      p.rate = 1.55 + difficulty * 0.95;
    }
    this.platforms.push(p);
    this.last = p;
    this.populate(p, difficulty);
  }

  populate(p, difficulty) {
    const r = this.random;
    if (p.id === this.nextLetter) {
      this.pickups.push(collectible('letter', p));
      this.nextLetter += 3 + Math.floor(r() * 3);
    } else if (p.id >= this.nextTool) {
      this.pickups.push(collectible(r() < 0.55 ? 'shield' : 'magnet', p));
      this.nextTool += 14 + Math.floor(r() * 8);
    } else if (r() < 0.74) {
      this.pickups.push(collectible('star', p));
    }

    // Place optional shortcuts and storms opposite the guaranteed route.
    const otherSide = wrap(p.origin + WIDTH / 2);
    if (p.id >= this.nextStorm) {
      this.storms.push({ x: otherSide, origin: otherSide, y: p.y + 13, phase: r() * Math.PI * 2 });
      this.nextStorm += Math.floor(9 + r() * 6 - difficulty * 5);
    } else if (p.id >= this.nextSide) {
      const x = clamp(otherSide, 47, WIDTH - 47);
      const kind = r() < 0.32 ? 'spring' : 'crack';
      const extra = makePlatform(p.id, x, p.y - 8, 77, kind);
      extra.extra = true;
      this.platforms.push(extra);
      this.pickups.push(collectible('star', extra, -14), collectible('star', extra, 14));
      this.nextSide += 2 + Math.floor(r() * 3 + difficulty);
    }
  }

  // A missed jump after a stone crumbles can strand the player below a
  // two-row gap. Only restore the main route after a lower landing.
  bridgeAbove(row) {
    const index = this.platforms.findIndex(p => p.id === row + 1 && !p.extra && p.broken);
    if (index < 0) return null;
    const stone = this.platforms[index];
    const cloud = makePlatform(stone.id, stone.x, stone.y, stone.width * 0.82, 'puff');
    this.platforms[index] = cloud;
    return cloud;
  }

  prune(bottom) {
    this.platforms = this.platforms.filter(p => p.y > bottom - 95);
    this.pickups = this.pickups.filter(item => item.y > bottom - 50);
    this.storms = this.storms.filter(s => s.y > bottom - 55);
  }
}
