import { spawn } from 'node:child_process';
import fs from 'node:fs';
const exe = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync('shots', { recursive: true });
const app = spawn(exe, ['--remote-debugging-port=9333', '--remote-allow-origins=*', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], { stdio: 'inherit' });
app.on('exit', (c) => console.log('app exited', c));
let page;
for (let i = 0; i < 60 && !page; i++) { await sleep(1000); page = await fetch('http://127.0.0.1:9333/json').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map(); let log = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') log.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') log.push('ERR ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) log.push(m.params.response.status + ' ' + m.params.response.url);
  if (m.method === 'Network.loadingFailed' && !m.params.canceled) log.push('FAIL ' + m.params.errorText + ' ' + (m.params.type || ''));
};
const send = (method, params = {}) => new Promise((r) => { const n = ++id; const t = setTimeout(() => r({ timeout: true }), 30000); wait.set(n, (m) => { clearTimeout(t); r(m); }); ws.send(JSON.stringify({ id: n, method, params })); });
for (const d of ['Runtime', 'Network', 'Page']) await send(d + '.enable');
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.result?.value;
const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); if (r.result?.data) fs.writeFileSync(`shots/${n}.jpg`, Buffer.from(r.result.data, 'base64')); };
console.log('hub:', await ev('document.title'), await ev('[...document.querySelectorAll("a.card")].map(a=>a.getAttribute("href")).join(" ")')); await shot('00-hub');
const probe = '`${document.title} | ${location.href} | screen=${document.body.dataset.screen||""} | canvases=${document.querySelectorAll("canvas").length} | ${(document.body.innerText||"").replace(/\\s+/g," ").slice(0,110)}`';
await send('Page.navigate', { url: 'app://local/ember-dash/' }); await sleep(8000);
console.log('ember in the app:', await ev(probe));
console.log('hand tracking parts:', await ev('Promise.all(["vision_bundle.js","vision_wasm_internal.wasm","hand_landmarker.task"].map(async f=>{const r=await fetch("vendor/mediapipe/"+f);return f+" "+r.status+" "+(await r.arrayBuffer()).byteLength+" "+r.headers.get("content-type")})).then(a=>a.join(" ; "))'));
console.log('as a module:', await ev('import(new URL("vendor/mediapipe/vision_bundle.js",location.href).href).then(m=>Object.keys(m).slice(0,5).join(),e=>"failed "+e)'));
console.log([...new Set(log)].slice(0, 8).join('\n') || 'no errors');
const site = 'https://anandhavaradhan.github.io/games/';
for (const g of ['ember-dash/', 'marisol-bay/', 'blockhaven-v2/', 'apex-drift/', 'vanguard/', 'gravity-drift/', 'blockhaven/', 'hollowmere-v3/', 'hollowmere-v2/', 'HOLLOWMERE/', 'tic-tac-toe/', 'tic-tac-toe-traps/']) {
  log = []; await send('Page.navigate', { url: site + g }); await sleep(g.startsWith('marisol') ? 25000 : 9000);
  console.log('\n== live ' + g + '\n' + await ev(probe)); await shot('live-' + g.replace(/\W/g, ''));
  console.log([...new Set(log)].slice(0, 8).join('\n') || 'no errors');
}
app.kill(); process.exit(0);
