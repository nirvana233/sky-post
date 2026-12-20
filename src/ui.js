import { OUTFITS } from './profile.js';
import { WORLDS } from './course.js';
import { souvenir } from './souvenir.js';
import { supportsTilt } from './tilt.js';
import { TRIAL_SECONDS } from './trial.js';

const $ = id => document.getElementById(id);
const icon = (name, alt = '') => `<img data-image="${name}" alt="${alt}">`;
const touch = () => navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
function fmt(n) {
  if (n < 10000) return String(n);
  if (n >= 100000000) return Math.floor(n / 100000000) + '亿';
  if (n >= 100000) return Math.floor(n / 10000) + '万';
  return (Math.floor(n / 1000) / 10) + '万';
}
const balance = n => `<div class="balance">${icon('star')}${n}</div>`;
const meter = (n, total) => `<span class="meter"><i style="width:${Math.min(n / total, 1) * 100}%"></i></span>`;
const button = (action, label, classes = 'full') =>
  `<button data-action="${action}" class="candy ${classes}">${label}</button>`;
const ready = profile => profile.tasks().some(task => !task.claimed && task.progress === task.goal);
const POSTCARDS = [
  '风车转过第三圈，你的信就到了。奶奶把信贴在了面包店的窗上，等你再来，记得尝尝刚出炉的云朵面包。',
  '花期很短，还好你来得正是时候。桥边最早开的那朵樱花，我已经夹在回信里了。',
  '今晚，望远镜里有一颗星忽然亮了起来。等我抬头才发现，原来是你的纸飞机。',
  '灯塔的光能照到很远的地方。要是你在极光下迷路了，就沿着我点的灯，一路回家吧。'
];

function setText(element, value) {
  if (element.textContent !== String(value)) element.textContent = value;
}

function stats(rows) {
  return '<div class="stats">' + rows.map(([img, value, label]) =>
    `<div><b>${icon(img)}${value}</b><small>${label}</small></div>`
  ).join('') + '</div>';
}

function controlHint(prefs) {
  if (prefs.tilt) return '左右倾斜手机移动';
  if (prefs.hold) return '按住屏幕两侧移动';
  return '左右滑动控制方向';
}

function settings(profile, checkingTilt) {
  const prefs = profile.state.prefs;
  const modes = [['follow', '滑动跟随'], ['hold', '按住两侧']];
  if (touch() && supportsTilt()) modes.push(['tilt', checkingTilt ? '检测中…' : '重力感应']);
  const active = prefs.hold ? 'hold' : prefs.tilt ? 'tilt' : 'follow';
  const options = [['music', '背景音乐'], ['sound', '游戏音效']];
  if ('vibrate' in navigator) options.push(['haptics', '触感反馈']);
  options.push(['reduced', '减少动态效果']);
  return {
    title: '游戏设置',
    html: options.map(([key, label]) =>
      `<button class="list-row switch" role="switch" aria-checked="${prefs[key]}"
        data-action="option" data-value="${key}">${label}<span></span></button>`
    ).join('') +
    `<div class="list-row control-mode"><b>操作方式</b>
      <div class="pair">${modes.map(([id, label]) =>
        `<button class="mode" aria-pressed="${active === id}" data-action="mode" data-value="${id}"
          ${checkingTilt && id === 'tilt' ? 'disabled' : ''}>${label}</button>`
      ).join('')}</div>
    </div>
    <div class="pair">
      <button class="subtle" data-action="guide">玩法说明</button>
      ${document.fullscreenEnabled ? `<button class="subtle" data-action="fullscreen">${document.fullscreenElement ? '退出全屏' : '进入全屏'}</button>` : ''}
    </div>
    <p class="muted">${profile.storage ? '进度自动保存在当前浏览器' : '当前浏览器仅支持临时存档'}</p>
    ${button('close', '完成')}`
  };
}

