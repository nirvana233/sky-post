import { courier, glint, label, sprite } from './art.js';
import { WORLDS } from './course.js';
import { TRIAL_SECONDS } from './trial.js';

function airmailBorder(ctx, width, height) {
  ctx.fillStyle = '#fff9eb';
  ctx.fillRect(0, 0, width, height);
  ctx.lineWidth = 34;
  for (let x = -height; x < width; x += 58) {
    ctx.strokeStyle = (x + height) % 116 ? '#fb5547' : '#278bf0';
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + height, 0);
    ctx.stroke();
  }
  ctx.fillStyle = '#fffae9';
  ctx.fillRect(20, 20, width - 40, height - 40);
}

function flightScene(ctx, art, world, skin) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(36, 36, 828, 863);
  ctx.clip();
  const sky = art[world.sky];
  const width = 863 * sky.width / sky.height;
  sprite(ctx, sky, 450, 467.5, Math.max(828, width), 863);
  ctx.globalAlpha = 0.82;
  sprite(ctx, art[world.island], 99, 557, 392);
  sprite(ctx, art.balloon, 767, 355, 107, undefined, 0.09);
  sprite(ctx, art.cloud, 137, 818, 650);
  sprite(ctx, art.cloud, 727, 786, 720, undefined, 0, true);
  ctx.globalAlpha = 1;
  const colors = ['#ff6570', '#ffa729', '#fff473', '#5ff3cd', '#72c0ff', '#b28aff'];
  ctx.lineWidth = 16;
  for (let i = 0; i < colors.length; i++) {
    const offset = i * 14;
    ctx.strokeStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(0, 675 + offset);
    ctx.bezierCurveTo(125, 665 + offset, 215, 821 + offset, 465, 568 + offset);
    ctx.stroke();
  }
  sprite(ctx, art.logo, 450, 186, 599);
  courier(ctx, art[skin + '-flight'], 449, 685, 346, 1, 0.04, 1, 0);
  sprite(ctx, art.express, 692, 573, 136, undefined, -0.24);
  for (const [x, y, size] of [[239, 391, 24], [643, 440, 20], [711, 680, 25], [256, 608, 18]]) {
    glint(ctx, x, y, size * 1.5);
    glint(ctx, x, y, size, '#ffcf29');
  }
  ctx.restore();
}

// Draw a fixed-size keepsake independently of the current viewport and DPR.
export function souvenir(art, run, skin) {
  const card = document.createElement('canvas');
  card.width = 900;
  card.height = 1200;
  const ctx = card.getContext('2d', { alpha: false });
  ctx.imageSmoothingQuality = 'high';
  const world = WORLDS[run.zone];
  airmailBorder(ctx, card.width, card.height);
  flightScene(ctx, art, world, skin);
  if (run.trial) {
    label(ctx, run.height + ' m', 450, 754, 121, '#fff9cb');
    label(ctx, TRIAL_SECONDS + ' 秒限时专递', 450, 854, 44, '#fff');
  } else {
    label(ctx, run.height + ' m', 450, 790, run.height >= 100000 ? 106 : 136, '#fff9cb');
  }

  sprite(ctx, art['stamp' + run.zone], 198, 1038, 259, undefined, -0.063);
  ctx.textBaseline = 'middle';
  ctx.font = '900 48px Postal, sans-serif';
  ctx.fillStyle = '#14386c';
  ctx.fillText(world.name, 361, 968);
  ctx.font = '900 31px Nunito, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#56708c';
  const day = new Date();
  const pad = n => String(n).padStart(2, '0');
  ctx.fillText([day.getFullYear(), pad(day.getMonth() + 1), pad(day.getDate())].join('.'), 826, 972);
  ctx.strokeStyle = '#cdbd94';
  ctx.setLineDash([10, 9]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(361, 1019);
  ctx.lineTo(826, 1019);
  ctx.stroke();
  ctx.textAlign = 'center';
  const stats = [
    ['star', run.stars, '星星'], ['letter', run.deliveries, '投递'], ['bolt', run.perfects, '精准落地']
  ];
  stats.forEach(([img, value, title], i) => {
    const x = 425 + i * 168;
    sprite(ctx, art[img], x - 43, 1070, 43);
    ctx.font = '900 42px Nunito, sans-serif';
    ctx.fillStyle = '#14386c';
    ctx.fillText(value, x + 28, 1073, 92);
    ctx.font = '900 27px Postal, sans-serif';
    ctx.fillStyle = '#476685';
    ctx.fillText(title, x, 1124);
  });
  return card.toDataURL('image/jpeg', 0.95);
}
