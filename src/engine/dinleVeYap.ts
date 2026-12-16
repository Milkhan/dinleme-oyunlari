import {
  CATEGORIES,
  COLOR_META,
  DY_COLOR_TYPES,
  DY_CONTAINERS,
  DY_OBJECTS,
  SCENES,
  type ColorName,
  type DyContainer,
  type SceneActionDef,
  type SceneDef,
} from '@/data/activities';
import type { CategoryKey, DinleMode } from '@/types/game';
import { pickN, pickOne, shuffle, type Rng } from '@/engine/random';

export interface DinleTrayItem {
  id: string;
  label: string;
  emoji: string;
  iconKey?: string;
  colorName?: ColorName;
  colorHex?: string;
  patternHint?: string;
  category?: CategoryKey;
}

export interface DinleStep {
  /** Bul/göster veya kategori adımında beklenen item id veya kategori */
  targetItemId?: string;
  targetCategory?: CategoryKey;
  /** Koy adımında hedef kutu id */
  targetContainerId?: DyContainer['id'];
  clause: string;
  /** Üstteki ilerleme kutucuğu için simge */
  slotEmoji: string;
}

export interface DinleRound {
  mode: Exclude<DinleMode, 'mix'>;
  level: number;
  text: string;
  steps: DinleStep[];
  tray: DinleTrayItem[];
  containers?: DyContainer[];
  scene?: SceneDef;
  sceneActions?: SceneActionDef[];
}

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

function pickVerb(acc: string, dat: string, rng: Rng): string {
  const v = pickOne(['bul', 'göster', 'seç', 'dokun'] as const, rng);
  return v === 'dokun' ? `${dat} dokun` : `${acc} ${v}`;
}

