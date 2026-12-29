import crypto from 'node:crypto';
import type { IncomingMessage, Server as HttpServer, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';

/**
 * Rychlý full-duplex WebSocket (RFC 6455, TCP_NODELAY) + SSE fallback relay pro Online Co-op / PvP (2–8 hráčů).
 * - Nulová databáze: pouze živý stav aktivních místností v paměti (auto-GC po 2 min nečinnosti).
 * - Podporuje sdílený svět: synchronizovaný čas, host-authoritative nepřátelé, živé efekty (FX),
 *   království každého připojeného hráče, diplomacii (Spojenec / Válka PvP) i obléhání cizích hradů!
 * - Strop: 2 Mbps na hráče, max 150 paketů/s, max 16 KB paket, 128 místností.
 */

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;
const PEER_ID_RE = /^[A-Za-z0-9_-]{3,36}$/;

const MAX_ROOMS = 128;
const MAX_PEERS_PER_ROOM = 8;
const ROOM_IDLE_TTL_MS = 120_000;
const MAX_BODY_BYTES = 16_384;
const RATE_WINDOW_MS = 1000;
const MAX_PACKETS_PER_SEC = 150;
const MAX_BYTES_PER_SEC = 262_144; // 2 Mbps per client (256 KB/s)

// Public-launch abuse & anti-cheat protections
const ROOM_CREATE_WINDOW_MS = 60_000;
const MAX_ROOM_CREATES_PER_IP_MIN = 8;
const MAX_CONNS_PER_IP = 16;
const MAX_CHAT_PER_WINDOW = 4;
const CHAT_WINDOW_MS = 5_000;
const MAX_PVP_HITS_PER_SEC = 6;
const MAX_SIEGE_HITS_PER_SEC = 3;
const MAX_PVP_DMG_PER_HIT = 12_000;
const MAX_PVE_DMG_PER_HIT = 50_000;

const ALLOWED_CLASSES = new Set(['warrior', 'mage', 'archer']);
const ALLOWED_ANIMS = new Set(['idle', 'walk', 'attack', 'cast']);
const ALLOWED_PLOTS = new Set(['meadow_vale', 'river_crossing', 'iron_highlands', 'twilight_frontier']);
const ALLOWED_DIPLO = new Set(['ally', 'war']);
const ALLOWED_FX_KINDS = new Set(['slash', 'ring', 'proj']);
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

interface RelayClient {
  peerId: string;
  ip: string;
  transport: 'ws' | 'sse';
  socket?: Duplex;
  res?: ServerResponse;
  connectedAt: number;
  rateWindowStart: number;
  rateCount: number;
  rateBytes: number;
  chatWindowStart: number;
  chatCount: number;
  pvpWindowStart: number;
  pvpHitCount: number;
  siegeHitCount: number;
  ipReleased?: boolean;
  keepAliveTimer: ReturnType<typeof setInterval>;
}

interface RelayRoom {
  code: string;
  createdAt: number;
  lastActivityAt: number;
  hostPeerId: string | null;
  roomClockSec: number;
  clockUpdatedAtMs: number;
  clients: Map<string, RelayClient>;
  latestStates: Map<string, Record<string, unknown>>;
  kingdoms: Map<string, Record<string, unknown>>;
  relations: Map<string, 'ally' | 'war'>; // sorted key `${a}|${b}`
}

const rooms = new Map<string, RelayRoom>();
const ipRoomCreateLimits = new Map<string, { windowStart: number; count: number }>();
const ipActiveConnections = new Map<string, number>();

function getClientIp(req: IncomingMessage): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const first = xff.split(',')[0].trim();
    if (first && first.length <= 64) return first;
  }
  const addr = req.socket?.remoteAddress || 'unknown';
  return addr.slice(0, 64);
}

function checkIpRoomCreateAllowed(ip: string): boolean {
  const now = Date.now();
  const entry = ipRoomCreateLimits.get(ip);
  if (!entry || now - entry.windowStart >= ROOM_CREATE_WINDOW_MS) {
    ipRoomCreateLimits.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= MAX_ROOM_CREATES_PER_IP_MIN) return false;
  entry.count++;
  return true;
}

function tryAcquireIpConnection(ip: string): boolean {
  const cur = ipActiveConnections.get(ip) ?? 0;
  if (cur >= MAX_CONNS_PER_IP) return false;
  ipActiveConnections.set(ip, cur + 1);
  return true;
}

function releaseIpConnection(ip: string) {
  const cur = ipActiveConnections.get(ip) ?? 0;
  if (cur <= 1) ipActiveConnections.delete(ip);
  else ipActiveConnections.set(ip, cur - 1);
}

function relationKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function getOrCreateRoom(code: string): RelayRoom {
  let room = rooms.get(code);
  if (!room) {
    pruneIdleRooms();
    const now = Date.now();
    room = {
      code,
      createdAt: now,
      lastActivityAt: now,
      hostPeerId: null,
      roomClockSec: 360,
      clockUpdatedAtMs: now,
      clients: new Map(),
      latestStates: new Map(),
      kingdoms: new Map(),
      relations: new Map(),
    };
    rooms.set(code, room);
  }
  return room;
}

