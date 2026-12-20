import {
  ACCELERATION, Course, GRAVITY, JUMP, MAX_SPEED, METRE, SPRING, STEP,
  WIDTH, clamp, distance, platformX, region, smooth, wrap
} from './course.js';
import { TimeTrial } from './trial.js';

const STEER_SECONDS = 1.2;
export const FLIGHT_SECONDS = 2;
const APPROACH = FLIGHT_SECONDS - STEER_SECONDS;
const FLIGHT_GRAVITY = 980;
const FOOT = 11;
const FOLLOW_DISTANCE = 388;
const INITIAL_BOTTOM = -112;
const EMPTY_INPUT = { axis: 0, target: null };

export function perfectRadius(p) {
  return Math.min(22, p.width * 0.215);
}

function moveTowards(value, goal, change) {
  return value + clamp(goal - value, -change, change);
}

export class Run {
  static timed(daily) {
    const trial = new TimeTrial(daily);
    return new Run(trial.seed, trial);
  }

  constructor(seed, trial = null) {
    this.trial = trial;
    this.course = new Course(seed);
    this.course.extendTo(1280);
    this.player = { x: WIDTH / 2, y: 0, vx: 0, vy: JUMP, face: 1, squash: 0 };
    this.bottom = INITIAL_BOTTOM;
    this.prunedAt = INITIAL_BOTTOM;
    this.peak = 0;
    this.height = 0;
    this.time = 0;
    this.remainder = 0;
    this.zone = 0;
    this.lastRow = 0;
    this.letters = 0;
    this.streak = 0;
    this.stars = 0;
    this.deliveries = 0;
    this.perfects = 0;
    this.springs = 0;
    this.shield = false;
    this.magnet = 0;
    this.grace = 0;
    this.flight = null;
    this.ended = false;
    this.events = [];
  }

  event(kind, data = {}) {
    this.events.push({ kind, x: this.player.x, y: this.player.y, ...data });
  }

  // Fixed ticks make the apex, reach and one-way collisions frame-rate independent.
  advance(seconds, input = EMPTY_INPUT) {
    this.remainder += clamp(seconds, 0, 0.10);
    while (this.remainder + 1e-10 >= STEP && !this.ended) {
      this.step(input);
      if (this.trial) {
        this.trial.record(this.player);
        if (!this.trial.seconds) this.finish('time');
      }
      this.remainder -= STEP;
    }
  }

  step(input) {
    this.time += STEP;
    this.grace = Math.max(0, this.grace - STEP);
    this.magnet = Math.max(0, this.magnet - STEP);
    this.player.squash = Math.max(0, this.player.squash - STEP);
    for (const p of this.course.platforms) {
      p.pressed = Math.max(0, p.pressed - STEP);
      if (p.swing) p.x = platformX(p, this.time);
    }
    for (const s of this.course.storms) {
      s.x = wrap(s.origin + Math.sin(this.time * 1.9 + s.phase) * 25);
    }
    if (this.flight) this.fly(input);
    else this.jump(input);
    if (this.ended) return;
    this.collect();
    this.scroll();
    if (this.player.y < this.bottom + 2 && this.player.vy < 0 && this.shield) {
      this.breakShield();
      this.player.vy = Math.max(SPRING, Math.sqrt(2 * GRAVITY * (FOLLOW_DISTANCE + 55)));
      this.streak = 0;
      this.event('rescue');
    }
    if (this.player.y < this.bottom - 57) this.finish('fall');
  }

  steer({ axis = 0, target }, flying = false) {
    const p = this.player;
    let velocity = axis * MAX_SPEED;
    let remaining = Infinity;
    if (target != null) {
      remaining = flying ? target - p.x : distance(p.x, target);
      velocity = clamp(remaining * 20, -MAX_SPEED, MAX_SPEED);
    }
    p.vx = moveTowards(p.vx, velocity, ACCELERATION * STEP);
    if (Math.abs(p.vx) > 16) p.face = Math.sign(p.vx);
    const dx = p.vx * STEP;
    if (target != null && (Math.abs(remaining) < 0.35 || (dx * remaining > 0 && Math.abs(dx) >= Math.abs(remaining)))) {
      p.x = target;
      p.vx = 0;
    } else {
      p.x += dx;
    }
    if (flying) {
      // Gradually bring edge launches fully into the flight corridor.
      const inset = Math.min(43, this.flight.elapsed * 200);
      const x = clamp(p.x, inset, WIDTH - inset);
      if (x !== p.x) p.vx = 0;
      p.x = x;
    } else {
      p.x = wrap(p.x);
    }
  }

