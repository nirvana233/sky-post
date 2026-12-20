import { GRAVITY, WIDTH, METRE, clamp, distance, smooth } from './course.js';
import { courier, ellipse, glint, label, sprite } from './art.js';
import { Effects } from './effects.js';
import { Scenery } from './scenery.js';
import { FLIGHT_SECONDS, perfectRadius } from './run.js';

const { sin, cos } = Math;
const TOP = {
  grass: 0.26, garden: 0.26, crack: 0.13, spring: 0.09,
  wing: 0.28, blossom: 0.18, puff: 0.19, crystal: 0.32, nest: 0.402
};

function viewport(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const style = getComputedStyle(document.body);
  const safeY = parseFloat(style.paddingTop) || 0;
  const safeH = height - safeY - (parseFloat(style.paddingBottom) || 0);
  const unit = clamp(Math.min(width / 390, safeH / 774), 0.63, 1.48);
  const narrow = width / safeH < 0.74;
  const yScale = Math.max(height / 980, Math.min(width / WIDTH, height / 687));
  const xScale = Math.min(yScale * 1.39, width / WIDTH);
  const left = (width - xScale * WIDTH) / 2;
  const dpr = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(3150000 / (width * height)));
  return { width, height, safeY, safeH, unit, narrow, xScale, yScale, left, dpr };
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.43, '#fffbcfcd');
  glow.addColorStop(1, '#fff4a400');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}

