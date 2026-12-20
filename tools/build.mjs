import { build, transform } from 'esbuild';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = path => readFile(path, 'utf8');
async function dataURI(file, mime) {
  const bytes = await readFile('assets/' + file);
  return 'data:' + mime + ';base64,' + bytes.toString('base64');
}

const images = {};
const licenses = [];
for (const file of (await readdir('assets')).sort()) {
  if (file.endsWith('.webp')) images[file.slice(0, -5)] = await dataURI(file, 'image/webp');
  if (file.endsWith('-OFL.txt')) licenses.push(await read('assets/' + file));
}

const js = await build({
  entryPoints: ['src/main.js'], bundle: true, write: false,
  format: 'iife', target: ['es2020'], minify: true, legalComments: 'none'
});
const css = await transform(await read('src/styles.css'), { loader: 'css', minify: true });
const styles = css.code
  .replace('nunito.woff', await dataURI('nunito.woff', 'font/woff'))
  .replace('postal.woff', await dataURI('postal.woff', 'font/woff'));
const html = (await read('src/index.html'))
  .replace('<!--favicon-->', '<link rel="icon" href="' + images.letter + '">')
  .replace('<!--styles-->', () => '<style>' + styles + '</style>')
  .replace('<!--textures-->', () => '<script id="textures" type="application/json">' + JSON.stringify(images) + '</script>')
  .replace('<!--game-->', () => '<script>' + js.outputFiles[0].text + '</script>')
  .replace('<!--licenses-->', () => '<!--\n' + licenses.join('\n') + '\n-->');

await mkdir('dist', { recursive: true });
await writeFile('dist/index.tmp', html);
await rename('dist/index.tmp', 'dist/index.html');
console.log('Sky Post · ' + Object.keys(images).length + ' textures · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB');
