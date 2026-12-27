// Makes the website: `npm run site` writes it to build/site.
//
// The game runs straight from its source files, and the Android app ships those. A
// website does better with less to download, so here the code is packed into one small
// file, and a service worker (site/sw.js) keeps a copy so it opens with no internet.
// Files that change get a name made from what's in them, so an old one is never mixed
// with a new one.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), out = `${root}build/site`;
const HOME = 'https://anandhavaradhan.github.io/ember-dash/';
const hash = (...data) => data.reduce((h, d) => h.update(d), createHash('sha256')).digest('hex').slice(0, 10);

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/src`, { recursive: true });
cpSync(`${root}vendor`, `${out}/vendor`, { recursive: true, filter: (f) => !/three\/.*\.js$|firebase\/.*\.js$/.test(f) }); // those two are packed into the game's own files
cpSync(`${root}site`, out, { recursive: true });
writeFileSync(`${out}/.nojekyll`, '');

const { metafile } = await build({
  absWorkingDir: root, entryPoints: { game: 'src/main.js' }, outdir: `${out}/src`, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]',
  bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', alias: { three: './vendor/three/three.module.js' }, legalComments: 'none', metafile: true, logLevel: 'warning',
});
const made = Object.entries(metafile.outputs), game = made.find(([, o]) => o.entryPoint === 'src/main.js')[0].replace(/^.*\/src\//, 'src/');
await build({ absWorkingDir: root, entryPoints: ['src/hand-worker.js'], outdir: `${out}/src`, minify: true, target: 'es2022', logLevel: 'warning' });

const css = readFileSync(`${root}style.css`, 'utf8'), style = `style-${hash(css)}.css`;
writeFileSync(`${out}/${style}`, css);

const swap = (html, from, to) => { if (html.split(from).length !== 2) throw new Error(`index.html should have this once: ${from}`); return html.replace(from, () => to); };
let html = readFileSync(`${root}index.html`, 'utf8');
const title = html.match(/<title>(.*?)<\/title>/)[1], about = html.match(/<meta name="description" content="(.*?)">/)[1];
html = swap(html, '<html lang="en">', '<html lang="en" data-offline="sw.js">');
html = swap(html, /<script type="importmap">.*?<\/script>\n/.exec(html)[0], `<link rel="modulepreload" href="${game}">
<link rel="preload" href="vendor/fonts/grandstander.woff2" as="font" type="font/woff2" crossorigin>
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-192.png">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${HOME}">
<meta property="og:image" content="${HOME}share.jpg">
<meta name="twitter:card" content="summary_large_image">
`);
html = swap(html, 'href="style.css"', `href="${style}"`);
html = swap(html, 'src="src/main.js"', `src="${game}"`);
writeFileSync(`${out}/index.html`, html);

// What the service worker keeps: the whole game at once, and the hand tracker (17 MB)
// the first time somebody plays by hand.
const all = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.slice(out.length + 1)).sort();
const later = all.filter((f) => /^vendor\/mediapipe\/.*(js|wasm|task)$/.test(f));
const now = all.filter((f) => !later.includes(f) && !/^\.|^sw\.js$|LICENSE$|^share/.test(f));
const mark = (files) => hash(...files.flatMap((f) => [f, readFileSync(`${out}/${f}`)]));
writeFileSync(`${out}/sw.js`, readFileSync(`${root}site/sw.js`, 'utf8').replace('/* files */', () => `const GAME = 'game-${mark(now)}', HAND = 'hand-${mark(later)}';\nconst NOW = ${JSON.stringify(['./', ...now.filter((f) => f !== 'index.html')])};\nconst LATER = ${JSON.stringify(later)};`));

const size = (list) => (list.reduce((n, f) => n + readFileSync(`${out}/${f}`).length, 0) / 1e6).toFixed(2);
console.log(`build/site: ${all.length} files. ${size(now)} MB to open the game, and ${size(later)} MB more for playing by hand.`);