function getLiveRoomClockSec(room: RelayRoom): number {
  const elapsed = Math.max(0, (Date.now() - room.clockUpdatedAtMs) / 1000);
  return Math.round((room.roomClockSec + elapsed) * 10) / 10;
}

function releaseClientIpOnce(client: RelayClient) {
  if (client.ipReleased) return;
  client.ipReleased = true;
  releaseIpConnection(client.ip);
}

function closeClient(client: RelayClient) {
  clearInterval(client.keepAliveTimer);
  releaseClientIpOnce(client);
  if (client.transport === 'ws' && client.socket) {
    try {
      client.socket.destroy();
    } catch {
      // Ignore
    }
  } else if (client.res) {
    try {
      client.res.end();
    } catch {
      // Ignore
    }
  }
}

function pruneIdleRooms() {
  const now = Date.now();
  for (const [ip, bucket] of ipRoomCreateLimits.entries()) {
    if (now - bucket.windowStart >= ROOM_CREATE_WINDOW_MS * 2) {
      ipRoomCreateLimits.delete(ip);
    }
  }
  for (const [code, room] of rooms.entries()) {
    if (room.clients.size === 0 && now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
      rooms.delete(code);
    }
  }
  if (rooms.size >= MAX_ROOMS) {
    let oldestCode: string | null = null;
    let oldestTime = Infinity;
    for (const [code, room] of rooms.entries()) {
      const score = room.clients.size === 0 ? room.lastActivityAt - 60_000 : room.lastActivityAt;
      if (score < oldestTime) {
        oldestTime = score;
        oldestCode = code;
      }
    }
    if (oldestCode) {
      const evicted = rooms.get(oldestCode);
      if (evicted) {
        for (const c of evicted.clients.values()) closeClient(c);
      }
      rooms.delete(oldestCode);
    }
  }
}

const gcTimer = setInterval(pruneIdleRooms, 45_000);
if (typeof gcTimer.unref === 'function') gcTimer.unref();

// === Minimal RFC 6455 WebSocket Frame Helpers ===