export function generateDinleRound(
  level: number,
  requestedMode: DinleMode,
  rng: Rng = Math.random
): DinleRound {
  const mode: Exclude<DinleMode, 'mix'> =
    requestedMode === 'mix' ? pickOne(['bul', 'koy', 'kat', 'sah'] as const, rng) : requestedMode;

  if (mode === 'bul') {
    const clamped = Math.max(1, Math.min(5, level));
    if (clamped === 1 || clamped === 3 || clamped === 5) {
      const stepCount = clamped === 1 ? 1 : clamped === 3 ? 2 : 3;
      const traySize = clamped === 1 ? 4 : clamped === 3 ? 5 : 6;
      const picked = pickN(DY_OBJECTS, traySize, rng);
      const targets = picked.slice(0, stepCount);
      const steps: DinleStep[] = targets.map((t) => ({
        targetItemId: t.id,
        clause: pickVerb(t.acc, t.dat, rng),
        slotEmoji: t.emoji,
      }));
      return {
        mode: 'bul',
        level: clamped,
        text: composeInstruction(steps.map((s) => s.clause)),
        steps,
        tray: shuffle(
          picked.map((o) => ({ id: o.id, label: o.name, emoji: o.emoji, iconKey: o.iconKey })),
          rng
        ),
      };
    }

    if (clamped === 2) {
      // Renk + nesne: aynı türün 4 farklı rengi
      const typeObj = pickOne(DY_COLOR_TYPES, rng);
      const availColors = Object.keys(typeObj.colors) as ColorName[];
      const colors = pickN(availColors, 4, rng);
      const tray: DinleTrayItem[] = colors.map((c) => ({
        id: `${c}-${typeObj.type}`,
        label: `${c} ${typeObj.type}`,
        emoji: typeObj.colors[c]!,
        colorName: c,
        colorHex: COLOR_META[c].hex,
        patternHint: COLOR_META[c].pattern,
      }));
      const targetColor = pickOne(colors, rng);
      const clause = pickVerb(`${targetColor} ${typeObj.acc}`, `${targetColor} ${typeObj.dat}`, rng);
      return {
        mode: 'bul',
        level: 2,
        text: composeInstruction([clause]),
        steps: [
          {
            targetItemId: `${targetColor}-${typeObj.type}`,
            clause,
            slotEmoji: typeObj.colors[targetColor]!,
          },
        ],
        tray: shuffle(tray, rng),
      };
    }

    // Seviye 4: 2 tür x 3 renk = 6 resim, 2 renkli nesne sırayla
    const twoTypes = pickN(DY_COLOR_TYPES, 2, rng);
    const tray: DinleTrayItem[] = [];
    for (const tp of twoTypes) {
      const cols = pickN(Object.keys(tp.colors) as ColorName[], 3, rng);
      for (const c of cols) {
        tray.push({
          id: `${c}-${tp.type}`,
          label: `${c} ${tp.type}`,
          emoji: tp.colors[c]!,
          colorName: c,
          colorHex: COLOR_META[c].hex,
          patternHint: COLOR_META[c].pattern,
        });
      }
    }
    const chosen = pickN(tray, 2, rng);
    const steps: DinleStep[] = chosen.map((item) => {
      const [col, tpName] = item.id.split('-') as [ColorName, 'kalp' | 'top' | 'kare' | 'kitap'];
      const tp = DY_COLOR_TYPES.find((x) => x.type === tpName)!;
      return {
        targetItemId: item.id,
        clause: pickVerb(`${col} ${tp.acc}`, `${col} ${tp.dat}`, rng),
        slotEmoji: item.emoji,
      };
    });
    return {
      mode: 'bul',
      level: 4,
      text: composeInstruction(steps.map((s) => s.clause)),
      steps,
      tray: shuffle(tray, rng),
    };
  }

  if (mode === 'koy') {
    // Şartname 6.8b: en çok seviye 4
    const clamped = Math.max(1, Math.min(4, level));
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
    return {
      mode: 'koy',
      level: clamped,
      text: composeInstruction(steps.map((s) => s.clause)),
      steps,
      tray: shuffle(
        picked.map((o) => ({ id: o.id, label: o.name, emoji: o.emoji, iconKey: o.iconKey })),
        rng
      ),
      containers: DY_CONTAINERS,
    };
  }

  if (mode === 'kat') {
    // Şartname 6.8c: en çok seviye 4, her hedef kategoriden tam 1 resim
    const clamped = Math.max(1, Math.min(4, level));
    const [stepCount, traySize] = [
      [1, 4],
      [2, 5],
      [2, 6],
      [3, 6],
    ][clamped - 1];
    const allCats = Object.keys(CATEGORIES) as CategoryKey[];
    const targetCats = pickN(allCats, stepCount, rng);
    const nonTargetCats = allCats.filter((c) => !targetCats.includes(c));

    const tray: DinleTrayItem[] = [];
    for (const tc of targetCats) {
      const item = pickOne(CATEGORIES[tc].items, rng);
      tray.push({
        id: `${tc}-${item.id}`,
        label: item.name,
        emoji: item.emoji,
        iconKey: item.iconKey,
        category: tc,
      });
    }

    const fillerPool = nonTargetCats.flatMap((c) =>
      CATEGORIES[c].items.map((i) => ({
        id: `${c}-${i.id}`,
        label: i.name,
        emoji: i.emoji,
        iconKey: i.iconKey,
        category: c,
      }))
    );
    const fillers = pickN(fillerPool, traySize - tray.length, rng);
    tray.push(...fillers);

    const steps: DinleStep[] = targetCats.map((tc) => {
      const verb = pickOne(['bul', 'göster', 'seç'] as const, rng);
      return {
        targetCategory: tc,
        clause: `bir ${tc} ${verb}`,
        slotEmoji: CATEGORIES[tc].emoji,
      };
    });

    return {
      mode: 'kat',
      level: clamped,
      text: composeInstruction(steps.map((s) => s.clause)),
      steps,
      tray: shuffle(tray, rng),
    };
  }

  // mode === 'sah' (Bahçe / Çiftlik sahneleri, 5 seviye)
  const clamped = Math.max(1, Math.min(5, level));
  const scene = pickOne(SCENES, rng);
  const usedObjects = new Set<string>();

  const pickDistinctAction = (pool: SceneActionDef[]): SceneActionDef | null => {
    const candidates = shuffle(pool, rng).filter((a) => {
      if (usedObjects.has(a.sourceId)) return false;
      if (a.targetId && usedObjects.has(a.targetId)) return false;
      return true;
    });
    if (candidates.length === 0) return null;
    const chosen = candidates[0];
    usedObjects.add(chosen.sourceId);
    if (chosen.targetId) usedObjects.add(chosen.targetId);
    return chosen;
  };

  const actions: SceneActionDef[] = [];
  const plan: Array<'tap' | 'move'> =
    clamped === 1
      ? ['tap']
      : clamped === 2
        ? ['move']
        : clamped === 3
          ? shuffle(['tap', 'move'] as const, rng)
          : clamped === 4
            ? ['move', 'move']
            : shuffle(['tap', 'move', 'move'] as const, rng);

  for (const kind of plan) {
    const act = pickDistinctAction(kind === 'tap' ? scene.tapActions : scene.moveActions);
    if (act) actions.push(act);
  }

  const steps: DinleStep[] = actions.map((a) => {
    const src = scene.objects.find((o) => o.id === a.sourceId);
    return {
      targetItemId: a.sourceId,
      clause: a.text,
      slotEmoji: src?.emoji ?? '⭐',
    };
  });

  return {
    mode: 'sah',
    level: clamped,
    text: composeInstruction(actions.map((a) => a.text)),
    steps,
    tray: [],
    scene,
    sceneActions: actions,
  };
}
