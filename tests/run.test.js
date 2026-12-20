import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACCELERATION, Course, GRAVITY, JUMP, MAX_SPEED, SPRING, STEP, WIDTH, makePlatform
} from '../src/course.js';
import { FLIGHT_SECONDS, Run } from '../src/run.js';

test('adjacent main platforms fit the jump arc even at opposing swing extremes', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const course = new Course(seed);
    course.extendTo(45000);
    let prev = course.platforms[0];
    for (const tile of course.platforms.slice(1)) {
      if (tile.extra) continue;
      const dy = tile.y - prev.y;
      const dx = Math.abs(tile.origin - prev.origin) + tile.swing + prev.swing;
      const seconds = (JUMP + Math.sqrt(JUMP ** 2 - 2 * GRAVITY * dy)) / GRAVITY;
      const reach = seconds * MAX_SPEED - MAX_SPEED ** 2 / (2 * ACCELERATION);
      assert.ok(dy > 0 && dx < reach, `seed ${seed}, row ${tile.id}`);
      assert.ok(tile.origin - tile.swing >= tile.width / 2);
      assert.ok(tile.origin + tile.swing <= WIDTH - tile.width / 2);
      prev = tile;
    }
  }
});

test('jump timing, pickup counts and perfect boost agree at different refresh rates', () => {
  function opening(fps) {
    const run = new Run(43);
    for (let frame = 0; frame < 3 * fps; frame++) {
      const t = frame / fps;
      const target = t < 0.8 ? 253 : t < 1.6 ? 160 : 73;
      run.advance(1 / fps, { target });
    }
    assert.equal(run.perfects, 3);
    assert.equal(run.events.find(e => e.kind === 'launch').reason, 'perfect');
    return [run.player.x, run.player.y, run.stars, run.letters, run.height, run.flight.elapsed];
  }
  const baseline = opening(60);
  for (const fps of [30, 90, 120, 144]) assert.deepEqual(opening(fps), baseline);
});

test('one-way landing works across the seam and a cracked tile only rebounds once', () => {
  const run = new Run(1);
  const tile = makePlatform(1, 34, 90, 68, 'crack');
  run.course.platforms = [tile];
  Object.assign(run.player, { x: WIDTH - 1, y: 89, vy: 250 });
  run.advance(STEP);
  assert.equal(tile.broken, false);
  Object.assign(run.player, { y: 91, vy: -250, vx: MAX_SPEED });
  run.advance(STEP, { axis: 1 });
  assert.equal(tile.broken, true);
  assert.equal(run.player.vy, JUMP);
  Object.assign(run.player, { y: 91, vy: -250 });
  run.advance(STEP);
  assert.ok(run.player.y < tile.y);
});

test('repeating a platform resets the streak and cannot award another perfect', () => {
  const run = new Run(4);
  const tile = run.course.platforms.find(p => !p.extra && p.id === 1);
  run.land(tile, 0);
  run.land(tile, 0);
  assert.equal(run.perfects, 1);
  assert.equal(run.stars, 1);
  assert.equal(run.streak, 0);
});

test('falling below two collapsed rows leaves a way up without restoring optional stones or bonuses', () => {
  const run = new Run(340891);
  const lower = makePlatform(20, 210, 0, 90, 'garden');
  const first = makePlatform(21, 90, 122, 82, 'crack');
  const side = makePlatform(21, 300, 114, 77, 'crack');
  side.extra = true;
  const second = makePlatform(22, 215, 245, 82, 'crack');
  const top = makePlatform(23, 339, 365, 82, 'grass');
  run.course.platforms = [lower, first, side, second, top];
  run.course.pickups = [];
  run.land(first, 0);
  run.land(second, 0);
  run.land(side, 0);
  assert.ok(first.broken && second.broken && side.broken);
  run.land(lower, 0);
  run.land(lower, 0);
  assert.equal(run.events.filter(e => e.kind === 'bridge').length, 2);
  assert.ok(run.course.platforms.includes(side) && side.broken);
  for (const target of [first, second, top]) {
    const start = run.time;
    while (run.player.y !== target.y && run.time - start < 1) run.advance(STEP, { target: target.x });
    assert.equal(run.player.y, target.y);
    assert.equal(run.player.vy, JUMP);
  }
  assert.equal(run.stars, 3);
  assert.equal(run.perfects, 3);
  assert.equal(run.streak, 1);
});

test('three letters launch a continuous flight to a moving mailbox, even from the edge', () => {
  for (const catchGold of [false, true]) {
    const run = new Run(3);
    run.player.x = 2;
    const destination = makePlatform(6, 330, 550, 84, 'wing');
    Object.assign(destination, { swing: 29, phase: 1, rate: 2 });
    run.course.platforms = [destination];
    run.course.pickups = Array.from({ length: 3 }, () => ({
      kind: 'letter', x: 2, y: 23, support: { x: 2 }, offset: 0
    }));
    run.collect();
    assert.equal(run.letters, 0);
    assert.equal(run.events.at(-1).reason, 'mail');
    const input = catchGold ? { target: run.flight.express.x } : { axis: -1 };
    for (let i = 0; i < FLIGHT_SECONDS / STEP; i++) {
      const lastX = run.player.x;
      run.advance(STEP, input);
      assert.ok(Math.abs(run.player.x - lastX) < 8);
    }
    assert.equal(run.flight, null);
    assert.equal(run.player.x, destination.x);
    assert.equal(run.player.y, destination.y);
    assert.equal(run.player.vy, JUMP);
    assert.equal(run.deliveries, 1);
    assert.equal(run.stars, catchGold ? 10 : 5);
  }
});

test('springs protect the forced ascent through a cloud but not the next normal jump', () => {
  const run = new Run(24885043);
  const pad = makePlatform(1, run.player.x, 0, 90, 'spring');
  run.course.platforms = [pad];
  run.course.pickups = [];
  run.course.storms = [{ origin: run.player.x, y: 232, phase: 0 }];
  run.shield = true;
  run.land(pad, 0);
  while (run.player.vy > 0 && !run.ended) run.advance(STEP);
  assert.ok(!run.ended && run.shield);
  assert.equal(run.grace, 0);
  assert.equal(run.springs, 1);
  assert.equal(run.course.storms.length, 1);
});

test('a stomp rebounds, a shield absorbs a side hit, and an unguarded hit ends once', () => {
  const run = new Run(16);
  const collide = () => {
    run.course.storms = [{ x: run.player.x, y: 50 }];
    run.checkStorms(67);
  };
  Object.assign(run.player, { y: 65, vy: -240 });
  collide();
  assert.equal(run.stars, 3);
  assert.equal(run.player.vy, SPRING);
  run.player.y = 30;
  run.shield = true;
  collide();
  assert.ok(!run.shield && run.grace > 0);
  collide();
  assert.equal(run.ended, false);
  run.grace = 0;
  collide();
  run.advance(0.1);
  assert.equal(run.ended, true);
  assert.equal(run.events.at(-1).reason, 'storm');
  assert.equal(run.events.filter(e => e.kind === 'end').length, 1);
});

test('a shield rescues one fall below the camera, then a second fall ends the run', () => {
  const run = new Run(9);
  run.shield = true;
  Object.assign(run.player, { y: run.bottom, vy: -200 });
  run.advance(STEP);
  assert.equal(run.shield, false);
  assert.ok(run.player.vy >= SPRING);
  Object.assign(run.player, { y: run.bottom - 56, vy: -200 });
  run.advance(STEP);
  assert.equal(run.events.at(-1).reason, 'fall');
});
