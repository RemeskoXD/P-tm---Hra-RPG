import {
  EnemyEntity,
  EnemyKind,
  HeroClassId,
  OwnKingdomBuildingId,
  OwnKingdomPlotId,
  PlayerState,
  RemotePeerDiplomacy,
  RemotePeerKingdomState,
  RemotePeerState,
} from './types';
import { ENEMY_DEFS, getOwnKingdomPlot } from './data';

/**
 * Přítmí Fast Online WebSocket (Full-Duplex, <15ms), WebRTC P2P, Local LAN & Bluetooth Co-op/PvP.
 * - Full-duplex WebSocket (/api/coop/ws) with automatic SSE fallback & reconnect.
 * - Host-authoritative shared world sync: clock, enemies, live FX, multi-player kingdoms,
 *   and player-to-player diplomacy (Co-op Allies vs. PvP War & Kingdom Siege!).
 */
export const PRITMI_BT_SERVICE_UUID = '7b4e1000-8f2a-4c31-9e0b-5d9a3f110001';
export const PRITMI_BT_STATE_CHAR_UUID = '7b4e1001-8f2a-4c31-9e0b-5d9a3f110001';
export const MAX_COOP_PLAYERS = 8;
export const MAX_REMOTE_PEERS = MAX_COOP_PLAYERS - 1;

const P2P_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export type EnemySyncTuple = [
  id: string,
  kind: EnemyKind,
  x: number,
  y: number,
  hp: number,
  maxHp: number,
  facing: number,
  state: string,
  level: number,
  isBoss: 0 | 1,
];

export interface PlayerSyncPacket {
  v: 3 | 4;
  kind?: 'state';
  id: string;
  n: string;
  c: HeroClassId;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  f: number;
  hp: number;
  mhp: number;
  lv: number;
  st: 'idle' | 'walk' | 'attack' | 'cast';
  wi?: number;
  t?: 'ws' | 'relay' | 'p2p' | 'bt' | 'local';
  bye?: boolean;
}

export interface CoopFxPacket {
  v: 4;
  kind: 'fx';
  id: string;
  fk: 'slash' | 'ring' | 'proj';
  x: number;
  y: number;
  ang: number;
  rad: number;
  col: string;
  spd?: number;
}

export interface CoopHitPacket {
  v: 3 | 4;
  kind: 'hit';
  id: string;
  n: string;
  c: HeroClassId;
  eid: string;
  ex: number;
  ey: number;
  dmg: number;
  crit: boolean;
  mag: boolean;
  fx: number;
  fy: number;
  ang: number;
}

export interface CoopEnemiesSyncPacket {
  v: 4;
  kind: 'enemies_sync';
  id: string;
  wi: number;
  clk: number;
  list: EnemySyncTuple[];
}

export interface CoopEnemyDeadPacket {
  v: 4;
  kind: 'enemy_dead';
  id: string;
  n: string;
  eid: string;
  x: number;
  y: number;
  xp: number;
  gold: number;
  ename: string;
}

export interface CoopPvpHitPacket {
  v: 4;
  kind: 'pvp_hit';
  id: string;
  n: string;
  c: HeroClassId;
  tid: string;
  dmg: number;
  crit: boolean;
  mag: boolean;
  ang: number;
}

export interface CoopPvpDefeatPacket {
  v: 4;
  kind: 'pvp_defeat';
  id: string;
  n: string;
  kid: string;
  kn: string;
  bounty: number;
}

export interface CoopDiplomacyPacket {
  v: 4;
  kind: 'diplomacy';
  id: string;
  n: string;
  tid: string;
  mode: RemotePeerDiplomacy;
}

export interface CoopKingdomSyncPacket {
  v: 4;
  kind: 'kingdom_sync';
  id: string;
  owned: boolean;
  ownerName?: string;
  name?: string;
  plotId?: OwnKingdomPlotId;
  tx?: number;
  ty?: number;
  buildings?: OwnKingdomBuildingId[];
  bh?: Partial<Record<OwnKingdomBuildingId, number>>;
  pl?: { id: OwnKingdomBuildingId; gridX: number; gridY: number }[];
  gar?: number;
  lv?: number;
  karma?: number;
}

export interface CoopKingdomHitPacket {
  v: 4;
  kind: 'kingdom_hit';
  id: string;
  n: string;
  tid: string;
  bid: OwnKingdomBuildingId;
  pct: number;
}

export interface CoopRoomMetaPacket {
  v: 4;
  kind: 'room_meta';
  roomCode: string;
  hostPeerId: string | null;
  roomClockSec: number;
  players: number;
}

export interface CoopRoomSnapshotPacket {
  v: 4;
  kind: 'room_snapshot';
  roomCode: string;
  hostPeerId: string | null;
  roomClockSec: number;
  players: number;
  states: PlayerSyncPacket[];
  kingdoms: CoopKingdomSyncPacket[];
  relations: Record<string, RemotePeerDiplomacy>;
}

export interface CoopPingPacket {
  v: 3 | 4;
  kind: 'ping_beacon';
  id: string;
  n: string;
  x: number;
  y: number;
  lbl?: string;
}

export interface CoopChatPacket {
  v: 3 | 4;
  kind: 'chat';
  id: string;
  n: string;
  txt: string;
}

export interface CoopLatencyPacket {
  v: 3 | 4;
  kind: 'lat_ping' | 'lat_pong' | 'ws_ping' | 'ws_pong';
  id: string;
  ts: number;
}

export type CoopWirePacket =
  | PlayerSyncPacket
  | CoopFxPacket
  | CoopHitPacket
  | CoopEnemiesSyncPacket
  | CoopEnemyDeadPacket
  | CoopPvpHitPacket
  | CoopPvpDefeatPacket
  | CoopDiplomacyPacket
  | CoopKingdomSyncPacket
  | CoopKingdomHitPacket
  | CoopRoomMetaPacket
  | CoopRoomSnapshotPacket
  | CoopPingPacket
  | CoopChatPacket
  | CoopLatencyPacket;

export interface CoopChatMessage {
  id: string;
  peerId: string;
  senderName: string;
  text: string;
  atMs: number;
  isSelf: boolean;
}

export type CoopIncomingEvent =
  | {
      type: 'hit';
      peerId: string;
      peerName: string;
      heroClass: HeroClassId;
      enemyId: string;
      enemyX: number;
      enemyY: number;
      dmg: number;
      isCrit: boolean;
      isMagic: boolean;
      fromX: number;
      fromY: number;
      angle: number;
    }
  | {
      type: 'fx';
      peerId: string;
      fxKind: 'slash' | 'ring' | 'proj';
      x: number;
      y: number;
      angle: number;
      radius: number;
      color: string;
      speed?: number;
    }
  | {
      type: 'enemies_sync';
      hostPeerId: string;
      worldIndex: number;
      roomClockSec: number;
      list: EnemySyncTuple[];
    }
  | {
      type: 'enemy_dead';
      peerId: string;
      peerName: string;
      enemyId: string;
      x: number;
      y: number;
      xp: number;
      gold: number;
      enemyName: string;
    }
  | {
      type: 'pvp_hit';
      attackerPeerId: string;
      attackerName: string;
      heroClass: HeroClassId;
      dmg: number;
      isCrit: boolean;
      isMagic: boolean;
      angle: number;
    }
  | {
      type: 'pvp_defeat';
      victimPeerId: string;
      victimName: string;
      killerPeerId: string;
      killerName: string;
      bounty: number;
    }
  | {
      type: 'diplomacy';
      actorPeerId: string;
      actorName: string;
      targetPeerId: string;
      mode: RemotePeerDiplomacy;
    }
  | {
      type: 'kingdoms_updated';
    }
  | {
      type: 'kingdom_hit';
      attackerPeerId: string;
      attackerName: string;
      targetPeerId: string;
      buildingId: OwnKingdomBuildingId;
      pctDmg: number;
    }
  | {
      type: 'clock_sync';
      roomClockSec: number;
    }
  | {
      type: 'ping_beacon';
      peerId: string;
      peerName: string;
      x: number;
      y: number;
      label?: string;
    }
  | {
      type: 'chat';
      message: CoopChatMessage;
    }
  | {
      type: 'peer_connected';
      peerName?: string;
      transport: 'ws' | 'relay' | 'p2p' | 'bt' | 'local';
    }
  | {
      type: 'peer_disconnected';
      peerName?: string;
    }
  | {
      type: 'status';
    };