  jump(input) {
    const p = this.player;
    const from = p.x;
    const prevY = p.y;
    this.steer(input);
    p.y += (p.vy - 0.5 * GRAVITY * STEP) * STEP;
    p.vy -= GRAVITY * STEP;

    this.checkStorms(prevY);
    if (p.vy >= 0 || this.ended) return;
    // Test the actual crossing point, including across the horizontal seam.
    for (let i = this.course.platforms.length - 1; i >= 0; i--) {
      const tile = this.course.platforms[i];
      if (tile.broken || tile.y < this.bottom || tile.y > prevY || tile.y < p.y) continue;
      const t = (prevY - tile.y) / (prevY - p.y);
      const offset = distance(tile.x, from + distance(from, p.x) * t);
      if (Math.abs(offset) > tile.width / 2 + FOOT) continue;
      this.land(tile, offset);
      break;
    }
  }

  land(tile, offset) {
    const p = this.player;
    const spring = tile.kind === 'spring';
    const newRow = tile.id > this.lastRow;
    const perfect = newRow && !tile.receiver && Math.abs(offset) <= perfectRadius(tile);
    this.lastRow = Math.max(this.lastRow, tile.id);
    p.y = tile.y;
    p.vy = spring ? SPRING : JUMP;
    p.squash = 0.125;
    tile.pressed = 0.21;
    if (tile.kind === 'crack') tile.broken = true;
    if (tile.id < this.lastRow) {
      const cloud = this.course.bridgeAbove(tile.id);
      if (cloud) this.event('bridge', { x: cloud.x, y: cloud.y });
    }
    if (spring) {
      // A spring can send the courier through three rows before the next
      // landing. Protect the ascent, including clouds just above the pad.
      this.grace = Math.max(this.grace, SPRING / GRAVITY);
      if (newRow) this.springs++;
    }
    this.streak = perfect ? this.streak + 1 : 0;
    if (perfect) {
      this.perfects++;
      this.stars++;
    }
    this.event('land', { tile, perfect, streak: this.streak, spring });
    if (this.streak >= 3) this.launch('perfect');
  }

  collect() {
    const { pickups } = this.course;
    const p = this.player;
    for (let i = pickups.length - 1; i >= 0; i--) {
      const item = pickups[i];
      if (!item.drawn) item.x = item.support.x + item.offset;
      const dx = distance(item.x, p.x);
      const dy = p.y + 23 - item.y;
      const d = Math.hypot(dx, dy);
      const isStar = item.kind === 'star';
      if (this.flight && !isStar) continue;
      if (isStar && (this.magnet || this.flight) && d < (this.flight ? 223 : 172)) {
        item.drawn = true;
      }
      if (d > (isStar ? 34 : 39)) {
        if (item.drawn) {
          const pull = Math.min(1, STEP * (this.flight ? 23 : 14));
          item.x = wrap(item.x + dx * pull);
          item.y += dy * pull;
        }
        continue;
      }
      pickups.splice(i, 1);
      this.event('collect', { item, x: item.x, y: item.y, duplicate: item.kind === 'shield' && this.shield });
      switch (item.kind) {
        case 'star':
          this.stars++;
          break;
        case 'letter':
          this.letters++;
          if (this.letters === 3) this.launch('mail');
          break;
        case 'shield':
          if (this.shield) this.stars += 3;
          this.shield = true;
          break;
        case 'magnet':
          this.magnet = 8;
          break;
      }
    }
  }

