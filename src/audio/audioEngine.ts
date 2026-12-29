import { normalizeSpeechKey } from '@/data/studioWords';
import { syllabifyTurkish } from '@/engine/syllabify';
import { getVoiceClip } from '@/audio/voiceStore';

export type SpeechSource = 'recorded' | 'static-pack' | 'sfx' | 'tts-demo';

let staticManifestPromise: Promise<Record<string, string>> | null = null;
let sfxManifestPromise: Promise<Record<string, string>> | null = null;
const audioBufferCache = new Map<string, AudioBuffer>();

let playbackSession = 0;
let activeAbort: AbortController | null = null;
let pendingTtsTimer: ReturnType<typeof setTimeout> | null = null;
const pendingSessionTimers = new Set<ReturnType<typeof setTimeout>>();

function scheduleSessionTimer(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
  const id = setTimeout(() => {
    pendingSessionTimers.delete(id);
    fn();
  }, ms);
  pendingSessionTimers.add(id);
  return id;
}

async function loadStaticAudioManifest(): Promise<Record<string, string>> {
  if (!staticManifestPromise) {
    staticManifestPromise = fetch('/audio/tr-v2/manifest.json')
      .then((res) => (res.ok ? res.json() : fetch('/audio/tr/manifest.json').then((r2) => (r2.ok ? r2.json() : null))))
      .then((data: { clips?: Record<string, string> } | null) => {
        const clips = data?.clips ?? {};
        if (Object.keys(clips).length === 0) staticManifestPromise = null;
        return clips;
      })
      .catch(() => {
        staticManifestPromise = null;
        return {};
      });
  }
  return staticManifestPromise;
}

async function loadSfxManifest(): Promise<Record<string, string>> {
  if (!sfxManifestPromise) {
    sfxManifestPromise = fetch('/audio/sfx/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { clips?: Record<string, string> } | null) => {
        const clips = data?.clips ?? {};
        if (Object.keys(clips).length === 0) sfxManifestPromise = null;
        return clips;
      })
      .catch(() => {
        sfxManifestPromise = null;
        return {};
      });
  }
  return sfxManifestPromise;
}

async function fetchAudioBuffer(url: string, signal?: AbortSignal): Promise<AudioBuffer | null> {
  const cached = audioBufferCache.get(url);
  if (cached) return cached;
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    if (signal?.aborted) return null;
    const ctx = getAudioContext();
    const buf = await ctx.decodeAudioData(arr);
    audioBufferCache.set(url, buf);
    return buf;
  } catch {
    return null;
  }
}

export interface VoiceSettings {
  voiceName: string;
  rate: number; // 0.40 - 1.00
  syllabify: boolean;
  useRecorded: boolean;
  overrides: Record<string, string>;
}

const VOICE_SETTINGS_KEY = 'dbo_voice_settings_v1';

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  voiceName: '',
  rate: 0.85,
  syllabify: false,
  useRecorded: true,
  overrides: {},
};

export function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(VOICE_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_VOICE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VoiceSettings>;
    return {
      ...DEFAULT_VOICE_SETTINGS,
      ...parsed,
      overrides: parsed.overrides ?? {},
    };
  } catch {
    return { ...DEFAULT_VOICE_SETTINGS };
  }
}

export function saveVoiceSettings(settings: VoiceSettings): void {
  localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(settings));
}

let audioCtx: AudioContext | null = null;
const activeNodes = new Set<AudioScheduledSourceNode>();

export function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession) {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // ignore
  }
  return audioCtx;
}

export async function ensureAudioReady(): Promise<AudioContext> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // ignore
    }
  }
  return ctx;
}

if (typeof window !== 'undefined') {
  const unlockOnGesture = () => {
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      // ignore
    }
  };
  window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
  window.addEventListener('touchstart', unlockOnGesture, { passive: true });
  window.addEventListener('keydown', unlockOnGesture, { passive: true });
}

/**
 * Astra P0 düzeltmesi (2.9):
 * Sadece aktif düğümleri değil; bekleyen fetch, decode, IndexedDB ve 80 ms TTS zamanlayıcısını da iptal eder.
 */
export function stopAllAudio(): void {
  playbackSession += 1;
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (pendingTtsTimer !== null) {
    clearTimeout(pendingTtsTimer);
    pendingTtsTimer = null;
  }
  for (const tid of pendingSessionTimers) clearTimeout(tid);
  pendingSessionTimers.clear();
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      // zaten durmuş olabilir
    }
  }
  activeNodes.clear();
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

