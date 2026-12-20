import assert from 'node:assert/strict';
import test from 'node:test';
import { Steering } from '../src/input.js';
import { requestTilt, tiltAxis } from '../src/tilt.js';

function send(target, type, values) {
  target.dispatchEvent(Object.assign(new Event(type), values));
}

function makeInput(t, prefs) {
  const browser = Object.assign(new EventTarget(), {
    isSecureContext: true, DeviceOrientationEvent: {}, screen: { orientation: { angle: 0 } }
  });
  globalThis.window = browser;
  const canvas = new EventTarget();
  canvas.setPointerCapture = () => {};
  const input = new Steering(canvas, { width: 720, left: 150, xScale: 1 },
    () => true, () => prefs);
  t.after(() => {
    input.reset();
    delete globalThis.window;
  });
  return { browser, input, canvas };
}

test('a tap tracks a lane position, while a hold stops on release or cancellation', t => {
  const prefs = {};
  const { canvas, input } = makeInput(t, prefs);
  send(canvas, 'pointerdown', { button: 0, pointerId: 1, clientX: 190 });
  send(canvas, 'pointermove', { pointerId: 1, clientX: 200 });
  send(canvas, 'pointerup', { pointerId: 1 });
  assert.equal(input.target, 50);
  send(canvas, 'pointerdown', { button: 0, pointerId: 1, clientX: 12 });
  assert.equal(input.axis, -1);
  assert.equal(input.target, null);
  send(canvas, 'pointerup', { pointerId: 1 });
  assert.equal(input.axis, 0);
  send(canvas, 'pointerdown', { button: 0, pointerId: 1, clientX: 295 });
  send(canvas, 'pointerup', { pointerId: 1 });
  assert.equal(input.target, 145);
  input.releaseTarget();
  assert.equal(input.target, null);
  prefs.hold = true;
  send(canvas, 'pointerdown', { button: 0, pointerId: 2, clientX: 34 });
  assert.equal(input.axis, -1);
  send(canvas, 'pointerdown', { button: 0, pointerId: 3, clientX: 587 });
  assert.equal(input.axis, 1);
  send(canvas, 'pointercancel', { pointerId: 3 });
  assert.equal(input.axis, -1);
  send(canvas, 'pointerup', { pointerId: 2 });
  assert.equal(input.axis, 0);
});

test('gravity follows the screen through all rotations with a level dead zone', () => {
  assert.equal(tiltAxis(0, 1, 0), 0);
  assert.equal(tiltAxis(0, 20, 0), 1);
  assert.equal(tiltAxis(0, 20, 180), -1);
  assert.equal(tiltAxis(20, 0, 90), 1);
  assert.equal(tiltAxis(20, 0, -90), -1);
  assert.equal(tiltAxis(20, 0, 270), -1);
  const gentle = tiltAxis(20, -9, 0);
  assert.ok(gentle < 0 && gentle > -1);
});

test('tilt requires a valid reading, allows temporary touch or keyboard input and stops on reset', async t => {
  const { browser, input, canvas } = makeInput(t, { tilt: true });
  browser.DeviceOrientationEvent.requestPermission = async () => 'denied';
  assert.equal(await requestTilt(), false);
  delete browser.DeviceOrientationEvent.requestPermission;
  const ready = requestTilt();
  send(browser, 'deviceorientation', { beta: null, gamma: 0 });
  send(browser, 'deviceorientation', { beta: 0, gamma: 0 });
  assert.equal(await ready, true);
  input.enableTilt(() => assert.fail('tilt should be available'));
  send(browser, 'deviceorientation', { beta: 0, gamma: -35 });
  assert.equal(input.axis, -1);
  send(canvas, 'pointerdown', { button: 0, pointerId: 1, clientX: 440 });
  assert.equal(input.target, 290);
  send(canvas, 'pointerup', { pointerId: 1 });
  assert.equal(input.target, null);
  assert.equal(input.axis, -1);
  send(browser, 'keydown', { code: 'ArrowRight' });
  assert.equal(input.axis, 1);
  send(browser, 'keyup', { code: 'ArrowRight' });
  assert.equal(input.axis, -1);
  input.reset();
  send(browser, 'deviceorientation', { beta: 0, gamma: 21 });
  assert.equal(input.axis, 0);
});