function encodeWsFrame(payload: Buffer, opcode = 0x1): Buffer {
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendPacketToClient(client: RelayClient, packet: Record<string, unknown>): boolean {
  const json = JSON.stringify(packet);
  if (client.transport === 'ws') {
    const sock = client.socket;
    if (!sock || sock.destroyed || !sock.writable) return false;
    try {
      sock.write(encodeWsFrame(Buffer.from(json, 'utf8'), 0x1));
      return true;
    } catch {
      return false;
    }
  }
  const res = client.res;
  if (!res || res.writableEnded || res.destroyed) return false;
  try {
    res.write(`data: ${json}\n\n`);
    return true;
  } catch {
    return false;
  }
}

function broadcastToRoom(room: RelayRoom, excludePeerId: string | null, packet: Record<string, unknown>) {
  const json = JSON.stringify(packet);
  let wsFrame: Buffer | null = null;
  let sseFrame: string | null = null;

  for (const [peerId, client] of room.clients.entries()) {
    if (excludePeerId && peerId === excludePeerId) continue;
    if (client.transport === 'ws') {
      const sock = client.socket;
      if (!sock || sock.destroyed || !sock.writable) {
        closeClient(client);
        room.clients.delete(peerId);
        continue;
      }
      if (!wsFrame) wsFrame = encodeWsFrame(Buffer.from(json, 'utf8'), 0x1);
      try {
        sock.write(wsFrame);
      } catch {
        closeClient(client);
        room.clients.delete(peerId);
      }
    } else {
      const res = client.res;
      if (!res || res.writableEnded || res.destroyed) {
        closeClient(client);
        room.clients.delete(peerId);
        continue;
      }
      if (!sseFrame) sseFrame = `data: ${json}\n\n`;
      try {
        res.write(sseFrame);
      } catch {
        closeClient(client);
        room.clients.delete(peerId);
      }
    }
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  if (res.writableEnded) return;
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function clampNum(v: unknown, min: number, max: number, fallback = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function cleanStr(v: unknown, maxLen: number, fallback = ''): string {
  if (typeof v !== 'string') return fallback;
  return v.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

export function sanitizeRelayPacket(
  raw: unknown
): { senderId: string; kind: string; packet: Record<string, unknown>; targetPeerId?: string } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = cleanStr(obj.id, 36);
  if (!PEER_ID_RE.test(id)) return null;

  const kind = obj.kind === undefined ? 'state' : cleanStr(obj.kind, 20);

  if (kind === 'ws_ping') {
    return {
      senderId: id,
      kind: 'ws_ping',
      packet: {
        v: 4,
        kind: 'ws_pong',
        id,
        ts: clampNum(obj.ts, 0, 9e15, Date.now()),
      },
    };
  }

  if (kind === 'state') {
    const cls = cleanStr(obj.c, 12, 'warrior');
    const anim = cleanStr(obj.st, 12, 'idle');
    const pkt: Record<string, unknown> = {
      v: 4,
      kind: 'state',
      id,
      n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
      c: ALLOWED_CLASSES.has(cls) ? cls : 'warrior',
      x: Math.round(clampNum(obj.x, -100_000, 200_000, 0)),
      y: Math.round(clampNum(obj.y, -100_000, 200_000, 0)),
      vx: Math.round(clampNum(obj.vx, -1200, 1200, 0)),
      vy: Math.round(clampNum(obj.vy, -1200, 1200, 0)),
      f: obj.f === -1 ? -1 : 1,
      hp: Math.round(clampNum(obj.hp, 0, 9_999_999, 100)),
      mhp: Math.round(clampNum(obj.mhp, 1, 9_999_999, 100)),
      lv: Math.round(clampNum(obj.lv, 1, 999, 1)),
      st: ALLOWED_ANIMS.has(anim) ? anim : 'idle',
      wi: Math.round(clampNum(obj.wi, 0, 16, 0)),
      t: 'ws',
    };
    if (obj.bye === true) pkt.bye = true;
    return { senderId: id, kind: 'state', packet: pkt };
  }

  if (kind === 'fx') {
    const fxKind = cleanStr(obj.fk, 12, 'slash');
    if (!ALLOWED_FX_KINDS.has(fxKind)) return null;
    const color = cleanStr(obj.col, 16, '#22d3ee');
    return {
      senderId: id,
      kind: 'fx',
      packet: {
        v: 4,
        kind: 'fx',
        id,
        fk: fxKind,
        x: Math.round(clampNum(obj.x, -100_000, 200_000, 0)),
        y: Math.round(clampNum(obj.y, -100_000, 200_000, 0)),
        ang: Math.round(clampNum(obj.ang, -10, 10, 0) * 100) / 100,
        rad: Math.round(clampNum(obj.rad, 8, 320, 52)),
        col: /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#22d3ee',
        spd: Math.round(clampNum(obj.spd, 60, 900, 420)),
      },
    };
  }

  if (kind === 'hit') {
    const cls = cleanStr(obj.c, 12, 'warrior');
    const eid = cleanStr(obj.eid, 64);
    if (!eid) return null;
    return {
      senderId: id,
      kind: 'hit',
      packet: {
        v: 4,
        kind: 'hit',
        id,
        n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
        c: ALLOWED_CLASSES.has(cls) ? cls : 'warrior',
        eid,
        ex: Math.round(clampNum(obj.ex, -100_000, 200_000, 0)),
        ey: Math.round(clampNum(obj.ey, -100_000, 200_000, 0)),
        dmg: Math.round(clampNum(obj.dmg, 1, MAX_PVE_DMG_PER_HIT, 1)),
        crit: Boolean(obj.crit),
        mag: Boolean(obj.mag),
        fx: Math.round(clampNum(obj.fx, -100_000, 200_000, 0)),
        fy: Math.round(clampNum(obj.fy, -100_000, 200_000, 0)),
        ang: Math.round(clampNum(obj.ang, -10, 10, 0) * 100) / 100,
      },
    };
  }

  if (kind === 'enemies_sync') {
    if (!Array.isArray(obj.list)) return null;
    const cleanList: unknown[] = [];
    const maxItems = Math.min(40, obj.list.length);
    for (let i = 0; i < maxItems; i++) {
      const item = obj.list[i];
      if (!Array.isArray(item) || item.length < 10) continue;
      const eid = cleanStr(item[0], 64);
      const ekind = cleanStr(item[1], 32);
      if (!eid || !ekind) continue;
      cleanList.push([
        eid,
        ekind,
        Math.round(clampNum(item[2], -100_000, 200_000, 0)),
        Math.round(clampNum(item[3], -100_000, 200_000, 0)),
        Math.round(clampNum(item[4], 0, 9_999_999, 1)),
        Math.round(clampNum(item[5], 1, 9_999_999, 1)),
        item[6] === -1 ? -1 : 1,
        cleanStr(item[7], 12, 'idle'),
        Math.round(clampNum(item[8], 1, 999, 1)),
        item[9] ? 1 : 0,
      ]);
    }
    const clk = clampNum(obj.clk, 0, 999_999_999, 360);
    return {
      senderId: id,
      kind: 'enemies_sync',
      packet: {
        v: 4,
        kind: 'enemies_sync',
        id,
        wi: Math.round(clampNum(obj.wi, 0, 16, 0)),
        clk: Math.round(clk * 10) / 10,
        list: cleanList,
      },
    };
  }

  if (kind === 'enemy_dead') {
    const eid = cleanStr(obj.eid, 64);
    if (!eid) return null;
    return {
      senderId: id,
      kind: 'enemy_dead',
      packet: {
        v: 4,
        kind: 'enemy_dead',
        id,
        n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
        eid,
        x: Math.round(clampNum(obj.x, -100_000, 200_000, 0)),
        y: Math.round(clampNum(obj.y, -100_000, 200_000, 0)),
        xp: Math.round(clampNum(obj.xp, 0, 500_000, 0)),
        gold: Math.round(clampNum(obj.gold, 0, 500_000, 0)),
        ename: cleanStr(obj.ename, 36, 'Nepřítel'),
      },
    };
  }

  if (kind === 'pvp_hit') {
    const tid = cleanStr(obj.tid, 36);
    if (!PEER_ID_RE.test(tid) || tid === id) return null;
    const cls = cleanStr(obj.c, 12, 'warrior');
    return {
      senderId: id,
      kind: 'pvp_hit',
      targetPeerId: tid,
      packet: {
        v: 4,
        kind: 'pvp_hit',
        id,
        n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
        c: ALLOWED_CLASSES.has(cls) ? cls : 'warrior',
        tid,
        dmg: Math.round(clampNum(obj.dmg, 1, MAX_PVP_DMG_PER_HIT, 1)),
        crit: Boolean(obj.crit),
        mag: Boolean(obj.mag),
        ang: Math.round(clampNum(obj.ang, -10, 10, 0) * 100) / 100,
      },
    };
  }

  if (kind === 'pvp_defeat') {
    const kid = cleanStr(obj.kid, 36);
    if (!PEER_ID_RE.test(kid)) return null;
    return {
      senderId: id,
      kind: 'pvp_defeat',
      packet: {
        v: 4,
        kind: 'pvp_defeat',
        id,
        n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
        kid,
        kn: cleanStr(obj.kn, 16, 'Vítěz') || 'Vítěz',
        bounty: Math.round(clampNum(obj.bounty, 0, 100_000, 0)),
      },
    };
  }

  if (kind === 'diplomacy') {
    const tid = cleanStr(obj.tid, 36);
    const mode = cleanStr(obj.mode, 10);
    if (!PEER_ID_RE.test(tid) || tid === id || !ALLOWED_DIPLO.has(mode)) return null;
    return {
      senderId: id,
      kind: 'diplomacy',
      targetPeerId: tid,
      packet: {
        v: 4,
        kind: 'diplomacy',
        id,
        n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
        tid,
        mode,
      },
    };
  }

  if (kind === 'kingdom_sync') {
    const owned = Boolean(obj.owned);
    if (!owned) {
      return {
        senderId: id,
        kind: 'kingdom_sync',
        packet: { v: 4, kind: 'kingdom_sync', id, owned: false },
      };
    }
    const plotId = cleanStr(obj.plotId, 24, 'meadow_vale');
    const safePlot = ALLOWED_PLOTS.has(plotId) ? plotId : 'meadow_vale';
    const rawBuildings = Array.isArray(obj.buildings) ? obj.buildings : [];
    const buildings: string[] = [];
    for (let i = 0; i < Math.min(18, rawBuildings.length); i++) {
      const b = cleanStr(rawBuildings[i], 28);
      if (b) buildings.push(b);
    }
    const rawHealth = obj.bh && typeof obj.bh === 'object' && !Array.isArray(obj.bh)
      ? (obj.bh as Record<string, unknown>)
      : {};
    const bh: Record<string, number> = {};
    for (const b of buildings) {
      bh[b] = Math.round(clampNum(rawHealth[b], 0, 100, 100));
    }
    const rawPlacements = Array.isArray(obj.pl) ? obj.pl : [];
    const pl: { id: string; gridX: number; gridY: number }[] = [];
    for (let i = 0; i < Math.min(18, rawPlacements.length); i++) {
      const p = rawPlacements[i];
      if (!p || typeof p !== 'object') continue;
      const po = p as Record<string, unknown>;
      const bid = cleanStr(po.id, 28);
      if (!bid) continue;
      pl.push({
        id: bid,
        gridX: Math.round(clampNum(po.gridX, 0, 12, 4)),
        gridY: Math.round(clampNum(po.gridY, 0, 12, 3)),
      });
    }
    return {
      senderId: id,
      kind: 'kingdom_sync',
      packet: {
        v: 4,
        kind: 'kingdom_sync',
        id,
        owned: true,
        ownerName: cleanStr(obj.ownerName, 16, 'Vládce') || 'Vládce',
        name: cleanStr(obj.name, 26, 'Království') || 'Království',
        plotId: safePlot,
        tx: Math.round(clampNum(obj.tx, 0, 2500, 835)),
        ty: Math.round(clampNum(obj.ty, 0, 2500, 1140)),
        buildings,
        bh,
        pl,
        gar: Math.round(clampNum(obj.gar, 0, 500, 0)),
        lv: Math.round(clampNum(obj.lv, 1, 999, 40)),
        karma: Math.round(clampNum(obj.karma, -200, 200, 0)),
      },
    };
  }

  if (kind === 'kingdom_hit') {
    const tid = cleanStr(obj.tid, 36);
    const bid = cleanStr(obj.bid, 28);
    if (!PEER_ID_RE.test(tid) || tid === id || !bid) return null;
    return {
      senderId: id,
      kind: 'kingdom_hit',
      targetPeerId: tid,
      packet: {
        v: 4,
        kind: 'kingdom_hit',
        id,
        n: cleanStr(obj.n, 16, 'Útočník') || 'Útočník',
        tid,
        bid,
        pct: Math.round(clampNum(obj.pct, 1, 25, 8) * 10) / 10,
      },
    };
  }

  if (kind === 'ping_beacon') {
    const lbl = cleanStr(obj.lbl, 40);
    const pkt: Record<string, unknown> = {
      v: 4,
      kind: 'ping_beacon',
      id,
      n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
      x: Math.round(clampNum(obj.x, -100_000, 200_000, 0)),
      y: Math.round(clampNum(obj.y, -100_000, 200_000, 0)),
    };
    if (lbl) pkt.lbl = lbl;
    return { senderId: id, kind: 'ping_beacon', packet: pkt };
  }

  if (kind === 'chat') {
    const txt = cleanStr(obj.txt, 140);
    if (!txt) return null;
    return {
      senderId: id,
      kind: 'chat',
      packet: {
        v: 4,
        kind: 'chat',
        id,
        n: cleanStr(obj.n, 16, 'Hrdina') || 'Hrdina',
        txt,
      },
    };
  }

  return null;
}

function sendRoomSnapshotToClient(room: RelayRoom, client: RelayClient) {
  const relationsObj: Record<string, 'ally' | 'war'> = {};
  for (const [k, v] of room.relations.entries()) relationsObj[k] = v;

  const states: Record<string, unknown>[] = [];
  for (const [pid, st] of room.latestStates.entries()) {
    if (pid !== client.peerId) states.push(st);
  }
  const kingdoms: Record<string, unknown>[] = [];
  for (const [pid, kd] of room.kingdoms.entries()) {
    if (pid !== client.peerId) kingdoms.push(kd);
  }

  sendPacketToClient(client, {
    v: 4,
    kind: 'room_snapshot',
    roomCode: room.code,
    hostPeerId: room.hostPeerId,
    roomClockSec: getLiveRoomClockSec(room),
    players: room.clients.size,
    states,
    kingdoms,
    relations: relationsObj,
  });
}

function registerClientInRoom(room: RelayRoom, client: RelayClient) {
  const existing = room.clients.get(client.peerId);
  if (existing) {
    closeClient(existing);
    room.clients.delete(client.peerId);
  }
  room.clients.set(client.peerId, client);
  room.lastActivityAt = Date.now();

  let hostChanged = false;
  if (!room.hostPeerId || !room.clients.has(room.hostPeerId)) {
    room.hostPeerId = client.peerId;
    hostChanged = true;
  }

  sendRoomSnapshotToClient(room, client);

  if (hostChanged) {
    broadcastToRoom(room, null, {
      v: 4,
      kind: 'room_meta',
      roomCode: room.code,
      hostPeerId: room.hostPeerId,
      roomClockSec: getLiveRoomClockSec(room),
      players: room.clients.size,
    });
  }
}

function unregisterClientFromRoom(room: RelayRoom, peerId: string, client: RelayClient) {
  clearInterval(client.keepAliveTimer);
  releaseClientIpOnce(client);
  if (room.clients.get(peerId) !== client) return;

  room.clients.delete(peerId);
  room.latestStates.delete(peerId);
  room.kingdoms.delete(peerId);
  room.lastActivityAt = Date.now();

  broadcastToRoom(room, peerId, { v: 4, kind: 'state', id: peerId, bye: true });

  if (room.hostPeerId === peerId) {
    const nextHost = room.clients.keys().next().value ?? null;
    room.hostPeerId = nextHost;
    if (nextHost) {
      broadcastToRoom(room, null, {
        v: 4,
        kind: 'room_meta',
        roomCode: room.code,
        hostPeerId: room.hostPeerId,
        roomClockSec: getLiveRoomClockSec(room),
        players: room.clients.size,
      });
    }
  }
}

function processIncomingRoomPacket(
  room: RelayRoom,
  senderClient: RelayClient | undefined,
  rawObj: unknown,
  byteLen: number
): 'ok' | 'invalid' | 'rate_limited' {
  const clean = sanitizeRelayPacket(rawObj);
  if (!clean) return 'invalid';

  // Prevent peerId impersonation on authenticated WebSocket connections
  if (senderClient && clean.senderId !== senderClient.peerId) {
    return 'invalid';
  }

  const now = Date.now();
  const client = senderClient ?? room.clients.get(clean.senderId);
  if (client) {
    if (now - client.rateWindowStart >= RATE_WINDOW_MS) {
      client.rateWindowStart = now;
      client.rateCount = 0;
      client.rateBytes = 0;
    }
    client.rateCount++;
    client.rateBytes += byteLen;
    if (client.rateCount > MAX_PACKETS_PER_SEC || client.rateBytes > MAX_BYTES_PER_SEC) {
      return 'rate_limited';
    }

    // Chat flood protection (max 4 messages per 5s)
    if (clean.kind === 'chat') {
      if (now - client.chatWindowStart >= CHAT_WINDOW_MS) {
        client.chatWindowStart = now;
        client.chatCount = 0;
      }
      client.chatCount++;
      if (client.chatCount > MAX_CHAT_PER_WINDOW) {
        return 'rate_limited';
      }
    }

    // Anti-cheat PvP & Siege hit-rate caps per second
    if (clean.kind === 'pvp_hit' || clean.kind === 'kingdom_hit') {
      if (now - client.pvpWindowStart >= RATE_WINDOW_MS) {
        client.pvpWindowStart = now;
        client.pvpHitCount = 0;
        client.siegeHitCount = 0;
      }
      if (clean.kind === 'pvp_hit') {
        client.pvpHitCount++;
        if (client.pvpHitCount > MAX_PVP_HITS_PER_SEC) return 'rate_limited';
      } else {
        client.siegeHitCount++;
        if (client.siegeHitCount > MAX_SIEGE_HITS_PER_SEC) return 'rate_limited';
      }
    }
  }

  room.lastActivityAt = now;

  // Handle RTT ping directly back to sender without broadcasting
  if (clean.kind === 'ws_ping') {
    if (client) sendPacketToClient(client, clean.packet);
    return 'ok';
  }

  // Enforce server-authoritative PvP diplomacy on pvp_hit & kingdom_hit!
  if ((clean.kind === 'pvp_hit' || clean.kind === 'kingdom_hit') && clean.targetPeerId) {
    const rel = room.relations.get(relationKey(clean.senderId, clean.targetPeerId)) ?? 'ally';
    if (rel !== 'war') {
      return 'ok'; // Silently ignore friendly-fire if not at war
    }
  }

  if (clean.kind === 'diplomacy' && clean.targetPeerId) {
    const mode = clean.packet.mode as 'ally' | 'war';
    room.relations.set(relationKey(clean.senderId, clean.targetPeerId), mode);
    broadcastToRoom(room, null, clean.packet);
    return 'ok';
  }

  if (clean.kind === 'state') {
    if (clean.packet.bye) {
      room.latestStates.delete(clean.senderId);
      room.kingdoms.delete(clean.senderId);
    } else {
      room.latestStates.set(clean.senderId, clean.packet);
    }
  } else if (clean.kind === 'kingdom_sync') {
    if (clean.packet.owned) {
      room.kingdoms.set(clean.senderId, clean.packet);
    } else {
      room.kingdoms.delete(clean.senderId);
    }
  } else if (clean.kind === 'enemies_sync') {
    // Only the room host updates authoritative room clock & enemy snapshot
    if (room.hostPeerId && clean.senderId !== room.hostPeerId) {
      return 'ok';
    }
    if (typeof clean.packet.clk === 'number') {
      room.roomClockSec = clean.packet.clk;
      room.clockUpdatedAtMs = now;
    }
  }

  broadcastToRoom(room, clean.senderId, clean.packet);
  return 'ok';
}

function readSmallJsonBody(
  req: IncomingMessage
): Promise<{ ok: true; data: unknown; bytes: number } | { ok: false; status: number; error: string }> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const finish = (
      res: { ok: true; data: unknown; bytes: number } | { ok: false; status: number; error: string }
    ) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };

    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > MAX_BODY_BYTES) {
        finish({ ok: false, status: 413, error: 'Paket je příliš velký (limit 16 KB).' });
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const data = text ? JSON.parse(text) : {};
        finish({ ok: true, data, bytes: total });
      } catch {
        finish({ ok: false, status: 400, error: 'Neplatný JSON paket.' });
      }
    });

    req.on('error', () => {
      finish({ ok: false, status: 400, error: 'Chyba čtení požadavku.' });
    });
  });
}