function beginSession(): { id: number; signal: AbortSignal } {
  playbackSession += 1;
  if (activeAbort) activeAbort.abort();
  for (const tid of pendingSessionTimers) clearTimeout(tid);
  pendingSessionTimers.clear();
  if (pendingTtsTimer !== null) {
    clearTimeout(pendingTtsTimer);
    pendingTtsTimer = null;
  }
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      // ignore
    }
  }
  activeNodes.clear();
  const ac = new AbortController();
  activeAbort = ac;
  return { id: playbackSession, signal: ac.signal };
}

function playBuffersSequentially(
  buffers: AudioBuffer[],
  sessionId: number,
  gapSec = 0.04
): Promise<boolean> {
  return new Promise((resolve) => {
    if (sessionId !== playbackSession || buffers.length === 0) {
      resolve(false);
      return;
    }
    void ensureAudioReady().then((ctx) => {
      if (sessionId !== playbackSession) {
        resolve(false);
        return;
      }
      let offset = ctx.currentTime + 0.02;
      let lastNode: AudioBufferSourceNode | null = null;
      for (const buf of buffers) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        activeNodes.add(src);
        src.onended = () => {
          activeNodes.delete(src);
          if (src === lastNode) resolve(sessionId === playbackSession);
        };
        src.start(offset);
        offset += buf.duration + gapSec;
        lastNode = src;
      }
    });
  });
}

export function playTone(
  freq: number,
  delaySec: number,
  durationSec: number,
  pan = 0,
  volume = 0.3,
  wave: OscillatorType = 'sine'
): void {
  const startNow = (ctx: AudioContext) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delaySec;
    const effVol = freq <= 380 ? Math.min(0.45, Math.max(volume, 0.36)) : Math.min(0.36, Math.max(volume, 0.24));

    osc.type = wave;
    osc.frequency.value = freq;

    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(effVol, start + 0.03);
    gain.gain.linearRampToValueAtTime(0, start + durationSec);

    osc.connect(gain);
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }

    activeNodes.add(osc);
    osc.onended = () => activeNodes.delete(osc);
    osc.start(start);
    osc.stop(start + durationSec + 0.05);
  };

  const sessionAtCall = playbackSession;
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    void ctx.resume().then(() => {
      if (sessionAtCall === playbackSession) startNow(ctx);
    });
  } else {
    startNow(ctx);
  }
}

export function playSuccessChime(): void {
  [523, 659, 784, 1047].forEach((f, idx) => {
    playTone(f, idx * 0.1, 0.25, 0, 0.16, 'sine');
  });
}

function startFilteredNoiseNode(ctx: AudioContext, gainLevel: number, durationSec?: number): AudioBufferSourceNode {
  const frameCount = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2500;

  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(gainLevel, t + 0.3);
  if (durationSec !== undefined) {
    gain.gain.setValueAtTime(gainLevel, t + Math.max(0.4, durationSec - 0.3));
    gain.gain.linearRampToValueAtTime(0, t + durationSec);
  }

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  activeNodes.add(src);
  src.onended = () => activeNodes.delete(src);
  src.start(t);
  if (durationSec !== undefined) {
    src.stop(t + durationSec + 0.1);
  }
  return src;
}

export function playFilteredNoise(gainLevel: number, durationSec: number): void {
  const sessionAtCall = playbackSession;
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    void ctx.resume().then(() => {
      if (sessionAtCall === playbackSession) startFilteredNoiseNode(ctx, gainLevel, durationSec);
    });
  } else {
    startFilteredNoiseNode(ctx, gainLevel, durationSec);
  }
}

/** 0–3 yaş gerçek hayvan ve günlük nesne ses efekti oynatıcı */
export async function playSfx(id: string, fallbackText?: string): Promise<SpeechSource> {
  const { id: sessionId, signal } = beginSession();
  const manifest = await loadSfxManifest();
  if (sessionId !== playbackSession) return 'sfx';
  const url = manifest[id] ?? manifest[normalizeSpeechKey(id)];
  if (url) {
    const buf = await fetchAudioBuffer(url, signal);
    if (buf && sessionId === playbackSession) {
      await playBuffersSequentially([buf], sessionId, 0);
      return 'sfx';
    }
  }
  if (fallbackText && sessionId === playbackSession) {
    return speakText(fallbackText);
  }
  return 'sfx';
}

