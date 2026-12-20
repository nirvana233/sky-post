import { readTrail } from './trial.js';

const SAVE_KEY = 'sky-post.v1';

export const OUTFITS = [
  { id: 'postman', name: '见习邮差', price: 0 },
  { id: 'aviator', name: '王牌飞行员', price: 50 },
  { id: 'sakura', name: '樱花来信', price: 140 },
  { id: 'mage', name: '月光魔法师', price: 300 },
  { id: 'captain', name: '天际领航员', price: 520 }
];

const DAILY_TASKS = [
  { field: 'stars', goal: 25, text: '收集 25 颗星星', reward: 15, icon: 'star' },
  { field: 'perfects', goal: 6, text: '精准落地 6 次', reward: 20, icon: 'bolt' },
  { field: 'height', goal: 300, text: '单局达到 300 米', reward: 30, icon: 'map' },
  { field: 'deliveries', goal: 3, text: '完成 3 次投递', reward: 25, icon: 'letter' },
  { field: 'springs', goal: 4, text: '踩中 4 个弹簧', reward: 20, icon: 'spring' },
  { field: 'height', goal: 180, text: '单局达到 180 米', reward: 20, icon: 'balloon' }
];
const METRICS = ['stars', 'deliveries', 'perfects', 'springs'];
const DEFAULT_OPTIONS = {
  music: true, sound: true, haptics: true, hold: false, tilt: false,
  reduced: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
};
const number = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;

function dayIndex() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
}

function normalize(data = {}) {
  const d = data || {};
  const prefs = { ...DEFAULT_OPTIONS };
  for (const key in prefs) {
    if (typeof d.prefs?.[key] === 'boolean') prefs[key] = d.prefs[key];
  }
  if (prefs.hold) prefs.tilt = false;
  const owned = OUTFITS.filter(item => !item.price ||
    (Array.isArray(d.owned) && d.owned.includes(item.id))).map(item => item.id);
  const daily = {
    day: number(d.daily?.day), height: number(d.daily?.height), claimed: [],
    trialBest: number(d.daily?.trialBest), trail: readTrail(d.daily?.trail)
  };
  if (Array.isArray(d.daily?.claimed)) daily.claimed = d.daily.claimed.filter(Number.isInteger);
  for (const key of METRICS) daily[key] = number(d.daily?.[key]);
  return {
    best: number(d.best), runs: number(d.runs), stars: number(d.stars),
    deliveries: number(d.deliveries), perfects: number(d.perfects),
    owned, active: owned.includes(d.active) ? d.active : OUTFITS[0].id, prefs, daily
  };
}

export class Profile {
  constructor(storage, today = dayIndex) {
    this.storage = storage;
    this.today = today;
    this.state = normalize();
    this.lastSave = null;
    this.refresh();
  }

  refresh() {
    let value;
    try {
      value = this.storage?.getItem(SAVE_KEY);
    } catch {
      // A restricted webview can deny access. Keep playing with in-memory data.
      this.storage = null;
    }
    if (value && value !== this.lastSave) {
      try {
        this.state = normalize(JSON.parse(value));
      } catch {
        // Keep the last good state. A later save can repair malformed JSON.
      }
      this.lastSave = value;
    }
    const today = this.today();
    if (this.state.daily.day !== today) {
      this.state.daily = { ...normalize().daily, day: today };
    }
  }

  save() {
    if (!this.storage) return;
    try {
      this.lastSave = JSON.stringify(this.state);
      this.storage.setItem(SAVE_KEY, this.lastSave);
    } catch {
      this.storage = null;
    }
  }

  // Credit only the delta from the last autosave, including on a tab switch.
  checkpoint(run) {
    this.refresh();
    if (this.run !== run) {
      this.run = run;
      this.credited = { stars: 0, deliveries: 0, perfects: 0, springs: 0 };
      this.state.runs++;
    }
    const profile = this.state;
    profile.best = Math.max(profile.best, run.height);
    profile.daily.height = Math.max(profile.daily.height, run.height);
    if (run.ended && run.trial?.day === profile.daily.day && run.height > profile.daily.trialBest) {
      profile.daily.trialBest = run.height;
      profile.daily.trail = run.trial.trail;
    }
    for (const key of METRICS) {
      const delta = run[key] - this.credited[key];
      if (key !== 'springs') profile[key] += delta;
      profile.daily[key] += delta;
      this.credited[key] = run[key];
    }
    this.save();
  }

  tasks() {
    const day = this.state.daily;
    const offset = day.day % DAILY_TASKS.length;
    return [0, 1, 2].map(i => {
      const index = (i + offset) % DAILY_TASKS.length;
      const task = DAILY_TASKS[index];
      return { ...task, index, progress: Math.min(task.goal, day[task.field]),
        claimed: day.claimed.includes(index) };
    });
  }

  claim(index) {
    this.refresh();
    const task = this.tasks().find(t => t.index === index);
    if (!task || task.claimed || task.progress < task.goal) return 0;
    this.state.daily.claimed.push(index);
    this.state.stars += task.reward;
    this.save();
    return task.reward;
  }

  wear(id) {
    this.refresh();
    const item = OUTFITS.find(o => o.id === id);
    if (!item) return false;
    if (!this.state.owned.includes(id)) {
      if (this.state.stars < item.price) return false;
      this.state.stars -= item.price;
      this.state.owned.push(id);
    }
    this.state.active = id;
    this.save();
    return true;
  }

  changeSettings(update) {
    this.refresh();
    Object.assign(this.state.prefs, update);
    this.save();
  }
}
