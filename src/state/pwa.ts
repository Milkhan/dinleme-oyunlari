import { registerSW } from 'virtual:pwa-register';

/**
 * PWA güncelleme durumu. Service worker yalnız bir kez kaydedilir (StrictMode
 * çift çalıştırmasından etkilenmez); arayüz abone olup bildirimi gösterir.
 */
export interface PwaState {
  needRefresh: boolean;
  offlineReady: boolean;
}

type Listener = (s: PwaState) => void;

let state: PwaState = { needRefresh: false, offlineReady: false };
let updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  for (const l of listeners) l(state);
}

export function initPwa(): void {
  if (updateFn || typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  updateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      state = { ...state, needRefresh: true };
      emit();
    },
    onOfflineReady() {
      state = { ...state, offlineReady: true };
      emit();
    },
  });
}

export function subscribePwa(l: Listener): () => void {
  listeners.add(l);
  l(state);
  return () => {
    listeners.delete(l);
  };
}

export function applyPwaUpdate(): void {
  void updateFn?.(true);
}

export function dismissPwa(): void {
  state = { needRefresh: false, offlineReady: false };
  emit();
}