export class Renderer {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.art = art;
    this.layout = {};
    this.scene = new Scenery(this.ctx, art, this.layout);
    this.effects = new Effects();
    this.glow = glowTexture();
    this.resize();
  }

  resize() {
    if (!this.canvas.clientHeight || !this.canvas.clientWidth) return;
    Object.assign(this.layout, viewport(this.canvas));
    const { width, height, dpr, unit } = this.layout;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(this.canvas.width / width, 0, 0, this.canvas.height / height, 0, 0);
    this.ctx.imageSmoothingQuality = 'medium';
    const root = document.documentElement;
    root.style.fontSize = unit * 10 + 'px';
  }

  draw(time, run, intro, skin, best, reduced, target) {
    const { scene, ctx, effects, layout: l } = this;
    const home = run ? 1 - intro : 1;
    scene.draw(time, run ? run.peak / METRE : 0, run ? run.bottom + 112 : 0, home, reduced);
    if (run) {
      ctx.save();
      ctx.globalAlpha = intro;
      if (effects.shake > 0) {
        const power = effects.shake * 17 * l.unit;
        ctx.translate(sin(time * 83) * power, cos(time * 73) * power);
      }
      this.borders(time, reduced);
      if (l.left > 0) {
        ctx.beginPath();
        ctx.rect(l.left - 2, -10, l.width - l.left * 2 + 4, l.height + 20);
        ctx.clip();
      }
      ctx.translate(0, -home * l.height * 0.17);
      const record = run.trial?.best ?? best;
      if (record >= 45 && record * METRE > run.bottom) this.highMark(run, record);
      const trip = run.flight;
      // Keep the optional letter and the destination distinct from platforms
      // and hazards that the courier flies straight through.
      const dim = trip ? 1 - 0.72 * clamp(Math.min(trip.elapsed, FLIGHT_SECONDS - trip.elapsed) * 4, 0, 1) : 1;
      for (const tile of run.course.platforms) {
        if (tile.id === 0 && home) continue;
        ctx.globalAlpha = intro * (tile === trip?.destination ? 1 : dim) * this.visibility(run, tile.y);
        this.platform(run, tile);
      }
      for (const item of run.course.pickups) {
        if (item.support === trip?.destination && item.kind !== 'star') continue;
        ctx.globalAlpha = intro * (item.kind === 'star' ? 1 : dim) * this.visibility(run, item.y);
        this.pickup(run, item, reduced);
      }
      for (const storm of run.course.storms) {
        ctx.globalAlpha = intro * dim * this.visibility(run, storm.y);
        this.storm(run, storm, reduced);
      }
      ctx.globalAlpha = 1;
      if (!home) {
        if (best < 50 && run.height < 40 && !trip && !run.ended) this.guide(run, reduced);
        if (run.trial?.best && !trip && !run.ended) this.pacePlane(run);
        this.aim(run, target);
        effects.drawTrail(ctx, l, run);
        if (trip) this.express(run, reduced);
        this.player(run, skin);
        if (trip?.approachX != null) this.post(run);
        effects.draw(ctx, l, run, this.art);
      }
      ctx.restore();
    }
    if (home) scene.home(time, home, skin, reduced);
  }

  x(value) {
    return this.layout.left + value * this.layout.xScale;
  }

  y(run, value) {
    return this.layout.height - (value - run.bottom) * this.layout.yScale;
  }

  visibility(run, level) {
    const { safeY, unit } = this.layout;
    const y = (this.y(run, level) - safeY) / unit;
    return 0.14 + 0.86 * smooth(clamp((y - 30) / 86, 0, 1));
  }

  borders(time, reduced) {
    const { ctx, layout: l } = this;
    if (l.left < 5) return;
    ctx.save();
    for (let side = 0; side < 2; side++) {
      ctx.save();
      if (side) {
        ctx.translate(l.width, 0);
        ctx.scale(-1, 1);
      }
      const gradient = ctx.createLinearGradient(l.left - l.height * 0.18, 0, l.left, 0);
      gradient.addColorStop(0, '#4098d000');
      gradient.addColorStop(1, '#2881b840');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, l.left, l.height);
      ctx.strokeStyle = '#ffffff8c';
      ctx.lineWidth = l.unit * 2;
      ctx.setLineDash([l.unit * 3, l.unit * 9]);
      ctx.lineDashOffset = reduced ? 0 : -time * 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(l.left, 0);
      ctx.lineTo(l.left, l.height);
      ctx.stroke();
      if (l.left > 40 * l.unit) {
        ctx.setLineDash([]);
        ctx.lineWidth = l.unit * 4.5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#ffffffc2';
        for (let i = 0; i < 2; i++) {
          const x = l.left - (16 + i * 12) * l.unit;
          const y = l.height * 0.55;
          ctx.beginPath();
          ctx.moveTo(x, y - 9 * l.unit);
          ctx.lineTo(x - 8 * l.unit, y);
          ctx.lineTo(x, y + 9 * l.unit);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  highMark(run, best) {
    const { layout: l, ctx, art } = this;
    const y = this.y(run, best * METRE);
    if (y < -28) return;
    ctx.save();
    ctx.strokeStyle = '#fff6bc';
    ctx.lineWidth = l.unit * 2;
    ctx.setLineDash([l.unit * 8, l.unit * 8]);
    ctx.beginPath();
    ctx.moveTo(l.left, y);
    ctx.lineTo(l.width - l.left, y);
    ctx.stroke();
    ctx.setLineDash([]);
    sprite(ctx, art.cup, l.left + 16 * l.unit, y - 14 * l.unit, 21 * l.unit);
    label(ctx, best + ' m', l.left + 58 * l.unit, y - 13 * l.unit, 14 * l.unit, '#fff6b1');
    ctx.restore();
  }

  pacePlane(run) {
    const plane = run.trial.plane();
    if (!plane) return;
    const { layout: l, ctx, art } = this;
    const s = l.yScale;
    const x = this.x(plane.x);
    const y = this.y(run, plane.y + 26);
    if (y < -25 || y > l.height + 55) return;
    // Fade away when the two paths meet, leaving the courier easy to read.
    const separation = Math.hypot(distance(plane.x, run.player.x), plane.y - run.player.y);
    if (separation < 45) return;
    ctx.save();
    ctx.globalAlpha = 0.77 * this.visibility(run, plane.y) * smooth(clamp((separation - 45) / 52, 0, 1));
    const angle = plane.falling ? 0.7 : -0.14;
    sprite(ctx, art.paper, x, y, 35 * s, undefined, plane.left ? -angle : angle, plane.left);
    label(ctx, '最佳', clamp(x, l.left + 19 * s, l.width - l.left - 19 * s), y - 24 * s, 14 * s, '#c6faff');
    ctx.restore();
  }

  platform(run, tile) {
    if (tile.broken) return;
    const { ctx, art, layout: l } = this;
    const x = this.x(tile.x);
    let y = this.y(run, tile.y);
    const s = l.yScale;
    if (y < -s * 150 || y > l.height + 75 * s) return;
    const img = art[tile.kind];
    const bounce = sin(tile.pressed / 0.21 * Math.PI);
    const isStart = tile.kind === 'nest';
    y += bounce * (tile.kind === 'spring' ? 10 : 4) * s;
    const width = (isStart ? 195 : tile.width) * l.xScale;
    const height = width * img.height / img.width * (isStart ? 1 : s / l.xScale) * (1 - 0.08 * bounce);
    const flip = tile.swing > 0 && cos(run.time * tile.rate + tile.phase) < 0;
    sprite(ctx, img, x, y + height * (0.5 - TOP[tile.kind]), width, height, 0, flip);
    const offset = Math.abs(distance(tile.x, run.player.x));
    const above = run.player.y - tile.y;
    if (tile.receiver) {
      sprite(ctx, art.mailbox, x + width * 0.29, y - s * 21, s * 34);
    } else if (tile.id > run.lastRow && tile.kind !== 'spring') {
      const radius = perfectRadius(tile) * l.xScale;
      const aligned = !run.flight && above >= 0 && above < 145 && offset <= perfectRadius(tile);
      ellipse(ctx, x, y + s, radius * 0.87, 2.8 * s, aligned ? '#ffac06' : '#fffce39c');
      ellipse(ctx, x, y + s * 0.5, radius * 0.56, 1.8 * s, aligned ? '#ffff7b' : '#fffdcc');
      if (aligned) {
        glint(ctx, x - radius, y - 4 * s, s * 7, '#fff68d');
        glint(ctx, x + radius, y - 4 * s, s * 7, '#fff68d');
      }
    }
    if (offset < tile.width / 2 && above >= 0 && above < 69) {
      const r = 1 - above / 110;
      ellipse(ctx, this.x(run.player.x), y + s * 2, s * 18 * r, s * 3.9 * r, '#3021554a');
    }
  }

  pickup(run, item, reduced) {
    const { ctx, art, layout: l } = this;
    const s = l.yScale;
    const phase = reduced ? 0 : run.time * 3.4 + item.support.id * 1.34;
    const x = this.x(item.x);
    const y = this.y(run, item.y) + sin(phase) * 3.8 * s;
    if (y < -s * 50 || y > l.height + s * 50) return;
    const star = item.kind === 'star';
    const size = (star ? 24 : 35) * s;
    const pulse = 1 + sin(phase * 1.5) * 0.04;
    sprite(ctx, this.glow, x, y, size * 2.06 * pulse);
    sprite(ctx, art[item.kind], x, y, size * pulse, undefined, sin(phase) * 0.126);
    if (sin(phase) > 0.25) glint(ctx, x + size * 0.39, y - size * 0.4, size * 0.27 * sin(phase));
  }

  storm(run, storm, reduced) {
    const { ctx, art, layout: l } = this;
    const y = this.y(run, storm.y);
    if (y < -45 || y > l.height + 45) return;
    const s = l.yScale;
    const tilt = reduced ? 0 : sin(run.time * 3 + storm.phase) * 0.09;
    for (const v of [storm.x, storm.x - WIDTH, storm.x + WIDTH]) {
      if (v < -32 || v > WIDTH + 32) continue;
      const x = this.x(v);
      sprite(ctx, art.storm, x, y, s * 52, undefined, tilt);
      if (!reduced && sin(run.time * 15.4) > 0.5) glint(ctx, x - 12 * s, y + 19 * s, s * 7, '#fff86e');
    }
  }

  express(run, reduced) {
    const { ctx, art, layout: l } = this;
    const { express, elapsed } = run.flight;
    if (express.caught || elapsed > 1.42) return;
    const t = reduced ? 0 : elapsed;
    const size = l.yScale * (72 + sin(t * 9) * 3);
    const x = this.x(express.x);
    const y = this.y(run, express.y);
    ctx.save();
    ctx.globalAlpha = clamp((1.42 - elapsed) * 5, 0, 1);
    sprite(ctx, this.glow, x, y, size * 1.78);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i + t * 2.6;
      const u = x + cos(a) * size * 0.62;
      const v = y + sin(a) * size * 0.45;
      glint(ctx, u, v, size * 0.144, '#ffad00');
      glint(ctx, u, v, size * 0.105, '#fffcea');
    }
    sprite(ctx, art.express, x, y, size, undefined, sin(t * 6) * 0.13);
    ctx.restore();
  }

  post(run) {
    const { ctx, art, layout: l } = this;
    const { destination, elapsed, express } = run.flight;
    const t = clamp(1 - (FLIGHT_SECONDS - elapsed - 0.05) / 0.39, 0, 1);
    if (t <= 0 || t >= 1) return;
    const x = this.x(run.player.x + (destination.x + destination.width * 0.29 - run.player.x) * t);
    const start = run.player.y + 24;
    const y = this.y(run, start + (destination.y + 30 - start) * t + 37 * sin(t * Math.PI));
    const size = l.yScale * (express.caught ? 47 : 33) * (1 - t ** 3);
    sprite(ctx, this.glow, x, y, size * 1.7);
    sprite(ctx, express.caught ? art.express : art.letter, x, y, size, undefined, t * 0.33);
  }

  guide(run, reduced) {
    const p = run.player;
    const apex = p.y + Math.max(0, p.vy) ** 2 / (2 * GRAVITY);
    // Follow the reachable landing even if the player missed a higher one.
    const tiles = run.course.platforms;
    for (let i = tiles.length - 1; i >= 0; i--) {
      const tile = tiles[i];
      if (tile.extra || tile.broken || tile.y > apex) continue;
      if (Math.abs(distance(tile.x, p.x)) <= perfectRadius(tile)) return;
      const { ctx, layout: l } = this;
      const bob = reduced ? 0 : sin(run.time * 7) * 4;
      ctx.save();
      ctx.translate(this.x(tile.x), this.y(run, tile.y) - (70 + bob) * l.yScale);
      ctx.scale(l.yScale, l.yScale);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-6, -5);
      ctx.lineTo(-6, -13);
      ctx.lineTo(6, -13);
      ctx.lineTo(6, -5);
      ctx.lineTo(14, -5);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#163970';
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      const gold = ctx.createLinearGradient(0, -12, 0, 10);
      gold.addColorStop(0, '#fff26b');
      gold.addColorStop(1, '#ff9200');
      ctx.fillStyle = gold;
      ctx.fill();
      ctx.restore();
      return;
    }
  }

  aim(run, target) {
    if (target == null || run.flight?.approachX != null || Math.abs(distance(target, run.player.x)) < 28) return;
    const { ctx, layout: l } = this;
    const x = this.x(target);
    const y = this.y(run, run.player.y) - 14 * l.yScale;
    ctx.save();
    ctx.strokeStyle = '#ffffffcf';
    ctx.lineWidth = l.yScale * 2.2;
    ctx.beginPath();
    ctx.arc(x, y, 9 * l.yScale, 0, Math.PI * 2);
    ctx.stroke();
    ellipse(ctx, x, y, 4 * l.yScale, 4 * l.yScale, '#fff');
    ctx.restore();
  }

  player(run, skin) {
    const { art, layout: l, ctx } = this;
    const p = run.player;
    const s = l.yScale;
    const y = this.y(run, p.y);
    let pose = '';
    let h = 61 * s;
    let stretch = 1 + clamp(p.vy / 10000, -0.025, 0.06);
    let angle = p.vx * 0.00042;
    if (run.flight && p.vy >= 0) {
      pose = '-flight';
      h = s * 81;
      angle = clamp(p.vx * 0.00046, -0.19, 0.19);
    } else if (p.squash > 0.048) {
      pose = '-sit';
      h = s * 42;
      stretch = 1 - 0.19 * sin(p.squash * Math.PI / 0.125);
    } else if (run.time === 0) {
      pose = '-idle';
      h = s * 58;
    } else if (p.vy < -30) {
      pose = '-fall';
      angle = p.vx * 0.00022;
    }
    for (const v of [p.x, p.x - WIDTH, p.x + WIDTH]) {
      if (v < -55 || v > WIDTH + 55) continue;
      const x = this.x(v);
      if (run.shield) {
        const r = (39 + 1.5 * sin(run.time * 5)) * s;
        const cy = y - s * 26;
        ctx.save();
        ctx.lineWidth = s * 3;
        ctx.strokeStyle = '#eaffff';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#10dafe';
        ellipse(ctx, x, cy, r, r, '#95f4ff50');
        ctx.stroke();
        ellipse(ctx, x - s * 20, cy - s * 26, s * 6, s * 3, '#fff');
        ctx.restore();
      }
      if (run.flight) sprite(ctx, this.glow, x, y - 33 * s, s * 111);
      courier(ctx, art[skin + pose], x, y, h, p.face, angle, stretch, pose === '-flight' ? 0 : 0.07);
      if (run.grace > 0) {
        for (let i = 0; i < 3; i++) {
          const a = i * 2.094 + run.time * 5;
          glint(ctx, x + cos(a) * 33 * s, y - 30 * s + sin(a) * 26 * s, s * 6);
        }
      }
    }
  }
}
