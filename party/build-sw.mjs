import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const output = new URL('../static/party/', import.meta.url);
const js = await readFile(new URL('./web/sw-template.js', import.meta.url), 'utf8');
const bundles = await readdir(new URL('bundles/', output));
const shell = await readFile(new URL('display.html', output), 'utf8');
const manifest = await readFile(new URL('manifest.webmanifest', output), 'utf8');
const icons = JSON.parse(manifest).icons.map(icon => icon.src);
const cssFiles = Array.from(shell.matchAll(/href="\/christmas\/assets\/bundles\/([^"]+\.css)"/g), match => match[1]);
const jsFiles = Array.from(shell.matchAll(/(?:src|href)="\/christmas\/assets\/bundles\/([^"]+\.js)"/g), match => match[1]);
const fontFiles = (await Promise.all(cssFiles.map(file => readFile(new URL('bundles/' + file, output), 'utf8'))))
  .flatMap(css => Array.from(css.matchAll(/\/christmas\/assets\/bundles\/([^)'"]+\.woff2)/g), match => match[1]));
const assets = [
  '/christmas/manifest.webmanifest',
  ...icons,
  ...['castle-night.jpg', 'christmas-market.jpg', 'george-street-lights.jpg'].map(file => '/christmas/assets/photos/' + file),
  ...[...new Set([...cssFiles, ...jsFiles, ...fontFiles])].map(file => '/christmas/assets/bundles/' + file),
];
const versionHash = createHash('sha256').update(js + shell + manifest + JSON.stringify(bundles));
for (const icon of icons) {
  const file = icon.replace('/christmas/assets/', '');
  versionHash.update(await readFile(new URL(file, output)));
}
const version = versionHash.digest('hex').slice(0, 12);
await writeFile(new URL('sw.js', output), js.replace('__VERSION__', version).replace("'__ASSETS__'", JSON.stringify(assets)));