function guide(prefs) {
  let direction = '点按或左右滑动，让邮差跟随手指。';
  if (prefs.hold) direction = '按住屏幕左侧或右侧移动，松开停下。';
  if (prefs.tilt) direction = '左右倾斜手机，按住屏幕可滑动接管。';
  const rows = [
    ['postman', '自动弹跳', direction + '从屏幕一边飞出，会从另一边出现。'],
    ['letter', '收信与投递', '集齐 3 封信，或连续 3 次踩中新平台的中心，就能乘纸飞机冲刺。'],
    ['express', '加急投递', '冲刺时左右移动，接住金信，奖励从 5 颗星翻到 10 颗。最后自动飞向邮筒。'],
    ['spring', '看准落点', '弹簧上升时不怕雷云。蓝台会移动，石台一踩就碎，落回下层会浮起接力云。'],
    ['storm', '小心雷云', '从上方踩散雷云能加速。碰到侧面会结束本次飞行。'],
    ['shield', '空中补给', '气泡可抵挡一次雷云或坠落。磁铁会在 8 秒内吸引附近的星星。'],
    ['album', '沿途留念', '用星星解锁装扮。达到新高度可收到明信片，点击首页奖杯查看。'],
    ['guide', '键盘操作', '按方向键或 A / D 左右移动，按空格键暂停或继续飞行。']
  ];
  return {
    title: '新手指南',
    html: rows.map(([img, title, desc]) =>
      `<div class="list-row help-row">${icon(img)}<div><b>${title}</b><p>${desc}</p></div></div>`
    ).join('') + button('close', '知道了')
  };
}

function closet(state, selected) {
  const owned = state.owned.includes(selected.id);
  let action;
  if (selected.id === state.active) {
    action = button('close', '已穿戴', 'blue full');
  } else if (!owned && state.stars < selected.price) {
    action = `<button class="candy full" disabled>还差 ${selected.price - state.stars} 颗星星</button>`;
  } else {
    action = button('wear', owned ? '穿戴' : `${icon('star')}${selected.price} 解锁并穿戴`);
  }
  const pieces = OUTFITS.map(item =>
    `<button class="${item.id === selected.id ? 'active' : ''}" aria-label="${item.name}"
      data-action="preview" data-value="${item.id}">${icon(item.id)}
      ${state.owned.includes(item.id) ? '' : '<i class="lock"></i>'}</button>`
  ).join('');
  return {
    title: '邮差衣橱',
    html: `<div class="preview">${icon(selected.id)}${balance(state.stars)}</div>
      <div class="outfit-name">${selected.name}</div>
      <div class="closet">${pieces}</div>${action}`
  };
}

function missions(profile) {
  const { trialBest } = profile.state.daily;
  const trialHint = trialBest
    ? `追赶今日最佳 · ${trialBest} m`
    : '每天一条航线，挑战新高度';
  const rows = profile.tasks().map(task => {
    const canClaim = task.progress >= task.goal && !task.claimed;
    const reward = task.claimed ? '已领取' : (canClaim ? '领取' : `${icon('star')}${task.reward}`);
    return `<div class="list-row task-row">${icon(task.icon)}
      <div><b>${task.text}</b>${meter(task.progress, task.goal)}
        <small>${task.progress} / ${task.goal}${canClaim ? `　奖励 ${task.reward} 颗星` : ''}</small></div>
      <button class="reward ${task.claimed ? 'claimed' : ''}" data-action="claim"
        data-value="${task.index}" ${canClaim ? '' : 'disabled'}>${reward}</button></div>`;
  });
  return {
    title: '每日任务',
    html: `<div class="mission-heading">
        ${balance(profile.state.stars)}<span class="muted">每天零点刷新</span>
      </div>
      <button class="trial-entry" data-action="trial">
        ${icon('paper')}
        <span>${TRIAL_SECONDS} 秒限时专递<small>${trialHint}</small></span>
        <b>挑战</b>
      </button>
      ${rows.join('')}${button('close', '完成', 'full below')}`
  };
}

function album(state) {
  const stamps = WORLDS.map((world, i) => {
    const unlocked = state.best >= world.stamp;
    return `<button class="stamp" data-action="postcard" data-value="${i}" ${unlocked ? '' : 'disabled'}>
      ${icon('stamp' + i)}<span>${world.name}</span><small>${unlocked ? '查看来信' : `${world.stamp} m 解锁`}</small></button>`;
  });
  return {
    title: '飞行邮票册',
    html: stats([['cup', state.best + ' m', '最高纪录'], ['paper', state.runs, '飞行次数'], ['mailbox', state.deliveries, '总投递']]) +
      `<div class="collection">${stamps.join('')}</div>${button('close', '返回', 'blue below full')}`
  };
}

