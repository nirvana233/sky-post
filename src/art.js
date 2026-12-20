export async function loadArt() {
  const images = {};
  const source = document.querySelector('#textures');
  const urls = JSON.parse(source.textContent);
  source.remove();
  await Promise.all(Object.entries(urls).map(async ([name, src]) => {
    const image = new Image();
    images[name] = image;
    image.src = src;
    await image.decode();
  }));
  return images;
}

export function sprite(ctx, image, x, y, w, h = w * image.height / image.width, angle = 0, flip = false) {
  if (angle || flip) {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(image, x - w / 2, y - h / 2, w, h);
  }
}

export function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function glint(ctx, x, y, radius, color = '#fffde8') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x + radius * 0.1, y - radius * 0.1, x + radius * 0.8, y);
  ctx.quadraticCurveTo(x + radius * 0.1, y + radius * 0.1, x, y + radius);
  ctx.quadraticCurveTo(x - radius * 0.1, y + radius * 0.1, x - radius * 0.8, y);
  ctx.quadraticCurveTo(x - radius * 0.1, y - radius * 0.1, x, y - radius);
  ctx.fill();
}

// Anchor the feet at the collision point. The flowing scarf shifts the visual
// center of the sprite away from the center of its bounding box.
export function courier(ctx, image, x, feet, height, face, angle, stretch = 1, bias = 0.07) {
  const w = height * image.width / image.height / Math.sqrt(stretch);
  const h = height * stretch;
  ctx.save();
  ctx.translate(x, feet);
  ctx.rotate(angle);
  ctx.scale(face, 1);
  ctx.drawImage(image, -w * (0.5 + bias), -h, w, h);
  ctx.restore();
}

export function label(ctx, text, x, y, size, fill, stroke = '#143769') {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = '900 ' + size + 'px Nunito, Postal, sans-serif';
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = size * 0.22;
  ctx.strokeText(text, x, y + size * 0.056);
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.restore();
}
