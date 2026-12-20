import { loadArt } from './art.js';
import { Soundtrack } from './audio.js';
import { WORLDS, smooth, clamp } from './course.js';
import { Steering } from './input.js';
import { OUTFITS, Profile } from './profile.js';
import { Renderer } from './renderer.js';
import { Run } from './run.js';
import { requestTilt } from './tilt.js';
import { UI } from './ui.js';

function storage() {
  try { return window.localStorage; }
  catch { return null; }
}

class SkyPost {
  constructor(art) {
    this.profile = new Profile(storage());
    this.audio = new Soundtrack();
    this.ui = new UI(art, this.profile, (key, value) => this.action(key, value));
    this.canvas = document.getElementById('sky');
    this.renderer = new Renderer(this.canvas, art);
    this.controls = new Steering(this.canvas, this.renderer.layout,
      () => this.mode === 'playing' || this.mode === 'intro' || this.mode === 'countdown', () => this.prefs);
    this.time = 0;
    this.lastFrame = 0;
    this.lastDraw = 0;
    this.frame = this.frame.bind(this);
    this.bind();
    this.home();
    requestAnimationFrame(this.frame);
  }

  get prefs() { return this.profile.state.prefs; }

  bind() {
    const unlock = () => this.audio.unlock(this.prefs);
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      unlock();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.ui.panel) this.action('close');
        else this.pause();
        e.preventDefault();
      }
      if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button, a')) {
        e.preventDefault();
        if (this.ui.panel === 'pause') this.resume();
        else if (this.ui.panel === 'results') this.start(!!this.run.trial);
        else if (!this.ui.panel && this.mode === 'home') this.start();
        else if (!this.ui.panel) this.pause();
      }
    });
    this.canvas.addEventListener('pointerdown', () => {
      if (this.mode === 'home' && !this.ui.panel) {
        this.renderer.scene.waveTime = this.time;
        this.audio.play('jump');
      }
    });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('resize', () => {
      const wasWide = this.renderer.layout.width > this.renderer.layout.height;
      this.renderer.resize();
      const nowWide = this.renderer.layout.width > this.renderer.layout.height;
      if (wasWide !== nowWide) this.pause();
      this.draw();
    });
    window.addEventListener('blur', () => this.pause());
    window.addEventListener('pagehide', () => this.background());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.background();
      else {
        this.lastFrame = 0;
        this.profile.refresh();
        this.ui.refreshHome();
        if (this.ui.panel) this.renderPanel();
        this.audio.settings(this.prefs, this.mode === 'paused');
      }
    });
    document.addEventListener('fullscreenchange', () => {
      if (this.ui.panel === 'settings') this.renderPanel();
    });
  }

  background() {
    this.pause();
    this.audio.suspend();
  }

  home() {
    this.mode = 'home';
    this.run = null;
    this.stack = [];
    this.intro = 0;
    this.controls.reset();
    this.renderer.effects.reset();
    this.profile.refresh();
    this.ui.showHome();
    this.audio.settings(this.prefs);
    this.draw();
  }

  start(timed = false) {
    this.stack = [];
    this.controls.reset();
    this.profile.refresh();
    this.best = this.profile.state.best;
    this.run = timed ? Run.timed(this.profile.state.daily) : new Run(Math.floor(Math.random() * 4294967296));
    this.reason = null;
    this.lastSave = 0;
    this.previousHeight = 0;
    this.mode = 'intro';
    this.timer = this.prefs.reduced ? 0 : 0.38;
    this.intro = 1;
    this.fromHome = !this.ui.panel && !this.prefs.reduced;
    if (this.fromHome) this.intro = 0;
    this.renderer.effects.reset();
    this.ui.start(this.run);
    if (timed) this.countdown();
    this.startTilt();
    this.audio.settings(this.prefs);
    this.audio.play('start');
  }

  pause() {
    if (!['playing', 'intro', 'countdown'].includes(this.mode)) return;
    this.mode = 'paused';
    this.intro = 1;
    this.ui.count(0);
    this.controls.reset();
    this.profile.checkpoint(this.run);
    this.audio.settings(this.prefs, true);
    this.panel('pause');
  }

  resume() {
    if (this.mode !== 'paused') return;
    this.stack = [];
    this.ui.hidePanel();
    this.audio.unlock(this.prefs);
    this.audio.settings(this.prefs);
    this.ui.setInstruction();
    this.countdown();
    this.startTilt();
  }

  countdown() {
    this.intro = 1;
    this.mode = 'countdown';
    this.timer = 1.5;
    this.ui.count(3);
  }

  startTilt() {
    if (!this.prefs.tilt) return;
    this.controls.enableTilt(() => {
      this.profile.changeSettings({ tilt: false });
      this.ui.setInstruction();
      this.ui.announce(this.run, '重力感应不可用，已切换到滑动', 'guide', 2.2);
    });
  }

  async selectMode(mode) {
    this.tiltRequest = null;
    if (mode === 'tilt') {
      const probe = requestTilt();
      this.tiltRequest = probe;
      this.renderPanel();
      const found = await probe;
      if (this.tiltRequest !== probe) return;
      this.tiltRequest = null;
      if (!found) {
        this.renderPanel();
        this.ui.toast('未检测到重力感应，请检查权限');
        return;
      }
    }
    this.profile.changeSettings({ hold: mode === 'hold', tilt: mode === 'tilt' });
    this.ui.refreshHome();
    this.renderPanel();
  }

  panel(name) {
    this.tiltRequest = null;
    if (name === 'outfits') this.selected = OUTFITS.find(o => o.id === this.profile.state.active);
    this.stack.push(name);
    this.renderPanel();
  }

  renderPanel() {
    const name = this.stack[this.stack.length - 1];
    this.profile.refresh();
    this.ui.showPanel(name, {
      run: this.run, best: this.best, reason: this.reason,
      selected: this.selected, index: this.postcard, checkingTilt: !!this.tiltRequest
    });
  }

  close() {
    this.tiltRequest = null;
    if (this.ui.panel === 'pause') return this.resume();
    if (this.ui.panel === 'results') return this.home();
    this.stack.pop();
    if (this.stack.length) this.renderPanel();
    else {
      this.ui.hidePanel();
      this.ui.refreshHome();
    }
  }

  action(key, value) {
    this.audio.unlock(this.prefs);
    if (!['start', 'retry', 'trial'].includes(key)) this.audio.play('tap');
    switch (key) {
      case 'home': this.home(); break;
      case 'start': this.start(); break;
      case 'trial': this.start(true); break;
      case 'retry': this.start(!!this.run.trial); break;
      case 'pause': this.pause(); break;
      case 'resume': this.resume(); break;
      case 'close': this.close(); break;
      case 'outfits':
      case 'tasks':
      case 'stamps':
      case 'souvenir':
      case 'settings':
      case 'guide': this.panel(key); break;
      case 'postcard':
        this.postcard = Number(value);
        this.panel('postcard');
        break;
      case 'preview':
        this.selected = OUTFITS.find(o => o.id === value);
        this.renderPanel();
        break;
      case 'wear':
        if (this.profile.wear(this.selected.id)) {
          this.audio.play('claim');
          this.ui.toast('已穿戴 · ' + this.selected.name);
          this.close();
        } else this.renderPanel();
        break;
      case 'claim': {
        const reward = this.profile.claim(Number(value));
        if (reward) {
          this.audio.play('claim');
          this.ui.toast('星星 +' + reward);
        }
        this.ui.refreshHome();
        this.renderPanel();
        break;
      }
      case 'mode': this.selectMode(value); break;
      case 'option':
        this.profile.changeSettings({ [value]: !this.prefs[value] });
        this.audio.settings(this.prefs, this.mode === 'paused');
        if (value === 'haptics') this.vibrate(18);
        this.ui.refreshHome();
        this.renderPanel();
        break;
      case 'fullscreen':
        this.fullscreen();
        break;
    }
  }

  async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      this.ui.toast('当前浏览器限制了全屏显示');
    }
  }

  vibrate(ms) {
    if (!this.prefs.haptics || !navigator.vibrate || document.hidden) return;
    if (!navigator.userActivation || navigator.userActivation.hasBeenActive) navigator.vibrate(ms);
  }

  handle(event) {
    const { run, ui, audio } = this;
    this.renderer.effects.handle(event, this.prefs.reduced);
    switch (event.kind) {
      case 'land':
        audio.play(event.spring ? 'spring' : 'jump');
        if (event.tile.broken) audio.play('rock');
        if (event.perfect) audio.play('perfect', event.streak);
        if (event.spring) this.vibrate(15);
        break;
      case 'collect':
        audio.play(event.item.kind);
        if (event.item.kind === 'letter' && !run.deliveries && run.letters === 1 && this.best < 120) {
          ui.announce(run, '集齐 3 封信，自动冲刺', 'letter', 1.9);
        }
        break;
      case 'launch':
        this.controls.releaseTarget();
        audio.play('launch');
        this.vibrate(24);
        ui.announce(run, event.reason === 'perfect' ? '三连精准 · 接金信翻倍' : '满载冲刺 · 接金信翻倍', 'express', 1.2);
        break;
      case 'express':
        audio.play('express');
        this.vibrate(14);
        ui.announce(run, '收到金信 · 奖励翻倍', 'express', 0.93);
        break;
      case 'delivery':
        this.controls.releaseTarget();
        audio.play('delivery');
        break;
      case 'stomp':
      case 'shieldBreak':
        this.vibrate(20);
        audio.play(event.kind);
        break;
      case 'world':
        if (!run.flight) ui.announce(run, WORLDS[event.index].name, 'stamp' + event.index, 2);
        audio.play('world');
        break;
      case 'end':
        this.mode = 'ending';
        this.timer = 0.49;
        this.reason = event.reason;
        this.profile.checkpoint(run);
        this.controls.reset();
        this.vibrate(40);
        audio.play(event.reason === 'time' ? 'finish' : 'end');
        break;
    }
  }

  play(dt) {
    const { run } = this;
    const remaining = run.trial?.seconds;
    run.advance(dt, this.controls);
    if (run.trial && remaining <= 6 && remaining !== run.trial.seconds && !run.ended) {
      this.audio.play('tick');
    }
    for (const event of run.events) this.handle(event);
    run.events.length = 0;
    if (!run.flight && this.previousHeight !== run.height) {
      for (const [i, world] of WORLDS.entries()) {
        if (this.previousHeight < world.stamp && run.height >= world.stamp && this.best < world.stamp) {
          this.ui.announce(run, world.name + ' · 收到来信', 'stamp' + i, 2);
        }
      }
      this.previousHeight = run.height;
    }
    this.renderer.effects.update(dt, run, this.prefs.reduced);
    this.ui.update(run, !this.controls.used && run.height < 45 && run.time > 0.22);
    if (run.time - this.lastSave > 2.5) {
      this.lastSave = run.time;
      this.profile.checkpoint(run);
    }
  }

  update(dt) {
    if (this.mode === 'playing') return this.play(dt);
    if (this.mode === 'intro') {
      this.timer -= dt;
      if (this.fromHome) this.intro = smooth(clamp(1 - this.timer / 0.38, 0, 1));
      if (this.timer <= 0) this.mode = 'playing';
    } else if (this.mode === 'countdown') {
      this.timer -= dt;
      this.ui.count(Math.max(0, Math.ceil(this.timer * 2)));
      if (this.timer <= 0) this.mode = 'playing';
    } else if (this.mode === 'ending') {
      this.timer -= dt;
      this.renderer.effects.update(dt, this.run, this.prefs.reduced);
      if (this.timer <= 0) {
        this.mode = 'results';
        if (this.run.height > (this.run.trial?.best ?? this.best)) this.audio.play('best');
        this.panel('results');
      }
    }
  }

  draw() {
    this.renderer.draw(this.time, this.run, this.intro, this.profile.state.active,
      this.best, this.prefs.reduced, this.controls.target);
  }

  frame(timestamp) {
    const dt = this.lastFrame ? clamp((timestamp - this.lastFrame) / 1000, 0, 0.1) : 0;
    this.lastFrame = timestamp;
    if (!document.hidden) {
      this.time += dt;
      this.update(dt);
      this.audio.tick(this.run?.zone || 0);
      const quiet = this.mode === 'home' || this.ui.panel;
      if (!quiet || timestamp - this.lastDraw >= (this.ui.panel ? 80 : 30)) {
        this.draw();
        this.lastDraw = timestamp;
      }
    }
    requestAnimationFrame(this.frame);
  }
}

loadArt().then(art => new SkyPost(art)).catch(error => {
  console.error(error);
  document.querySelector('#loading b').textContent = '加载未完成，请刷新重试';
});
