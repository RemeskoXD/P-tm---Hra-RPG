import React, { useEffect, useState } from 'react';
import {
  X,
  Save,
  Download,
  Radio,
  Volume2,
  VolumeX,
  LogOut,
  Users,
  Wifi,
  UserPlus,
  Gauge,
  BatteryCharging,
  ShieldAlert,
  SlidersHorizontal,
  Globe,
  Copy,
  Check,
  Link2,
  Navigation,
  Cpu,
  ChevronDown,
  ChevronUp,
  Zap,
  Crown,
  Swords,
  Shield,
  AlertTriangle,
  Bug,
  ShieldCheck,
  Info,
} from 'lucide-react';
import {
  btCoop,
  MAX_COOP_PLAYERS,
  PRITMI_BT_SERVICE_UUID,
} from '../game/bluetoothMultiplayer';
import { HERO_CLASSES } from '../game/data';
import { exportSaveAsJson } from '../game/saveSystem';
import { APP_VERSION_LABEL } from '../game/version';
import {
  BossVisualMode,
  GameSettings,
  GraphicsQuality,
  HeroClassId,
  LightingQuality,
  MaxFpsOption,
  SaveSlotData,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import { ReleaseInfoTab } from './ReleaseInfoModal';

export type SettingsModalTab = 'graphics' | 'settings' | 'saves' | 'multiplayer';

interface SettingsMultiplayerModalProps {
  inGame: boolean;
  initialTab?: SettingsModalTab;
  initialRoomCode?: string;
  onConsumeInitialRoomCode?: () => void;
  initialP2POffer?: string;
  onConsumeInitialP2POffer?: () => void;
  settings: GameSettings;
  saveSlots: (SaveSlotData | null)[];
  activeSlotIndex: number;
  playerPos?: { x: number; y: number; level: number };
  onTeleportToPeer?: (peerId: string) => void;
  onTeleportToPeerKingdom?: (peerId: string) => void;
  onTogglePeerDiplomacy?: (peerId: string) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onSaveToSlot: (slotIndex: number) => void;
  onLoadSlot: (slot: SaveSlotData) => void;
  onReturnToTitle?: () => void;
  onOpenReleaseInfo?: (tab: ReleaseInfoTab) => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: { value: GraphicsQuality; label: string; desc: string }[] = [
  { value: 'low', label: 'Nízká', desc: 'Max FPS pro starší mobily' },
  { value: 'medium', label: 'Střední', desc: 'Vyvážený výkon a detaily' },
  { value: 'high', label: 'Vysoká', desc: 'Plné efekty a světla' },
  { value: 'auto', label: 'Automatická', desc: 'Přizpůsobí se výkonu' },
];

const FPS_OPTIONS: MaxFpsOption[] = [30, 45, 60, 90, 120];

const LIGHTING_OPTIONS: { value: LightingQuality; label: string }[] = [
  { value: 'off', label: 'Vypnuto' },
  { value: 'low', label: 'Nízká' },
  { value: 'high', label: 'Vysoká' },
];

const BOSS_FX_OPTIONS: { value: BossVisualMode; label: string }[] = [
  { value: 'full', label: 'Plné efekty' },
  { value: 'simplified', label: 'Zjednodušené' },
];

const INDEPENDENT_TOGGLES: {
  key: keyof GameSettings;
  label: string;
  hint: string;
  defaultVal: boolean;
}[] = [
  { key: 'enableShadows', label: 'Dynamické stíny', hint: 'Stíny pod postavami, stromy a budovami', defaultVal: true },
  { key: 'enableParticles', label: 'Částicové efekty', hint: 'Jiskry, kouř, prach a výbuchy', defaultVal: true },
  { key: 'weatherEffects', label: 'Počasí a padající listí', hint: 'Padající listy, popel a částice biomů', defaultVal: true },
  { key: 'enableEnvironmentAnimations', label: 'Animace prostředí', hint: 'Vlny vody, plameny pochodní a krystaly', defaultVal: true },
  { key: 'enableVegetationSway', label: 'Pohyb trávy a stromů', hint: 'Jemné pohupování větví a keřů ve větru', defaultVal: true },
  { key: 'enableSpellEffects', label: 'Efekty kouzel', hint: 'Magické exploze a záblesky schopností', defaultVal: true },
  { key: 'enableHitEffects', label: 'Efekty při zásahu', hint: 'Jiskry a krev při zásahu nepřítele', defaultVal: true },
  { key: 'simplifiedEnemyAnims', label: 'Omezit animace nepřátel', hint: 'Zjednoduší kroky nepřátel (+FPS v davu)', defaultVal: false },
  { key: 'screenShake', label: 'Otřesy obrazovky', hint: 'Třes kamery při kritických zásazích a bossech', defaultVal: true },
  { key: 'reducedFoliage', label: 'Omezit hustotu vegetace', hint: 'Skryje drobnou trávu pro plynulejší chod', defaultVal: false },
  { key: 'showDamageNumbers', label: 'Čísla poškození', hint: 'Plovoucí čísla zásahů a léčení v boji', defaultVal: true },
];

export const SettingsMultiplayerModal: React.FC<SettingsMultiplayerModalProps> = ({
  inGame,
  initialTab = 'graphics',
  initialRoomCode,
  onConsumeInitialRoomCode,
  initialP2POffer,
  onConsumeInitialP2POffer,
  settings,
  saveSlots,
  activeSlotIndex,
  playerPos,
  onTeleportToPeer,
  onTeleportToPeerKingdom,
  onTogglePeerDiplomacy,
  onUpdateSettings,
  onSaveToSlot,
  onLoadSlot,
  onReturnToTitle,
  onOpenReleaseInfo,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsModalTab>(initialTab);
  const [btStatusMsg, setBtStatusMsg] = useState('');
  const [allyClass, setAllyClass] = useState<HeroClassId>('archer');
  const [roomBusy, setRoomBusy] = useState(false);
  const [joinRoomInput, setJoinRoomInput] = useState(() => initialRoomCode ?? '');
  const [showManualP2P, setShowManualP2P] = useState(() => Boolean(initialP2POffer));
  const [p2pBusy, setP2pBusy] = useState(false);
  const [hostOfferCode, setHostOfferCode] = useState(() => btCoop.pendingOfferCode);
  const [hostAnswerInput, setHostAnswerInput] = useState('');
  const [guestOfferInput, setGuestOfferInput] = useState(() => initialP2POffer ?? '');
  const [guestAnswerCode, setGuestAnswerCode] = useState(() => btCoop.pendingAnswerCode);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [, forceTick] = useState(0);

  useEffect(() => {
    const unsub = btCoop.subscribe(() => {
      setHostOfferCode(btCoop.pendingOfferCode);
      setGuestAnswerCode(btCoop.pendingAnswerCode);
      forceTick((n) => n + 1);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinRoomInput(initialRoomCode);
      setTab('multiplayer');
      onConsumeInitialRoomCode?.();
      setRoomBusy(true);
      setBtStatusMsg(`Připojuji se do online místnosti ${initialRoomCode}…`);
      void btCoop.joinOnlineRoom(initialRoomCode).then((res) => {
        setRoomBusy(false);
        setBtStatusMsg(res.message);
        forceTick((n) => n + 1);
      });
    }
  }, [initialRoomCode, onConsumeInitialRoomCode]);

  useEffect(() => {
    if (initialP2POffer) {
      setGuestOfferInput(initialP2POffer);
      setShowManualP2P(true);
      setTab('multiplayer');
      setBtStatusMsg('Pozvánka z odkazu byla automaticky načtena! Klikni na „2. Přijmout a vytvořit odpověď“.');
      onConsumeInitialP2POffer?.();
    }
  }, [initialP2POffer, onConsumeInitialP2POffer]);

  const copyText = async (text: string, key: string, successMsg: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedKey(key);
      setBtStatusMsg(successMsg);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      setBtStatusMsg('Zkopíruj kód ručně z textového pole výše.');
    }
  };

  const buildRoomInviteUrl = (roomCode: string): string => {
    if (typeof window === 'undefined') return roomCode;
    return `${window.location.origin}${window.location.pathname}?coop_room=${encodeURIComponent(roomCode)}`;
  };

  const buildInviteUrl = (offerCode: string): string => {
    if (typeof window === 'undefined') return offerCode;
    return `${window.location.origin}${window.location.pathname}?p2p_offer=${encodeURIComponent(offerCode)}`;
  };

  const handleCreateOnlineRoom = async () => {
    setRoomBusy(true);
    setBtStatusMsg('Zakládám ultralehkou online místnost…');
    const res = await btCoop.createOnlineRoom();
    setRoomBusy(false);
    setBtStatusMsg(res.message);
    forceTick((n) => n + 1);
  };

  const handleJoinOnlineRoom = async () => {
    if (!joinRoomInput.trim()) {
      setBtStatusMsg('Zadej 6místný kód místnosti nebo vlož pozvánkový odkaz.');
      return;
    }
    setRoomBusy(true);
    setBtStatusMsg('Připojuji se do místnosti…');
    const res = await btCoop.joinOnlineRoom(joinRoomInput);
    setRoomBusy(false);
    if (res.ok) setJoinRoomInput('');
    setBtStatusMsg(res.message);
    forceTick((n) => n + 1);
  };

  const handleCreateP2POffer = async () => {
    setP2pBusy(true);
    setBtStatusMsg('Vytvářím přímou šifrovanou P2P pozvánku (sbírám síťovou cestu bez serveru)…');
    const res = await btCoop.createP2PHostOffer();
    setP2pBusy(false);
    if (res.ok && res.offerCode) {
      setHostOfferCode(res.offerCode);
    }
    setBtStatusMsg(res.message);
    forceTick((n) => n + 1);
  };

  const handleCompleteP2PHost = async () => {
    if (!hostAnswerInput.trim()) {
      setBtStatusMsg('Vlož nejprve kód odpovědi od kamaráda (P2P2-…).');
      return;
    }
    setP2pBusy(true);
    const res = await btCoop.completeP2PHostWithAnswer(hostAnswerInput);
    setP2pBusy(false);
    if (res.ok) {
      setHostAnswerInput('');
    }
    setBtStatusMsg(res.message);
    forceTick((n) => n + 1);
  };

  const handleAcceptP2POffer = async () => {
    if (!guestOfferInput.trim()) {
      setBtStatusMsg('Vlož nejprve kód pozvánky nebo odkaz od hostitele (P2P1-…).');
      return;
    }
    setP2pBusy(true);
    setBtStatusMsg('Zpracovávám pozvánku a tvořím přímou P2P odpověď…');
    const res = await btCoop.acceptP2POfferAndCreateAnswer(guestOfferInput);
    setP2pBusy(false);
    if (res.ok && res.answerCode) {
      setGuestAnswerCode(res.answerCode);
    }
    setBtStatusMsg(res.message);
    forceTick((n) => n + 1);
  };

  const applyQualityPreset = (q: GraphicsQuality) => {
    if (q === 'low') {
      onUpdateSettings({
        ...settings,
        graphicsQuality: 'low',
        lightingQuality: 'off',
        enableLighting: false,
        enableShadows: false,
        enableParticles: false,
        weatherEffects: false,
        enableEnvironmentAnimations: false,
        enableAnimations: false,
        enableVegetationSway: false,
        enableSpellEffects: false,
        enableHitEffects: false,
        simplifiedEnemyAnims: true,
        bossVisualEffects: 'simplified',
        reducedFoliage: true,
        screenShake: false,
      });
    } else if (q === 'medium') {
      onUpdateSettings({
        ...settings,
        graphicsQuality: 'medium',
        lightingQuality: 'low',
        enableLighting: true,
        enableShadows: true,
        enableParticles: true,
        weatherEffects: true,
        enableEnvironmentAnimations: true,
        enableAnimations: true,
        enableVegetationSway: false,
        enableSpellEffects: true,
        enableHitEffects: true,
        simplifiedEnemyAnims: false,
        bossVisualEffects: 'full',
        reducedFoliage: false,
        screenShake: true,
      });
    } else if (q === 'high') {
      onUpdateSettings({
        ...settings,
        graphicsQuality: 'high',
        lightingQuality: 'high',
        enableLighting: true,
        enableShadows: true,
        enableParticles: true,
        weatherEffects: true,
        enableEnvironmentAnimations: true,
        enableAnimations: true,
        enableVegetationSway: true,
        enableSpellEffects: true,
        enableHitEffects: true,
        simplifiedEnemyAnims: false,
        bossVisualEffects: 'full',
        reducedFoliage: false,
        screenShake: true,
      });
    } else {
      // auto: balanced defaults while letting engine dynamically scale down if FPS drops
      onUpdateSettings({
        ...settings,
        graphicsQuality: 'auto',
        lightingQuality: 'low',
        enableLighting: true,
        enableShadows: true,
        enableParticles: true,
        weatherEffects: true,
        enableEnvironmentAnimations: true,
        enableAnimations: true,
        enableVegetationSway: true,
        enableSpellEffects: true,
        enableHitEffects: true,
        simplifiedEnemyAnims: false,
        bossVisualEffects: 'full',
        reducedFoliage: false,
        screenShake: true,
      });
    }
  };

  const handleBluetoothScan = async () => {
    setBtStatusMsg('Vyhledávám blízká zařízení Přítmí přes Bluetooth...');
    const res = await btCoop.scanAndConnectBluetooth();
    setBtStatusMsg(res.message);
    forceTick((n) => n + 1);
  };

  const handleToggleLocalLobby = () => {
    const active = btCoop.toggleLocalLobby();
    setBtStatusMsg(
      active
        ? 'Lokální bezdrátové lobby otevřeno (až 8 hráčů)! Otevři další okno/záložku pro skutečný co-op.'
        : 'Lokální lobby bylo uzavřeno.'
    );
    forceTick((n) => n + 1);
  };

  const handleAddSimAlly = () => {
    const pos = playerPos ?? { x: 1000 * 32, y: 1004 * 32, level: 1 };
    const ok = btCoop.addSimulatedAlly(allyClass, pos.x, pos.y, pos.level);
    setBtStatusMsg(
      ok
        ? `Připojen AI spojenec (${HERO_CLASSES[allyClass].name}) — ve skupině ${btCoop.peers.length + 1}/${MAX_COOP_PLAYERS}.`
        : `Skupina je již plná (${MAX_COOP_PLAYERS}/${MAX_COOP_PLAYERS}).`
    );
    forceTick((n) => n + 1);
  };

  const handleFillSquad = () => {
    const pos = playerPos ?? { x: 1000 * 32, y: 1004 * 32, level: 1 };
    const added = btCoop.fillFullSquad(pos.x, pos.y, pos.level);
    setBtStatusMsg(
      added > 0
        ? `Družina doplněna na plný počet ${MAX_COOP_PLAYERS} hráčů (+${added} AI spojenců).`
        : `Skupina už má plný počet (${MAX_COOP_PLAYERS}/${MAX_COOP_PLAYERS}).`
    );
    forceTick((n) => n + 1);
  };

  const handleRemoveSimAllies = () => {
    btCoop.removeSimulatedAllies();
    setBtStatusMsg('Všichni AI spojenci byli odvoláni.');
    forceTick((n) => n + 1);
  };

  const handleDownloadJson = (slot: SaveSlotData) => {
    const blob = new Blob([exportSaveAsJson(slot)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pritmi_save_slot_${slot.slotIndex + 1}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentMaxFps: MaxFpsOption = settings.maxFps ?? 60;
  const currentLighting: LightingQuality =
    settings.lightingQuality ?? (settings.enableLighting === false ? 'off' : 'high');
  const currentBossFx: BossVisualMode = settings.bossVisualEffects ?? 'full';
  const powerSaverOn = !!settings.powerSaver;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] bg-[#0e131e] border border-slate-700 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex items-center gap-1 bg-[#0a0e17] p-1 rounded-md border border-slate-800 overflow-x-auto">
            <button
              onClick={() => setTab('graphics')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                tab === 'graphics' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              Grafika a výkon
            </button>
            <button
              onClick={() => setTab('settings')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                tab === 'settings' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Ovládání & Zvuk
            </button>
            {inGame && (
              <button
                onClick={() => setTab('saves')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  tab === 'saves' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
                }`}
              >
                Uložit / Načíst
              </button>
            )}
            <button
              onClick={() => setTab('multiplayer')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                tab === 'multiplayer' ? 'bg-amber-500 text-[#0b0e14]' : 'text-stone-300 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              Co-op ({btCoop.peers.length + 1}/8)
            </button>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Zavřít"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto dark-scroll flex-1 space-y-4">
          {tab === 'graphics' && (
            <>
              {/* Standalone Battery / Power Saver Mode */}
              <div
                className={`p-3.5 rounded-lg border transition-colors ${
                  powerSaverOn
                    ? 'bg-emerald-950/35 border-emerald-500/70'
                    : 'bg-[#121826] border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-2 text-sm font-bold text-stone-100">
                      <BatteryCharging
                        className={`w-4 h-4 ${powerSaverOn ? 'text-emerald-400' : 'text-amber-400'}`}
                      />
                      Režim úspory energie (Android / delší výdrž)
                    </div>
                    <p className="text-[11px] text-stone-300 leading-relaxed">
                      Omezí snímky na max. 30 FPS, sníží rozlišení plátna a osvětlení, zkrátí vykreslování vzdálených
                      objektů, uvolní vzdálené chunky z paměti a výrazně omezí částice i animace prostředí.
                    </p>
                  </div>
                  <button
                    onClick={() => onUpdateSettings({ ...settings, powerSaver: !powerSaverOn })}
                    className={`px-3.5 py-2 text-xs font-bold rounded-md shrink-0 cursor-pointer border ${
                      powerSaverOn
                        ? 'bg-emerald-500 border-emerald-400 text-[#06130d]'
                        : 'bg-[#0a0e17] border-slate-700 text-stone-200 hover:border-slate-500'
                    }`}
                  >
                    {powerSaverOn ? 'ZAPNUTO' : 'VYPNUTO'}
                  </button>
                </div>
              </div>

              {/* Overall Quality */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-300">
                  Celková kvalita grafiky
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {QUALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => applyQualityPreset(opt.value)}
                      className={`p-2.5 text-left rounded-md border cursor-pointer transition-colors ${
                        settings.graphicsQuality === opt.value
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : 'bg-[#121826] border-slate-800 text-stone-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5 leading-tight">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Max FPS */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-stone-300">Maximální FPS</label>
                  {powerSaverOn && (
                    <span className="text-[11px] font-mono-num text-emerald-400">
                      Úspora energie omezuje limit na 30 FPS
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {FPS_OPTIONS.map((fps) => {
                    const active = currentMaxFps === fps;
                    return (
                      <button
                        key={fps}
                        onClick={() => onUpdateSettings({ ...settings, maxFps: fps })}
                        className={`py-2 px-2 text-xs font-mono-num font-bold rounded-md border cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-[#121826] border-slate-800 text-stone-300 hover:border-slate-700'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lighting Quality & Boss Visual Effects */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-stone-300">Kvalita osvětlení</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LIGHTING_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            lightingQuality: opt.value,
                            enableLighting: opt.value !== 'off',
                          })
                        }
                        className={`py-2 px-2 text-xs font-semibold rounded-md border cursor-pointer ${
                          currentLighting === opt.value
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-[#121826] border-slate-800 text-stone-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-stone-300">Vizuální efekty bossů</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BOSS_FX_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => onUpdateSettings({ ...settings, bossVisualEffects: opt.value })}
                        className={`py-2 px-2 text-xs font-semibold rounded-md border cursor-pointer ${
                          currentBossFx === opt.value
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-[#121826] border-slate-800 text-stone-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-sky-950/30 border border-sky-800/60 text-[11px] text-sky-200">
                <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>
                  Vypnutí efektů ani zjednodušený režim <strong>nikdy neskryje nebezpečné útoky bossů</strong>, jejich
                  výstražné zóny ani důležité bojové signály.
                </span>
              </div>

              {/* Independent Effect Toggles */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-300">
                  Samostatné vypínání efektů (nezávisle na profilu)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {INDEPENDENT_TOGGLES.map((item) => {
                    const current = Boolean(settings[item.key] ?? item.defaultVal);
                    return (
                      <button
                        key={item.key}
                        onClick={() => {
                          const nextVal = !current;
                          const patch: Partial<GameSettings> = { [item.key]: nextVal };
                          if (item.key === 'enableEnvironmentAnimations') {
                            patch.enableAnimations = nextVal;
                          }
                          onUpdateSettings({ ...settings, ...patch });
                        }}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121826] border border-slate-800 hover:border-slate-700 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-stone-200 truncate">{item.label}</div>
                          <div className="text-[10px] text-stone-400 truncate">{item.hint}</div>
                        </div>
                        <span
                          className={`font-mono-num text-xs font-bold shrink-0 px-2 py-0.5 rounded ${
                            current
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-stone-500'
                          }`}
                        >
                          {current ? 'ZAP' : 'VYP'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'settings' && (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-300">Dotykové ovládání na obrazovce</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['auto', 'Automaticky'],
                      ['always', 'Vždy zobrazit'],
                      ['hidden', 'Skrýt (PC)'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      onClick={() => onUpdateSettings({ ...settings, touchControls: m })}
                      className={`py-2 px-3 text-xs font-semibold rounded-md border cursor-pointer ${
                        settings.touchControls === m
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                          : 'bg-[#121826] border-slate-800 text-stone-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1">
                <button
                  onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#121826] border border-slate-800 text-xs font-medium text-stone-200 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    {settings.soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    )}
                    Zvukové efekty (16-bit)
                  </span>
                  <span className="font-mono-num text-amber-400">{settings.soundEnabled ? 'ZAP' : 'VYP'}</span>
                </button>
              </div>

              <div className="p-3 rounded-lg bg-[#121826] border border-slate-800 space-y-1.5 text-xs text-stone-300">
                <div className="font-semibold text-stone-200">Optimalizace na pozadí (vždy aktivní)</div>
                <ul className="text-[11px] text-stone-400 space-y-1 list-disc pl-4">
                  <li>Načítání velkého světa po menších částech (chunk loading) a automatické uvolňování paměti.</li>
                  <li>Opakované využití částic (object pooling) a zjednodušený výpočet AI vzdálených NPC mimo obrazovku.</li>
                  <li>Grafiku, FPS limit a Úsporu energie najdeš v záložce <strong className="text-amber-300">Grafika a výkon</strong>.</li>
                </ul>
              </div>

              <div className="p-3 rounded-lg bg-[#121826] border border-slate-800 space-y-2 text-xs text-stone-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-stone-100">Verze hry a instalace ({APP_VERSION_LABEL})</div>
                    <div className="text-[11px] text-stone-400">
                      Přidej si Přítmí na plochu pro hraní na celou obrazovku i bez internetu.
                    </div>
                  </div>
                  <PWAInstallButton compact />
                </div>
                {onOpenReleaseInfo && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onOpenReleaseInfo('changelog')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-stone-200 rounded-md cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5 text-amber-400" />
                      Novinky verze
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenReleaseInfo('bug_report')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-stone-200 rounded-md cursor-pointer"
                    >
                      <Bug className="w-3.5 h-3.5 text-rose-400" />
                      Nahlásit chybu
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenReleaseInfo('privacy')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-stone-200 rounded-md cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Soukromí & Zálohy
                    </button>
                  </div>
                )}
              </div>

              {inGame && onReturnToTitle && (
                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-stone-400">Hra se ukládá lokálně bez internetu.</span>
                  <button
                    onClick={() => {
                      onSaveToSlot(activeSlotIndex);
                      onReturnToTitle();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-stone-100 rounded-md cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Uložit a do hlavního menu
                  </button>
                </div>
              )}
            </>
          )}

          {tab === 'saves' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-950/25 border border-amber-500/40 text-xs text-amber-100/90 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-200">Pozor na lokální ukládání:</strong> Pozice (3 sloty) jsou uloženy
                  přímo v tomto prohlížeči. Před vymazáním dat prohlížeče nebo při přechodu na jiné zařízení si kliknutím
                  na ikonu stažení exportuj <strong>JSON zálohu</strong>.
                </div>
              </div>
              {saveSlots.map((slot, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
                    idx === activeSlotIndex ? 'bg-[#172136] border-amber-500/70' : 'bg-[#121826] border-slate-800'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-stone-100">
                      Pozice {idx + 1} {idx === activeSlotIndex ? '(Aktivní)' : ''}
                    </div>
                    <div className="text-xs text-stone-400">
                      {slot
                        ? `${slot.player.name} · Úr. ${slot.player.level} · ${HERO_CLASSES[slot.player.activeClass].name} · ${new Date(slot.savedAt).toLocaleString('cs-CZ')}`
                        : 'Prázdná pozice'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onSaveToSlot(idx)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0b0e14] rounded-md cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Uložit
                    </button>
                    {slot && (
                      <>
                        <button
                          onClick={() => {
                            onLoadSlot(slot);
                            onClose();
                          }}
                          className="px-3 py-1.5 text-xs font-semibold bg-slate-700 hover:bg-slate-600 text-white rounded-md cursor-pointer"
                        >
                          Načíst
                        </button>
                        <button
                          onClick={() => handleDownloadJson(slot)}
                          title="Exportovat JSON zálohu"
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-stone-300 rounded-md cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'multiplayer' && (
            <div className="space-y-4">
              {/* PRIMARY: 1-Click 6-Character Online Co-op / PvP Room (Fast Full-Duplex WebSocket) */}
              <div className="p-3.5 rounded-lg bg-[#0d1924] border border-emerald-500/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                    <h3 className="font-display text-sm font-bold text-emerald-100">
                      Online Místnost: Společný svět · Co-op i PvP (2–8 hráčů)
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono-num text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 rounded">
                      <Cpu className="w-3 h-3" />
                      {btCoop.wsConnected
                        ? `WebSocket${btCoop.wsLatencyMs !== undefined ? ` · ${btCoop.wsLatencyMs}ms` : ''} · 30 Hz · 2 Mbps`
                        : 'Rychlý WebSocket · 30 Hz · 2 Mbps'}
                    </span>
                    <span className="text-xs font-mono-num font-bold text-emerald-300">
                      {btCoop.peers.length + 1} / {MAX_COOP_PLAYERS}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed">
                  Okamžité WebSocket spojení bez zpoždění mezi <strong>mobily i PC</strong>. Všichni hráči v místnosti
                  vidí <strong>stejné příšery, kouzla, denní čas i hrady ostatních hráčů</strong> — můžete bojovat
                  bok po boku jako <strong>Spojenci</strong> (sdílené XP/zlato), nebo si vyhlásit <strong>PvP válku</strong> a
                  obléhat cizí království!
                </p>

                {!inGame && (
                  <div className="px-2.5 py-1.5 rounded bg-amber-950/40 border border-amber-600/40 text-[11px] text-amber-200">
                    Tip: Připojit se můžete už z hlavního menu — po vstupu do světa se hned uvidíte!
                  </div>
                )}

                {(btCoop.wsConnected || btCoop.relayConnected) && btCoop.relayRoomCode ? (
                  <div className="p-3 rounded-lg bg-[#07111a] border border-emerald-500/55 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-emerald-400 font-bold">
                          <span>Aktivní online místnost</span>
                          <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/45 text-cyan-300 font-mono-num">
                            {btCoop.wsConnected ? `WS${btCoop.wsLatencyMs !== undefined ? ` ${btCoop.wsLatencyMs}ms` : ''}` : 'SSE'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/45 text-amber-300">
                            {btCoop.isRoomHost ? 'Hostitel světa' : 'Synchronizovaný klient'}
                          </span>
                        </div>
                        <div className="font-mono-num text-2xl font-extrabold tracking-[0.22em] text-white">
                          {btCoop.relayRoomCode}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          btCoop.leaveOnlineRoom(true);
                          setBtStatusMsg('Opustil jsi online místnost.');
                          forceTick((n) => n + 1);
                        }}
                        className="px-3 py-1.5 text-xs font-bold rounded-md bg-rose-950/70 hover:bg-rose-900/70 border border-rose-700 text-rose-200 cursor-pointer"
                      >
                        Opustit místnost
                      </button>
                    </div>
                    <div className="text-[11px] text-stone-300">
                      Pošli kamarádovi 6místný kód <strong>{btCoop.relayRoomCode}</strong> nebo přímý odkaz (po kliknutí se připojí sám):
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        onClick={() =>
                          copyText(
                            btCoop.relayRoomCode,
                            'room_code',
                            `Kód místnosti ${btCoop.relayRoomCode} zkopírován!`
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-md bg-slate-800 hover:bg-slate-700 text-stone-100 cursor-pointer"
                      >
                        {copiedKey === 'room_code' ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4 text-emerald-300" />
                        )}
                        Kopírovat kód ({btCoop.relayRoomCode})
                      </button>
                      <button
                        onClick={() =>
                          copyText(
                            buildRoomInviteUrl(btCoop.relayRoomCode),
                            'room_url',
                            'Přímý pozvánkový odkaz zkopírován! Kamarád jen klikne a hraje.'
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#06130d] cursor-pointer"
                      >
                        {copiedKey === 'room_url' ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Link2 className="w-4 h-4" />
                        )}
                        Kopírovat přímý odkaz
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* A) Create Room */}
                    <div className="p-3 rounded-lg bg-[#0b111e] border border-slate-700/80 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-amber-300">A) Založit místnost</div>
                        <div className="text-[11px] text-stone-400">
                          Získáš krátký 6místný kód i odkaz jedním kliknutím.
                        </div>
                      </div>
                      <button
                        onClick={handleCreateOnlineRoom}
                        disabled={roomBusy}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold rounded-md cursor-pointer ${
                          roomBusy
                            ? 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            : 'bg-emerald-500 hover:bg-emerald-400 text-[#06130d]'
                        }`}
                      >
                        <Zap className="w-4 h-4" />
                        {roomBusy ? 'Zakládám místnost…' : 'Vytvořit online místnost'}
                      </button>
                    </div>

                    {/* B) Join Room */}
                    <div className="p-3 rounded-lg bg-[#0b111e] border border-slate-700/80 space-y-2">
                      <div className="text-xs font-bold text-cyan-300">B) Připojit se ke kamarádovi</div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={joinRoomInput}
                          onChange={(e) => setJoinRoomInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleJoinOnlineRoom();
                          }}
                          placeholder="Kód (např. K4M8PR) nebo odkaz"
                          className="flex-1 min-w-0 px-2.5 py-2 rounded bg-[#070b13] border border-slate-700 text-xs font-mono-num uppercase text-stone-100 focus:border-cyan-500 focus:outline-none"
                        />
                        <button
                          onClick={handleJoinOnlineRoom}
                          disabled={roomBusy || !joinRoomInput.trim()}
                          className={`px-3.5 py-2 text-xs font-bold rounded-md cursor-pointer shrink-0 ${
                            roomBusy || !joinRoomInput.trim()
                              ? 'bg-slate-800 text-stone-500 cursor-not-allowed'
                              : 'bg-cyan-500 hover:bg-cyan-400 text-[#071019]'
                          }`}
                        >
                          Připojit
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* SECONDARY: Expandable Serverless WebRTC P2P + Local Lobby & Bluetooth */}
              <div className="p-3.5 rounded-lg bg-[#121826] border border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowManualP2P((v) => !v)}
                    className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-cyan-200 hover:text-white cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5 text-cyan-400" />
                    Pokročilé: Přímé P2P bez serveru (WebRTC), Lokální lobby & Bluetooth
                    {showManualP2P ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  {(btCoop.peers.length > 0 || btCoop.localLobbyActive || btCoop.activeP2PCount > 0 || btCoop.wsConnected || btCoop.relayConnected || hostOfferCode || guestAnswerCode) && (
                    <button
                      onClick={() => {
                        btCoop.disconnect();
                        setHostOfferCode('');
                        setGuestAnswerCode('');
                        setHostAnswerInput('');
                        setGuestOfferInput('');
                        setBtStatusMsg('Celá co-op relace odpojena.');
                        forceTick((n) => n + 1);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-rose-950/60 border border-rose-800 text-rose-300 rounded-md cursor-pointer"
                    >
                      Odpojit vše
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleToggleLocalLobby}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer border ${
                      btCoop.localLobbyActive
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300 hover:bg-emerald-600/40'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-stone-200'
                    }`}
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    {btCoop.localLobbyActive ? 'Uzavřít lokální lobby' : 'Lokální lobby (2 záložky)'}
                  </button>
                  <button
                    onClick={handleBluetoothScan}
                    disabled={btCoop.peers.length + 1 >= MAX_COOP_PLAYERS}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer border ${
                      btCoop.peers.length + 1 >= MAX_COOP_PLAYERS
                        ? 'bg-slate-900 border-slate-800 text-stone-500 cursor-not-allowed'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-sky-300'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    Web Bluetooth (UUID {PRITMI_BT_SERVICE_UUID.slice(0, 6)}…)
                  </button>
                </div>

                {showManualP2P && (
                  <div className="pt-2 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* HOST COLUMN */}
                    <div className="p-2.5 rounded-lg bg-[#0b111e] border border-slate-700/80 space-y-2">
                      <div className="text-[11px] font-bold text-amber-300">P2P Hostitel (0 B na serveru)</div>
                      <button
                        onClick={handleCreateP2POffer}
                        disabled={p2pBusy || btCoop.peers.length + 1 >= MAX_COOP_PLAYERS}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                          p2pBusy || btCoop.peers.length + 1 >= MAX_COOP_PLAYERS
                            ? 'bg-slate-800 text-stone-500 cursor-not-allowed'
                            : 'bg-cyan-500 hover:bg-cyan-400 text-[#071019]'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        {p2pBusy ? 'Generuji…' : '1. Vytvořit P2P pozvánku'}
                      </button>
                      {hostOfferCode && (
                        <div className="space-y-1.5">
                          <textarea
                            readOnly
                            value={hostOfferCode}
                            rows={2}
                            onFocus={(e) => e.currentTarget.select()}
                            className="w-full px-2 py-1 rounded bg-[#070b13] border border-cyan-800/70 text-[10px] font-mono-num text-cyan-200 resize-none focus:outline-none"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              onClick={() => copyText(hostOfferCode, 'offer_code', 'P2P kód zkopírován!')}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-bold rounded bg-slate-800 hover:bg-slate-700 text-stone-100 cursor-pointer"
                            >
                              {copiedKey === 'offer_code' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                              Kód
                            </button>
                            <button
                              onClick={() => copyText(buildInviteUrl(hostOfferCode), 'offer_url', 'P2P odkaz zkopírován!')}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-bold rounded bg-cyan-950/80 border border-cyan-600/60 text-cyan-200 cursor-pointer"
                            >
                              {copiedKey === 'offer_url' ? <Check className="w-3 h-3 text-emerald-400" /> : <Link2 className="w-3 h-3" />}
                              Odkaz
                            </button>
                          </div>
                          <textarea
                            value={hostAnswerInput}
                            onChange={(e) => setHostAnswerInput(e.target.value)}
                            placeholder="Vlož odpověď P2P2Z-..."
                            rows={2}
                            className="w-full px-2 py-1 rounded bg-[#070b13] border border-slate-700 text-[10px] font-mono-num text-stone-100 resize-none focus:outline-none"
                          />
                          <button
                            onClick={handleCompleteP2PHost}
                            disabled={p2pBusy || !hostAnswerInput.trim()}
                            className="w-full py-1.5 text-xs font-bold rounded bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-stone-500 text-[#06130d] cursor-pointer"
                          >
                            3. Propojit P2P!
                          </button>
                        </div>
                      )}
                    </div>

                    {/* GUEST COLUMN */}
                    <div className="p-2.5 rounded-lg bg-[#0b111e] border border-slate-700/80 space-y-2">
                      <div className="text-[11px] font-bold text-emerald-300">P2P Host</div>
                      <textarea
                        value={guestOfferInput}
                        onChange={(e) => setGuestOfferInput(e.target.value)}
                        placeholder="Vlož P2P1Z-... nebo odkaz"
                        rows={2}
                        className="w-full px-2 py-1 rounded bg-[#070b13] border border-slate-700 text-[10px] font-mono-num text-stone-100 resize-none focus:outline-none"
                      />
                      <button
                        onClick={handleAcceptP2POffer}
                        disabled={p2pBusy || !guestOfferInput.trim()}
                        className="w-full py-1.5 text-xs font-bold rounded bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-stone-500 text-[#06130d] cursor-pointer"
                      >
                        {p2pBusy ? 'Vytvářím…' : '2. Přijmout a vytvořit odpověď'}
                      </button>
                      {guestAnswerCode && (
                        <div className="space-y-1.5">
                          <textarea
                            readOnly
                            value={guestAnswerCode}
                            rows={2}
                            onFocus={(e) => e.currentTarget.select()}
                            className="w-full px-2 py-1 rounded bg-[#070b13] border border-emerald-700/70 text-[10px] font-mono-num text-emerald-200 resize-none focus:outline-none"
                          />
                          <button
                            onClick={() => copyText(guestAnswerCode, 'answer_code', 'Odpověď zkopírována!')}
                            className="w-full py-1 text-[11px] font-bold rounded bg-emerald-600 hover:bg-emerald-500 text-[#06130d] cursor-pointer"
                          >
                            Kopírovat odpověď
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* AI Squad Filler up to 8 Players */}
              <div className="p-3.5 rounded-lg bg-[#121826] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400" />
                    <h3 className="font-display text-sm font-bold text-stone-100">
                      AI Co-op spojenci (Raid až pro 8 hráčů)
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono-num text-stone-400">
                    AI: {btCoop.peers.filter((p) => p.isSimulated).length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['warrior', 'mage', 'archer'] as HeroClassId[]).map((cid) => (
                    <button
                      key={cid}
                      onClick={() => setAllyClass(cid)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                        allyClass === cid
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                          : 'bg-[#0b0f18] border-slate-800 text-stone-300'
                      }`}
                    >
                      {HERO_CLASSES[cid].name}
                    </button>
                  ))}
                  <button
                    onClick={handleAddSimAlly}
                    disabled={btCoop.peers.length + 1 >= MAX_COOP_PLAYERS}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                      btCoop.peers.length + 1 >= MAX_COOP_PLAYERS
                        ? 'bg-slate-800 text-stone-500 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-400 text-[#0b0e14]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Přidat spojence
                  </button>
                  <button
                    onClick={handleFillSquad}
                    disabled={btCoop.peers.length + 1 >= MAX_COOP_PLAYERS}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md border cursor-pointer ${
                      btCoop.peers.length + 1 >= MAX_COOP_PLAYERS
                        ? 'bg-slate-800 border-slate-700 text-stone-500 cursor-not-allowed'
                        : 'bg-indigo-600/30 hover:bg-indigo-600/50 border-indigo-500 text-indigo-200'
                    }`}
                  >
                    Naplnit na 8
                  </button>
                  {btCoop.peers.some((p) => p.isSimulated) && (
                    <button
                      onClick={handleRemoveSimAllies}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-stone-300 rounded-md cursor-pointer"
                    >
                      Odvolat AI
                    </button>
                  )}
                </div>
              </div>

              {/* Active Party Roster (Co-op Allies, PvP Rivals & Online Player Kingdoms) */}
              {btCoop.peers.length > 0 && (
                <div className="p-3.5 rounded-lg bg-[#0d1320] border border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-stone-300">
                    Připojení hráči ve světě ({btCoop.peers.length + 1} / {MAX_COOP_PLAYERS})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {btCoop.peers.map((peer) => {
                      const isWar = !peer.isSimulated && btCoop.isAtWarWithPeer(peer.peerId);
                      const peerKd = peer.kingdom ?? btCoop.remoteKingdoms.get(peer.peerId);
                      const badge =
                        peer.transport === 'ws'
                          ? {
                              label: peer.latencyMs !== undefined ? `WS · ${peer.latencyMs}ms` : 'WS',
                              cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45',
                            }
                          : peer.transport === 'relay'
                            ? { label: 'ONLINE', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45' }
                            : peer.transport === 'p2p'
                              ? {
                                  label: peer.latencyMs !== undefined ? `P2P · ${peer.latencyMs}ms` : 'P2P',
                                  cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/45',
                                }
                              : peer.transport === 'bt'
                                ? { label: 'BT', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' }
                                : peer.transport === 'local'
                                  ? { label: 'LAN', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' }
                                  : { label: 'AI', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
                      return (
                        <div
                          key={peer.peerId}
                          className={`p-2.5 rounded-md border space-y-2 ${
                            isWar
                              ? 'bg-[#210d14] border-rose-500/55'
                              : 'bg-[#131b2b] border-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-stone-100 truncate">{peer.name}</span>
                              <span className={`px-1.5 py-0.5 text-[9px] font-mono-num font-bold rounded border ${badge.cls}`}>
                                {badge.label}
                              </span>
                              {!peer.isSimulated && (
                                <span
                                  className={`px-1.5 py-0.5 text-[9px] font-bold rounded border ${
                                    isWar
                                      ? 'bg-rose-500/25 text-rose-200 border-rose-500/55'
                                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                                  }`}
                                >
                                  {isWar ? 'VÁLKA (PvP)' : 'SPOJENEC'}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono-num text-stone-400">
                              {HERO_CLASSES[peer.heroClass].name} · Úr. {peer.level} · HP {Math.round(peer.hp)}/{peer.maxHp}
                            </div>
                            {peerKd && (
                              <div className="text-[10px] text-amber-300 flex items-center gap-1 mt-0.5">
                                <Crown className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  Království: <strong>{peerKd.name}</strong> ({peerKd.buildings.length} budov)
                                </span>
                              </div>
                            )}
                          </div>
                          {inGame && !peer.isSimulated && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {onTogglePeerDiplomacy && (
                                <button
                                  onClick={() => {
                                    onTogglePeerDiplomacy(peer.peerId);
                                    forceTick((n) => n + 1);
                                  }}
                                  className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded border cursor-pointer ${
                                    isWar
                                      ? 'bg-emerald-600/25 hover:bg-emerald-600/40 border-emerald-500/55 text-emerald-200'
                                      : 'bg-rose-600/25 hover:bg-rose-600/40 border-rose-500/55 text-rose-200'
                                  }`}
                                >
                                  {isWar ? <Shield className="w-3 h-3" /> : <Swords className="w-3 h-3" />}
                                  {isWar ? 'Uzavřít mír' : 'Vyhlásit válku (PvP)'}
                                </button>
                              )}
                              {onTeleportToPeer && !isWar && (
                                <button
                                  onClick={() => {
                                    onTeleportToPeer(peer.peerId);
                                    onClose();
                                  }}
                                  title="Přesunout se přímo k tomuto hráči"
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-500/50 text-cyan-200 cursor-pointer"
                                >
                                  <Navigation className="w-3 h-3" />
                                  K hráči
                                </button>
                              )}
                              {onTeleportToPeerKingdom && peerKd && (
                                <button
                                  onClick={() => {
                                    onTeleportToPeerKingdom(peer.peerId);
                                    onClose();
                                  }}
                                  title={`Přesunout se ke království ${peerKd.name}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/50 text-amber-200 cursor-pointer"
                                >
                                  <Crown className="w-3 h-3" />
                                  {isWar ? 'Obléhat hrad' : 'K hradu'}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {btStatusMsg && (
                <div className="p-2.5 rounded-md bg-slate-900 border border-slate-700 text-xs text-stone-200">
                  {btStatusMsg}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
