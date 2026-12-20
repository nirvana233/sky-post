import { WIDTH, clamp, wrap } from './course.js';
import { ellipse, glint, label } from './art.js';

const COLORS = ['#ffdd28', '#ff7650', '#fff8c0', '#5df5ff', '#ff95cc'];

export class Effects {
  constructor() {
    this.reset();
  }

  reset() {
    this.bits = [];
    this.messages = [];
    this.trail = [];
    this.shake = 0;
    this.flash = 0;
  }

  burst(x, y, count, kind, size = 1) {
    for (let i = 0; i < count; i++) {
      const speed = (50 + Math.random() * 150) * size;
      const angle = (i / count) * Math.PI * 2;
      const life = (0.35 + Math.random() * 0.35) * size;
      const vx = Math.cos(angle) * speed;
      let vy = 70 + Math.sin(angle) * speed;
      if (kind === 'dust') vy = Math.abs(vy) * 0.5;
      this.bits.push({
        kind, x, y, life, vx, vy, left: life,
        radius: (3 + Math.random() * 6) * size,
        spin: Math.random() * 12 - 6,
        color: COLORS[i % COLORS.length]
      });
    }
    if (this.bits.length > 150) this.bits.splice(0, this.bits.length - 150);
  }

  text(event, message, color = '#fff6be') {
    this.messages.push({ x: event.x, y: event.y + 24, message, color, time: 0 });
  }

  handle(event, reduced) {
    const { kind, x, y } = event;
    if (kind === 'land') {
      if (!reduced) this.burst(x, y, 9, 'dust', 0.75);
      if (event.tile.broken) this.burst(x, y, 11, 'rock', 0.9);
      if (event.perfect) {
        this.burst(x, y, 9, 'spark', 0.76);
        if (event.streak < 3) this.text(event, '精准 ×' + event.streak, '#fff35b');
      }
      if (event.spring) {
        this.shake = 0.12;
        this.burst(x, y, 13, 'spark');
      }
    }
    if (kind === 'collect') {
      const item = event.item.kind;
      this.burst(x, y, 7, 'spark', item === 'star' ? 0.54 : 0.87);
      if (item === 'shield') this.text(event, event.duplicate ? '气泡 +3' : '守护气泡', '#9effff');
      if (item === 'magnet') this.text(event, '星星磁铁', '#fff4a3');
    }
    if (kind === 'express') {
      this.burst(x, y, 17, 'spark', 1.35);
    }
    if (kind === 'bridge' && !reduced) {
      this.burst(x, y, 13, 'dust', 0.86);
      this.burst(x, y, 7, 'spark', 0.7);
    }
    if (kind === 'launch' || kind === 'delivery') {
      this.burst(x, y, 26, 'confetti', 1.27);
      if (kind === 'launch') {
        this.flash = 0.19;
        this.shake = 0.18;
      } else {
        this.text(event, event.reward === 10 ? '加急投递 +10' : '投递成功 +5', '#fff178');
      }
    }
    if (kind === 'shieldBreak' || kind === 'stomp') {
      this.shake = 0.19;
      this.burst(x, y, 20, 'spark', 1.2);
    }
    if (kind === 'stomp') this.text(event, '击退 +3');
    if (kind === 'rescue') this.text(event, '气泡救援', '#9affff');
    if (kind === 'end' && event.reason === 'time') {
      if (!reduced) this.burst(x, y, 34, 'confetti', 1.45);
      this.text(event, '时间到！', '#fff6a5');
    }
    if (kind === 'end' && event.reason === 'storm') {
      this.shake = 0.24;
      this.flash = 0.17;
      this.burst(x, y, 26, 'spark', 1.4);
    }
    if (reduced) this.flash = this.shake = 0;
  }

  update(dt, run, reduced) {
    this.flash = Math.max(0, this.flash - dt);
    this.shake = Math.max(0, this.shake - dt);
    const p = run.player;
    if (!reduced && ((run.flight && p.vy > 0) || p.vy > 790)) {
      this.trail.push({ x: p.x, y: p.y + 16, life: run.flight ? 0.51 : 0.25 });
      if (run.flight && Math.random() < dt * 38) this.burst(p.x, p.y, 1, 'spark', 0.72);
    }
    for (const point of this.trail) point.life -= dt;
    while (this.trail.length && this.trail[0].life <= 0) this.trail.shift();
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.left -= dt;
      if (b.left <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy -= (b.kind === 'dust' ? 95 : 430) * dt;
    }
    for (const m of this.messages) m.time += dt;
    while (this.messages.length && this.messages[0].time > 0.83) this.messages.shift();
  }

  drawTrail(ctx, l, run) {
    if (this.trail.length < 2) return;
    const { xScale, yScale } = l;
    const colors = run.flight?.express.caught
      ? ['#ff8821', '#ffcc28', '#fff166', '#fffce2', '#ffea78', '#ffce34']
      : ['#ff6570', '#ffac29', '#ffff78', '#5ff3cd', '#74c5ff', '#bf86ff'];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const end = this.trail[this.trail.length - 1];
    ctx.globalAlpha = 0.84 * clamp((end.life - 0.04) * 4.75, 0, 1);
    for (let stripe = 0; stripe < colors.length; stripe++) {
      ctx.strokeStyle = colors[stripe];
      ctx.lineWidth = yScale * 6;
      ctx.beginPath();
      let prev;
      for (const point of this.trail) {
        const offset = (stripe - 2.5) * 5 * yScale;
        const x = l.left + point.x * xScale + offset;
        const y = l.height - (point.y - run.bottom) * yScale;
        if (!prev || Math.abs(point.x - prev.x) > 150) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        prev = point;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  draw(ctx, l, run, art) {
    const { left, xScale, yScale, height, width } = l;
    for (const b of this.bits) {
      const progress = b.left / b.life;
      const x = left + wrap(b.x) * xScale;
      const y = height - (b.y - run.bottom) * yScale;
      const size = b.radius * yScale * (0.52 + 0.48 * progress);
      ctx.globalAlpha = Math.min(1, progress * 2);
      if (b.kind === 'dust') {
        ctx.globalAlpha *= 0.75 * progress;
        ellipse(ctx, x, y, size * 1.8, size, '#fff');
      } else if (b.kind === 'spark') {
        glint(ctx, x, y, size * 1.32, b.color);
        glint(ctx, x, y, size * 0.77);
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(b.left * b.spin);
        ctx.fillStyle = b.kind === 'rock' ? '#ad5737' : b.color;
        ctx.fillRect(-size / 2, -size / 3, size, size * 0.67);
        ctx.restore();
      }
    }
    for (const m of this.messages) {
      ctx.globalAlpha = Math.min(1, (0.83 - m.time) * 3.8);
      const side = m.x < WIDTH / 2 ? 1 : -1;
      const offset = side * (m.message.length > 6 ? 103 : 80);
      const x = clamp(left + m.x * xScale + offset * yScale, left + yScale * 80, width - left - yScale * 80);
      const y = height - (m.y + m.time * 86 - run.bottom) * yScale;
      const size = (20 + 4 * Math.sin(Math.min(Math.PI, m.time * 14))) * yScale;
      label(ctx, m.message, x, y, size, m.color);
    }
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 2.5;
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalAlpha = 1;
  }
}
