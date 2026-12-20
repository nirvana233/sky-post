import assert from 'node:assert/strict';
import test from 'node:test';
import { Profile } from '../src/profile.js';

function storage(value = null) {
  return {
    getItem: () => value,
    setItem: (key, json) => { value = json; }
  };
}

const score = () => ({ height: 210, stars: 70, deliveries: 3, perfects: 10, springs: 2 });

test('autosaves, pauses and an outfit purchase in a second tab do not double credit', () => {
  const file = storage();
  const player = new Profile(file);
  const run = score();
  player.checkpoint(run);
  player.checkpoint(run);
  const other = new Profile(file);
  assert.equal(other.wear('sakura'), false);
  assert.equal(other.wear('aviator'), true);
  run.stars += 8;
  player.checkpoint(run);
  assert.equal(player.wear('aviator'), true);
  const loaded = new Profile(file).state;
  assert.equal(loaded.stars, 28);
  assert.equal(loaded.active, 'aviator');
  assert.equal(loaded.runs, 1);
  assert.equal(loaded.daily.stars, 78);
  assert.equal(loaded.deliveries, 3);
  assert.equal(loaded.best, 210);
});

test('rewards can be claimed once and daily progress resets independently of the record', () => {
  let day = 6;
  const file = storage();
  const player = new Profile(file, () => day);
  assert.equal(player.claim(0), 0);
  player.checkpoint(score());
  assert.equal(player.claim(0), 15);
  assert.equal(new Profile(file, () => day).claim(0), 0);
  assert.equal(player.claim(2), 0);
  day++;
  player.refresh();
  assert.deepEqual(player.state.daily.claimed, []);
  assert.ok(player.tasks().every(task => !task.progress));
  assert.equal(player.state.best, 210);
  assert.equal(player.state.stars, 85);
});

test('invalid save data is repaired and a restricted webview retains progress in memory', () => {
  const damaged = storage('{');
  const player = new Profile(damaged);
  player.checkpoint(score());
  player.changeSettings({ music: false, hold: true });
  const { prefs, best } = new Profile(damaged).state;
  assert.ok(!prefs.music && prefs.hold && prefs.sound);
  assert.equal(best, 210);
  const restricted = new Profile({ getItem() { throw new Error('blocked'); } });
  restricted.checkpoint(score());
  assert.equal(restricted.wear('aviator'), true);
  restricted.refresh();
  assert.equal(restricted.state.stars, 20);
  assert.equal(restricted.storage, null);
});
