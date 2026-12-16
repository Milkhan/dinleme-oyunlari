import { useId, type CSSProperties } from 'react';
import { COLOR_META, type ColorName, type SceneDef } from '@/data/activities';
import { cx } from '@/components/common';

/* ================================================================== */
/* 1) Renkli nesneler — gerçek vektör SVG + renk körlüğü deseni          */
/* ================================================================== */

export type ColorShape = 'kalp' | 'top' | 'kare' | 'kitap';

const SHAPES: ColorShape[] = ['kalp', 'top', 'kare', 'kitap'];

/** "kırmızı-kalp" gibi kimliklerden şekli çözer */
export function shapeFromId(id: string): ColorShape | undefined {
  const last = id.split('-').pop();
  return SHAPES.find((s) => s === last);
}

const INK = '#1F2933';

/**
 * Çocuk kitabı boya tonları: guaj gibi sıcak ama adı tartışmasız renkler.
 * Sarı, turuncudan açıkça ayrılsın diye gerçek sarıdır. Veride olmayan bir
 * renk gelirse COLOR_META'daki değer kullanılır.
 */
const PAINT: Partial<Record<ColorName, string>> = {
  kırmızı: '#D63B2F',
  mavi: '#2F6EB5',
  sarı: '#F2BC1B',
  yeşil: '#3A8A47',
  turuncu: '#E8722A',
  mor: '#7650B5',
};

/** Açık boyada desen koyu, koyu boyada açık çizilir */
const LIGHT_PAINTS = new Set<ColorName>(['sarı']);

function paintOf(colorName: ColorName): string {
  return PAINT[colorName] ?? COLOR_META[colorName].hex;
}

function PatternDef({ id, pattern, light }: { id: string; pattern: string; light?: boolean }) {
  const fg = light ? 'rgba(31,41,51,0.34)' : 'rgba(255,255,255,0.78)';
  switch (pattern) {
    case 'Çizgili':
      return (
        <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="10" fill={fg} />
        </pattern>
      );
    case 'Noktalı':
      return (
        <pattern id={id} width="11" height="11" patternUnits="userSpaceOnUse">
          <circle cx="5.5" cy="5.5" r="2.4" fill={fg} />
        </pattern>
      );
    case 'Kareli':
      return (
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V12" fill="none" stroke={fg} strokeWidth="2.2" />
        </pattern>
      );
    case 'Dalgalı':
      return (
        <pattern id={id} width="16" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 5 Q4 0 8 5 T16 5" fill="none" stroke={fg} strokeWidth="2.2" />
        </pattern>
      );
    case 'Yıldızlı':
      return (
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <path
            d="M8 2.2l1.6 3.4 3.7.4-2.8 2.5.8 3.6L8 10.3 4.7 12.1l.8-3.6L2.7 6l3.7-.4z"
            fill={fg}
          />
        </pattern>
      );
    default:
      return null; // Dolu
  }
}

function ShapePath({ shape, fill }: { shape: ColorShape; fill: string }) {
  const stroke = { stroke: INK, strokeWidth: 3.2, strokeLinejoin: 'round' as const };
  switch (shape) {
    case 'kalp':
      return (
        <path
          d="M50 87C22 66 8 50 8 32 8 18 19 9 32 9c8 0 14 4 18 11 4-7 10-11 18-11 13 0 24 9 24 23 0 18-14 34-42 55z"
          fill={fill}
          {...stroke}
        />
      );
    case 'top':
      return (
        <>
          <circle cx="50" cy="50" r="40" fill={fill} {...stroke} />
          <path d="M14 42c20 10 52 10 72 0M18 66c18 8 46 8 64 0" fill="none" stroke={INK} strokeWidth="2.4" opacity="0.55" />
        </>
      );
    case 'kare':
      return <rect x="13" y="13" width="74" height="74" rx="12" fill={fill} {...stroke} />;
    case 'kitap':
      return (
        <>
          <rect x="20" y="12" width="62" height="76" rx="6" fill={fill} {...stroke} />
          <rect x="20" y="12" width="13" height="76" rx="4" fill="rgba(31,41,51,0.22)" />
          <path d="M82 22v60" stroke="#FFFDF7" strokeWidth="4" />
          <rect x="42" y="28" width="30" height="10" rx="3" fill="#FFFDF7" opacity="0.9" />
        </>
      );
  }
}

