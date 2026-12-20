import { WIDTH, clamp } from './course.js';
import { watchTilt } from './tilt.js';

const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];

export class Steering {
  constructor(canvas, layout, active, preferences) {
    this.layout = layout;
    this.active = active;
    this.preferences = preferences;
    this.reset();
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !this.active()) return;
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, e.clientX);
      this.point(e.clientX);
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId) || !this.active()) return;
      this.pointers.set(e.pointerId, e.clientX);
      this.point(e.clientX);
    });
    const release = e => {
      if (!this.pointers.delete(e.pointerId)) return;
      if (this.pointers.size) {
        this.restorePointer();
      } else if (this.keys.size) {
        this.keyboard();
      } else if (this.preferences().hold || this.preferences().tilt || e.type === 'pointercancel') {
        this.direction = 0;
        this.target = null;
      }
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    window.addEventListener('keydown', e => {
      if (!this.active() || (!LEFT.includes(e.code) && !RIGHT.includes(e.code))) return;
      e.preventDefault();
      this.keys.add(e.code);
      this.keyboard();
    });
    window.addEventListener('keyup', e => {
      if (this.keys.delete(e.code)) this.keyboard();
    });
  }

  get axis() {
    return this.pointers.size || this.keys.size ? this.direction : this.tilt;
  }

  enableTilt(unavailable) {
    this.stopTilt?.();
    this.stopTilt = watchTilt(axis => {
      this.tilt = axis;
      if (Math.abs(axis) > 0.1) this.used = true;
    }, unavailable);
  }

  restorePointer() {
    const positions = [...this.pointers.values()];
    this.point(positions[positions.length - 1]);
  }

  point(clientX) {
    const { xScale, left, width } = this.layout;
    this.used = true;
    // The two arrow-marked margins on wide screens work as hold controls.
    const inMargin = left >= 5 && (clientX < left || clientX > width - left);
    if (this.preferences().hold || inMargin) {
      this.direction = clientX < width / 2 ? -1 : 1;
      this.target = null;
    } else {
      this.direction = 0;
      this.target = clamp((clientX - left) / xScale, 2, WIDTH - 2);
    }
  }

  keyboard() {
    if (!this.keys.size && this.pointers.size) return this.restorePointer();
    this.used = true;
    this.target = null;
    this.direction = Number(RIGHT.some(k => this.keys.has(k))) - Number(LEFT.some(k => this.keys.has(k)));
  }

  reset() {
    this.stopTilt?.();
    this.stopTilt = null;
    this.pointers = new Map();
    this.keys = new Set();
    this.target = null;
    this.direction = 0;
    this.tilt = 0;
    this.used = false;
  }

  // Do not steer the player back to the touch point from before a delivery.
  releaseTarget() {
    this.target = null;
  }
}
