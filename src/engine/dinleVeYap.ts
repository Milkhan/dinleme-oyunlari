import {
  DY_CONTAINERS,
  DY_OBJECTS,
  SCENES,
  type DyContainer,
  type SceneActionDef,
  type SceneDef,
} from '@/data/activities';
import type { DinleMode } from '@/types/game';
import { pickN, pickOne, shuffle, type Rng } from '@/engine/random';

export interface DinleTrayItem {
  id: string;
  label: string;
  emoji: string;
  iconKey?: string;
}

export interface DinleStep {
  targetItemId?: string;
  targetContainerId?: DyContainer['id'];
  clause: string;
  slotEmoji: string;
}

export interface DinleRound {
  mode: DinleMode;
  level: number;
  text: string;
  /** Yapısal ses planı: her eleman doğrudan statik paketteki tam cümlecik veya bağlaçtır */
  speechPlan: string[];
  steps: DinleStep[];
  tray: DinleTrayItem[];
  containers?: DyContainer[];
  scene?: SceneDef;
  sceneActions?: SceneActionDef[];
}

export const DINLE_MAX_LEVEL: Record<DinleMode, number> = {
  koy: 4,
  bahce: 2,
};

export const DINLE_STARS_PER_LEVEL: Record<DinleMode, number> = {
  koy: 4,
  bahce: 5,
};

function capitalizeTr(s: string): string {
  if (!s) return s;
  return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
}

export function composeInstruction(clauses: string[]): string {
  if (clauses.length === 0) return '';
  if (clauses.length === 1) return `${capitalizeTr(clauses[0])}.`;
  if (clauses.length === 2) return `Önce ${clauses[0]}, sonra ${clauses[1]}.`;
  return `Önce ${clauses[0]}, sonra ${clauses[1]}, en son ${clauses[2]}.`;
}

/**
 * Yapısal ses planı üretir:
 * - 1 adım: ["topu kırmızı kutuya koy"]
 * - 2 adım: ["önce", "topu çocuğa ver", "sonra", "kediyi eve götür"]
 * - 3 adım: ["önce", c1, "sonra", c2, "en son", c3]
 * Böylece motor metni kelimelere bölmez; akıcı tam cümlecikler çalınır.
 */
export function buildSpeechPlan(clauses: string[]): string[] {
  if (clauses.length === 0) return [];
  if (clauses.length === 1) return [clauses[0]];
  if (clauses.length === 2) return ['önce', clauses[0], 'sonra', clauses[1]];
  return ['önce', clauses[0], 'sonra', clauses[1], 'en son', clauses[2]];
}

export function generateDinleRound(
  level: number,
  mode: DinleMode,
  rng: Rng = Math.random
): DinleRound {
  if (mode === 'koy') {
    const clamped = Math.max(1, Math.min(DINLE_MAX_LEVEL.koy, level));
    const [stepCount, traySize] = [
      [1, 3],
      [1, 5],
      [2, 5],
      [3, 6],
    ][clamped - 1];
    const picked = pickN(DY_OBJECTS, traySize, rng);
    const targets = picked.slice(0, stepCount);
    const steps: DinleStep[] = targets.map((t) => {
      const cont = pickOne(DY_CONTAINERS, rng);
      return {
        targetItemId: t.id,
        targetContainerId: cont.id,
        clause: `${t.acc} ${cont.dat} koy`,
        slotEmoji: t.emoji,
      };
    });
    const clauses = steps.map((s) => s.clause);
    return {
      mode: 'koy',
      level: clamped,
      text: composeInstruction(clauses),
      speechPlan: buildSpeechPlan(clauses),
      steps,
      tray: shuffle(
        picked.map((o) => ({ id: o.id, label: o.name, emoji: o.emoji, iconKey: o.iconKey })),
        rng
      ),
      containers: DY_CONTAINERS,
    };
  }

  // mode === 'bahce' (v2.0: Yalnız Bahçe, 2 seviye: L1 = 1 yönerge, L2 = tam 2 yönerge)
  const clamped = Math.max(1, Math.min(DINLE_MAX_LEVEL.bahce, level));
  const scene = SCENES.find((s) => s.id === 'bahce') ?? SCENES[0];
  const allActions: SceneActionDef[] = [...scene.moveActions, ...scene.tapActions];

  let actions: SceneActionDef[] = [];
  if (clamped === 1) {
    // Seviye 1: Tek yönerge (ör. "Topu çocuğa ver." gibi taşıma öncelikli, tüm tek adımlar dahil)
    const pool = rng() < 0.7 ? scene.moveActions : scene.tapActions;
    actions = [pickOne(pool, rng)];
  } else {
    // Seviye 2: Garantili tam 2 çakışmayan yönerge (ör. "Önce topu çocuğa ver, sonra kediyi eve götür.")
    for (let attempt = 0; attempt < 25; attempt++) {
      const first = pickOne(scene.moveActions, rng);
      const used = new Set<string>([first.sourceId, ...(first.targetId ? [first.targetId] : [])]);
      const seconds = shuffle(allActions, rng).filter(
        (a) => !used.has(a.sourceId) && (!a.targetId || !used.has(a.targetId))
      );
      if (seconds.length > 0) {
        actions = [first, seconds[0]];
        break;
      }
    }
    if (actions.length < 2) {
      // Deterministik yedek çift (çakışmasız)
      actions = [scene.moveActions[0], scene.moveActions[1]];
    }
  }

  const steps: DinleStep[] = actions.map((a) => {
    const src = scene.objects.find((o) => o.id === a.sourceId);
    return {
      targetItemId: a.sourceId,
      clause: a.text,
      slotEmoji: src?.emoji ?? '⭐',
    };
  });
  const clauses = actions.map((a) => a.text);

  return {
    mode: 'bahce',
    level: clamped,
    text: composeInstruction(clauses),
    speechPlan: buildSpeechPlan(clauses),
    steps,
    tray: [],
    scene,
    sceneActions: actions,
  };
}