/** Boyanın üstüne yumuşak ışık lekesi — düz vektörü elle boyanmış gibi gösterir */
function ShapeGloss({ shape }: { shape: ColorShape }) {
  const g = { fill: '#FFFFFF', opacity: 0.32 };
  switch (shape) {
    case 'kalp':
      return <path d="M22 26c3-7 12-9 17-3-6 1-11 5-13 11-3-1-5-4-4-8z" {...g} />;
    case 'top':
      return <ellipse cx="35" cy="30" rx="11" ry="7" transform="rotate(-30 35 30)" {...g} />;
    case 'kare':
      return <rect x="22" y="21" width="22" height="7" rx="3.5" {...g} />;
    case 'kitap':
      return null;
  }
}

export function ColorShapeSvg(props: {
  shape: ColorShape;
  colorName: ColorName;
  size?: number;
  title?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const meta = COLOR_META[props.colorName];
  const patId = `pat-${uid}`;
  const clipId = `clip-${uid}`;
  const hasPattern = meta.pattern !== 'Dolu';
  const paint = paintOf(props.colorName);
  const size = props.size ?? 88;
  return (
    <svg
      className="shape-svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={props.title ?? `${props.colorName} ${props.shape}, ${meta.pattern.toLocaleLowerCase('tr')} desen`}
    >
      <defs>
        <PatternDef id={patId} pattern={meta.pattern} light={LIGHT_PAINTS.has(props.colorName)} />
        <clipPath id={clipId}>
          <ShapePath shape={props.shape} fill="#000" />
        </clipPath>
      </defs>
      <ShapePath shape={props.shape} fill={paint} />
      {hasPattern ? <rect x="0" y="0" width="100" height="100" fill={`url(#${patId})`} clipPath={`url(#${clipId})`} /> : null}
      <ShapeGloss shape={props.shape} />
      {/* Kontur en üstte tekrar çizilir: 3:1 grafik kontrastı her renkte korunur */}
      <g fill="none">
        <ShapeOutline shape={props.shape} />
      </g>
    </svg>
  );
}

function ShapeOutline({ shape }: { shape: ColorShape }) {
  const p = { stroke: INK, strokeWidth: 3.2, strokeLinejoin: 'round' as const, fill: 'none' };
  switch (shape) {
    case 'kalp':
      return <path d="M50 87C22 66 8 50 8 32 8 18 19 9 32 9c8 0 14 4 18 11 4-7 10-11 18-11 13 0 24 9 24 23 0 18-14 34-42 55z" {...p} />;
    case 'top':
      return <circle cx="50" cy="50" r="40" {...p} />;
    case 'kare':
      return <rect x="13" y="13" width="74" height="74" rx="12" {...p} />;
    case 'kitap':
      return <rect x="20" y="12" width="62" height="76" rx="6" {...p} />;
  }
}

/** Renk etiketi: küçük renk örneği + ad + desen adı (renk körlüğü desteği) */
export function ColorTag({ colorName }: { colorName: ColorName }) {
  const meta = COLOR_META[colorName];
  return (
    <span className="color-tag">
      <span className="color-tag__swatch" style={{ background: paintOf(colorName) }} aria-hidden />
      <span className="color-tag__name">{colorName}</span>
      <span className="color-tag__pattern">· {meta.pattern}</span>
    </span>
  );
}

/* ================================================================== */
/* 2) Genel görsel rozet                                               */
/* ================================================================== */

export type VisualSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_PX: Record<VisualSize, number> = { sm: 44, md: 64, lg: 88, xl: 132 };

export interface ItemVisualProps {
  emoji?: string;
  label?: string;
  /** Renkli nesne ise şekil + renk adı */
  shape?: ColorShape;
  colorName?: ColorName;
  size?: VisualSize;
  showLabel?: boolean;
  showColorTag?: boolean;
  framed?: boolean;
  className?: string;
}

export function ItemVisual(props: ItemVisualProps) {
  const size = props.size ?? 'md';
  const px = SIZE_PX[size];
  const isColor = props.shape && props.colorName;
  return (
    <span className={cx('item-visual', `item-visual--${size}`, props.framed !== false && 'is-framed', props.className)}>
      <span className="item-visual__art" style={{ '--art': `${px}px` } as CSSProperties}>
        {isColor ? (
          <ColorShapeSvg shape={props.shape!} colorName={props.colorName!} size={px} />
        ) : (
          <span className="item-visual__emoji" role="img" aria-label={props.label ?? ''}>
            {props.emoji}
          </span>
        )}
      </span>
      {props.showLabel && props.label ? <span className="item-visual__label">{props.label}</span> : null}
      {isColor && props.showColorTag !== false ? <ColorTag colorName={props.colorName!} /> : null}
    </span>
  );
}

/* ================================================================== */
/* 3) Bahçe & Çiftlik — vektör arka planlı etkileşimli sahne            */
/* ================================================================== */

export interface SceneObjectState {
  leftPct: number;
  topPct: number;
}

/** Sahneye özgü sıcak, kağıt üstü guaj paleti */
interface ScenePalette {
  skyTop: string;
  skyBottom: string;
  sun: string;
  sunRay: string;
  cloud: string;
  cloudShade: string;
  ridge: string;
  hill: string;
  groundTop: string;
  groundBottom: string;
  tuft: string;
  path: string;
  pathEdge: string;
  fence: string;
  fenceLine: string;
}

const SCENE_PALETTES: Record<SceneDef['id'], ScenePalette> = {
  // Bahçe: serin sabah — adaçayı gökyüzü, yumuşak yeşil tepeler, krem çit
  bahce: {
    skyTop: '#CFE3DF',
    skyBottom: '#F7F1E4',
    sun: '#F4B942',
    sunRay: '#F1C766',
    cloud: '#FFFDF7',
    cloudShade: '#E6DCCB',
    ridge: '#C7D8B5',
    hill: '#A9C78F',
    groundTop: '#A8C88A',
    groundBottom: '#8FB673',
    tuft: '#6E9A57',
    path: '#EEE0C5',
    pathEdge: '#D8C39E',
    fence: '#F8EFDF',
    fenceLine: '#B9A07C',
  },
  // Çiftlik: bal rengi ikindi — sıcak gökyüzü, buğday tarlaları, ahşap çit
  ciftlik: {
    skyTop: '#F1DDB0',
    skyBottom: '#FBF4E6',
    sun: '#F4B942',
    sunRay: '#E9A93A',
    cloud: '#FFFCF4',
    cloudShade: '#EAD9BB',
    ridge: '#D8CF9C',
    hill: '#B9C584',
    groundTop: '#B1C686',
    groundBottom: '#94AE6C',
    tuft: '#76924F',
    path: '#E6CFA3',
    pathEdge: '#CDB07D',
    fence: '#C48E5A',
    fenceLine: '#7E5432',
  },
};

/** Düz tabanlı, elle çizilmiş gibi bulut (merkez 0,0; ~76 birim geniş) */
const CLOUD_D =
  'M-34 10C-43 10-43-3-32-4C-32-15-16-20-9-11C-5-24 17-24 20-9C30-14 42-4 34 10Z';

/** Çimen tutamları — sabit konumlar (rastgele değil; her açılışta aynı resim) */
const TUFTS: Array<[number, number]> = [
  [22, 0.34], [74, 0.62], [118, 0.22], [138, 0.8], [286, 0.3], [312, 0.74], [356, 0.5], [384, 0.86], [58, 0.9],
];

export function SceneBackdrop({ scene }: { scene: SceneDef }) {
  const uid = useId().replace(/:/g, '');
  const h = scene.horizonPct * 3; // 400x300 görünüm kutusu
  const isFarm = scene.id === 'ciftlik';
  const p: ScenePalette = SCENE_PALETTES[scene.id] ?? {
    ...SCENE_PALETTES.bahce,
    skyTop: scene.skyColor,
    groundTop: scene.groundColor,
  };
  // Güneş ve bulutlar çiftlikte traktörün (sağ üst) üstüne düşmesin
  const sun = isFarm ? { x: 236, y: 40 } : { x: 350, y: 42 };
  const clouds: Array<[number, number, number]> = isFarm
    ? [
        [70, 34, 0.95],
        [158, 22, 0.7],
        [330, 26, 0.62],
      ]
    : [
        [64, 36, 1],
        [206, 24, 0.78],
        [276, 60, 0.6],
      ];
  const groundH = 300 - h;
  return (
    <svg className="scene__bg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skyTop} />
          <stop offset="0.85" stopColor={p.skyBottom} />
        </linearGradient>
        <linearGradient id={`ground-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.groundTop} />
          <stop offset="1" stopColor={p.groundBottom} />
        </linearGradient>
      </defs>

      {/* Gökyüzü */}
      <rect width="400" height="300" fill={`url(#sky-${uid})`} />

      {/* Güneş: ışınlı, içinde ışık lekesi — çocuk kitabı çizimi */}
      <g transform={`translate(${sun.x} ${sun.y})`}>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i * Math.PI) / 5;
          return (
            <line
              key={i}
              x1={Math.cos(a) * 26}
              y1={Math.sin(a) * 26}
              x2={Math.cos(a) * (i % 2 ? 31 : 34)}
              y2={Math.sin(a) * (i % 2 ? 31 : 34)}
              stroke={p.sunRay}
              strokeWidth="3"
              strokeLinecap="round"
            />
          );
        })}
        <circle r="20" fill={p.sun} />
        <circle cx="-6" cy="-6" r="7" fill="#FFF1C9" opacity="0.6" />
      </g>

      {/* Bulutlar: gölgeli alt kenar + gövde */}
      {clouds.map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`} className="scene__cloud">
          <path d={CLOUD_D} fill={p.cloudShade} transform="translate(0 3)" />
          <path d={CLOUD_D} fill={p.cloud} />
        </g>
      ))}

      {/* Uzak sırt (soluk), yakın tepe — yumuşak, düzensiz eğriler */}
      <path
        d={`M0 ${h - 26} C 46 ${h - 50} 104 ${h - 52} 150 ${h - 34} S 250 ${h - 60} 310 ${h - 42} S 380 ${h - 30} 400 ${h - 38} V ${h + 6} H 0 Z`}
        fill={p.ridge}
      />
      {isFarm ? (
        /* Uzak tarlada sürülmüş sıralar */
        <g stroke="#C4B97F" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.9">
          <path d={`M168 ${h - 30} Q 230 ${h - 44} 300 ${h - 36}`} />
          <path d={`M160 ${h - 22} Q 232 ${h - 36} 318 ${h - 28}`} />
          <path d={`M152 ${h - 14} Q 236 ${h - 28} 336 ${h - 20}`} />
        </g>
      ) : (
        /* Uzak sırtta yuvarlak ağaççıklar */
        <g>
          {[
            [118, h - 44, 7],
            [132, h - 42, 5],
            [252, h - 52, 8],
            [268, h - 48, 5.5],
          ].map(([cx, cy, r], i) => (
            <g key={i}>
              <rect x={cx - 0.8} y={cy} width="1.6" height={r + 2} fill="#8A7A5C" />
              <circle cx={cx} cy={cy} r={r} fill="#9DBB84" />
            </g>
          ))}
        </g>
      )}
      <path
        d={`M0 ${h - 6} C 60 ${h - 34} 140 ${h - 30} 200 ${h - 12} S 330 ${h - 26} 400 ${h - 10} V ${h + 6} H 0 Z`}
        fill={p.hill}
      />

      {/* Zemin: tepenin önünde hafif kavisli çayır */}
      <path
        d={`M0 ${h + 2} C 110 ${h - 6} 290 ${h + 8} 400 ${h} V 300 H 0 Z`}
        fill={`url(#ground-${uid})`}
      />

      {/* Çit (zeminin hemen arkasında) */}
      {isFarm ? (
        /* Çiftlik: kalın ahşap direk + iki eğik kiriş */
        <g transform={`translate(0 ${h - 20})`} stroke={p.fenceLine} strokeWidth="1" strokeLinejoin="round">
          <path d="M-2 7 L402 9 L402 13 L-2 11 Z" fill={p.fence} />
          <path d="M-2 16 L402 17 L402 21 L-2 20 Z" fill={p.fence} />
          {Array.from({ length: 12 }, (_, i) => {
            const x = i * 36 + 6;
            const top = 1 + (i % 3);
            return <rect key={i} x={x} y={top} width="7" height={25 - top} rx="1.5" fill="#B47E4C" />;
          })}
        </g>
      ) : (
        /* Bahçe: yuvarlak tepeli krem tahta çit, tepeleri hafif düzensiz */
        <g transform={`translate(0 ${h - 22})`} stroke={p.fenceLine} strokeWidth="0.9" strokeLinejoin="round">
          <rect x="-2" y="9" width="404" height="4.5" rx="2" fill={p.fence} />
          <rect x="-2" y="18" width="404" height="4.5" rx="2" fill={p.fence} />
          {Array.from({ length: 21 }, (_, i) => {
            const x = i * 20 + 4;
            const top = 4 + ((i * 7) % 3);
            return (
              <path key={i} d={`M${x} 27 V${top + 4} Q${x + 4} ${top - 3} ${x + 8} ${top + 4} V27 Z`} fill={p.fence} />
            );
          })}
        </g>
      )}

      {/* Çiftlikte ahır (inekle çakışmasın diye ufka oturur), bahçede çalı */}
      {isFarm ? (
        <g transform={`translate(14 ${h - 64})`} stroke="#6E2A1C" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M-3 30 L32 4 L67 30 Z" fill="#8F3A28" />
          <rect x="3" y="29" width="58" height="37" fill="#C2553A" />
          <rect x="26" y="14" width="12" height="10" rx="1" fill="#F7EEDC" />
          <rect x="21" y="40" width="22" height="26" fill="#F7EEDC" />
          <path d="M21 40 L43 66 M43 40 L21 66" stroke="#C2553A" strokeWidth="2.4" />
          {/* Saman balyası */}
          <g transform="translate(78 52)">
            <rect x="0" y="0" width="22" height="14" rx="3" fill="#E7C46E" stroke="#B48A35" />
            <path d="M3 5 H19 M3 9 H19" stroke="#C9A24C" strokeWidth="1" />
          </g>
        </g>
      ) : (
        <g transform={`translate(346 ${h + 2})`}>
          <circle cx="-20" cy="-2" r="11" fill="#7FA866" />
          <circle cx="0" cy="-7" r="15" fill="#86AF6C" />
          <circle cx="20" cy="-1" r="10" fill="#7FA866" />
          <circle cx="-4" cy="-12" r="5" fill="#A3C688" opacity="0.8" />
        </g>
      )}

      {/* Patika: ufukta incelen, kenarı çizgili toprak yol */}
      <path
        d={`M156 300 C 176 ${h + 70} 206 ${h + 34} 204 ${h + 4} L 218 ${h + 4} C 228 ${h + 34} 244 ${h + 70} 254 300 Z`}
        fill={p.path}
        stroke={p.pathEdge}
        strokeWidth="1.2"
      />

      {/* Çimen tutamları */}
      <g stroke={p.tuft} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {TUFTS.map(([x, t], i) => {
          const y = h + 14 + t * (groundH - 22);
          return <path key={i} d={`M${x} ${y} l2 -6 l2 6 l2 -5 l2 5`} />;
        })}
      </g>
    </svg>
  );
}

export function SceneView(props: {
  scene: SceneDef;
  hidden: Set<string>;
  positions: Record<string, SceneObjectState>;
  selectedId: string | null;
  flash: { id: string; kind: 'ok' | 'bad'; n: number } | null;
  onTap: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className={cx('scene', `scene--${props.scene.id}`)} role="group" aria-label={`${props.scene.title} sahnesi`}>
      <SceneBackdrop scene={props.scene} />
      {props.scene.objects.map((o) => {
        const pos = props.positions[o.id] ?? { leftPct: o.leftPct, topPct: o.topPct };
        const isHidden = props.hidden.has(o.id);
        const isFlash = props.flash && props.flash.id === o.id;
        return (
          <button
            key={o.id}
            type="button"
            className={cx(
              'scene__obj',
              o.bodyStack && 'scene__obj--body',
              isHidden && 'is-vanished',
              props.selectedId === o.id && 'is-selected',
              isFlash && props.flash!.kind === 'ok' && 'is-ok',
              isFlash && props.flash!.kind === 'bad' && 'is-bad'
            )}
            style={
              {
                left: `${pos.leftPct}%`,
                top: `${pos.topPct}%`,
                '--obj': o.sizePx,
              } as CSSProperties
            }
            onClick={() => props.onTap(o.id)}
            disabled={props.disabled || isHidden}
            aria-hidden={isHidden}
            tabIndex={isHidden ? -1 : 0}
            aria-label={o.name}
            aria-pressed={props.selectedId === o.id}
          >
            {/* Animasyon iç katmanda: dış düğme konumunu (taşıma geçişi) korur */}
            <span key={isFlash ? props.flash!.n : 0} className="scene__inner" aria-hidden>
              {o.bodyStack ? (
                <span className="scene__stack">
                  {o.bodyStack.map((part, i) => (
                    <span key={i} className={`scene__part scene__part--${i}`}>
                      {part}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="scene__emoji">{o.emoji}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
