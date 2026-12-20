import { STEP, WIDTH, distance, wrap } from './course.js';

export const TRIAL_SECONDS = 60;
const TICKS_PER_SECOND = Math.round(1 / STEP);
const TICKS_PER_SAMPLE = TICKS_PER_SECOND / 10;
const LAST_TICK = TRIAL_SECONDS * TICKS_PER_SECOND;
const MAX_COORDINATES = 2 * (1 + LAST_TICK / TICKS_PER_SAMPLE);

// A damaged trail should never prevent a new attempt or invalidate the score.
export function readTrail(value) {
  if (!Array.isArray(value) || value.length > MAX_COORDINATES || value.length % 2) return [];
  for (let i = 0; i < value.length; i += 2) {
    const x = value[i];
    const y = value[i + 1];
    if (!Number.isInteger(x) || x < 0 || x >= WIDTH) return [];
    if (!Number.isInteger(y) || y < -200 || y > TRIAL_SECONDS * 1300) return [];
  }
  return value;
}

export class TimeTrial {
  constructor(daily) {
    this.day = daily.day;
    this.seed = Math.imul(this.day, 0x9e3779b1) >>> 0;
    this.best = daily.trialBest ?? 0;
    this.previous = daily.trail ?? [];
    this.trail = [WIDTH / 2, 0];
    this.ticks = 0;
  }

  get seconds() {
    return Math.ceil((LAST_TICK - this.ticks) / TICKS_PER_SECOND);
  }

  // Sample in simulation time, so a pause or a different screen refresh rate
  // cannot shift the plane relative to the moving platforms on a replay.
  record(player) {
    this.ticks++;
    if (this.ticks % TICKS_PER_SAMPLE === 0) {
      this.trail.push(wrap(Math.round(player.x)), Math.round(player.y));
    }
  }

  plane() {
    const path = this.previous;
    const i = Math.floor(this.ticks / TICKS_PER_SAMPLE) * 2;
    if (i + 3 >= path.length) return null;
    const t = (this.ticks % TICKS_PER_SAMPLE) / TICKS_PER_SAMPLE;
    const dx = distance(path[i], path[i + 2]);
    const dy = path[i + 3] - path[i + 1];
    return {
      x: wrap(path[i] + dx * t),
      y: path[i + 1] + dy * t,
      left: dx < 0,
      falling: dy < 0
    };
  }
}
