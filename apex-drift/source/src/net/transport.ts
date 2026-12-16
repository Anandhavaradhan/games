import Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import { PEERJS_CLOUD_HOST, PEERJS_CLOUD_PORT } from '../config';
import type { NetMsg } from '../types';
import { uid } from '../lib/math';

export interface Transport {
  readonly type: 'peerjs' | 'local' | 'room';
  readonly id: string;
  start(): Promise<string>;
  connect(peerId: string): void;
  send(peerId: string, msg: NetMsg): void;
  broadcast(msg: NetMsg): void;
  close(): void;
  peers(): string[];
}

export interface TransportEvents {
  onMessage: (msg: NetMsg, from: string) => void;
  onPeerConnected?: (peerId: string) => void;
  onPeerDisconnected?: (peerId: string) => void;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

/** PeerJS transport: real WebRTC data channels, star topology around the host. */
export class PeerTransport implements Transport {
  readonly type = 'peerjs' as const;
  id = '';
  private peer?: Peer;
  private conns = new Map<string, DataConnection>();
  private pending = new Map<string, NetMsg[]>();
  private opened = false;

  constructor(private events: TransportEvents, private requestedId?: string) {}

  start(): Promise<string> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            this.peer?.destroy();
          } catch {
            /* ignore */
          }
          reject(new Error('PeerJS signalling timeout'));
        }
      }, 8000);

      try {
        const opts = {
          debug: 0,
          host: PEERJS_CLOUD_HOST,
          port: PEERJS_CLOUD_PORT,
          secure: true,
          config: { iceServers: ICE_SERVERS },
        };
        this.peer = this.requestedId ? new Peer(this.requestedId, opts) : new Peer(opts);
      } catch (err) {
        window.clearTimeout(timer);
        reject(err instanceof Error ? err : new Error('PeerJS unavailable'));
        return;
      }

      this.peer.on('open', (id: string) => {
        this.id = id;
        this.opened = true;
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(id);
        }
      });

      this.peer.on('connection', (conn) => this.setup(conn));

      this.peer.on('error', (err: any) => {
        console.warn('[peerjs]', err?.type, err?.message);
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error(err?.type || 'peerjs-error'));
        } else if (err?.type === 'peer-unavailable') {
          const missing = String(err.message || '').replace(/^Could not connect to peer\s+/i, '');
          if (missing) this.events.onPeerDisconnected?.(missing);
        }
      });

      this.peer.on('disconnected', () => {
        // Reconnect to the signalling server; existing data channels survive.
        try {
          this.peer?.reconnect();
        } catch {
          /* ignore */
        }
      });
    });
  }

  private setup(conn: DataConnection) {
    const peerId = conn.peer;
    conn.on('open', () => {
      this.conns.set(peerId, conn);
      const queued = this.pending.get(peerId);
      if (queued) {
        queued.forEach((m) => {
          try {
            conn.send(m);
          } catch {
            /* ignore */
          }
        });
        this.pending.delete(peerId);
      }
      this.events.onPeerConnected?.(peerId);
    });
    conn.on('data', (data) => {
      try {
        const msg = data as NetMsg;
        if (msg && typeof msg === 'object' && 't' in msg) this.events.onMessage(msg, peerId);
      } catch {
        /* ignore malformed frames */
      }
    });
    conn.on('close', () => {
      if (this.conns.get(peerId) === conn) this.conns.delete(peerId);
      this.events.onPeerDisconnected?.(peerId);
    });
    conn.on('error', () => {
      /* connection level errors are handled by close */
    });
  }

  connect(peerId: string) {
    if (!this.peer || !this.opened || peerId === this.id) return;
    const existing = this.conns.get(peerId);
    if (existing && existing.open) return;
    try {
      const conn = this.peer.connect(peerId, { reliable: true });
      this.setup(conn);
    } catch {
      /* ignore */
    }
  }

  send(peerId: string, msg: NetMsg) {
    if (peerId === this.id) return;
    const conn = this.conns.get(peerId);
    if (conn && conn.open) {
      try {
        conn.send(msg);
        return;
      } catch {
        /* fall through to queue */
      }
    }
    const queue = this.pending.get(peerId) ?? [];
    queue.push(msg);
    if (queue.length > 60) queue.shift();
    this.pending.set(peerId, queue);
    this.connect(peerId);
  }

  broadcast(msg: NetMsg) {
    for (const id of this.conns.keys()) this.send(id, msg);
  }

  peers() {
    return [...this.conns.keys()];
  }

  close() {
    try {
      this.peer?.destroy();
    } catch {
      /* ignore */
    }
    this.conns.clear();
  }
}