export function getTurkishVoices(): SpeechSynthesisVoice[] {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    const all = window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('tr'));
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return all.filter((v) => v.localService);
    }
    return all;
  } catch {
    return [];
  }
}

function waitForTurkishVoices(timeoutMs = 150): Promise<SpeechSynthesisVoice[]> {
  const immediate = getTurkishVoices();
  if (immediate.length > 0) return Promise.resolve(immediate);
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return Promise.resolve([]);
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      try {
        window.speechSynthesis.removeEventListener?.('voiceschanged', done);
      } catch {
        // ignore
      }
      resolve(getTurkishVoices());
    };
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', done);
    } catch {
      // ignore
    }
    scheduleSessionTimer(done, timeoutMs);
  });
}

export function detectSingleChannelOutput(): boolean {
  try {
    const ctx = getAudioContext();
    return (ctx.destination.maxChannelCount || 2) < 2 || !ctx.createStereoPanner;
  } catch {
    return false;
  }
}

const FRICATIVE_EDGES = new Set(['s', 'ş', 'f', 'h', 'v', 'z', 'j']);

function hasFricativeEdge(word: string): boolean {
  const k = normalizeSpeechKey(word);
  if (!k) return false;
  return FRICATIVE_EDGES.has(k[0]) || FRICATIVE_EDGES.has(k[k.length - 1]);
}

export interface ClipQualityReport {
  rmsDb: number;
  peakDb: number;
  durationSec: number;
  warning: string | null;
}

export async function analyzeAndTrimClip(
  blob: Blob,
  word: string
): Promise<{ buffer: AudioBuffer; startSec: number; endSec: number; quality: ClipQualityReport }> {
  const ctx = getAudioContext();
  const arr = await blob.arrayBuffer();
  const buffer = await ctx.decodeAudioData(arr);
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;

  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < data.length; i++) {
    const abs = Math.abs(data[i]);
    if (abs > peak) peak = abs;
    sumSq += data[i] * data[i];
  }
  const rms = Math.sqrt(sumSq / Math.max(1, data.length));
  const rmsDb = rms > 0 ? 20 * Math.log10(rms) : -100;
  const peakDb = peak > 0 ? 20 * Math.log10(peak) : -100;

  let warning: string | null = null;
  if (peak < 0.05) warning = 'Ses çok kısık kaydedildi; mikrofona biraz daha yakın konuşup yeniden kaydedin.';
  else if (peak > 0.98) warning = 'Ses aşırı yüksek (kırpılma riski); biraz daha sakin tonda yeniden kaydedin.';

  if (hasFricativeEdge(word)) {
    return {
      buffer,
      startSec: 0,
      endSec: buffer.duration,
      quality: { rmsDb, peakDb, durationSec: buffer.duration, warning },
    };
  }

  const threshold = 0.015;
  let startSample = 0;
  let endSample = data.length - 1;
  while (startSample < data.length && Math.abs(data[startSample]) < threshold) startSample++;
  while (endSample > startSample && Math.abs(data[endSample]) < threshold) endSample--;

  const padSamples = Math.floor(0.1 * sr);
  startSample = Math.max(0, startSample - padSamples);
  endSample = Math.min(data.length - 1, endSample + padSamples);

  const startSec = startSample / sr;
  const endSec = Math.max(startSec + 0.08, endSample / sr);

  return {
    buffer,
    startSec,
    endSec,
    quality: { rmsDb, peakDb, durationSec: endSec - startSec, warning },
  };
}

async function playRecordedKeys(keys: string[], sessionId: number): Promise<boolean> {
  const trimmed: Array<{ buffer: AudioBuffer; startSec: number; endSec: number }> = [];
  for (const w of keys) {
    const b = await getVoiceClip(w);
    if (!b || sessionId !== playbackSession) return false;
    try {
      const res = await analyzeAndTrimClip(b, w);
      if (sessionId !== playbackSession) return false;
      trimmed.push({ buffer: res.buffer, startSec: res.startSec, endSec: res.endSec });
    } catch {
      // Bozuk veya desteklenmeyen kullanıcı kaydı -> statik MP3 paketine düş
      return false;
    }
  }
  if (trimmed.length === 0) return false;

  const ctx = await ensureAudioReady();
  if (sessionId !== playbackSession) return false;

  return new Promise((resolve) => {
    if (sessionId !== playbackSession) {
      resolve(false);
      return;
    }
    let offset = ctx.currentTime + 0.02;
    let lastNode: AudioBufferSourceNode | null = null;
    for (const { buffer, startSec, endSec } of trimmed) {
      const dur = Math.max(0.08, endSec - startSec);
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, offset);
      gain.gain.linearRampToValueAtTime(1, offset + 0.01);
      gain.gain.setValueAtTime(1, offset + Math.max(0.02, dur - 0.01));
      gain.gain.linearRampToValueAtTime(0, offset + dur);

      src.connect(gain);
      gain.connect(ctx.destination);
      activeNodes.add(src);
      src.onended = () => {
        activeNodes.delete(src);
        if (src === lastNode) resolve(sessionId === playbackSession);
      };
      src.start(offset, startSec, dur);
      offset += dur + 0.05;
      lastNode = src;
    }
  });
}