  launch(reason) {
    const p = this.player;
    const destination = this.course.platforms.find(tile => !tile.extra && tile.y > p.y + 495);
    destination.receiver = true;
    // Cruise first, then coast under gravity. Solve for a speed that puts the
    // courier's feet exactly on the destination at the end of the approach.
    const speed = (destination.y - p.y + 0.5 * FLIGHT_GRAVITY * APPROACH ** 2) / FLIGHT_SECONDS;
    const direction = p.x < WIDTH / 2 ? 1 : -1;
    const separation = 123 + (destination.id * 23) % 47;
    this.flight = {
      elapsed: 0, fromY: p.y, destination, speed, approachX: null,
      express: { x: p.x + direction * separation, y: p.y + 196, caught: false }
    };
    this.streak = 0;
    this.letters = 0;
    p.squash = 0;
    p.vx = 0;
    p.vy = speed;
    p.face = direction;
    this.event('launch', { reason });
  }

  fly(input) {
    const p = this.player;
    const trip = this.flight;
    const { destination, express } = trip;
    trip.elapsed = Math.min(FLIGHT_SECONDS, trip.elapsed + STEP);
    const coast = Math.max(0, trip.elapsed - STEER_SECONDS);
    p.y = trip.fromY + trip.speed * trip.elapsed - 0.5 * FLIGHT_GRAVITY * coast ** 2;
    p.vy = trip.speed - FLIGHT_GRAVITY * coast;
    express.y = trip.fromY + 196 + (trip.speed - 166) * trip.elapsed;

    if (!coast) {
      this.steer(input, true);
      if (!express.caught && Math.abs(p.x - express.x) <= 48 && Math.abs(p.y + 36 - express.y) <= 37) {
        express.caught = true;
        this.event('express', { x: express.x, y: express.y });
      }
      return;
    }

    // The last part of every flight is hands-free, even for moving mailboxes.
    if (trip.approachX === null) trip.approachX = p.x;
    const x = trip.approachX + (destination.x - trip.approachX) * smooth(coast / APPROACH);
    p.vx = (x - p.x) / STEP;
    p.x = x;
    if (Math.abs(p.vx) > 40) p.face = Math.sign(p.vx);
    if (FLIGHT_SECONDS - trip.elapsed > 1e-9) return;
    const reward = express.caught ? 10 : 5;
    this.deliveries++;
    this.stars += reward;
    this.flight = null;
    this.grace = 1.15;
    p.vx = 0;
    this.land(destination, 0);
    this.event('delivery', { tile: destination, reward });
  }

  checkStorms(prevY) {
    const { storms } = this.course;
    const p = this.player;
    for (let i = storms.length - 1; i >= 0; i--) {
      const s = storms[i];
      if (Math.abs(distance(s.x, p.x)) > 31) continue;
      if (p.vy < 0 && prevY >= s.y + 10 && p.y <= s.y + 16) {
        storms.splice(i, 1);
        p.y = s.y + 16;
        p.vy = SPRING;
        p.squash = 0.12;
        this.stars += 3;
        this.event('stomp', { x: s.x, y: s.y });
      } else if (Math.abs(p.y + 22 - s.y) < 31 && !this.grace) {
        if (!this.shield) {
          this.finish('storm');
          return;
        }
        storms.splice(i, 1);
        this.breakShield();
      }
    }
  }

  breakShield() {
    this.shield = false;
    this.grace = 1.6;
    this.event('shieldBreak');
  }

  scroll() {
    this.peak = Math.max(this.peak, this.player.y);
    this.height = Math.floor(this.peak / METRE);
    const next = region(this.height);
    if (next !== this.zone) {
      this.zone = next;
      this.event('world', { index: next });
    }
    // Leave room above the glider to read the golden letter's trajectory.
    let lead = 0;
    if (this.flight) {
      const t = this.flight.elapsed;
      lead = 88 * smooth(Math.min(1, t / 0.48, (FLIGHT_SECONDS - t) / APPROACH));
    }
    const target = Math.max(this.bottom, this.peak - FOLLOW_DISTANCE + lead);
    this.bottom += (target - this.bottom) * (1 - Math.exp(-12 * STEP));
    this.course.extendTo(this.peak + 1250);
    if (this.bottom - this.prunedAt > 125) {
      this.course.prune(this.bottom);
      this.prunedAt = this.bottom;
    }
  }

  finish(reason) {
    if (this.ended) return;
    this.ended = true;
    this.event('end', { reason });
  }
}
