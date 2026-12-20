import { ROUTE_LENGTH, WORLDS, clamp, randomSource, region, smooth } from './course.js';
import { courier, ellipse, glint, sprite } from './art.js';

const TAU = Math.PI * 2;
const { cos, sin } = Math;
const fraction = n => n - Math.floor(n);

function palette(height) {
  const front = region(height + 18);
  const local = (height + 18) % ROUTE_LENGTH - WORLDS[front].from;
  const mix = height < 19 ? 1 : smooth(Math.min(1, local / 36));
  return { front, back: (front + WORLDS.length - 1) % WORLDS.length, mix };
}

export class Scenery {
  constructor(ctx, art, layout) {
    this.ctx = ctx;
    this.art = art;
    this.layout = layout;
    this.waveTime = -5;
    const random = randomSource(43);
    this.motes = Array.from({ length: 51 }, () =>
      ({ x: random(), y: random(), size: random(), phase: random() * TAU }));
  }

  draw(time, height, scroll, home, reduced) {
    const { ctx, layout: l } = this;
    const { width: w, height: h, narrow } = l;
    const t = reduced ? 0 : time;
    const { front, back, mix } = palette(height);
    if (mix < 1) this.sky(back);
    ctx.globalAlpha = mix;
    this.sky(front);
    ctx.globalAlpha = 1;
    const zone = mix < 0.5 ? back : front;
    const night = zone >= 2;
    const travel = reduced ? 0 : scroll;
    if (!night) {
      this.clouds(t, travel, home);
      this.birds(t, travel, narrow ? 0.18 : 0.26, 0.28);
      this.birds(t + 6, travel, narrow ? 0.83 : 0.73, 0.44);
    }
    if (mix < 1) this.landmarks(back, t, travel, home, 1 - mix);
    this.landmarks(front, t, travel, home, mix);
    if (!night) this.balloons(t, travel, home);
    if (home < 1) {
      ctx.globalAlpha = (1 - home) * (night ? 0.21 : 0.15);
      ctx.fillStyle = ['#95dbff', '#ffedcd', '#1b2161', '#124379'][zone];
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    this.air(t, travel, zone, home);
    if (home > 0) this.flowers(t, home);
  }

  sky(index) {
    const { ctx, layout: l } = this;
    const image = this.art[WORLDS[index].sky];
    const w = Math.max(l.width, l.height * 0.91);
    const offset = [0.5, 0.36, 0.13, 0.9][index];
    ctx.drawImage(image, (l.width - w) * offset, 0, w, l.height);
  }

  landmarks(index, t, scroll, home, mix) {
    const { ctx, layout: l, art } = this;
    const { width: w, height: h, narrow } = l;
    const size = narrow ? Math.min(h * 0.28, w * 0.48) : Math.min(h * 0.39, w * 0.285);
    const slide = (1 - home) * (narrow ? 0.08 : 0.025);
    const left = (narrow ? -0.032 : 0.114) - slide;
    const right = (narrow ? 1.051 : 0.901) + slide;
    const y1 = (fraction(0.505 + scroll / 4760) * 1.76 - 0.38) * h;
    const y2 = (fraction(0.535 + scroll / 5720) * 1.75 - 0.38) * h;
    const bob = sin(t * 0.57) * h * 0.006;
    ctx.globalAlpha = mix * (0.38 + home * 0.48);
    sprite(ctx, art[WORLDS[index].island], left * w + cos(t * 0.27) * 4, y1 + bob, size);
    ctx.globalAlpha = mix * (0.34 + home * 0.42);
    const rightIsland = [art.citadel, art.temple, art.lunar, art.ice][index];
    sprite(ctx, rightIsland, right * w, y2 - bob, size * (index ? 0.62 : 0.92), undefined, 0, index !== 0);
    ctx.globalAlpha = 1;
  }

  clouds(t, scroll, home) {
    const { ctx, layout: l, art } = this;
    const { width: w, height: h, narrow } = l;
    const size = Math.min(w * (narrow ? 0.71 : 0.46), h * 0.76);
    const layers = [
      [0.01, 0.26, 0.75, 0.80], [0.99, 0.36, 0.69, 0.78],
      [0.08, 0.716, 1, 0.98], [0.91, 0.735, 1.05, 1]
    ];
    for (let i = 0; i < layers.length; i++) {
      const [x, y, scale, opacity] = layers[i];
      const phase = t * (0.1 + i * 0.019) + i * 2;
      const center = x * w + sin(phase) * size * 0.08;
      const top = (fraction((y + 0.24) / 1.48 + scroll / (2750 + i * 400)) * 1.48 - 0.24) * h;
      ctx.globalAlpha = opacity * (0.64 + home * 0.36);
      sprite(ctx, art.cloud, center, top + cos(phase) * h * 0.008, size * scale, undefined, 0, i % 2 === 1);
    }
    ctx.globalAlpha = 1;
  }

  balloons(t, scroll, home) {
    const { ctx, layout: l, art } = this;
    const { width: w, height: h } = l;
    const size = Math.min(w * 0.125, h * 0.12);
    const narrow = w / h < 1.25;
    const right = narrow ? w * 0.891 : Math.max(w * 0.792, w * 0.5 + h * 0.487);
    const left = narrow ? w * 0.109 : Math.min(w * 0.195, w * 0.5 - h * 0.435);
    const y = (fraction((narrow ? 0.417 : 0.285) + scroll / 3500) * 1.31 - 0.16) * h;
    ctx.globalAlpha = 0.42 + home * 0.55;
    sprite(ctx, art.balloon, right + sin(t * 0.13) * size * 0.25,
      y + sin(t * 0.42) * size * 0.115, size, undefined, sin(t * 0.48) * 0.056);
    ctx.globalAlpha = 0.31 + home * 0.42;
    sprite(ctx, art.balloon, left + cos(t * 0.22) * size * 0.22,
      (fraction(0.278 + scroll / 4950) * 1.2 - 0.102) * h + cos(t * 0.51) * 5,
      size * 0.52, undefined, cos(t * 0.6) * 0.07);
    ctx.globalAlpha = 1;
  }

  birds(t, scroll, x, y) {
    const { ctx, layout: l } = this;
    const scale = l.unit * (l.narrow ? 0.62 : 1);
    ctx.save();
    ctx.translate((x + 0.06 * sin(t * 0.12)) * l.width,
      (fraction(y + scroll / 5300) + sin(t * 0.46) * 0.014) * l.height);
    ctx.scale(scale, scale);
    ctx.strokeStyle = 'rgba(14,83,140,.48)';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const lift = sin(t * 3.7 + i * 4) * 2.5 - 1.4;
      const bx = (i - 1.5) * 19;
      const by = Math.abs(i - 1) * 7 - i * 2;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by + lift);
      ctx.quadraticCurveTo(bx - 2, by - 2, bx, by + 1);
      ctx.quadraticCurveTo(bx + 2, by - 2, bx + 6, by + lift);
      ctx.stroke();
    }
    ctx.restore();
  }

  air(t, scroll, index, home) {
    const { ctx, layout: l } = this;
    const { width: w, height: h } = l;
    const n = l.narrow ? 27 : this.motes.length;
    for (let i = 0; i < n; i++) {
      const mote = this.motes[i];
      const speed = 0.018 + 0.019 * mote.size;
      const x = fraction(mote.x + t * speed * 0.26 + sin(t * 0.45 + i) * 0.024) * w;
      const y = fraction(mote.y + (index % 2 ? 1 : -1) * t * speed + scroll / (880 + mote.size * 860)) * h;
      const radius = (1 + mote.size * 3) * l.unit;
      ctx.globalAlpha = (0.5 + 0.38 * sin(t * 1.64 + mote.phase)) * (0.78 + home * 0.22);
      if (index === 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(mote.phase + t * 1.5);
        ellipse(ctx, 0, 0, radius * 1.4, radius * 0.65, '#fff1fb');
        ctx.restore();
      } else if (i % 4 === 0 || index === 2) {
        glint(ctx, x, y, radius * 1.7);
      } else {
        ellipse(ctx, x, y, radius * 0.55, radius * 0.55, '#fff');
      }
    }
    ctx.globalAlpha = 1;
  }

  flowers(t, home) {
    const { ctx, layout: l, art } = this;
    const { width: w, height: h, narrow } = l;
    const width = narrow ? Math.min(h * 0.33, w * 0.72) : Math.min(w * 0.38, h * 0.68);
    const dh = width * art.meadow.height / art.meadow.width;
    const sway = sin(t * 1.5) * 0.009;
    const bottom = h + dh * (1 - home);
    sprite(ctx, art.meadow, width * 0.41, bottom - dh * 0.44, width, dh, sway);
    sprite(ctx, art.meadow, w - width * 0.38, bottom - dh * 0.48, width * 1.03, dh * 1.12, -sway, true);
  }

  home(t, home, skin, reduced) {
    const { ctx, layout: l, art } = this;
    const { width: w, safeH: h, safeY, yScale, xScale } = l;
    const cx = w / 2;
    const motion = reduced ? 0 : t;
    const active = 1 - home;
    const islandWidth = Math.min(w * 0.825, h * 0.47);
    const ground = safeY + h * 0.619;
    const floor = ground * home + (l.height - 112 * yScale) * active;
    const iw = islandWidth * home + 195 * xScale * active;
    const ih = iw * art.nest.height / art.nest.width;
    const bob = sin(motion * 1.45) * h * 0.005 * home;
    // Reserve the upper corners for the wallet and settings on squarer screens.
    const wide = smooth(clamp((w / h - 0.92) / 0.36, 0, 1));
    const titleWidth = Math.min(w * 0.947, h * (0.591 + 0.137 * wide));
    const titleY = safeY + h * (0.217 - 0.027 * wide);
    const jump = Math.max(0, 1 - Math.abs(t - this.waveTime - 0.31) / 0.31);
    const hop = smooth(jump);
    const hero = Math.min(w * 0.46, h * 0.207);
    const foot = floor - home * (h * 0.039 + sin(motion * 2.54) * hero * 0.053 + hop * hero * 0.134);
    const rabbitH = hero * home + 60 * yScale * active;

    ctx.globalAlpha = home;
    this.trail(motion, cx, ground - hero * 0.6, islandWidth);
    ctx.globalAlpha = 1;
    sprite(ctx, art.nest, cx, floor + ih * 0.098 + bob, iw, ih);
    const shadow = (1 - hop * 0.25 - 0.08 * sin(motion * 2.54)) * rabbitH;
    ellipse(ctx, cx, floor + bob + ih * 0.002, shadow * 0.31, shadow * 0.047, '#36792461');
    const lean = home * (0.028 * sin(motion * 2.54 - 0.4) - 0.12 * hop);
    courier(ctx, art[skin], cx, foot, rabbitH, 1, lean, 1 + 0.014 * sin(motion * 2.54));
    ctx.globalAlpha = home;
    this.trinkets(motion, cx, ground - h * 0.131, islandWidth, home);
    sprite(ctx, art.logo, cx, titleY + bob * 0.72 - active * h * 0.35, titleWidth);
    ctx.globalAlpha = 1;
  }

  trail(t, x, y, size) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 360, size / 360);
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.setLineDash([6, 9]);
    ctx.lineDashOffset = t * 12;
    ctx.beginPath();
    ctx.moveTo(-128, -36);
    ctx.bezierCurveTo(-171, -16, -178, 41, -141, 31);
    ctx.bezierCurveTo(-112, 22, -135, -11, -160, 13);
    ctx.bezierCurveTo(-197, 47, -124, 85, -55, 34);
    ctx.stroke();
    ctx.restore();
  }

  trinkets(t, x, y, size, alpha) {
    const { ctx, art } = this;
    const bob = sin(t * 2);
    sprite(ctx, art.letter, x - size * 0.346, y - size * (0.114 - 0.021 * bob),
      size * 0.135, undefined, -0.15 + 0.10 * sin(t * 1.41));
    sprite(ctx, art.star, x + size * 0.304, y - size * (0.12 + 0.018 * bob),
      size * 0.116, undefined, 0.18 + 0.11 * cos(t * 1.67));
    const shines = [[-0.252, 0.083], [0.228, -0.209], [0.381, -0.045], [-0.264, -0.214], [0.149, 0.012]];
    for (let i = 0; i < shines.length; i++) {
      const [dx, dy] = shines[i];
      const r = (0.024 + 0.009 * sin(t * 3 + i * 4)) * size;
      ctx.globalAlpha = alpha * (0.72 + 0.27 * sin(t * 3 + i * 4));
      glint(ctx, x + dx * size, y + dy * size, r * 1.37, '#fff');
      glint(ctx, x + dx * size, y + dy * size, r, '#ffe033');
    }
    ctx.globalAlpha = alpha;
  }
}