async function playStaticKeys(keys: string[], sessionId: number, signal: AbortSignal, gapSec = 0.04): Promise<boolean> {
  const manifest = await loadStaticAudioManifest();
  if (sessionId !== playbackSession) return false;
  const urls: string[] = [];
  for (const k of keys) {
    const u = manifest[k];
    if (!u) return false;
    urls.push(u);
  }
  const buffers: AudioBuffer[] = [];
  for (const u of urls) {
    const b = await fetchAudioBuffer(u, signal);
    if (!b || sessionId !== playbackSession) return false;
    buffers.push(b);
  }
  return playBuffersSequentially(buffers, sessionId, gapSec);
}

/**
 * Yapısal ses planı oynatıcı (Dinle ve yap Koy / Bahçe için):
 * Ör: ["önce", "topu çocuğa ver", "sonra", "kediyi eve götür"]
 * Her cümlecik tek parça akıcı MP3 olarak çalınır; aradaki boşluk 0.08 sn'dir.
 */
export async function playSpeechPlan(
  plan: string[],
  fallbackFullText: string,
  settings: VoiceSettings = loadVoiceSettings()
): Promise<SpeechSource> {
  const { id: sessionId, signal } = beginSession();
  const normPlan = plan.map(normalizeSpeechKey).filter(Boolean);

  if (settings.useRecorded && normPlan.length > 0) {
    if (await playRecordedKeys(normPlan, sessionId)) return 'recorded';
  }
  if (sessionId !== playbackSession) return 'static-pack';

  if (!settings.syllabify && normPlan.length > 0) {
    if (await playStaticKeys(normPlan, sessionId, signal, 0.08)) return 'static-pack';
  }
  if (sessionId !== playbackSession) return 'static-pack';

  // Heceleme açıkken önce Türkçe TTS dene; yoksa sessiz kalma, doğrudan yapısal statik MP3 planını çal
  const raw = settings.overrides[fallbackFullText] ?? (settings.syllabify ? syllabifyTurkish(fallbackFullText) : fallbackFullText);
  const ttsOk = await speakViaWebSpeech(raw, settings, sessionId);
  if (ttsOk || sessionId !== playbackSession) return 'tts-demo';

  if (normPlan.length > 0 && (await playStaticKeys(normPlan, sessionId, signal, 0.08))) {
    return 'static-pack';
  }
  return speakTextInternal(fallbackFullText, settings, sessionId, signal);
}

export async function speakText(
  text: string,
  settings: VoiceSettings = loadVoiceSettings()
): Promise<SpeechSource> {
  const { id: sessionId, signal } = beginSession();
  return speakTextInternal(text, settings, sessionId, signal);
}

async function speakViaWebSpeech(
  rawText: string,
  settings: VoiceSettings,
  sessionId: number,
  onStart?: () => void
): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const voices = await waitForTurkishVoices(150);
  if (sessionId !== playbackSession || voices.length === 0) return false;

  return new Promise((resolve) => {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(rawText);
      u.lang = 'tr-TR';
      u.rate = settings.rate;
      u.pitch = 1;
      u.volume = 1;
      const chosen = voices.find((v) => v.name === settings.voiceName) ?? voices[0];
      if (chosen) u.voice = chosen;

      let started = false;
      let finished = false;
      const finish = (ok: boolean) => {
        if (finished) return;
        finished = true;
        resolve(ok);
      };

      u.onstart = () => {
        if (sessionId !== playbackSession) {
          finish(false);
          return;
        }
        started = true;
        onStart?.();
      };
      u.onend = () => finish(started && sessionId === playbackSession);
      u.onerror = () => finish(false);

      pendingTtsTimer = setTimeout(() => {
        pendingTtsTimer = null;
        if (sessionId !== playbackSession) {
          finish(false);
          return;
        }
        window.speechSynthesis.speak(u);
        // 500 ms içinde başlamazsa (çevrimdışı sessiz TTS) yedeğe düş
        scheduleSessionTimer(() => {
          if (!started && !finished) {
            try {
              window.speechSynthesis.cancel();
            } catch {
              // ignore
            }
            finish(false);
          }
        }, 500);
      }, 60);
    } catch {
      resolve(false);
    }
  });
}

