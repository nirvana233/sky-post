import assert from 'node:assert/strict';
import test from 'node:test';
import { STEP } from '../src/course.js';
import { Profile } from '../src/profile.js';
import { Run } from '../src/run.js';
import { TRIAL_SECONDS, TimeTrial } from '../src/trial.js';

function daily(day) {
  return new Profile(null, () => day).state.daily;
}

test('daily course repeats until local midnight and the time limit counts fixed game ticks', () => {
  const first = Run.timed(daily(310));
  const retry = Run.timed(daily(310));
  const tomorrow = Run.timed(daily(311));
  assert.deepEqual(first.course.platforms, retry.course.platforms);
  assert.notDeepEqual(first.course.platforms, tomorrow.course.platforms);
  // Staying still repeats the second ledge. The limit should end only timed runs.
  first.advance(0);
  assert.equal(first.trial.seconds, 60);
  for (let i = 0; i < TRIAL_SECONDS / STEP - 1; i++) first.advance(STEP);
  assert.equal(first.trial.seconds, 1);
  assert.equal(first.ended, false);
  first.advance(STEP);
  assert.equal(first.trial.seconds, 0);
  assert.equal(first.events.at(-1).reason, 'time');
  first.advance(0.1);
  assert.equal(first.events.filter(e => e.kind === 'end').length, 1);
  for (let i = 0; i < 90 * TRIAL_SECONDS; i++) retry.advance(1 / 90);
  assert.ok(retry.ended);
  assert.deepEqual(first.trial.trail, retry.trial.trail);
  const regular = new Run(first.trial.seed);
  for (let i = 0; i <= 30 * TRIAL_SECONDS; i++) regular.advance(1 / 30);
  assert.equal(regular.ended, false);
});

test('the pace plane takes the short path over the seam and stops at the end of the replay', () => {
  const trial = new TimeTrial({ ...daily(1), trail: [411, 40, 9, 80] });
  for (let i = 0; i < 6; i++) trial.record({ x: 0, y: 0 });
  assert.deepEqual(trial.plane(), { x: 0, y: 60, left: false, falling: false });
  for (let i = 0; i < 6; i++) trial.record({ x: 0, y: 0 });
  assert.equal(trial.plane(), null);
});

test('only the best finished run on this route supplies the next replay, even across tabs', () => {
  let day = 8;
  let value;
  const storage = {
    getItem: () => value,
    setItem: (_, json) => { value = json; }
  };
  const load = () => new Profile(storage, () => day);
  const player = load();
  const otherTab = load();
  const first = Run.timed(player.state.daily);
  for (let i = 0; i < 20; i++) first.advance(0.1);
  player.checkpoint(first);
  assert.equal(load().state.daily.trialBest, 0);
  first.finish('fall');
  player.checkpoint(first);
  assert.ok(first.height > 0);
  const shorter = Run.timed(otherTab.state.daily);
  shorter.advance(0.1);
  shorter.finish('storm');
  otherTab.checkpoint(shorter);
  const retry = Run.timed(load().state.daily);
  assert.equal(retry.trial.best, first.height);
  assert.deepEqual(retry.trial.previous, first.trial.trail);
  for (let i = 0; i < 30; i++) retry.advance(0.1, { target: i < 18 ? 200 : 73 });
  assert.ok(retry.height > first.height);
  day++;
  retry.finish('fall');
  player.checkpoint(retry);
  assert.equal(load().state.daily.trialBest, 0);
  assert.deepEqual(load().state.daily.trail, []);
  assert.equal(load().state.best, retry.height);
});

test('old saves and corrupted traces still allow a timed run', () => {
  for (const trail of [null, undefined, 'bad', [0], [420, 23], [0, {}], new Array(1204).fill(0)]) {
    const value = JSON.stringify({ best: 600, daily: { day: 10, trialBest: 200, trail } });
    const profile = new Profile({ getItem: () => value }, () => 10);
    const run = Run.timed(profile.state.daily);
    assert.equal(run.trial.plane(), null);
    assert.equal(run.trial.best, 200);
    assert.equal(profile.state.best, 600);
  }
});