/**
 * BroadcastChannel mesh used when the PeerJS cloud broker is unreachable.
 * It keeps the exact same message contract so multiplayer, rooms and host
 * migration work across tabs on the same machine.
 */
export class LocalTransport implements Transport {
  readonly type = 'local' as const;
  id = '';
  private channel?: BroadcastChannel;
  private seen = new Map<string, number>();
  private events: TransportEvents;
  private room: string;
  private hb?: number;

  constructor(room: string, events: TransportEvents) {
    this.room = room;
    this.events = events;
  }

  async start() {
    this.id = `local-${uid(8)}`;
    try {
      this.channel = new BroadcastChannel(`apex.mesh.${this.room}`);
      this.channel.onmessage = (e) => this.onRaw(e.data);
    } catch {
      this.channel = undefined;
    }
    this.announce();
    this.hb = window.setInterval(() => this.announce(), 1000);
    return this.id;
  }

  private announce() {
    this.post('*', { kind: 'syn' });
  }

  private post(to: string, payload: any) {
    try {
      this.channel?.postMessage({ from: this.id, to, ...payload });
    } catch {
      /* ignore */
    }
  }

  private onRaw(raw: any) {
    if (!raw || raw.from === this.id) return;
    if (raw.to !== '*' && raw.to !== this.id) return;
    const first = !this.seen.has(raw.from);
    this.seen.set(raw.from, performance.now());
    if (raw.kind === 'syn') {
      this.post(raw.from, { kind: 'synack' });
      if (first) this.events.onPeerConnected?.(raw.from);
      return;
    }
    if (raw.kind === 'synack') {
      if (first) this.events.onPeerConnected?.(raw.from);
      return;
    }
    if (raw.kind === 'msg' && raw.msg) {
      this.events.onMessage(raw.msg as NetMsg, raw.from);
    }
  }

  connect(peerId: string) {
    if (peerId === this.id) return;
    this.post(peerId, { kind: 'syn' });
  }

  send(peerId: string, msg: NetMsg) {
    if (peerId === this.id) return;
    this.post(peerId, { kind: 'msg', msg });
  }

  broadcast(msg: NetMsg) {
    this.post('*', { kind: 'msg', msg });
  }

  peers() {
    const now = performance.now();
    return [...this.seen.entries()].filter(([, t]) => now - t < 5000).map(([id]) => id);
  }

  close() {
    if (this.hb) window.clearInterval(this.hb);
    try {
      this.channel?.close();
    } catch {
      /* ignore */
    }
  }
}

/* ------------------------------------------------------------------------ */
/*  Claude page rooms                                                        */
/* ------------------------------------------------------------------------ */

/** True when the game runs as a page inside Claude, where WebRTC is blocked. */
export function insideClaude(): boolean {
  try {
    return typeof window !== 'undefined' && typeof (window as any).claude?.use === 'function';
  } catch {
    return false;
  }
}

interface RoomEntry {
  s: number;
  to: string;
  m: NetMsg;
  at: number;
}

/** Round every float so snapshots fit the room's 4 KiB presence budget. */
export function compact(v: unknown): unknown {
  if (typeof v === 'number') {
    if (!isFinite(v)) return 0;
    if (Number.isInteger(v)) return v;
    return Math.round(v * 1000) / 1000;
  }
  if (Array.isArray(v)) return v.map(compact);
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = compact(x);
    return o;
  }
  return v;
}

const STREAM_TYPES = new Set(['car', 'state', 'ping', 'pong']);
const RELIABLE_TTL = 4000;
const STREAM_TTL = 2500;
const PRESENCE_LIMIT = 3900;

/**
 * Multiplayer through the Claude page's own room: everyone with the game
 * open in Claude can see each other's "presence", a small object each page
 * keeps current. Each page uses its presence as an outbox: messages carry a
 * rising sequence number and an address, and every page reads the outboxes
 * of the others and takes the new messages meant for it.
 *
 * Two named rooms are used so each has its own 4 KiB budget:
 *  - `apex-<code>`   control messages (hello, welcome, host hand-over...),
 *                    kept for a few seconds so none is missed
 *  - `apex-<code>-s` the 15 Hz car and race-state stream, newest only
 */
