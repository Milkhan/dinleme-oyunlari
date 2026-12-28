import JSZip from 'jszip';
import { normalizeSpeechKey } from '@/data/studioWords';

const DB_NAME = 'dbo_voice_v1';
const STORE_NAME = 'clips';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVoiceClip(word: string, blob: Blob): Promise<void> {
  const key = normalizeSpeechKey(word);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getVoiceClip(word: string): Promise<Blob | null> {
  try {
    if (typeof indexedDB === 'undefined') return null;
    const key = normalizeSpeechKey(word);
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteVoiceClip(word: string): Promise<void> {
  const key = normalizeSpeechKey(word);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listVoiceClipKeys(): Promise<string[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAllKeys();
    req.onsuccess = () => resolve((req.result as string[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Opus düzeltmesi (Madde 33): Kayıtlar JSON'a gömülmez, ayrı bir ZIP ses paketi olarak
 * dışa aktarılır ve başka cihazda / repoda (public/audio/) kullanılabilir.
 */
export async function exportVoicePackZip(): Promise<Blob> {
  const keys = await listVoiceClipKeys();
  const zip = new JSZip();
  const manifest: Record<string, string> = {};

  for (const key of keys) {
    const blob = await getVoiceClip(key);
    if (!blob) continue;
    const ext = blob.type.includes('mp4') || blob.type.includes('aac') ? 'm4a' : blob.type.includes('wav') ? 'wav' : 'webm';
    const safeName = `${encodeURIComponent(key)}.${ext}`;
    zip.file(`clips/${safeName}`, blob);
    manifest[key] = `clips/${safeName}`;
  }

  zip.file(
    'manifest.json',
    JSON.stringify({ schema: 'dinleme-oyunlari-voice-pack', version: 1, exportedAt: new Date().toISOString(), clips: manifest }, null, 2)
  );

  return zip.generateAsync({ type: 'blob' });
}

export async function importVoicePackZip(file: File | Blob): Promise<number> {
  const zip = await JSZip.loadAsync(file);
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error('ZIP içinde manifest.json bulunamadı.');
  }
  const manifest = JSON.parse(await manifestFile.async('string')) as {
    schema?: string;
    clips?: Record<string, string>;
  };
  if (manifest.schema !== 'dinleme-oyunlari-voice-pack' || !manifest.clips) {
    throw new Error('Geçersiz ses paketi biçimi.');
  }

  let count = 0;
  for (const [word, path] of Object.entries(manifest.clips)) {
    const entry = zip.file(path);
    if (!entry) continue;
    const blob = await entry.async('blob');
    await saveVoiceClip(word, blob);
    count++;
  }
  return count;
}