function results(profile, run, best, reason) {
  const current = WORLDS.find(world => world.stamp > profile.state.best);
  const arrived = WORLDS.filter(world => best < world.stamp && run.height >= world.stamp).pop();
  let reward = '';
  if (arrived) {
    reward = `<button class="reward-banner" data-action="stamps">
      ${icon('stamp' + WORLDS.indexOf(arrived))}<div>收到来自${arrived.name}的信<small>点击查看新邮票</small></div></button>`;
  } else if (current) {
    reward = `<div class="reward-banner">${icon('stamp' + WORLDS.indexOf(current))}
      <div>${current.name} · ${current.stamp} m${meter(run.height, current.stamp)}<small>再上升 ${current.stamp - run.height} m 解锁邮票</small></div></div>`;
  }
  let title = run.height > best ? '新纪录！' : '本次航程';
  let subtitle = `最高纪录 ${Math.max(best, run.height)} m`;
  if (run.trial) {
    title = run.height > run.trial.best ? '限时新纪录！' : '限时专递';
    const sameDay = profile.state.daily.day === run.trial.day;
    const record = sameDay ? profile.state.daily.trialBest : Math.max(run.trial.best, run.height);
    const status = reason === 'time' ? '时间到' : `飞行 ${Math.floor(run.time)} 秒`;
    subtitle = `${status} · ${sameDay ? '今日' : '当日'}最佳 ${record} m`;
  }
  return {
    title,
    html: `<div class="stack">
      <div class="distance">${icon('cup')}<b>${run.height}<small>m</small></b></div>
      <p class="muted">${subtitle}</p>
      <div class="summary">${stats([['star', '+' + run.stars, '星星'], ['letter', run.deliveries, '投递'], ['bolt', run.perfects, '精准落地']])}</div>
      ${reward}
      ${reason === 'storm' ? '<p class="muted">下次试试从上方踩散雷云</p>' : ''}
      <div class="pair results-actions">
        <button class="round" data-action="home" aria-label="回到首页"><span class="home-icon"></span></button>
        ${button('retry', '再来一次', '')}
        <button class="round" data-action="tasks" aria-label="每日任务">${icon('quests')}${ready(profile) ? '<i class="dot"></i>' : ''}</button>
      </div>
      <button class="subtle souvenir-link" data-action="souvenir">${icon('paper')}生成航程明信片</button>
    </div>`
  };
}

function content(name, profile, options) {
  switch (name) {
    case 'guide': return guide(profile.state.prefs);
    case 'settings': return settings(profile, options.checkingTilt);
    case 'tasks': return missions(profile);
    case 'outfits': return closet(profile.state, options.selected);
    case 'stamps': return album(profile.state);
    case 'souvenir': return {
      title: '航程明信片',
      html: `<img class="souvenir" alt="云上邮差 · 本次飞行 ${options.run.height} 米">
        ${touch() ? '<p class="muted">也可以长按图片保存</p>' : ''}
        <a class="candy full" download="云上邮差-${options.run.height}m.jpg">下载明信片</a>`
    };
    case 'postcard': return {
      title: WORLDS[options.index].name,
      html: `${icon('stamp' + options.index).replace('<img ', '<img class="stamp-picture" ')}
        <div class="message"><p>亲爱的邮差，<br>${POSTCARDS[options.index]}</p></div>
        ${button('close', '收好来信', 'full below')}`
    };
    case 'pause': return {
      title: '飞行暂停',
      html: `<div class="stack">
        <div class="distance">${icon('balloon')}<b>${options.run.height}<small>m</small></b></div>
        <p class="muted">${WORLDS[options.run.zone].name}${options.run.trial ? ' · 剩余 ' + options.run.trial.seconds + ' 秒' : ''}</p>
        ${button('resume', '继续飞行')}
        ${button('retry', '重新开始', 'blue full')}
        <div class="pair">
          <button class="subtle" data-action="settings">游戏设置</button>
          <button class="subtle" data-action="home">回到首页</button>
        </div></div>`
    };
    case 'results': return results(profile, options.run, options.best, options.reason);
  }
}

export class UI {
  constructor(art, profile, action) {
    this.art = art;
    this.profile = profile;
    this.panel = null;
    this.height = $('height');
    this.score = $('score');
    this.combo = $('combo');
    this.comboCount = this.combo.querySelector('b');
    this.clock = $('trial-time');
    this.seconds = this.clock.querySelector('b');
    this.letters = document.querySelectorAll('.postbag img');
    this.magnet = $('magnet');
    this.magnetSeconds = this.magnet.querySelector('b');
    this.bubble = $('bubble');
    this.notice = $('notice');
    this.instruction = $('instruction');
    this.populateImages(document);
    document.body.addEventListener('click', event => {
      const target = event.target.closest('button[data-action]');
      if (target && !target.disabled) {
        target.blur();
        action(target.dataset.action, target.dataset.value);
      } else if (event.target === $('overlay') && this.panel !== 'results') {
        action('close');
      }
    });
    $('loading').hidden = true;
    this.refreshHome();
  }

