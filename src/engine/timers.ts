/**
 * Şartname 2.4: Tüm gecikmeli işler tek zamanlayıcı listesinde tutulur.
 * Ekran değişince, yeni tur başlayınca veya ses yeniden çalınınca
 * tüm bekleyen zamanlayıcılar iptal edilir.
 */
export class TimerRegistry {
  private ids = new Set<ReturnType<typeof setTimeout>>();

  schedule(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
    const id = setTimeout(() => {
      this.ids.delete(id);
      fn();
    }, ms);
    this.ids.add(id);
    return id;
  }

  clearAll(): void {
    for (const id of this.ids) {
      clearTimeout(id);
    }
    this.ids.clear();
  }

  get activeCount(): number {
    return this.ids.size;
  }
}
