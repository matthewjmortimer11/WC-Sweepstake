import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const output = new URL('../static/party/', import.meta.url);
const js = await readFile(new URL('./web/sw-template.js', import.meta.url), 'utf8');
const bundles = await readdir(new URL('bundles/', output));
const shell = await readFile(new URL('display.html', output), 'utf8');
const cssFiles = Array.from(shell.matchAll(/href="\/party\/assets\/bundles\/([^"]+\.css)"/g), match => match[1]);
const jsFiles = Array.from(shell.matchAll(/(?:src|href)="\/party\/assets\/bundles\/([^"]+\.js)"/g), match => match[1]);
const fontFiles = (await Promise.all(cssFiles.map(file => readFile(new URL('bundles/' + file, output), 'utf8'))))
  .flatMap(css => Array.from(css.matchAll(/\/party\/assets\/bundles\/([^)'"]+\.woff2)/g), match => match[1]));
const assets = [
  ...['castle-night.jpg', 'christmas-market.jpg', 'george-street-lights.jpg'].map(file => '/party/assets/photos/' + file),
  ...[...new Set([...cssFiles, ...jsFiles, ...fontFiles])].map(file => '/party/assets/bundles/' + file),
];
const version = createHash('sha256').update(js + JSON.stringify(bundles)).digest('hex').slice(0, 12);
await writeFile(new URL('sw.js', output), js.replace('__VERSION__', version).replace("'__ASSETS__'", JSON.stringify(assets)));
