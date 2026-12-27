// Account tests: pretend devices against the local Firebase emulators, with a stand-in for Google's login page and for a bad connection.
//   firebase emulators:exec --project demo-apex --only auth,firestore "node run.mjs"
import http from 'node:http'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
const AUTH = 'http://127.0.0.1:9099', DB = 'http://127.0.0.1:8085/v1/projects/demo-apex/databases/(default)/documents', PORT = +(process.env.PORT || 9100);
const ROOT = path.resolve(import.meta.dirname, '../..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'apexcloud-')), only = process.argv[2];
const net = { drop: false, slow: 0, lose: 0, refuse: false }; let log = []; const codes = {}, sessions = {};
const nap = ms => new Promise(r => setTimeout(r, ms));
const body = q => new Promise(r => { const b = []; q.on('data', d => b.push(d)); q.on('end', () => r(Buffer.concat(b))); });
const srv = http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'), b = await body(q);
  if (u.pathname === '/google') { // Google's page, with the account already picked by the test
    const back = new URL(u.searchParams.get('redirect_uri')), who = u.searchParams.get('pick'); back.searchParams.set('state', u.searchParams.get('state'));
    if (who === 'cancel') back.searchParams.set('error', 'access_denied'); else { const c = '4/' + crypto.randomUUID(); codes[c] = who; back.searchParams.set('code', c); }
    if (who === 'liar') { back.searchParams.set('state', 'other'); }
    s.writeHead(302, { location: back.href }); return s.end();
  }
  if (net.drop) return q.socket.destroy();
  if (net.slow) await nap(net.slow);
  log.push(`${q.method} ${u.pathname.replace(/players\/.*/, 'players')} ${u.searchParams.getAll('mask.fieldPaths')}|${u.searchParams.getAll('updateMask.fieldPaths')}`);
  const j = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  if (u.pathname === '/config') return j(200, { apiKey: 'local-only' });
  if (u.pathname === '/auth:createAuthUri') {
    const d = JSON.parse(b), st = crypto.randomUUID(), id = crypto.randomUUID(); sessions[id] = [st, d.continueUri];
    return j(200, { authUri: `http://127.0.0.1:${PORT}/google?response_type=code&redirect_uri=${encodeURIComponent(d.continueUri)}&state=${st}`, sessionId: id });
  }
  if (u.pathname === '/auth:signInWithIdp') {
    const d = JSON.parse(b), r = new URL(d.requestUri), ses = sessions[d.sessionId], who = codes[r.searchParams.get('code')];
    if (!ses || ses[0] !== r.searchParams.get('state') || !r.href.startsWith(ses[1]) || !who) return j(400, { error: { message: 'INVALID_IDP_RESPONSE' } });
    delete codes[r.searchParams.get('code')];
    const f = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=x`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ requestUri: 'http://localhost', returnSecureToken: true,
      postBody: 'providerId=google.com&id_token=' + encodeURIComponent(JSON.stringify({ sub: who, email: who + '@example.com', email_verified: true, name: who[0].toUpperCase() + who.slice(1) })) }) });
    return j(f.status, await f.json());
  }
  if (u.pathname === '/token') {
    if (net.refuse) return j(400, { error: { code: 400, message: 'TOKEN_EXPIRED', status: 'INVALID_ARGUMENT' } });
    const f = await fetch(`${AUTH}/securetoken.googleapis.com/v1/token?key=x`, { method: 'POST', headers: { 'content-type': q.headers['content-type'] }, body: b }); return j(f.status, await f.json());
  }
  if (u.pathname.startsWith('/db/')) {
    const f = await fetch(DB + u.pathname.slice(3) + u.search, { method: q.method, headers: { 'content-type': 'application/json', authorization: q.headers.authorization || '' }, body: b.length ? b : undefined });
    const t = await f.text(); if (process.env.SHOW && f.status !== 200 && f.status !== 404) console.log('     ' + q.method, f.status, t.replace(/\s+/g, ' ').slice(0, 300), decodeURIComponent(u.search).slice(0, 300)); if (q.method === 'PATCH' && net.lose > 0) { net.lose--; return q.socket.destroy(); }
    s.writeHead(f.status, { 'content-type': 'application/json' }); return s.end(t);
  }
  j(404, {});
}).listen(PORT, '127.0.0.1');

class Device {
  constructor(n) { this.n = n; this.dir = path.join(TMP, n); fs.mkdirSync(this.dir, { recursive: true }); }
  start() {
    this.p = spawn('godot', ['--headless', '--path', ROOT, 'res://tools/cloud/device.tscn', '--', `--cloudtest=http://127.0.0.1:${PORT}`], { env: { ...process.env, XDG_DATA_HOME: this.dir } });
    this.q = []; this.w = []; let t = ''; this.err = [];
    const eat = d => { t += d; let i; while ((i = t.indexOf('\n')) >= 0) { const l = t.slice(0, i); t = t.slice(i + 1); if (l.startsWith('RES ')) { const m = JSON.parse(l.slice(4)); this.w.length ? this.w.shift()(m) : this.q.push(m); } else if (/SCRIPT ERROR|Parse Error|Invalid/.test(l)) { this.err.push(l); bad++; console.log('FAIL ' + this.n + ': ' + l); } } };
    this.p.stdout.on('data', eat); this.p.stderr.on('data', eat); return this.next();
  }
  next() { return this.q.length ? Promise.resolve(this.q.shift()) : new Promise((r, x) => { const to = setTimeout(() => x(new Error(this.n + ' did not answer')), 45000); this.w.push(m => { clearTimeout(to); r(m); }); }); }
  do(o) { this.p.stdin.write(JSON.stringify(o) + '\n'); return this.next(); }
  async quit() { const e = new Promise(r => this.p.on('exit', r)); await this.do({ op: 'quit' }); await e; }
  async kill() { const e = new Promise(r => this.p.on('exit', r)); this.p.kill('SIGKILL'); await e; this.q = []; this.w = []; }
}
let bad = 0; const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); if (!c) bad++; };
const xp = pos => 60 + Math.max(0, 9 - pos) * 25, cr = pos => xp(pos) * 10;
const race = (d, track, car, pos, lap, mode) => d.do({ op: 'race', track, car, pos, lap, mode });
const same = (a, b) => { const k = v => v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(x => [x, k(v[x])])) : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v; return JSON.stringify(k(a)) === JSON.stringify(k(b)); };
const tests = {
  async menu() { // the real menu, pressed like a player would
    const p = spawn('godot', ['--headless', ...(process.env.PACK ? ['--main-pack', process.env.PACK, '-s', process.env.BOOT] : ['--path', ROOT, 'res://tools/cloud/menu_test.tscn']), '--', `--cloudtest=http://127.0.0.1:${PORT}`], { env: { ...process.env, XDG_DATA_HOME: path.join(TMP, 'menu') } }); let t = ''; p.stdout.on('data', d => t += d); p.stderr.on('data', d => t += d); await new Promise(r => p.on('exit', r));
    for (const l of t.split('\n')) if (/^MENU /.test(l)) ok('menu: ' + l.slice(8), l.slice(5, 7) === 'ok'); ok('menu: no script errors', !/SCRIPT ERROR/.test(t), t.match(/SCRIPT ERROR.*\n.*/)?.[0]); ok('menu: reached the end', /MENU ok the end/.test(t));
  },
  async guest() {
    const a = new Device('g'); let r = await a.start(); ok('first start asks: Google or guest', r.state.mode === 0);
    await a.do({ op: 'guest' }); await race(a, 't01', 'c01', 1, 80.5); await a.quit(); log = [];
    r = await a.start(); ok('a guest starts straight away with their progress', r.state.mode === 1 && r.state.save.credits === cr(1)); await a.do({ op: 'wait', s: 2 }); ok('a guest never touches the internet', log.length === 0, log);
    r = await a.do({ op: 'login', pick: 'cancel' }); ok('closing the login page is not an error', !r.ok && /cancelled/.test(r.message) && r.state.mode === 1, r);
    net.drop = true; r = await a.do({ op: 'login', pick: 'gus' }); ok('login without internet says so', !r.ok && /No connection/.test(r.message), r); net.drop = false;
    r = await a.do({ op: 'login', pick: 'gus' }); ok('login with Google works', r.ok && r.state.mode === 2 && r.state.title === 'Gus', r);
    r = await a.do({ op: 'settle' }); ok('guest progress came along', r.ok && r.state.save.credits === cr(1) && r.state.save.career.t01.done, r); await a.quit();
  },
  async two() {
    const a = new Device('a'), b = new Device('b'); let r = await a.start(); await a.do({ op: 'guest' }); await race(a, 't01', 'c01', 1, 80.5);
    r = await a.do({ op: 'login', pick: 'ana' }); r = await a.do({ op: 'settle' }); ok('first save sent', r.ok); await a.quit(); log = [];
    r = await a.start(); ok('next start: already logged in on the first frame', r.state.mode === 2 && r.state.title === 'Ana' && r.state.save.credits === cr(1) && log.length === 0, [r.state, log]);
    r = await a.do({ op: 'settle' }); ok('the check fetched no progress', r.state.stats.checks === 1 && r.state.stats.read.length === 0 && r.state.stats.sent.length === 0, r.state.stats);
    ok('the check was one login refresh and one tiny question', log.length === 2 && log[1] === 'GET /db/players v,rev,secs|', log);
    await b.start(); await b.do({ op: 'login', pick: 'ana' }); r = await b.do({ op: 'settle' }); ok('second device has it all', r.ok && r.state.save.career.t01.best_pos === 1 && r.state.save.best_laps.t01_c01 === 80.5, r.state.save);
    await b.do({ op: 'clear' }); await a.do({ op: 'clear' }); await b.do({ op: 'tune', car: 'c02', preset: 'Wet Grip' }); await b.do({ op: 'settle' }); r = await a.do({ op: 'settle' });
    ok('only the part that changed travels', same(r.state.stats.read, ['tuning']) && r.state.save.tuning.c02 === 'Wet Grip', r.state.stats);
    await a.quit(); net.drop = true; r = await a.start(); ok('no internet: still logged in at once', r.state.mode === 2 && r.state.title === 'Ana' && r.ms < 8000, r);
    await race(a, 't02', 'c03', 2, 91.25); r = await race(a, 't01', 'c01', 3, 79.125); await a.do({ op: 'wait', s: 3 }); r = await a.do({ op: 'wait', s: 0 });
    ok('no internet: says it is kept here', /No connection/.test(r.state.status) && r.state.dirty && !r.state.needs_login, r.state.status);
    await a.quit(); r = await a.start(); ok('no internet, closed and opened again: nothing lost', r.state.save.credits === cr(1) + cr(2) + cr(3) && r.state.save.best_laps.t01_c01 === 79.125);
    net.drop = false; await race(b, 't03', 'c07', 1, 101.5); await b.do({ op: 'settle' });
    r = await a.do({ op: 'settle', now: false, max: 40000 }); const all = cr(1) + cr(2) + cr(3) + cr(1); ok(`internet back: sent by itself after ${(r.took / 1000).toFixed(1)} s, both devices' progress added up`, r.ok && r.state.save.credits === all && r.state.save.career.t03.done, r.state.save);
    r = await b.do({ op: 'settle' }); ok('the other device sees it too', r.state.save.credits === all && r.state.save.best_laps.t01_c01 === 79.125 && r.state.save.career.t01.points === 25 + 15, r.state.save);
    const ra = await a.do({ op: 'settle' }); ok('both devices hold the same', same(ra.state.save, r.state.save), [ra.state.save, r.state.save]); await a.quit(); await b.quit();
  },
  async lost() {
    const a = new Device('l'), b = new Device('m'); await a.start(); await b.start(); await a.do({ op: 'login', pick: 'lea' }); await a.do({ op: 'settle' }); await b.do({ op: 'login', pick: 'lea' }); await b.do({ op: 'settle' });
    let sum = 0; net.lose = 1; await race(a, 't01', 'c01', 1, 80); sum += cr(1); let r = await a.do({ op: 'settle' }); ok('answer lost on the way: counted once', r.ok && r.state.save.credits === sum && net.lose === 0, r.state.save.credits);
    net.lose = 1; await race(a, 't01', 'c01', 2, 80); sum += cr(2); while (net.lose) await nap(50); await nap(200); await a.kill();
    await race(b, 't02', 'c02', 1, 70); sum += cr(1); await b.do({ op: 'settle' }); await a.start(); r = await a.do({ op: 'settle' }); ok('answer lost, game killed, other device plays on: counted once', r.ok && r.state.save.credits === sum, [r.state.save.credits, sum]);
    for (let i = 0; i < 6; i++) { if (i % 2) net.lose = 1; await Promise.all([race(a, 't04', 'c04', 1 + i % 5, 90 - i), race(b, 't05', 'c05', 1 + i % 3, 95 - i)]); sum += cr(1 + i % 5) + cr(1 + i % 3); if (i % 3 === 0) await Promise.all([a.do({ op: 'settle' }), b.do({ op: 'settle' })]); }
    await Promise.all([a.do({ op: 'settle' }), b.do({ op: 'settle' })]); r = await a.do({ op: 'settle' }); const s = await b.do({ op: 'settle' }); ok('both play at once on a bad line: everything counted once', r.state.save.credits === sum && s.state.save.credits === sum, [r.state.save.credits, s.state.save.credits, sum]); await a.quit(); await b.quit();
  },
  async slow() {
    const a = new Device('s'); await a.start(); await a.do({ op: 'login', pick: 'sam' }); await a.do({ op: 'settle' }); await race(a, 't01', 'c01', 1, 80); await a.do({ op: 'settle' }); await a.quit();
    net.slow = 3000; let r = await a.start(); ok('slow internet: logged in on the first frame', r.state.mode === 2 && r.state.save.credits === cr(1) && r.ms < 8000, r.ms); r = await a.do({ op: 'wait', s: 4 }); ok(`slow internet: the game never waits (longest frame ${(r.state.worst * 1000).toFixed(0)} ms)`, r.state.worst < 0.2, r.state.worst);
    await race(a, 't01', 'c01', 2, 79); r = await a.do({ op: 'settle', max: 40000 }); ok('slow internet: saved in the end', r.ok, r); net.slow = 0; await a.quit();
  },
  async crash() {
    const a = new Device('c'); await a.start(); await a.do({ op: 'login', pick: 'cat' }); await a.do({ op: 'settle' }); let sum = 0, lost = 0;
    for (let i = 0; i < 12; i++) { const n = 1 + i % 4; for (let k = 0; k < n; k++) { await race(a, 't01', 'c01', 1, 80); sum += cr(1); } await nap((i * 173) % 1500); await a.kill(); const r = await a.start(); if (r.state.mode !== 2 || r.state.save.credits !== sum) { lost++; console.log('    round', i, r.state.save.credits, sum); } }
    ok('switched off twelve times in the middle: always logged in, nothing lost', lost === 0); const r = await a.do({ op: 'settle' }); ok('and counted once online', r.ok && r.state.save.credits === sum, [r.state.save.credits, sum]); await a.quit();
  },
  async accounts() {
    const a = new Device('x'); await a.start(); await a.do({ op: 'login', pick: 'eve' }); await race(a, 't01', 'c01', 1, 80); await a.do({ op: 'settle' });
    net.drop = true; await race(a, 't02', 'c02', 1, 70); let r = await a.do({ op: 'logout' }); ok('logout without internet', r.state.mode === 0 && r.state.save.credits === 0, r.state); net.drop = false;
    r = await a.do({ op: 'login', pick: 'ben' }); await race(a, 't03', 'c03', 4, 99); r = await a.do({ op: 'settle' }); ok("another account doesn't get the first one's progress", r.ok && r.state.title === 'Ben' && r.state.save.credits === cr(4), r.state.save);
    r = await a.do({ op: 'logout' }); await a.do({ op: 'guest' }); await race(a, 't04', 'c04', 2, 88); r = await a.do({ op: 'login', pick: 'eve' }); r = await a.do({ op: 'settle' }); ok('first account again: its unsent race and the guest race are both there', r.ok && r.state.save.credits === cr(1) * 2 + cr(2), r.state.save);
    await a.quit(); r = await a.start(); r = await a.do({ op: 'settle' }); ok('and still once after a restart', r.state.save.credits === cr(1) * 2 + cr(2));
    net.refuse = true; await a.quit(); r = await a.start(); await a.do({ op: 'wait', s: 2 }); r = await race(a, 't05', 'c05', 1, 77); ok('login refused by Google: stays in the account, asks to log in again', r.state.mode === 2 && r.state.needs_login && /Log in again/.test(r.state.status) && r.state.save.credits === cr(1) * 3 + cr(2), r.state);
    net.refuse = false; r = await a.do({ op: 'login', pick: 'eve' }); r = await a.do({ op: 'settle' }); ok('logging in again sends it', r.ok && r.state.save.credits === cr(1) * 3 + cr(2), r.state.save); await a.quit();
    const f = fs.readdirSync(a.dir + '/godot/app_userdata/Apex Horizon 170'); const dat = fs.readFileSync(a.dir + '/godot/app_userdata/Apex Horizon 170/account.dat'); ok('the login on the device is not readable', !dat.includes('eve') && !dat.includes('refresh'), f);
    fs.rmSync(a.dir + '/godot/app_userdata/Apex Horizon 170/account.dat'); fs.rmSync(a.dir + '/godot/app_userdata/Apex Horizon 170/account.dat.bak', { force: true }); r = await a.start(); ok('login file gone: progress stays, asks to log in again', r.state.mode === 2 && r.state.needs_login && r.state.title === 'Eve' && r.state.save.credits === cr(1) * 3 + cr(2), r.state); await a.quit();
  },
  async old() {
    const a = new Device('o'), d = a.dir + '/godot/app_userdata/Apex Horizon 170'; fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(d + '/apex_horizon_save.json', JSON.stringify({ settings: { quality: 1, player_name: 'KP' }, save: { career: { t01: { best_pos: 2, points: 18, done: true } }, mastery_car: { c01: 235 }, mastery_track: { t01: 235 }, best_laps: { t01_c01: 81.23456 }, credits: 2350 }, version: '1.0.0' }));
    let r = await a.start(); ok('an older version’s progress is still there', r.state.mode === 0 && r.state.save.credits === 2350); await a.do({ op: 'login', pick: 'old' }); r = await a.do({ op: 'settle' }); ok('and joins the account', r.ok && r.state.save.credits === 2350 && r.state.save.best_laps.t01_c01 > 81.2, r.state.save); await a.quit();
  },
};
try { for (const [n, f] of Object.entries(tests)) if (!only || only.split(',').includes(n)) { net.drop = net.refuse = false; net.slow = net.lose = 0; const t = Date.now(); await f(); console.log(`-- ${n} ${((Date.now() - t) / 1000).toFixed(0)} s`); } }
catch (e) { bad++; console.log('FAIL ' + e.stack); }
srv.close(); fs.rmSync(TMP, { recursive: true, force: true }); console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