export class RoomTransport implements Transport {
  readonly type = 'room' as const;
  id = '';
  private ctrl?: any;
  private stream?: any;
  private outC: RoomEntry[] = [];
  private outS = new Map<string, RoomEntry>();
  private seq = 0;
  private dirtyC = false;
  private dirtyS = false;
  private flushTimer?: number;
  private lastSeq = new Map<string, number>(); // `${chan}|${peerLabel}` -> last seq taken
  private idOfLabel = new Map<string, string>(); // `${chan}|${peerLabel}` -> game id
  private live = new Map<string, number>(); // game id -> labels seen
  private unsub: Array<() => void> = [];

  constructor(private room: string, private events: TransportEvents, private requestedId?: string) {}

  async start(): Promise<string> {
    const claude = (window as any).claude;
    const ns = await withTimeout<any>(claude.use('room'), 15000, 'room-timeout');
    if (!ns) throw new Error('room-unavailable');
    const base = `apex-${this.room.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    this.ctrl = await withTimeout<any>(ns.join(base), 12000, 'join-timeout');
    this.stream = await withTimeout<any>(ns.join(`${base}-s`), 12000, 'join-timeout');
    this.id = this.requestedId || `room-${uid(8)}`;
    if (this.requestedId) {
      // the host's id is fixed by the room code: make sure nobody holds it already
      await sleep(1500);
      const taken = (this.ctrl.peers() as any[]).some((p) => !p.sameTab && p.presence?.id === this.requestedId);
      if (taken) {
        await this.close();
        throw new Error('id-taken');
      }
    }
    await this.ctrl.presence({ id: this.id, out: [] });
    await this.stream.presence({ id: this.id, out: [] });
    this.unsub.push(this.ctrl.onPeers((c: any) => this.onPeers('c', c)));
    this.unsub.push(this.stream.onPeers((c: any) => this.onPeers('s', c)));
    this.flushTimer = window.setInterval(() => this.flush(), 66);
    return this.id;
  }

  private onPeers(chan: 'c' | 's', change: any) {
    for (const p of [...(change.joined ?? []), ...(change.updated ?? [])]) {
      if (!p || p.sameTab) continue;
      const pr = p.presence ?? {};
      const gid = typeof pr.id === 'string' && pr.id.length < 64 ? pr.id : '';
      if (!gid) continue;
      const key = `${chan}|${p.peer}`;
      if (!this.idOfLabel.has(key)) {
        this.idOfLabel.set(key, gid);
        const n = (this.live.get(gid) ?? 0) + 1;
        this.live.set(gid, n);
        if (n === 1) this.events.onPeerConnected?.(gid);
      }
      const out = Array.isArray(pr.out) ? pr.out : [];
      let last = this.lastSeq.get(key) ?? 0;
      const fresh = out
        .filter((e: any) => e && typeof e.s === 'number' && e.s > last && (e.to === '*' || e.to === this.id))
        .sort((a: any, b: any) => a.s - b.s);
      for (const e of fresh) {
        last = Math.max(last, e.s);
        const m = e.m;
        if (m && typeof m === 'object' && typeof m.t === 'string') {
          try {
            this.events.onMessage(m as NetMsg, gid);
          } catch (err) {
            console.warn('[room] message handler failed', err);
          }
        }
      }
      // remember the newest seq in the outbox even if none was for us
      for (const e of out) if (e && typeof e.s === 'number') last = Math.max(last, e.s);
      this.lastSeq.set(key, last);
    }
    for (const p of change.left ?? []) {
      if (!p) continue;
      const key = `${chan}|${p.peer}`;
      const gid = this.idOfLabel.get(key);
      this.idOfLabel.delete(key);
      this.lastSeq.delete(key);
      if (!gid) continue;
      const n = (this.live.get(gid) ?? 1) - 1;
      if (n <= 0) {
        this.live.delete(gid);
        this.events.onPeerDisconnected?.(gid);
      } else this.live.set(gid, n);
    }
  }

  connect(_peerId: string) {
    /* everyone in the room already hears everyone */
  }

  send(peerId: string, msg: NetMsg) {
    if (peerId === this.id) return;
    this.queue(peerId, msg);
  }

  broadcast(msg: NetMsg) {
    this.queue('*', msg);
  }

  private queue(to: string, msg: NetMsg) {
    const entry: RoomEntry = { s: ++this.seq, to, m: compact(msg) as NetMsg, at: Date.now() };
    if (STREAM_TYPES.has(msg.t)) {
      this.outS.set(`${msg.t}|${to}`, entry);
      this.dirtyS = true;
    } else {
      this.outC.push(entry);
      this.dirtyC = true;
    }
  }

  private flush() {
    const now = Date.now();
    if (this.outC.length && now - this.outC[0].at > RELIABLE_TTL) {
      this.outC = this.outC.filter((e) => now - e.at <= RELIABLE_TTL);
      this.dirtyC = true;
    }
    if (this.dirtyC && this.ctrl) {
      this.dirtyC = false;
      let list = this.outC.map(({ s, to, m }) => ({ s, to, m }));
      while (list.length > 1 && byteLength({ id: this.id, out: list }) > PRESENCE_LIMIT) list = list.slice(1);
      this.ctrl.presence({ out: list }).catch((e: any) => console.warn('[room] control presence', e?.code ?? e));
    }
    for (const [k, e] of this.outS) {
      if (now - e.at > STREAM_TTL) {
        this.outS.delete(k);
        this.dirtyS = true;
      }
    }
    if (this.dirtyS && this.stream) {
      this.dirtyS = false;
      // the race state is the big one; send it first and drop extras that don't fit
      const entries = [...this.outS.values()].sort((a, b) => (a.m.t === 'state' ? -1 : b.m.t === 'state' ? 1 : 0));
      const list: Array<{ s: number; to: string; m: NetMsg }> = [];
      for (const e of entries) {
        list.push({ s: e.s, to: e.to, m: e.m });
        if (byteLength({ id: this.id, out: list }) > PRESENCE_LIMIT) list.pop();
      }
      this.stream.presence({ out: list }).catch((e: any) => console.warn('[room] stream presence', e?.code ?? e));
    }
  }

  peers() {
    return [...this.live.keys()];
  }

  async close() {
    if (this.flushTimer) window.clearInterval(this.flushTimer);
    this.unsub.forEach((u) => {
      try {
        u();
      } catch {
        /* ignore */
      }
    });
    this.unsub = [];
    try {
      await this.ctrl?.leave();
    } catch {
      /* ignore */
    }
    try {
      await this.stream?.leave();
    } catch {
      /* ignore */
    }
  }
}

function byteLength(v: unknown) {
  return new TextEncoder().encode(JSON.stringify(v)).length;
}

function sleep(ms: number) {
  return new Promise((r) => window.setTimeout(r, ms));
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error(label)), ms);
    p.then(
      (v) => {
        window.clearTimeout(t);
        resolve(v);
      },
      (e) => {
        window.clearTimeout(t);
        reject(e);
      },
    );
  });
}

export async function createTransport(
  room: string,
  events: TransportEvents,
  forceLocal = false,
  requestedId?: string,
): Promise<Transport> {
  // Inside Claude the page cannot open WebRTC connections, but it can share a
  // room with everyone else who has the page open.
  if (!forceLocal && insideClaude()) {
    if (requestedId) {
      try {
        const named = new RoomTransport(room, events, requestedId);
        await named.start();
        return named;
      } catch (err) {
        console.warn('[net] room id unavailable, using a random id:', err);
      }
    }
    try {
      const r = new RoomTransport(room, events);
      await r.start();
      return r;
    } catch (err) {
      console.warn('[net] Claude room unavailable:', err);
    }
  }
  if (!forceLocal && typeof navigator !== 'undefined' && navigator.onLine !== false) {
    if (requestedId) {
      try {
        const named = new PeerTransport(events, requestedId);
        await named.start();
        return named;
      } catch {
        console.warn('[net] requested PeerJS id unavailable, using a random id');
      }
    }
    try {
      const peer = new PeerTransport(events);
      await peer.start();
      return peer;
    } catch (err) {
      console.warn('[net] PeerJS unavailable, falling back to local mesh:', err);
    }
  }
  const local = new LocalTransport(room, events);
  await local.start();
  return local;
}
