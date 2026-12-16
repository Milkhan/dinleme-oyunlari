import { normalizeSpeechKey } from '@/data/studioWords';
import { syllabifyTurkish } from '@/engine/syllabify';
import { getVoiceClip } from '@/audio/voiceStore';

export type SpeechSource = 'recorded' | 'gemini-pack' | 'tts-demo';

let staticManifestPromise: Promise<Record<string, string>> | null = null;
const staticBufferCache = new Map<string, AudioBuffer>();

async function loadStaticAudioManifest(): Promise<Record<string, string>> {
  if (!staticManifestPromise) {
    staticManifestPromise = fetch('/audio/tr/manifest.json')
      .then((res) => (res.ok ? res.json() : { clips: {} }))
      .then((data: { clips?: Record<string, string> }) => data.clips ?? {})
      .catch(() => ({}));
  }
  return staticManifestPromise;
}

async function fetchStaticBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = staticBufferCache.get(url);
  if (cached) return cached;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    const ctx = getAudioContext();
    const buf = await ctx.decodeAudioData(arr);
    staticBufferCache.set(url, buf);
    return buf;
  } catch {
    return null;
  }
}

async function playStaticPackSequence(keys: string[]): Promise<boolean> {
  const manifest = await loadStaticAudioManifest();
  const urls: string[] = [];
  for (const k of keys) {
    const u = manifest[k];
    if (!u) return false;
    urls.push(u);
  }
  const buffers: AudioBuffer[] = [];
  for (const u of urls) {
    const b = await fetchStaticBuffer(u);
    if (!b) return false;
    buffers.push(b);
  }

  const ctx = await ensureAudioReady();
  let offset = ctx.currentTime + 0.03;
  for (const buf of buffers) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    activeNodes.add(src);
    src.onended = () => activeNodes.delete(src);
    src.start(offset);
    offset += buf.duration + 0.06;
  }
  return true;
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
  // iOS Safari 17+ audioSession playback desteği (sessiz anahtar koruması)
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession) {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Desteklenmiyorsa yoksay
  }
  return audioCtx;
}

export async function ensureAudioReady(): Promise<AudioContext> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Kullanıcı etkileşimi yoksa sessizce geç
    }
  }
  return ctx;
}

// İlk herhangi bir kullanıcı dokunuşunda AudioContext kilidini otomatik aç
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

export function stopAllAudio(): void {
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
    // Laptop/telefon hoparlörlerinde 200-360 Hz kalın tonların net duyulması için güvenli kazanç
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

  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    void ctx.resume().then(() => startNow(ctx));
  } else {
    startNow(ctx);
  }
}

/** Şartname 5.1: Doğru cevapta yükselen 4 ton */
export function playSuccessChime(): void {
  [523, 659, 784, 1047].forEach((f, idx) => {
    playTone(f, idx * 0.1, 0.25, 0, 0.14, 'sine');
  });
}

/** Şartname 4.1: 2500 Hz alçak geçiren filtreli beyaz gürültü */
export function playFilteredNoise(gainLevel: number, durationSec: number): void {
  const ctx = getAudioContext();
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
  gain.gain.setValueAtTime(gainLevel, t + Math.max(0.4, durationSec - 0.3));
  gain.gain.linearRampToValueAtTime(0, t + durationSec);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  activeNodes.add(src);
  src.onended = () => activeNodes.delete(src);
  src.start(t);
  src.stop(t + durationSec + 0.1);
}

/** Şartname 8.4: 0-3 yaş Sesleri keşfet günlük nesne sentetik efektleri */
export function playEverydayEffect(id: string): void {
  switch (id) {
    case 'kapı':
      playTone(180, 0, 0.09, 0, 0.3, 'triangle');
      playTone(180, 0.3, 0.09, 0, 0.3, 'triangle');
      break;
    case 'araba':
      playTone(800, 0, 0.15, 0, 0.14, 'square');
      playTone(800, 0.3, 0.15, 0, 0.14, 'square');
      break;
    case 'saat':
      playTone(1800, 0, 0.04, 0, 0.2, 'square');
      playTone(1200, 0.5, 0.04, 0, 0.2, 'square');
      break;
    case 'su':
      playTone(1400, 0, 0.12, 0, 0.16, 'sine');
      playTone(1000, 0.5, 0.15, 0, 0.16, 'sine');
      break;
    case 'tren':
      for (let i = 0; i < 4; i++) playTone(110, i * 0.25, 0.12, 0, 0.22, 'sawtooth');
      break;
    case 'davul':
      playTone(80, 0, 0.25, 0, 0.35, 'sine');
      playTone(80, 0.5, 0.25, 0, 0.35, 'sine');
      break;
    case 'zil':
      playTone(1046, 0, 0.8, 0, 0.14, 'sine');
      playTone(784, 0.7, 1.0, 0, 0.14, 'sine');
      break;
  }
}