async function resolveStaticBuffersForText(
  text: string,
  sessionId: number,
  signal: AbortSignal
): Promise<AudioBuffer[] | null> {
  const fullKey = normalizeSpeechKey(text);
  const manifest = await loadStaticAudioManifest();
  if (sessionId !== playbackSession) return null;

  const tryKeys = async (keys: string[]): Promise<AudioBuffer[] | null> => {
    const urls: string[] = [];
    for (const k of keys) {
      const u = manifest[k];
      if (!u) return null;
      urls.push(u);
    }
    const bufs: AudioBuffer[] = [];
    for (const u of urls) {
      const b = await fetchAudioBuffer(u, signal);
      if (!b || sessionId !== playbackSession) return null;
      bufs.push(b);
    }
    return bufs.length > 0 ? bufs : null;
  };

  const full = await tryKeys([fullKey]);
  if (full) return full;
  const tokens = fullKey.split(' ').filter(Boolean);
  if (tokens.length > 1) return tryKeys(tokens);
  return null;
}

export type NoiseWordResult = 'started' | 'failed' | 'cancelled';

/**
 * Tek oturumlu Gürültüde Dinle oynatıcısı (P1-07 & P1-08):
 * - Gürültü ve sözcük aynı playbackSession içinde yürür (birbirini iptal etmez).
 * - onSpeechStart yalnız sözcük gerçekten başlarken çağrılır (çözülme sırasında erken puan yok).
 * - Hata durumunda gürültü durur ve 'failed' döner (oyun kilitlenmez).
 */