  populateImages(parent) {
    for (const img of parent.querySelectorAll('[data-image]')) {
      img.src = this.art[img.dataset.image].src;
    }
  }

  refreshHome() {
    const state = this.profile.state;
    $('wallet').textContent = fmt(state.stars);
    $('best').textContent = fmt(state.best);
    $('dot').hidden = !ready(this.profile);
    $('controls').innerHTML = touch()
      ? `<i class="hint-arrow"></i>${controlHint(state.prefs)}`
      : '<kbd>←</kbd><kbd>→</kbd> 或 <kbd>A</kbd><kbd>D</kbd> 左右移动';
    document.body.classList.toggle('reduced', state.prefs.reduced);
  }

  showHome() {
    this.hidePanel();
    $('home').hidden = false;
    $('hud').hidden = true;
    this.refreshHome();
  }

  start(run) {
    this.hidePanel();
    this.hideToast();
    $('home').hidden = true;
    $('hud').hidden = false;
    this.notice.hidden = this.instruction.hidden = $('countdown').hidden = true;
    this.clock.hidden = !run.trial;
    this.timeLeft = null;
    this.noticeEnd = 0;
    this.setInstruction();
    this.update(run, false);
  }

  setInstruction() {
    if (touch()) {
      const prefs = this.profile.state.prefs;
      const hint = prefs.hold || prefs.tilt ? controlHint(prefs) : '点按或滑动，对准平台中心';
      this.instruction.innerHTML = '<i class="hint-arrow"></i>' + hint;
    } else {
      this.instruction.innerHTML = '<kbd>←</kbd><kbd>→</kbd> 左右移动，自动弹跳';
    }
  }

  update(run, hint) {
    setText(this.height, run.height);
    this.height.parentElement.classList.toggle('long-score', run.height >= 10000);
    setText(this.score, fmt(run.stars));
    if (run.trial && this.timeLeft !== run.trial.seconds) {
      this.timeLeft = run.trial.seconds;
      setText(this.seconds, this.timeLeft);
      this.clock.style.setProperty('--remaining', (this.timeLeft / TRIAL_SECONDS) + 'turn');
      this.clock.classList.toggle('urgent', this.timeLeft <= 5);
    }
    this.combo.hidden = !run.streak;
    if (run.streak) setText(this.comboCount, run.streak);
    this.instruction.hidden = !hint;
    if (run.time > this.noticeEnd || run.ended) this.notice.hidden = true;
    this.bubble.hidden = !run.shield;
    this.magnet.hidden = run.magnet <= 0;
    if (run.magnet > 0) setText(this.magnetSeconds, Math.ceil(run.magnet));
    for (let i = 0; i < 3; i++) {
      this.letters[i].classList.toggle('filled', i < run.letters || !!run.flight);
    }
  }

  announce(run, text, img, life = 1.55) {
    this.notice.innerHTML = icon(img) + text;
    this.populateImages(this.notice);
    this.notice.classList.toggle('flight-hint', img === 'express');
    this.notice.hidden = false;
    this.noticeEnd = run.time + life;
  }

  count(n) {
    $('countdown').hidden = !n;
    setText($('countdown'), n);
  }

  showPanel(name, options) {
    if (!this.panel) this.hideToast();
    this.panel = name;
    const { title, html } = content(name, this.profile, options);
    $('panel-title').textContent = title;
    const body = $('panel-content');
    const panel = body.closest('.panel');
    const changed = panel.dataset.name !== name;
    const scroll = changed ? 0 : body.scrollTop;
    panel.dataset.name = name;
    body.innerHTML = html;
    this.populateImages(body);
    const preview = body.querySelector('.preview');
    if (preview) preview.style.setProperty('--sky', 'url("' + this.art.sky.src + '")');
    if (name === 'souvenir') {
      const image = souvenir(this.art, options.run, this.profile.state.active);
      body.querySelector('.souvenir').src = image;
      body.querySelector('a').href = image;
    }
    $('overlay').hidden = false;
    $('home').inert = $('hud').inert = true;
    body.scrollTop = scroll;
    panel.focus({ preventScroll: true });
  }

  hidePanel() {
    this.panel = null;
    $('overlay').hidden = true;
    $('home').inert = $('hud').inert = false;
  }

  toast(text) {
    const toast = $('toast');
    toast.textContent = text;
    toast.hidden = false;
    $('controls').hidden = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.hideToast(), 1650);
  }

  hideToast() {
    clearTimeout(this.timer);
    $('toast').hidden = true;
    $('controls').hidden = false;
  }
}