export function getTurkishVoices(): SpeechSynthesisVoice[] {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    return window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('tr'));
  } catch {
    return [];
  }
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

/**
 * Opus düzeltmesi (Madde 28, 29, 33):
 * - Sürtünmeli ünsüz (/s, ş, f, h/) içeren sözcüklerde agresif sessizlik kırpma kapatılır.
 * - Kırpma yapıldığında her iki uçta 100 ms güvenli pay + 10 ms yumuşak geçiş bırakılır.
 * - Düzey ve gürültü ölçümü yapılır; çok kısık veya kırpılmışsa uyarı döndürülür.
 */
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

  // 100 ms güvenli pay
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

async function playRecordedWords(words: string[]): Promise<boolean> {
  const blobs: Array<{ word: string; blob: Blob }> = [];
  for (const w of words) {
    const b = await getVoiceClip(w);
    if (!b) return false;
    blobs.push({ word: w, blob: b });
  }

  const ctx = getAudioContext();
  let offset = ctx.currentTime + 0.02;

  for (const { word, blob } of blobs) {
    const { buffer, startSec, endSec } = await analyzeAndTrimClip(blob, word);
    const dur = Math.max(0.08, endSec - startSec);
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const gain = ctx.createGain();
    // 10 ms yumuşak geçiş (click-free)
    gain.gain.setValueAtTime(0, offset);
    gain.gain.linearRampToValueAtTime(1, offset + 0.01);
    gain.gain.setValueAtTime(1, offset + Math.max(0.02, dur - 0.01));
    gain.gain.linearRampToValueAtTime(0, offset + dur);

    src.connect(gain);
    gain.connect(ctx.destination);
    activeNodes.add(src);
    src.onended = () => activeNodes.delete(src);
    src.start(offset, startSec, dur);
    offset += dur + 0.07; // Şartname 4.5: sözcükler arası 70 ms
  }

  return true;
}

/**
 * Şartname 4.2: Öncelik sırası:
 * 1. Kayıtlı ses (tüm sözcükler kayıtlıysa; karışık ses kullanılmaz)
 * 2. Tarayıcı TTS (tr-TR, okunuş düzeltme / heceleme / hız)
 */
export async function speakText(
  text: string,
  settings: VoiceSettings = loadVoiceSettings()
): Promise<SpeechSource> {
  if (settings.useRecorded) {
    const fullKey = normalizeSpeechKey(text);
    const fullClip = await getVoiceClip(fullKey);
    if (fullClip) {
      const ok = await playRecordedWords([fullKey]);
      if (ok) return 'recorded';
    }
    const tokens = fullKey.split(' ').filter(Boolean);
    if (tokens.length > 1) {
      const ok = await playRecordedWords(tokens);
      if (ok) return 'recorded';
    }
  }

  // 2. Katman: Ön-üretilmiş Statik Gemini Türkçe Ses Paketi (public/audio/tr/)
  const fullKey = normalizeSpeechKey(text);
  if (!settings.syllabify && !settings.overrides[text]) {
    if (await playStaticPackSequence([fullKey])) {
      return 'gemini-pack';
    }
    const tokens = fullKey.split(' ').filter(Boolean);
    if (tokens.length > 1 && (await playStaticPackSequence(tokens))) {
      return 'gemini-pack';
    }
  }

  // 3. Katman Fallback: Tarayıcı Web Speech API
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const raw = settings.overrides[text] ?? (settings.syllabify ? syllabifyTurkish(text) : text);
      const u = new SpeechSynthesisUtterance(raw);
      u.lang = 'tr-TR';
      u.rate = settings.rate;
      u.pitch = 1;
      u.volume = 1;
      const voices = getTurkishVoices();
      const chosen = voices.find((v) => v.name === settings.voiceName) ?? voices[0];
      if (chosen) u.voice = chosen;
      setTimeout(() => {
        window.speechSynthesis.speak(u);
      }, 80);
    }
  } catch {
    // ignore
  }
  return 'tts-demo';
}