export type BluetoothCoopStatus =
  | 'disconnected'
  | 'scanning'
  | 'p2p_waiting_answer'
  | 'connected_ws'
  | 'connected_relay'
  | 'connected_p2p'
  | 'connected_bt'
  | 'local_lobby'
  | 'simulated_ally'
  | 'error';

interface BlePeerLink {
  deviceName: string;
  characteristic: { writeValueWithoutResponse?: (data: BufferSource) => Promise<void> };
}

interface P2PPeerLink {
  id: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  remotePeerId?: string;
  latencyMs?: number;
  open: boolean;
}

const SIM_ROSTER: { name: string; heroClass: HeroClassId }[] = [
  { name: 'Kael (Bojovník)', heroClass: 'warrior' },
  { name: 'Sera (Mág)', heroClass: 'mage' },
  { name: 'Torin (Lukostřelec)', heroClass: 'archer' },
  { name: 'Bran (Paladin)', heroClass: 'warrior' },
  { name: 'Mira (Čarodějka)', heroClass: 'mage' },
  { name: 'Lukas (Stopař)', heroClass: 'archer' },
  { name: 'Helena (Rytířka)', heroClass: 'warrior' },
];

function relationKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

// === Compact Base64URL + deflate-raw compression for WebRTC P2P codes ===

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(bin)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const norm = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const full = norm + pad;
  if (typeof atob === 'function') {
    const bin = atob(full);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(full, 'base64'));
}

async function compressBytes(input: Uint8Array): Promise<{ data: Uint8Array; compressed: boolean }> {
  if (typeof CompressionStream === 'undefined') {
    return { data: input, compressed: false };
  }
  try {
    const cs = new CompressionStream('deflate-raw');
    const outPromise = new Response(cs.readable).arrayBuffer();
    const writer = cs.writable.getWriter();
    await writer.write(input as unknown as BufferSource);
    await writer.close();
    const out = new Uint8Array(await outPromise);
    return out.length < input.length ? { data: out, compressed: true } : { data: input, compressed: false };
  } catch {
    return { data: input, compressed: false };
  }
}

async function decompressBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Tento prohlížeč nepodporuje dekompresi kódu.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const outPromise = new Response(ds.readable).arrayBuffer();
  const writer = ds.writable.getWriter();
  await writer.write(input as unknown as BufferSource);
  await writer.close();
  return new Uint8Array(await outPromise);
}

export function extractRoomCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/[?&#]coop_room=([A-Za-z0-9]{4,8})/i);
  if (urlMatch?.[1]) return urlMatch[1].toUpperCase();
  const cleaned = trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (/^[A-Z0-9]{4,8}$/.test(cleaned)) return cleaned;
  return '';
}

export async function encodeP2PSignalCode(
  kind: 'offer' | 'answer',
  desc: { type: RTCSdpType; sdp?: string }
): Promise<string> {
  const payload = JSON.stringify({ t: desc.type === 'offer' ? 'o' : 'a', s: desc.sdp ?? '' });
  const rawBytes = new TextEncoder().encode(payload);
  const { data, compressed } = await compressBytes(rawBytes);
  const prefix =
    kind === 'offer'
      ? compressed
        ? 'P2P1Z-'
        : 'P2P1-'
      : compressed
        ? 'P2P2Z-'
        : 'P2P2-';
  return `${prefix}${bytesToBase64Url(data)}`;
}

export function extractP2PSignalCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/[?&#]p2p_offer=([A-Za-z0-9_-]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  const codeMatch = trimmed.match(/(P2P[12]Z?-[A-Za-z0-9_-]+)/);
  if (codeMatch?.[1]) return codeMatch[1];
  return trimmed.replace(/\s+/g, '');
}

export async function decodeP2PSignalCode(
  rawInput: string
): Promise<{ type: RTCSdpType; sdp: string }> {
  const code = extractP2PSignalCode(rawInput);
  if (!code) throw new Error('Kód pozvánky je prázdný.');

  let compressed = false;
  let body = '';
  if (code.startsWith('P2P1Z-') || code.startsWith('P2P2Z-')) {
    compressed = true;
    body = code.slice(6);
  } else if (code.startsWith('P2P1-') || code.startsWith('P2P2-')) {
    compressed = false;
    body = code.slice(5);
  } else {
    throw new Error('Neplatný formát P2P kódu (očekáván kód začínající P2P1- nebo P2P2-).');
  }

  const bytes = base64UrlToBytes(body);
  const plainBytes = compressed ? await decompressBytes(bytes) : bytes;
  const parsed = JSON.parse(new TextDecoder().decode(plainBytes)) as { t?: string; s?: string };
  if (!parsed.s || (parsed.t !== 'o' && parsed.t !== 'a')) {
    throw new Error('P2P kód je poškozený nebo neúplný.');
  }
  return {
    type: parsed.t === 'o' ? 'offer' : 'answer',
    sdp: parsed.s,
  };
}

function waitForIceGatheringComplete(pc: RTCPeerConnection, timeoutMs = 1500): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

export class BluetoothCoopManager {
  public status: BluetoothCoopStatus = 'disconnected';
  public deviceName = '';
  public lastError = '';
  public peers: RemotePeerState[] = [];
  public localPeerId: string;
  public localLobbyActive = false;
  public chatMessages: CoopChatMessage[] = [];
  public pendingOfferCode = '';
  public pendingAnswerCode = '';
  public relayRoomCode = '';
  public relayConnected = false;
  public wsConnected = false;
  public wsLatencyMs?: number;
  public hostPeerId: string | null = null;
  public remoteKingdoms: Map<string, RemotePeerKingdomState> = new Map();
  public peerDiplomacy: Map<string, RemotePeerDiplomacy> = new Map();

  private bleLinks: BlePeerLink[] = [];
  private p2pLinks: P2PPeerLink[] = [];
  private pendingHostLink: P2PPeerLink | null = null;
  private ws: WebSocket | null = null;
  private wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalLeave = false;
  private relayEventSource: EventSource | null = null;
  private localChannel: BroadcastChannel | null = null;
  private peerLastSeenMs: Map<string, number> = new Map();
  private listeners: Set<(ev: CoopIncomingEvent) => void> = new Set();
  private lastSendMs = 0;
  private lastRelaySendMs = 0;
  private lastRelayPayloadSig = '';
  private lastKingdomSyncMs = 0;
  private lastKingdomSig = '';
  private lastEnemySyncMs = 0;
  private lastLatencyPingMs = 0;

  constructor() {
    this.localPeerId = `p_${Math.random().toString(36).slice(2, 9)}`;
  }

  isWebRtcSupported(): boolean {
    return typeof RTCPeerConnection !== 'undefined';
  }

  isWebSocketSupported(): boolean {
    return typeof WebSocket !== 'undefined';
  }