export async function playNoiseWithWord(
  text: string,
  noiseGain: number,
  settings: VoiceSettings = loadVoiceSettings(),
  onSpeechStart?: () => void
): Promise<NoiseWordResult> {
  const { id: sessionId, signal } = beginSession();
  const ctx = await ensureAudioReady();
  if (sessionId !== playbackSession) return 'cancelled';

  const leadSec = 0.8;
  const noiseStartTime = ctx.currentTime;
  // Süresiz döngü: ne kadar uzun yükleme olursa olsun gürültü sözcük bitmeden kesilmez;
  // sözcük bitince onended veya hata/iptalde açıkça durdurulur.
  const noiseNode = startFilteredNoiseNode(ctx, noiseGain);

  // Konuşma tamponunu önceden hazırla (önce kullanıcı kaydı, yoksa statik MP3)
  let buffers: Array<{ buffer: AudioBuffer; startSec: number; endSec: number }> | null = null;
  const fullKey = normalizeSpeechKey(text);

  if (settings.useRecorded) {
    const rec = await getVoiceClip(fullKey);
    if (sessionId !== playbackSession) return 'cancelled';
    if (rec) {
      try {
        const res = await analyzeAndTrimClip(rec, fullKey);
        if (sessionId !== playbackSession) return 'cancelled';
        buffers = [{ buffer: res.buffer, startSec: res.startSec, endSec: res.endSec }];
      } catch {
        buffers = null;
      }
    }
  }

  if (!buffers && !settings.syllabify && !settings.overrides[text]) {
    const stat = await resolveStaticBuffersForText(text, sessionId, signal);
    if (sessionId !== playbackSession) return 'cancelled';
    if (stat) {
      buffers = stat.map((b) => ({ buffer: b, startSec: 0, endSec: b.duration }));
    }
  }

  const elapsedSec = Math.max(0, ctx.currentTime - noiseStartTime);
  const remainSec = Math.max(0, leadSec - elapsedSec);

  if (buffers && buffers.length > 0) {
    const startOffsetSec = remainSec + 0.02;
    const playAt = ctx.currentTime + startOffsetSec;
    scheduleSessionTimer(() => {
      if (sessionId === playbackSession) onSpeechStart?.();
    }, Math.ceil(startOffsetSec * 1000) + 10);

    return new Promise<NoiseWordResult>((resolve) => {
      if (sessionId !== playbackSession) {
        resolve('cancelled');
        return;
      }
      let offset = playAt;
      let lastNode: AudioBufferSourceNode | null = null;
      for (const item of buffers!) {
        const dur = Math.max(0.08, item.endSec - item.startSec);
        const src = ctx.createBufferSource();
        src.buffer = item.buffer;
        src.connect(ctx.destination);
        activeNodes.add(src);
        src.onended = () => {
          activeNodes.delete(src);
          if (src === lastNode) {
            try {
              noiseNode.stop(ctx.currentTime + 0.45);
            } catch {
              // ignore
            }
            resolve(sessionId === playbackSession ? 'started' : 'cancelled');
          }
        };
        src.start(offset, item.startSec, dur);
        offset += dur + 0.04;
        lastNode = src;
      }
    });
  }

  // Tampon yoksa (heceleme / özel telaffuz): kalan giriş süresini bekle, TTS dene, olmazsa statik MP3'e düş
  if (remainSec > 0) {
    await new Promise<void>((r) => scheduleSessionTimer(r, Math.round(remainSec * 1000)));
  }
  if (sessionId !== playbackSession) return 'cancelled';

  const raw = settings.overrides[text] ?? (settings.syllabify ? syllabifyTurkish(text) : text);
  const ttsOk = await speakViaWebSpeech(raw, settings, sessionId, onSpeechStart);
  if (sessionId !== playbackSession) return 'cancelled';
  if (ttsOk) {
    try {
      noiseNode.stop(ctx.currentTime + 0.4);
    } catch {
      // ignore
    }
    return 'started';
  }

  // TTS başarısız -> statik MP3 son çare yedeği
  const fallbackStat = await resolveStaticBuffersForText(text, sessionId, signal);
  if (sessionId !== playbackSession) return 'cancelled';
  if (fallbackStat) {
    // playBuffersSequentially 0.02 sn ofsetle başlar; cevap kilidi ses başladıktan sonra açılır
    scheduleSessionTimer(() => {
      if (sessionId === playbackSession) onSpeechStart?.();
    }, 30);
    const ok = await playBuffersSequentially(fallbackStat, sessionId, 0.04);
    try {
      noiseNode.stop(ctx.currentTime + 0.4);
    } catch {
      // ignore
    }
    return ok ? 'started' : 'cancelled';
  }

  try {
    noiseNode.stop();
  } catch {
    // ignore
  }
  return 'failed';
}

async function speakTextInternal(
  text: string,
  settings: VoiceSettings,
  sessionId: number,
  signal: AbortSignal
): Promise<SpeechSource> {
  const fullKey = normalizeSpeechKey(text);
  if (settings.useRecorded) {
    const fullClip = await getVoiceClip(fullKey);
    if (sessionId !== playbackSession) return 'recorded';
    if (fullClip && (await playRecordedKeys([fullKey], sessionId))) return 'recorded';
    const tokens = fullKey.split(' ').filter(Boolean);
    if (tokens.length > 1 && (await playRecordedKeys(tokens, sessionId))) return 'recorded';
  }
  if (sessionId !== playbackSession) return 'static-pack';

  if (!settings.syllabify && !settings.overrides[text]) {
    if (await playStaticKeys([fullKey], sessionId, signal, 0.04)) return 'static-pack';
    const tokens = fullKey.split(' ').filter(Boolean);
    if (tokens.length > 1 && (await playStaticKeys(tokens, sessionId, signal, 0.05))) return 'static-pack';
  }
  if (sessionId !== playbackSession) return 'tts-demo';

  // 3. Katman: Tarayıcı Web Speech API (çevrimdışı/başarısızsa sessiz kalma, statik MP3'e düş)
  const raw = settings.overrides[text] ?? (settings.syllabify ? syllabifyTurkish(text) : text);
  const ttsOk = await speakViaWebSpeech(raw, settings, sessionId);
  if (ttsOk || sessionId !== playbackSession) return 'tts-demo';

  // Son çare: heceleme/override açıkken Türkçe TTS yoksa yine statik MP3 çal
  if (await playStaticKeys([fullKey], sessionId, signal, 0.04)) return 'static-pack';
  const tokens = fullKey.split(' ').filter(Boolean);
  if (tokens.length > 1 && (await playStaticKeys(tokens, sessionId, signal, 0.05))) return 'static-pack';
  return 'tts-demo';
}