/**
 * Attaches the native RFC 6455 full-duplex WebSocket server at `/api/coop/ws` to an HTTP server.
 * Zero external dependencies, TCP_NODELAY enabled for minimal latency!
 */
export function attachCoopWebSocketServer(server: HttpServer) {
  const marker = '__pritmiCoopWsAttached';
  if ((server as unknown as Record<string, boolean>)[marker]) return;
  (server as unknown as Record<string, boolean>)[marker] = true;

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/coop/ws')) return; // Leave Vite HMR / other upgrades untouched

    const reject = (statusLine: string) => {
      try {
        socket.write(`HTTP/1.1 ${statusLine}\r\nConnection: close\r\n\r\n`);
      } catch {
        // Ignore
      }
      socket.destroy();
    };

    const wsKey = req.headers['sec-websocket-key'];
    if (typeof wsKey !== 'string' || !wsKey) {
      reject('400 Bad Request');
      return;
    }

    const parsedUrl = new URL(rawUrl, 'http://localhost');
    const code = cleanStr(parsedUrl.searchParams.get('room'), 8).toUpperCase();
    const peerId = cleanStr(parsedUrl.searchParams.get('peerId'), 36);
    if (!ROOM_CODE_RE.test(code) || !PEER_ID_RE.test(peerId)) {
      reject('400 Bad Request');
      return;
    }

    const room = getOrCreateRoom(code);
    if (!room.clients.has(peerId) && room.clients.size >= MAX_PEERS_PER_ROOM) {
      reject('409 Conflict');
      return;
    }

    const clientIp = getClientIp(req);
    if (!tryAcquireIpConnection(clientIp)) {
      reject('429 Too Many Requests');
      return;
    }

    const acceptKey = crypto.createHash('sha1').update(wsKey + WS_GUID).digest('base64');
    // Disable Nagle's algorithm so tiny game packets flush immediately (<1ms kernel delay)
    if (typeof (socket as unknown as { setNoDelay?: (b: boolean) => void }).setNoDelay === 'function') {
      (socket as unknown as { setNoDelay: (b: boolean) => void }).setNoDelay(true);
    }

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${acceptKey}\r\n\r\n`
    );

    const keepAliveTimer = setInterval(() => {
      if (socket.destroyed || !socket.writable) {
        clearInterval(keepAliveTimer);
        return;
      }
      try {
        // WebSocket Ping frame (opcode 0x9)
        socket.write(encodeWsFrame(Buffer.alloc(0), 0x9));
      } catch {
        clearInterval(keepAliveTimer);
      }
    }, 22_000);
    if (typeof keepAliveTimer.unref === 'function') keepAliveTimer.unref();

    const now = Date.now();
    const client: RelayClient = {
      peerId,
      ip: clientIp,
      transport: 'ws',
      socket,
      connectedAt: now,
      rateWindowStart: now,
      rateCount: 0,
      rateBytes: 0,
      chatWindowStart: now,
      chatCount: 0,
      pvpWindowStart: now,
      pvpHitCount: 0,
      siegeHitCount: 0,
      keepAliveTimer,
    };

    registerClientInRoom(room, client);

    let rxBuf: Buffer = head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);

    const processFrames = () => {
      while (rxBuf.length >= 2) {
        const b0 = rxBuf[0];
        const b1 = rxBuf[1];
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let payloadLen = b1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (rxBuf.length < 4) return;
          payloadLen = rxBuf.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (rxBuf.length < 10) return;
          const bigLen = rxBuf.readBigUInt64BE(2);
          if (bigLen > BigInt(MAX_BODY_BYTES)) {
            socket.destroy();
            return;
          }
          payloadLen = Number(bigLen);
          offset = 10;
        }

        if (payloadLen > MAX_BODY_BYTES) {
          socket.destroy();
          return;
        }

        const maskLen = masked ? 4 : 0;
        const totalLen = offset + maskLen + payloadLen;
        if (rxBuf.length < totalLen) return;

        let payload = rxBuf.subarray(offset + maskLen, totalLen);
        if (masked) {
          const mask = rxBuf.subarray(offset, offset + 4);
          const unmasked = Buffer.allocUnsafe(payloadLen);
          for (let i = 0; i < payloadLen; i++) {
            unmasked[i] = payload[i] ^ mask[i & 3];
          }
          payload = unmasked;
        }
        rxBuf = rxBuf.subarray(totalLen);

        if (opcode === 0x8) {
          // Close frame
          try {
            socket.write(encodeWsFrame(Buffer.alloc(0), 0x8));
          } catch {
            // Ignore
          }
          socket.end();
          return;
        }
        if (opcode === 0x9) {
          // Ping -> Pong
          try {
            socket.write(encodeWsFrame(payload, 0xa));
          } catch {
            // Ignore
          }
          continue;
        }
        if (opcode === 0xa) {
          // Pong
          continue;
        }
        if (opcode === 0x1 || opcode === 0x2) {
          try {
            const parsed = JSON.parse(payload.toString('utf8'));
            processIncomingRoomPacket(room, client, parsed, payloadLen);
          } catch {
            // Ignore malformed JSON frame
          }
        }
      }
    };

    if (rxBuf.length > 0) processFrames();

    socket.on('data', (chunk: Buffer) => {
      rxBuf = rxBuf.length > 0 ? Buffer.concat([rxBuf, chunk]) : chunk;
      if (rxBuf.length > MAX_BODY_BYTES * 4) {
        socket.destroy();
        return;
      }
      processFrames();
    });

    const onCleanup = () => unregisterClientFromRoom(room, peerId, client);
    socket.on('close', onCleanup);
    socket.on('error', onCleanup);
  });
}

/**
 * HTTP middleware for `/api/coop/*` (Room Creation, Health, and SSE/POST Fallback).
 */
export function handleCoopRelayRequest(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
) {
  const rawUrl = req.url || '';
  if (!rawUrl.startsWith('/api/coop')) {
    next();
    return;
  }

  const parsedUrl = new URL(rawUrl, 'http://localhost');
  const pathname = parsedUrl.pathname;
  const method = (req.method || 'GET').toUpperCase();

  // 1. Health & lightweight capacity check
  if (method === 'GET' && pathname === '/api/coop/health') {
    let totalPeers = 0;
    for (const r of rooms.values()) totalPeers += r.clients.size;
    sendJson(res, 200, {
      ok: true,
      rooms: rooms.size,
      peers: totalPeers,
      wsSupported: true,
      maxBandwidthMbps: 2,
    });
    return;
  }

  // 2. Create a new ephemeral 6-character room (IP rate-limited against public spam)
  if (method === 'POST' && pathname === '/api/coop/rooms') {
    const clientIp = getClientIp(req);
    if (!checkIpRoomCreateAllowed(clientIp)) {
      sendJson(res, 429, {
        ok: false,
        error: 'Příliš mnoho pokusů o založení místnosti. Zkus to prosím za chvíli.',
      });
      return;
    }
    pruneIdleRooms();
    const code = generateRoomCode();
    getOrCreateRoom(code);
    sendJson(res, 200, {
      ok: true,
      roomCode: code,
      maxPlayers: MAX_PEERS_PER_ROOM,
      wsPath: '/api/coop/ws',
      maxBandwidthMbps: 2,
    });
    return;
  }

  // 3. SSE Fallback stream: GET /api/coop/rooms/:code/stream?peerId=...
  const streamMatch = pathname.match(/^\/api\/coop\/rooms\/([A-Za-z0-9]{4,8})\/stream$/);
  if (method === 'GET' && streamMatch) {
    const code = streamMatch[1].toUpperCase();
    if (!ROOM_CODE_RE.test(code)) {
      sendJson(res, 400, { ok: false, error: 'Neplatný kód místnosti.' });
      return;
    }
    const peerId = cleanStr(parsedUrl.searchParams.get('peerId'), 36);
    if (!PEER_ID_RE.test(peerId)) {
      sendJson(res, 400, { ok: false, error: 'Neplatné ID hráče.' });
      return;
    }

    const room = getOrCreateRoom(code);
    if (!room.clients.has(peerId) && room.clients.size >= MAX_PEERS_PER_ROOM) {
      sendJson(res, 409, { ok: false, error: `Místnost ${code} je plná (max ${MAX_PEERS_PER_ROOM} hráčů).` });
      return;
    }

    const clientIp = getClientIp(req);
    if (!tryAcquireIpConnection(clientIp)) {
      sendJson(res, 429, { ok: false, error: 'Příliš mnoho aktivních spojení z jedné sítě.' });
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    if (typeof (res as unknown as { flushHeaders?: () => void }).flushHeaders === 'function') {
      (res as unknown as { flushHeaders: () => void }).flushHeaders();
    }

    const keepAliveTimer = setInterval(() => {
      if (res.writableEnded || res.destroyed) {
        clearInterval(keepAliveTimer);
        return;
      }
      try {
        res.write(': ka\n\n');
      } catch {
        clearInterval(keepAliveTimer);
      }
    }, 20_000);
    if (typeof keepAliveTimer.unref === 'function') keepAliveTimer.unref();

    const now = Date.now();
    const client: RelayClient = {
      peerId,
      ip: clientIp,
      transport: 'sse',
      res,
      connectedAt: now,
      rateWindowStart: now,
      rateCount: 0,
      rateBytes: 0,
      chatWindowStart: now,
      chatCount: 0,
      pvpWindowStart: now,
      pvpHitCount: 0,
      siegeHitCount: 0,
      keepAliveTimer,
    };

    res.write(`event: ready\ndata: ${JSON.stringify({ roomCode: code, players: room.clients.size + 1 })}\n\n`);
    registerClientInRoom(room, client);

    req.on('close', () => {
      unregisterClientFromRoom(room, peerId, client);
    });
    return;
  }

  // 4. HTTP POST fallback: POST /api/coop/rooms/:code/send
  const sendMatch = pathname.match(/^\/api\/coop\/rooms\/([A-Za-z0-9]{4,8})\/send$/);
  if (method === 'POST' && sendMatch) {
    const code = sendMatch[1].toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      sendJson(res, 404, { ok: false, error: 'Místnost neexistuje nebo již vypršela.' });
      return;
    }

    void readSmallJsonBody(req).then((parsed) => {
      if (!parsed.ok) {
        sendJson(res, parsed.status, { ok: false, error: parsed.error });
        return;
      }
      const status = processIncomingRoomPacket(room, undefined, parsed.data, parsed.bytes);
      if (status === 'invalid') {
        sendJson(res, 400, { ok: false, error: 'Neplatný obsah paketu.' });
        return;
      }
      if (status === 'rate_limited') {
        res.writeHead(429);
        res.end();
        return;
      }
      res.writeHead(204);
      res.end();
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Neznámý Co-op endpoint.' });
}