  isWebBluetoothSupported(): boolean {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  isLocalLobbySupported(): boolean {
    return typeof BroadcastChannel !== 'undefined';
  }

  get realHumanPeersCount(): number {
    return this.peers.filter((p) => !p.isSimulated).length;
  }

  get activeP2PCount(): number {
    return this.p2pLinks.filter((l) => l.open).length;
  }

  get isOnlineConnected(): boolean {
    return this.wsConnected || this.relayConnected || this.activeP2PCount > 0 || this.localLobbyActive;
  }

  get isRoomHost(): boolean {
    if (!this.isOnlineConnected) return true;
    if (this.wsConnected || this.relayConnected) {
      return !this.hostPeerId || this.hostPeerId === this.localPeerId;
    }
    // For P2P / local lobby, lowest peerId acts as deterministic host
    const humanIds = [this.localPeerId, ...this.peers.filter((p) => !p.isSimulated).map((p) => p.peerId)].sort();
    return humanIds[0] === this.localPeerId;
  }

  getPeerDiplomacy(peerId: string): RemotePeerDiplomacy {
    return this.peerDiplomacy.get(relationKey(this.localPeerId, peerId)) ?? 'ally';
  }

  isAtWarWithPeer(peerId: string): boolean {
    return this.getPeerDiplomacy(peerId) === 'war';
  }

  subscribe(listener: (ev: CoopIncomingEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(ev: CoopIncomingEvent) {
    for (const fn of this.listeners) {
      try {
        fn(ev);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  encodePacket(
    player: PlayerState,
    maxHp: number,
    transport: 'ws' | 'relay' | 'p2p' | 'bt' | 'local'
  ): PlayerSyncPacket {
    return {
      v: 4,
      kind: 'state',
      id: this.localPeerId,
      n: (player.name || 'Hrdina').slice(0, 14),
      c: player.activeClass,
      x: Math.round(player.x),
      y: Math.round(player.y),
      vx: Math.round(player.vx || 0),
      vy: Math.round(player.vy || 0),
      f: player.facing,
      hp: Math.round(player.hp),
      mhp: Math.round(maxHp),
      lv: player.level,
      st:
        player.animState === 'attack' || player.animState === 'cast' || player.animState === 'walk'
          ? player.animState
          : 'idle',
      wi: player.worldIndex ?? 0,
      t: transport,
    };
  }

  private refreshStatus() {
    if (this.wsConnected) this.status = 'connected_ws';
    else if (this.relayConnected) this.status = 'connected_relay';
    else if (this.p2pLinks.some((l) => l.open)) this.status = 'connected_p2p';
    else if (this.pendingHostLink) this.status = 'p2p_waiting_answer';
    else if (this.bleLinks.length > 0) this.status = 'connected_bt';
    else if (this.localLobbyActive) this.status = 'local_lobby';
    else if (this.peers.some((p) => p.isSimulated)) this.status = 'simulated_ally';
    else this.status = 'disconnected';
    this.emit({ type: 'status' });
  }

  private sendOnlinePacket(pkt: CoopWirePacket) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(pkt));
        return;
      } catch {
        // Fallback below
      }
    }
    if (this.relayConnected && this.relayRoomCode) {
      fetch(`/api/coop/rooms/${encodeURIComponent(this.relayRoomCode)}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pkt),
        keepalive: true,
      }).catch(() => {
        // Ignore transient network errors
      });
    }
  }

  private broadcastWirePacket(pkt: CoopWirePacket) {
    if (this.wsConnected || this.relayConnected) {
      this.sendOnlinePacket(pkt);
    }
    for (const link of this.p2pLinks) {
      if (link.open) this.sendRawToLink(link, pkt);
    }
    if (this.localChannel) {
      try {
        this.localChannel.postMessage(pkt);
      } catch {
        // Ignore
      }
    }
  }

  // === FAST FULL-DUPLEX WEBSOCKET ONLINE ROOM (with automatic SSE fallback) ===

  async createOnlineRoom(): Promise<{ ok: boolean; roomCode?: string; message: string }> {
    try {
      const resp = await fetch('/api/coop/rooms', { method: 'POST' });
      const data = (await resp.json()) as { ok?: boolean; roomCode?: string; error?: string };
      if (!resp.ok || !data.ok || !data.roomCode) {
        return { ok: false, message: data.error || 'Nepodařilo se vytvořit online místnost.' };
      }
      return await this.joinOnlineRoom(data.roomCode);
    } catch {
      return {
        ok: false,
        message: 'Online server není právě dostupný. Zkus Přímé P2P nebo lokální lobby.',
      };
    }
  }

  async joinOnlineRoom(rawCode: string): Promise<{ ok: boolean; roomCode?: string; message: string }> {
    const code = extractRoomCode(rawCode);
    if (!code) {
      return { ok: false, message: 'Zadej platný 6místný kód místnosti (např. K4M8PR) nebo pozvánkový odkaz.' };
    }

    this.leaveOnlineRoom(false);
    this.intentionalLeave = false;

    // 1. Prefer zero-lag full-duplex WebSocket (/api/coop/ws)
    if (this.isWebSocketSupported() && typeof window !== 'undefined' && window.location?.host) {
      const wsRes = await this.connectWebSocketRoom(code);
      if (wsRes.ok) return wsRes;
    }

    // 2. Graceful fallback to SSE + POST if proxy blocks WS upgrades
    return await this.connectSseRoom(code);
  }

  private connectWebSocketRoom(code: string): Promise<{ ok: boolean; roomCode?: string; message: string }> {
    return new Promise((resolve) => {
      let settled = false;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/api/coop/ws?room=${encodeURIComponent(code)}&peerId=${encodeURIComponent(this.localPeerId)}`;
      let sock: WebSocket;
      try {
        sock = new WebSocket(wsUrl);
      } catch {
        resolve({ ok: false, message: 'WebSocket nelze otevřít.' });
        return;
      }

      this.ws = sock;
      const finish = (res: { ok: boolean; roomCode?: string; message: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(res);
      };

      const timer = setTimeout(() => {
        if (!settled) {
          try {
            sock.close();
          } catch {
            // Ignore
          }
          finish({ ok: false, message: 'WebSocket timeout — zkouším záložní přenos…' });
        }
      }, 3200);

      sock.onopen = () => {
        this.relayRoomCode = code;
        this.wsConnected = true;
        this.relayConnected = true;
        this.lastRelayPayloadSig = '';
        this.lastKingdomSig = '';
        this.refreshStatus();
        // Immediate RTT ping
        this.sendOnlinePacket({ v: 4, kind: 'ws_ping', id: this.localPeerId, ts: Date.now() });
        finish({
          ok: true,
          roomCode: code,
          message: `Rychlá online místnost ${code} (WebSocket) je aktivní! Pošli kód nebo odkaz kamarádovi.`,
        });
      };

      sock.onmessage = (ev) => {
        if (typeof ev.data !== 'string') return;
        try {
          const pkt = JSON.parse(ev.data) as CoopWirePacket;
          this.handleIncomingPacket(pkt, 'ws');
        } catch {
          // Ignore malformed packet
        }
      };

      sock.onerror = () => {
        if (!settled) {
          finish({ ok: false, message: 'WebSocket selhal.' });
        }
      };

      sock.onclose = () => {
        const wasOpen = this.wsConnected;
        if (this.ws === sock) this.ws = null;
        this.wsConnected = false;
        if (!settled) {
          finish({ ok: false, message: 'WebSocket se zavřel.' });
          return;
        }
        // Auto-reconnect if disconnected unexpectedly while still in room
        if (wasOpen && !this.intentionalLeave && this.relayRoomCode === code) {
          this.relayConnected = false;
          this.refreshStatus();
          if (this.wsReconnectTimer) clearTimeout(this.wsReconnectTimer);
          this.wsReconnectTimer = setTimeout(() => {
            if (!this.intentionalLeave && this.relayRoomCode === code && !this.wsConnected) {
              void this.connectWebSocketRoom(code);
            }
          }, 1600);
        }
      };
    });
  }

  private connectSseRoom(code: string): Promise<{ ok: boolean; roomCode?: string; message: string }> {
    if (typeof EventSource === 'undefined') {
      return Promise.resolve({ ok: false, message: 'Tento prohlížeč nepodporuje živý přenos.' });
    }
    return new Promise((resolve) => {
      let settled = false;
      const url = `/api/coop/rooms/${encodeURIComponent(code)}/stream?peerId=${encodeURIComponent(this.localPeerId)}`;
      const es = new EventSource(url);
      this.relayEventSource = es;

      const finish = (result: { ok: boolean; roomCode?: string; message: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };

      const timer = setTimeout(() => {
        if (!this.relayConnected) {
          this.leaveOnlineRoom(false);
          finish({ ok: false, message: 'Připojení k místnosti vypršelo. Zkus to prosím znovu.' });
        }
      }, 6500);

      es.addEventListener('ready', () => {
        this.relayRoomCode = code;
        this.relayConnected = true;
        this.lastRelayPayloadSig = '';
        this.lastKingdomSig = '';
        this.refreshStatus();
        finish({
          ok: true,
          roomCode: code,
          message: `Online místnost ${code} je aktivní! Pošli 6místný kód nebo odkaz kamarádovi.`,
        });
      });

      es.onmessage = (ev) => {
        if (!ev.data) return;
        try {
          const pkt = JSON.parse(ev.data) as CoopWirePacket;
          this.handleIncomingPacket(pkt, 'relay');
        } catch {
          // Ignore malformed packet
        }
      };

      es.onerror = () => {
        if (!settled) {
          this.leaveOnlineRoom(false);
          finish({
            ok: false,
            message: 'Nepodařilo se připojit do online místnosti (zkontroluj kód nebo připojení).',
          });
        }
      };
    });
  }

  leaveOnlineRoom(sendBye = true) {
    this.intentionalLeave = true;
    if (this.wsReconnectTimer) {
      clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }
    if (sendBye && (this.wsConnected || this.relayConnected) && this.relayRoomCode) {
      this.sendOnlinePacket({
        v: 4,
        kind: 'state',
        id: this.localPeerId,
        n: '',
        c: 'warrior',
        x: 0,
        y: 0,
        f: 1,
        hp: 0,
        mhp: 1,
        lv: 1,
        st: 'idle',
        bye: true,
      });
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    if (this.relayEventSource) {
      try {
        this.relayEventSource.close();
      } catch {
        // Ignore
      }
      this.relayEventSource = null;
    }
    this.wsConnected = false;
    this.wsLatencyMs = undefined;
    this.relayConnected = false;
    this.relayRoomCode = '';
    this.hostPeerId = null;
    this.lastRelayPayloadSig = '';
    this.lastKingdomSig = '';
    this.peers = this.peers.filter((p) => p.transport !== 'ws' && p.transport !== 'relay');
    this.remoteKingdoms.clear();
    this.peerDiplomacy.clear();
    this.emit({ type: 'kingdoms_updated' });
    this.refreshStatus();
  }

  // === GAMEPLAY SYNC SENDERS ===

  /** Toggle diplomacy ('ally' Co-op vs. 'war' PvP & Kingdom Siege) with another online player */
  setPeerDiplomacy(player: PlayerState, targetPeerId: string, mode: RemotePeerDiplomacy) {
    this.peerDiplomacy.set(relationKey(this.localPeerId, targetPeerId), mode);
    const peer = this.peers.find((p) => p.peerId === targetPeerId);
    if (peer) peer.diplomacy = mode;
    const pkt: CoopDiplomacyPacket = {
      v: 4,
      kind: 'diplomacy',
      id: this.localPeerId,
      n: (player.name || 'Hrdina').slice(0, 14),
      tid: targetPeerId,
      mode,
    };
    this.broadcastWirePacket(pkt);
    this.emit({ type: 'status' });
  }

  /** Sends live combat VFX (slash arc, AoE ring, or projectile) so everyone sees the same spells/attacks */
  sendCombatFx(
    fxKind: 'slash' | 'ring' | 'proj',
    x: number,
    y: number,
    angle: number,
    radius: number,
    color: string,
    speed = 420
  ) {
    if (!this.isOnlineConnected) return;
    this.broadcastWirePacket({
      v: 4,
      kind: 'fx',
      id: this.localPeerId,
      fk: fxKind,
      x: Math.round(x),
      y: Math.round(y),
      ang: Math.round(angle * 100) / 100,
      rad: Math.round(radius),
      col: color,
      spd: Math.round(speed),
    });
  }

  sendCombatHit(
    player: PlayerState,
    enemyId: string,
    enemyX: number,
    enemyY: number,
    dmg: number,
    isCrit: boolean,
    isMagic: boolean,
    angle: number
  ) {
    if (!this.isOnlineConnected) return;
    this.broadcastWirePacket({
      v: 4,
      kind: 'hit',
      id: this.localPeerId,
      n: (player.name || 'Hrdina').slice(0, 14),
      c: player.activeClass,
      eid: enemyId,
      ex: Math.round(enemyX),
      ey: Math.round(enemyY),
      dmg: Math.round(dmg),
      crit: isCrit,
      mag: isMagic,
      fx: Math.round(player.x),
      fy: Math.round(player.y),
      ang: Math.round(angle * 100) / 100,
    });
  }

  sendEnemyKilled(player: PlayerState, enemy: EnemyEntity) {
    if (!this.isOnlineConnected) return;
    const def = ENEMY_DEFS[enemy.kind];
    const xpVal = Math.round(enemy.xpReward || def?.xpReward || 12);
    const goldVal = Math.round(((def?.goldMin ?? 6) + (def?.goldMax ?? 14)) * 0.5);
    this.broadcastWirePacket({
      v: 4,
      kind: 'enemy_dead',
      id: this.localPeerId,
      n: (player.name || 'Hrdina').slice(0, 14),
      eid: enemy.id,
      x: Math.round(enemy.x),
      y: Math.round(enemy.y),
      xp: xpVal,
      gold: goldVal,
      ename: enemy.name.slice(0, 32),
    });
  }

  /** Sends direct PvP hit to an enemy online player (server verifies both are at war!) */
  sendPvpHit(
    player: PlayerState,
    targetPeerId: string,
    dmg: number,
    isCrit: boolean,
    isMagic: boolean,
    angle: number
  ) {
    if (!this.isOnlineConnected || !this.isAtWarWithPeer(targetPeerId)) return;
    this.broadcastWirePacket({
      v: 4,
      kind: 'pvp_hit',
      id: this.localPeerId,
      n: (player.name || 'Hrdina').slice(0, 14),
      c: player.activeClass,
      tid: targetPeerId,
      dmg: Math.round(dmg),
      crit: isCrit,
      mag: isMagic,
      ang: Math.round(angle * 100) / 100,
    });
  }

  sendPvpDefeat(victimPlayer: PlayerState, killerPeerId: string, killerName: string, bounty: number) {
    if (!this.isOnlineConnected) return;
    this.broadcastWirePacket({
      v: 4,
      kind: 'pvp_defeat',
      id: this.localPeerId,
      n: (victimPlayer.name || 'Hrdina').slice(0, 14),
      kid: killerPeerId,
      kn: killerName.slice(0, 14),
      bounty: Math.round(bounty),
    });
  }

  /** Sends siege damage against a rival online player's kingdom building */
  sendKingdomSiegeHit(
    player: PlayerState,
    targetPeerId: string,
    buildingId: OwnKingdomBuildingId,
    pctDmg: number
  ) {
    if (!this.isOnlineConnected || !this.isAtWarWithPeer(targetPeerId)) return;
    this.broadcastWirePacket({
      v: 4,
      kind: 'kingdom_hit',
      id: this.localPeerId,
      n: (player.name || 'Útočník').slice(0, 14),
      tid: targetPeerId,
      bid: buildingId,
      pct: Math.round(pctDmg * 10) / 10,
    });
  }

  /** Host broadcasts compact snapshot of active enemies near any player every ~160ms so everyone sees identical monsters */
  broadcastEnemiesSnapshotIfDue(
    player: PlayerState,
    enemies: EnemyEntity[],
    nowMs: number
  ) {
    if (!this.isOnlineConnected || !this.isRoomHost || this.realHumanPeersCount === 0) return;
    if (nowMs - this.lastEnemySyncMs < 160) return;
    this.lastEnemySyncMs = nowMs;

    const myWorldIdx = player.worldIndex ?? 0;
    const focalPoints: { x: number; y: number }[] = [{ x: player.x, y: player.y }];
    for (const p of this.peers) {
      if (!p.isSimulated && (p.worldIndex ?? 0) === myWorldIdx) {
        focalPoints.push({ x: p.x, y: p.y });
      }
    }

    const list: EnemySyncTuple[] = [];
    for (const en of enemies) {
      if (en.state === 'dead') continue;
      let near = false;
      for (const fp of focalPoints) {
        if (Math.abs(en.x - fp.x) < 1050 && Math.abs(en.y - fp.y) < 1050) {
          near = true;
          break;
        }
      }
      if (!near) continue;
      list.push([
        en.id,
        en.kind,
        Math.round(en.x),
        Math.round(en.y),
        Math.round(en.hp),
        Math.round(en.maxHp),
        en.facing >= 0 ? 1 : -1,
        en.state,
        en.level,
        en.isBoss ? 1 : 0,
      ]);
      if (list.length >= 36) break;
    }

    this.broadcastWirePacket({
      v: 4,
      kind: 'enemies_sync',
      id: this.localPeerId,
      wi: myWorldIdx,
      clk: Math.round(player.playTimeSec * 10) / 10,
      list,
    });
  }

  /** Syncs the local player's own kingdom (plot, buildings, HP, garrison) whenever it changes or every 4s */
  syncLocalKingdomIfDue(player: PlayerState, nowMs: number, force = false) {
    if (!this.isOnlineConnected) return;
    if (!force && nowMs - this.lastKingdomSyncMs < 1500) return;

    const k = player.ownKingdom;
    if (!k?.owned) {
      if (this.lastKingdomSig !== 'unowned' || force) {
        this.lastKingdomSig = 'unowned';
        this.lastKingdomSyncMs = nowMs;
        this.broadcastWirePacket({ v: 4, kind: 'kingdom_sync', id: this.localPeerId, owned: false });
      }
      return;
    }

    const plot = getOwnKingdomPlot(k.plotId);
    const bh: Partial<Record<OwnKingdomBuildingId, number>> = {};
    for (const bid of k.buildings ?? []) {
      bh[bid] = Math.round(k.buildingHealth?.[bid] ?? 100);
    }
    const garCount = player.sovereignArmy?.postAllocations?.castle_defense ?? 0;
    const sig = `${k.plotId}|${k.name}|${(k.buildings ?? []).join(',')}|${JSON.stringify(bh)}|${garCount}`;
    if (!force && sig === this.lastKingdomSig && nowMs - this.lastKingdomSyncMs < 6000) return;

    this.lastKingdomSig = sig;
    this.lastKingdomSyncMs = nowMs;
    this.broadcastWirePacket({
      v: 4,
      kind: 'kingdom_sync',
      id: this.localPeerId,
      owned: true,
      ownerName: (player.name || 'Vládce').slice(0, 14),
      name: (k.name || 'Království').slice(0, 24),
      plotId: plot.id,
      tx: plot.tx,
      ty: plot.ty,
      buildings: [...(k.buildings ?? [])],
      bh,
      pl: (k.placements ?? []).map((p) => ({ id: p.id, gridX: p.gridX, gridY: p.gridY })),
      gar: garCount,
      lv: player.level,
      karma: Math.round(player.karma ?? 0),
    });
  }

  sendMapPing(player: PlayerState, label?: string): boolean {
    if (!this.isOnlineConnected) return false;
    this.broadcastWirePacket({
      v: 4,
      kind: 'ping_beacon',
      id: this.localPeerId,
      n: (player.name || 'Hrdina').slice(0, 14),
      x: Math.round(player.x),
      y: Math.round(player.y),
      lbl: label,
    });
    return true;
  }

  sendChatMessage(player: PlayerState, rawText: string): boolean {
    const txt = rawText.trim().slice(0, 140);
    if (!txt || !this.isOnlineConnected) return false;
    const pkt: CoopChatPacket = {
      v: 4,
      kind: 'chat',
      id: this.localPeerId,
      n: (player.name || 'Hrdina').slice(0, 14),
      txt,
    };
    this.broadcastWirePacket(pkt);
    const msg: CoopChatMessage = {
      id: `cm_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      peerId: this.localPeerId,
      senderName: pkt.n,
      text: txt,
      atMs: Date.now(),
      isSelf: true,
    };
    this.pushChatMessage(msg);
    this.emit({ type: 'chat', message: msg });
    return true;
  }

  private pushChatMessage(msg: CoopChatMessage) {
    this.chatMessages.push(msg);
    if (this.chatMessages.length > 24) {
      this.chatMessages.splice(0, this.chatMessages.length - 24);
    }
  }

  // === WEBRTC SERVERLESS P2P (kept as zero-server fallback option) ===

  private attachDataChannel(link: P2PPeerLink, dc: RTCDataChannel) {
    link.dc = dc;
    dc.onopen = () => {
      link.open = true;
      if (this.pendingHostLink?.id === link.id) this.pendingHostLink = null;
      this.pendingOfferCode = '';
      this.pendingAnswerCode = '';
      this.lastKingdomSig = '';
      this.refreshStatus();
      this.emit({ type: 'peer_connected', transport: 'p2p' });
      this.sendRawToLink(link, { v: 4, kind: 'lat_ping', id: this.localPeerId, ts: Date.now() });
    };
    dc.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      try {
        const pkt = JSON.parse(ev.data) as CoopWirePacket;
        this.handleIncomingPacket(pkt, 'p2p', link);
      } catch {
        // Ignore malformed packet
      }
    };
    dc.onclose = () => this.cleanupP2PLink(link);
    dc.onerror = () => {};
  }

  private cleanupP2PLink(link: P2PPeerLink) {
    const wasOpen = link.open;
    link.open = false;
    try {
      link.dc?.close();
    } catch {
      // Ignore
    }
    try {
      link.pc.close();
    } catch {
      // Ignore
    }
    this.p2pLinks = this.p2pLinks.filter((l) => l.id !== link.id);
    if (this.pendingHostLink?.id === link.id) this.pendingHostLink = null;
    if (link.remotePeerId) {
      const removed = this.peers.find((p) => p.peerId === link.remotePeerId);
      this.peers = this.peers.filter((p) => p.peerId !== link.remotePeerId);
      this.peerLastSeenMs.delete(link.remotePeerId);
      if (this.remoteKingdoms.delete(link.remotePeerId)) {
        this.emit({ type: 'kingdoms_updated' });
      }
      if (wasOpen) {
        this.emit({ type: 'peer_disconnected', peerName: removed?.name });
      }
    }
    this.refreshStatus();
  }

  private sendRawToLink(link: P2PPeerLink, pkt: CoopWirePacket) {
    if (!link.dc || link.dc.readyState !== 'open') return;
    try {
      link.dc.send(JSON.stringify(pkt));
    } catch {
      // Ignore transient error
    }
  }

  async createP2PHostOffer(): Promise<{
    ok: boolean;
    offerCode?: string;
    inviteUrl?: string;
    message: string;
  }> {
    if (!this.isWebRtcSupported()) {
      return { ok: false, message: 'Tento prohlížeč nepodporuje WebRTC P2P spojení.' };
    }
    if (this.peers.length >= MAX_REMOTE_PEERS) {
      return { ok: false, message: `Skupina je plná (max ${MAX_COOP_PLAYERS} hráčů).` };
    }
    if (this.pendingHostLink) this.cleanupP2PLink(this.pendingHostLink);

    try {
      const pc = new RTCPeerConnection({ iceServers: P2P_ICE_SERVERS });
      const link: P2PPeerLink = { id: `p2p_h_${Date.now()}`, pc, dc: null, open: false };
      this.pendingHostLink = link;
      this.p2pLinks.push(link);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.cleanupP2PLink(link);
      };
      const dc = pc.createDataChannel('pritmi_coop_v4', { ordered: true });
      this.attachDataChannel(link, dc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGatheringComplete(pc, 1500);

      const localDesc = pc.localDescription;
      if (!localDesc?.sdp) {
        this.cleanupP2PLink(link);
        return { ok: false, message: 'Nepodařilo se vygenerovat P2P pozvánku.' };
      }
      const offerCode = await encodeP2PSignalCode('offer', localDesc);
      this.pendingOfferCode = offerCode;
      this.pendingAnswerCode = '';
      this.refreshStatus();

      let inviteUrl: string | undefined;
      if (typeof window !== 'undefined' && window.location?.origin) {
        const u = new URL(window.location.href);
        u.searchParams.set('p2p_offer', offerCode);
        inviteUrl = u.toString();
      }
      return {
        ok: true,
        offerCode,
        inviteUrl,
        message: 'Pozvánka vytvořena! Pošli kód nebo odkaz kamarádovi a vlož jeho odpověď zpět.',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Chyba při vytváření P2P místnosti.';
      this.lastError = msg;
      this.refreshStatus();
      return { ok: false, message: msg };
    }
  }

  async acceptP2POfferAndCreateAnswer(rawOfferInput: string): Promise<{
    ok: boolean;
    answerCode?: string;
    message: string;
  }> {
    if (!this.isWebRtcSupported()) {
      return { ok: false, message: 'Tento prohlížeč nepodporuje WebRTC P2P spojení.' };
    }
    if (this.peers.length >= MAX_REMOTE_PEERS) {
      return { ok: false, message: `Skupina je plná (max ${MAX_COOP_PLAYERS} hráčů).` };
    }
    try {
      const remoteDesc = await decodeP2PSignalCode(rawOfferInput);
      if (remoteDesc.type !== 'offer') {
        return { ok: false, message: 'Toto je kód odpovědi (P2P2), ne pozvánka hostitele (P2P1)!' };
      }
      const pc = new RTCPeerConnection({ iceServers: P2P_ICE_SERVERS });
      const link: P2PPeerLink = { id: `p2p_g_${Date.now()}`, pc, dc: null, open: false };
      this.p2pLinks.push(link);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.cleanupP2PLink(link);
      };
      pc.ondatachannel = (ev) => this.attachDataChannel(link, ev.channel);

      await pc.setRemoteDescription(remoteDesc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceGatheringComplete(pc, 1500);

      const localDesc = pc.localDescription;
      if (!localDesc?.sdp) {
        this.cleanupP2PLink(link);
        return { ok: false, message: 'Nepodařilo se vygenerovat odpověď.' };
      }
      const answerCode = await encodeP2PSignalCode('answer', localDesc);
      this.pendingAnswerCode = answerCode;
      this.refreshStatus();
      return {
        ok: true,
        answerCode,
        message: 'Odpověď hotova! Pošli tento kód zpět hostiteli — jakmile jej vloží, spojení naskočí samo.',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Neplatný kód pozvánky.';
      this.lastError = msg;
      this.refreshStatus();
      return { ok: false, message: msg };
    }
  }

  async completeP2PHostWithAnswer(rawAnswerInput: string): Promise<{ ok: boolean; message: string }> {
    const link = this.pendingHostLink;
    if (!link) {
      return { ok: false, message: 'Nejprve klikni na „1. Vytvořit pozvánku“.' };
    }
    try {
      const remoteDesc = await decodeP2PSignalCode(rawAnswerInput);
      if (remoteDesc.type !== 'answer') {
        return { ok: false, message: 'Očekáván kód odpovědi kamaráda (P2P2-…).' };
      }
      await link.pc.setRemoteDescription(remoteDesc);
      return { ok: true, message: 'Odpověď přijata — navazuji přímé P2P spojení…' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nepodařilo se zpracovat kód odpovědi.';
      this.lastError = msg;
      return { ok: false, message: msg };
    }
  }

  // === INCOMING PACKET DISPATCHER ===

  private applyKingdomPacket(pkt: CoopKingdomSyncPacket) {
    if (!pkt.owned) {
      this.remoteKingdoms.delete(pkt.id);
      const peer = this.peers.find((p) => p.peerId === pkt.id);
      if (peer) peer.kingdom = undefined;
      this.emit({ type: 'kingdoms_updated' });
      return;
    }
    const plot = getOwnKingdomPlot(pkt.plotId);
    const kd: RemotePeerKingdomState = {
      peerId: pkt.id,
      ownerName: pkt.ownerName || 'Vládce',
      name: pkt.name || 'Království',
      plotId: plot.id,
      tx: pkt.tx ?? plot.tx,
      ty: pkt.ty ?? plot.ty,
      buildings: pkt.buildings ?? ['keep'],
      buildingHealth: pkt.bh ?? { keep: 100 },
      placements: pkt.pl,
      garrisonCount: pkt.gar ?? 0,
      level: pkt.lv ?? 40,
      karma: pkt.karma ?? 0,
      updatedAt: Date.now(),
    };
    this.remoteKingdoms.set(pkt.id, kd);
    const peer = this.peers.find((p) => p.peerId === pkt.id);
    if (peer) peer.kingdom = kd;
    this.emit({ type: 'kingdoms_updated' });
  }

  public handleIncomingPacket(
    pkt: CoopWirePacket,
    transport: 'ws' | 'relay' | 'p2p' | 'bt' | 'local',
    p2pLink?: P2PPeerLink
  ) {
    if (!pkt) return;

    // Room-level messages from server (no sender id check)
    if (pkt.kind === 'room_snapshot') {
      this.hostPeerId = pkt.hostPeerId;
      if (pkt.relations) {
        for (const [k, v] of Object.entries(pkt.relations)) {
          this.peerDiplomacy.set(k, v);
        }
      }
      if (Array.isArray(pkt.states)) {
        for (const st of pkt.states) {
          this.upsertPeerFromPacket(st, transport, this.wsLatencyMs);
        }
      }
      if (Array.isArray(pkt.kingdoms)) {
        for (const kd of pkt.kingdoms) {
          this.applyKingdomPacket(kd);
        }
      }
      if (typeof pkt.roomClockSec === 'number' && !this.isRoomHost) {
        this.emit({ type: 'clock_sync', roomClockSec: pkt.roomClockSec });
      }
      this.refreshStatus();
      return;
    }

    if (pkt.kind === 'room_meta') {
      this.hostPeerId = pkt.hostPeerId;
      if (typeof pkt.roomClockSec === 'number' && !this.isRoomHost) {
        this.emit({ type: 'clock_sync', roomClockSec: pkt.roomClockSec });
      }
      this.refreshStatus();
      return;
    }

    if (pkt.kind === 'ws_pong') {
      const rtt = Math.max(1, Math.min(999, Date.now() - pkt.ts));
      this.wsLatencyMs = rtt;
      for (const peer of this.peers) {
        if (peer.transport === 'ws') peer.latencyMs = rtt;
      }
      this.emit({ type: 'status' });
      return;
    }

    if (pkt.kind === 'diplomacy') {
      this.peerDiplomacy.set(relationKey(pkt.id, pkt.tid), pkt.mode);
      const otherPeerId = pkt.id === this.localPeerId ? pkt.tid : pkt.tid === this.localPeerId ? pkt.id : null;
      if (otherPeerId) {
        const peer = this.peers.find((p) => p.peerId === otherPeerId);
        if (peer) peer.diplomacy = pkt.mode;
      }
      if (pkt.id !== this.localPeerId) {
        this.emit({
          type: 'diplomacy',
          actorPeerId: pkt.id,
          actorName: pkt.n,
          targetPeerId: pkt.tid,
          mode: pkt.mode,
        });
      }
      this.emit({ type: 'status' });
      return;
    }

    if ('id' in pkt && pkt.id === this.localPeerId) return;

    if (pkt.kind === 'lat_ping') {
      if (p2pLink) {
        this.sendRawToLink(p2pLink, { v: 4, kind: 'lat_pong', id: this.localPeerId, ts: pkt.ts });
      }
      return;
    }

    if (pkt.kind === 'lat_pong') {
      const rtt = Math.max(1, Math.min(999, Date.now() - pkt.ts));
      if (p2pLink) {
        p2pLink.latencyMs = rtt;
        if (p2pLink.remotePeerId) {
          const peer = this.peers.find((p) => p.peerId === p2pLink.remotePeerId);
          if (peer) peer.latencyMs = rtt;
        }
      }
      this.emit({ type: 'status' });
      return;
    }

    if (pkt.kind === 'fx') {
      this.emit({
        type: 'fx',
        peerId: pkt.id,
        fxKind: pkt.fk,
        x: pkt.x,
        y: pkt.y,
        angle: pkt.ang,
        radius: pkt.rad,
        color: pkt.col,
        speed: pkt.spd,
      });
      return;
    }

    if (pkt.kind === 'hit') {
      this.emit({
        type: 'hit',
        peerId: pkt.id,
        peerName: pkt.n,
        heroClass: pkt.c,
        enemyId: pkt.eid,
        enemyX: pkt.ex,
        enemyY: pkt.ey,
        dmg: pkt.dmg,
        isCrit: pkt.crit,
        isMagic: pkt.mag,
        fromX: pkt.fx,
        fromY: pkt.fy,
        angle: pkt.ang,
      });
      return;
    }

    if (pkt.kind === 'enemies_sync') {
      this.emit({
        type: 'enemies_sync',
        hostPeerId: pkt.id,
        worldIndex: pkt.wi,
        roomClockSec: pkt.clk,
        list: pkt.list,
      });
      return;
    }

    if (pkt.kind === 'enemy_dead') {
      this.emit({
        type: 'enemy_dead',
        peerId: pkt.id,
        peerName: pkt.n,
        enemyId: pkt.eid,
        x: pkt.x,
        y: pkt.y,
        xp: pkt.xp,
        gold: pkt.gold,
        enemyName: pkt.ename,
      });
      return;
    }

    if (pkt.kind === 'pvp_hit') {
      if (pkt.tid === this.localPeerId) {
        this.emit({
          type: 'pvp_hit',
          attackerPeerId: pkt.id,
          attackerName: pkt.n,
          heroClass: pkt.c,
          dmg: pkt.dmg,
          isCrit: pkt.crit,
          isMagic: pkt.mag,
          angle: pkt.ang,
        });
      }
      return;
    }

    if (pkt.kind === 'pvp_defeat') {
      this.emit({
        type: 'pvp_defeat',
        victimPeerId: pkt.id,
        victimName: pkt.n,
        killerPeerId: pkt.kid,
        killerName: pkt.kn,
        bounty: pkt.bounty,
      });
      return;
    }

    if (pkt.kind === 'kingdom_sync') {
      this.applyKingdomPacket(pkt);
      return;
    }

    if (pkt.kind === 'kingdom_hit') {
      this.emit({
        type: 'kingdom_hit',
        attackerPeerId: pkt.id,
        attackerName: pkt.n,
        targetPeerId: pkt.tid,
        buildingId: pkt.bid,
        pctDmg: pkt.pct,
      });
      return;
    }

    if (pkt.kind === 'ping_beacon') {
      this.emit({
        type: 'ping_beacon',
        peerId: pkt.id,
        peerName: pkt.n,
        x: pkt.x,
        y: pkt.y,
        label: pkt.lbl,
      });
      return;
    }

    if (pkt.kind === 'chat') {
      const msg: CoopChatMessage = {
        id: `cm_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        peerId: pkt.id,
        senderName: pkt.n,
        text: pkt.txt,
        atMs: Date.now(),
        isSelf: false,
      };
      this.pushChatMessage(msg);
      this.emit({ type: 'chat', message: msg });
      return;
    }

    if (pkt.kind !== undefined && pkt.kind !== 'state') return;
    const statePkt: PlayerSyncPacket = pkt;
    if (statePkt.bye) {
      const gone = this.peers.find((p) => p.peerId === statePkt.id);
      this.peers = this.peers.filter((p) => p.peerId !== statePkt.id);
      this.peerLastSeenMs.delete(statePkt.id);
      if (this.remoteKingdoms.delete(statePkt.id)) {
        this.emit({ type: 'kingdoms_updated' });
      }
      this.emit({ type: 'peer_disconnected', peerName: gone?.name });
      this.refreshStatus();
      return;
    }

    if (p2pLink) p2pLink.remotePeerId = statePkt.id;
    this.upsertPeerFromPacket(statePkt, transport, p2pLink?.latencyMs ?? this.wsLatencyMs);
  }

  // === BLUETOOTH, LOCAL LOBBY & AI ALLIES ===

  async scanAndConnectBluetooth(): Promise<{ ok: boolean; message: string }> {
    if (this.peers.length >= MAX_REMOTE_PEERS) {
      return { ok: false, message: `Skupina je plná (maximum je ${MAX_COOP_PLAYERS} hráčů).` };
    }
    if (!this.isWebBluetoothSupported()) {
      this.status = 'error';
      this.lastError =
        'Tento prohlížeč nepodporuje Web Bluetooth. Použij Online Místnost (WebSocket) výše — funguje mezi 2 mobily i PC okamžitě!';
      return { ok: false, message: this.lastError };
    }
    try {
      this.status = 'scanning';
      this.lastError = '';
      const navBt = (navigator as unknown as {
        bluetooth: {
          requestDevice: (opts: unknown) => Promise<{
            name?: string;
            gatt?: {
              connect: () => Promise<{
                getPrimaryService: (uuid: string) => Promise<{
                  getCharacteristic: (uuid: string) => Promise<{
                    startNotifications: () => Promise<void>;
                    addEventListener: (ev: string, fn: (e: { target: { value?: DataView } }) => void) => void;
                    writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
                  }>;
                }>;
              }>;
            };
          }>;
        };
      }).bluetooth;

      const device = await navBt.requestDevice({
        filters: [{ services: [PRITMI_BT_SERVICE_UUID] }],
        optionalServices: [PRITMI_BT_SERVICE_UUID],
      });
      const dName = device.name || `BT Hráč ${this.bleLinks.length + 1}`;
      const server = await device.gatt?.connect();
      if (server) {
        const service = await server.getPrimaryService(PRITMI_BT_SERVICE_UUID);
        const char = await service.getCharacteristic(PRITMI_BT_STATE_CHAR_UUID);
        this.bleLinks.push({ deviceName: dName, characteristic: char });
        await char.startNotifications();
        char.addEventListener('characteristicvaluechanged', (ev) => {
          const dv = ev.target.value;
          if (!dv) return;
          try {
            const text = new TextDecoder().decode(dv.buffer);
            const pkt = JSON.parse(text) as CoopWirePacket;
            this.handleIncomingPacket(pkt, 'bt');
          } catch {
            // Ignore malformed packet
          }
        });
      }
      this.deviceName = dName;
      this.refreshStatus();
      return {
        ok: true,
        message: `Připojen Bluetooth hráč: ${dName} (${this.peers.length + 1}/${MAX_COOP_PLAYERS} ve skupině).`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vyhledávání Bluetooth bylo zrušeno.';
      this.lastError = msg;
      this.refreshStatus();
      return { ok: false, message: msg };
    }
  }

  toggleLocalLobby(): boolean {
    if (this.localLobbyActive) {
      if (this.localChannel) {
        try {
          this.localChannel.postMessage({ v: 4, id: this.localPeerId, bye: true });
          this.localChannel.close();
        } catch {
          // Ignore
        }
        this.localChannel = null;
      }
      this.localLobbyActive = false;
      this.peers = this.peers.filter((p) => p.transport !== 'local');
      this.refreshStatus();
      return false;
    }

    if (!this.isLocalLobbySupported()) return false;
    const ch = new BroadcastChannel('pritmi_coop_v2');
    ch.onmessage = (ev) => {
      const pkt = ev.data as CoopWirePacket;
      this.handleIncomingPacket(pkt, 'local');
    };
    this.localChannel = ch;
    this.localLobbyActive = true;
    this.lastKingdomSig = '';
    this.refreshStatus();
    return true;
  }

  private upsertPeerFromPacket(
    pkt: PlayerSyncPacket,
    transport: 'ws' | 'relay' | 'p2p' | 'bt' | 'local',
    latencyMs?: number
  ) {
    if (pkt.id === this.localPeerId) return;
    this.peerLastSeenMs.set(pkt.id, Date.now());
    const diplo = this.getPeerDiplomacy(pkt.id);
    const kd = this.remoteKingdoms.get(pkt.id);
    const existing = this.peers.find((p) => p.peerId === pkt.id);
    if (existing) {
      existing.name = pkt.n;
      existing.targetX = pkt.x;
      existing.targetY = pkt.y;
      existing.vx = pkt.vx ?? 0;
      existing.vy = pkt.vy ?? 0;
      if (Math.hypot(pkt.x - existing.x, pkt.y - existing.y) > 420) {
        existing.x = pkt.x;
        existing.y = pkt.y;
      }
      existing.facing = pkt.f;
      existing.hp = pkt.hp;
      existing.maxHp = pkt.mhp;
      existing.heroClass = pkt.c;
      existing.level = pkt.lv;
      existing.animState = pkt.st;
      existing.worldIndex = pkt.wi ?? 0;
      existing.transport = transport;
      existing.diplomacy = diplo;
      existing.kingdom = kd;
      if (latencyMs !== undefined) existing.latencyMs = latencyMs;
    } else if (this.peers.length < MAX_REMOTE_PEERS) {
      this.peers.push({
        peerId: pkt.id,
        name: pkt.n,
        heroClass: pkt.c,
        x: pkt.x,
        y: pkt.y,
        vx: pkt.vx ?? 0,
        vy: pkt.vy ?? 0,
        targetX: pkt.x,
        targetY: pkt.y,
        facing: pkt.f,
        hp: pkt.hp,
        maxHp: pkt.mhp,
        level: pkt.lv,
        animState: pkt.st,
        attackTimer: 0,
        worldIndex: pkt.wi ?? 0,
        latencyMs,
        diplomacy: diplo,
        kingdom: kd,
        isSimulated: false,
        transport,
      });
      // Force kingdom sync on next tick so newly connected friend receives our kingdom immediately
      this.lastKingdomSig = '';
      this.emit({ type: 'peer_connected', peerName: pkt.n, transport });
      this.refreshStatus();
    }
  }

  addSimulatedAlly(allyClass: HeroClassId, playerX: number, playerY: number, playerLevel: number): boolean {
    if (this.peers.length >= MAX_REMOTE_PEERS) return false;
    const simIdx = this.peers.filter((p) => p.isSimulated).length;
    const roster = SIM_ROSTER[simIdx % SIM_ROSTER.length];
    const angle = (simIdx / Math.max(1, MAX_REMOTE_PEERS)) * Math.PI * 2;
    this.peers.push({
      peerId: `bt_sim_ally_${Date.now()}_${simIdx}`,
      name: roster.name,
      heroClass: allyClass,
      x: playerX + Math.cos(angle) * 58,
      y: playerY + Math.sin(angle) * 42,
      facing: 1,
      hp: 160 + playerLevel * 24,
      maxHp: 160 + playerLevel * 24,
      level: playerLevel,
      animState: 'idle',
      attackTimer: 0,
      diplomacy: 'ally',
      isSimulated: true,
      transport: 'sim',
    });
    this.refreshStatus();
    return true;
  }

  fillFullSquad(playerX: number, playerY: number, playerLevel: number): number {
    let added = 0;
    while (this.peers.length < MAX_REMOTE_PEERS) {
      const cls: HeroClassId = (['warrior', 'mage', 'archer'] as HeroClassId[])[this.peers.length % 3];
      if (!this.addSimulatedAlly(cls, playerX, playerY, playerLevel)) break;
      added++;
    }
    return added;
  }

  removeSimulatedAllies() {
    this.peers = this.peers.filter((p) => !p.isSimulated);
    this.refreshStatus();
  }

  toggleSimulatedAlly(allyClass: HeroClassId, playerX: number, playerY: number, playerLevel: number): boolean {
    if (this.peers.some((p) => p.isSimulated)) {
      this.removeSimulatedAllies();
      return false;
    }
    return this.addSimulatedAlly(allyClass, playerX, playerY, playerLevel);
  }

  disconnect() {
    this.leaveOnlineRoom(true);
    for (const link of [...this.p2pLinks]) {
      if (link.open) {
        this.sendRawToLink(link, {
          v: 4,
          id: this.localPeerId,
          n: '',
          c: 'warrior',
          x: 0,
          y: 0,
          f: 1,
          hp: 0,
          mhp: 1,
          lv: 1,
          st: 'idle',
          bye: true,
        });
      }
      try {
        link.dc?.close();
      } catch {
        // Ignore
      }
      try {
        link.pc.close();
      } catch {
        // Ignore
      }
    }
    this.p2pLinks = [];
    this.pendingHostLink = null;
    this.pendingOfferCode = '';
    this.pendingAnswerCode = '';

    if (this.localChannel) {
      try {
        this.localChannel.postMessage({ v: 4, id: this.localPeerId, bye: true });
        this.localChannel.close();
      } catch {
        // Ignore
      }
      this.localChannel = null;
    }
    this.localLobbyActive = false;
    this.bleLinks = [];
    this.peers = [];
    this.remoteKingdoms.clear();
    this.peerDiplomacy.clear();
    this.peerLastSeenMs.clear();
    this.status = 'disconnected';
    this.deviceName = '';
    this.lastError = '';
    this.emit({ type: 'kingdoms_updated' });
    this.emit({ type: 'status' });
  }

  broadcastStateIfDue(player: PlayerState, maxHp: number, nowMs: number, enemies?: EnemyEntity[]) {
    if (!this.isOnlineConnected && this.bleLinks.length === 0 && this.peers.length === 0) return;
    if (nowMs - this.lastSendMs < 33) return; // Smooth 30 Hz sync
    this.lastSendMs = nowMs;

    // Prune silent remote peers (> 9s)
    if (this.peers.length > 0) {
      const nowWall = Date.now();
      const beforeLen = this.peers.length;
      this.peers = this.peers.filter((p) => {
        if (p.isSimulated) return true;
        const last = this.peerLastSeenMs.get(p.peerId) ?? nowWall;
        if (nowWall - last > 9000) {
          this.peerLastSeenMs.delete(p.peerId);
          this.remoteKingdoms.delete(p.peerId);
          return false;
        }
        return true;
      });
      if (this.peers.length !== beforeLen) {
        this.emit({ type: 'kingdoms_updated' });
        this.refreshStatus();
      }
    }

    // 1. Fast Full-Duplex WebSocket / SSE Online Room (30 Hz when active, 1.8s heartbeat when idle)
    if (this.wsConnected || this.relayConnected) {
      const transport = this.wsConnected ? 'ws' : 'relay';
      const pkt = this.encodePacket(player, maxHp, transport);
      const sig = `${pkt.x},${pkt.y},${pkt.vx},${pkt.vy},${pkt.f},${pkt.hp},${pkt.mhp},${pkt.lv},${pkt.c},${pkt.st},${pkt.wi}`;
      if (sig !== this.lastRelayPayloadSig || nowMs - this.lastRelaySendMs >= 1800) {
        this.lastRelayPayloadSig = sig;
        this.lastRelaySendMs = nowMs;
        this.sendOnlinePacket(pkt);
      }
      if (this.wsConnected && nowMs - this.lastLatencyPingMs > 2500) {
        this.lastLatencyPingMs = nowMs;
        this.sendOnlinePacket({ v: 4, kind: 'ws_ping', id: this.localPeerId, ts: Date.now() });
      }
    }

    // 2. Direct WebRTC P2P DataChannels
    if (this.p2pLinks.some((l) => l.open)) {
      const pkt = this.encodePacket(player, maxHp, 'p2p');
      for (const link of this.p2pLinks) {
        if (link.open) this.sendRawToLink(link, pkt);
      }
      if (nowMs - this.lastLatencyPingMs > 3000) {
        this.lastLatencyPingMs = nowMs;
        const lp: CoopLatencyPacket = { v: 4, kind: 'lat_ping', id: this.localPeerId, ts: Date.now() };
        for (const link of this.p2pLinks) {
          if (link.open) this.sendRawToLink(link, lp);
        }
      }
    }

    // 3. Bluetooth LE
    if (this.bleLinks.length > 0) {
      const encoded = new TextEncoder().encode(JSON.stringify(this.encodePacket(player, maxHp, 'bt')));
      for (const link of this.bleLinks) {
        link.characteristic.writeValueWithoutResponse?.(encoded as unknown as BufferSource).catch(() => {});
      }
    }

    // 4. Local Lobby (2 tabs)
    if (this.localChannel) {
      try {
        this.localChannel.postMessage(this.encodePacket(player, maxHp, 'local'));
      } catch {
        // Ignore
      }
    }

    // 5. Sync own kingdom & (if Room Host) shared enemy snapshot
    this.syncLocalKingdomIfDue(player, nowMs, false);
    if (enemies) {
      this.broadcastEnemiesSnapshotIfDue(player, enemies, nowMs);
    }
  }
}

export const btCoop = new BluetoothCoopManager();
