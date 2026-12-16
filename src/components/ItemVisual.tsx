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

const INK = '#172B4D';

function PatternDef({ id, pattern }: { id: string; pattern: string }) {
  const fg = 'rgba(255,255,255,0.78)';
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
          <rect x="20" y="12" width="13" height="76" rx="4" fill="rgba(23,43,77,0.22)" />
          <path d="M82 22v60" stroke="#FFFFFF" strokeWidth="4" />
          <rect x="42" y="28" width="30" height="10" rx="3" fill="#FFFFFF" opacity="0.9" />
        </>
      );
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
        <PatternDef id={patId} pattern={meta.pattern} />
        <clipPath id={clipId}>
          <ShapePath shape={props.shape} fill="#000" />
        </clipPath>
      </defs>
      <ShapePath shape={props.shape} fill={meta.hex} />
      {hasPattern ? <rect x="0" y="0" width="100" height="100" fill={`url(#${patId})`} clipPath={`url(#${clipId})`} /> : null}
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
      <span className="color-tag__swatch" style={{ background: meta.hex }} aria-hidden />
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

export function SceneBackdrop({ scene }: { scene: SceneDef }) {
  const uid = useId().replace(/:/g, '');
  const h = scene.horizonPct * 3; // 400x300 görünüm kutusu
  const isFarm = scene.id === 'ciftlik';
  return (
    <svg className="scene__bg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={scene.skyColor} />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
        <linearGradient id={`ground-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={scene.groundColor} />
          <stop offset="1" stopColor="#A9D99A" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#sky-${uid})`} />
      {/* Güneş */}
      <g>
        <circle cx={isFarm ? 330 : 350} cy="40" r="22" fill="#FFC93C" />
        <circle cx={isFarm ? 330 : 350} cy="40" r="30" fill="#FFC93C" opacity="0.22" />
      </g>
      {/* Bulutlar */}
      {[
        [60, 38, 1],
        [200, 26, 0.8],
        [isFarm ? 250 : 280, 62, 0.65],
      ].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`} className="scene__cloud">
          <ellipse cx="0" cy="8" rx="34" ry="13" fill="#FFFFFF" />
          <circle cx="-12" cy="0" r="14" fill="#FFFFFF" />
          <circle cx="10" cy="-4" r="18" fill="#FFFFFF" />
        </g>
      ))}
      {/* Tepeler */}
      <path d={`M0 ${h - 10} Q 90 ${h - 70} 190 ${h - 6} T 400 ${h - 18} V 300 H 0 Z`} fill="#B7DFA5" />
      <path d={`M0 ${h + 4} Q 120 ${h - 40} 240 ${h + 2} T 400 ${h - 4} V 300 H 0 Z`} fill="#9CD08B" opacity="0.9" />
      {/* Zemin */}
      <rect x="0" y={h} width="400" height={300 - h} fill={`url(#ground-${uid})`} />
      {/* Çit */}
      <g transform={`translate(0 ${h - 22})`}>
        <rect x="0" y="8" width="400" height="5" rx="2" fill={isFarm ? '#B9895B' : '#FFFFFF'} stroke="#8A9BB8" strokeWidth="0.8" />
        <rect x="0" y="17" width="400" height="5" rx="2" fill={isFarm ? '#B9895B' : '#FFFFFF'} stroke="#8A9BB8" strokeWidth="0.8" />
        {Array.from({ length: 21 }, (_, i) => (
          <path
            key={i}
            d={`M${i * 20 + 4} 26 V4 l4 -4 l4 4 V26 Z`}
            fill={isFarm ? '#C99B6B' : '#FFFFFF'}
            stroke="#8A9BB8"
            strokeWidth="0.8"
          />
        ))}
      </g>
      {/* Çiftlikte ahır */}
      {isFarm ? (
        <g transform={`translate(18 ${h - 66})`}>
          <path d="M0 30 L32 6 L64 30 Z" fill="#B23A2E" />
          <rect x="4" y="30" width="56" height="40" fill="#D9483B" />
          <rect x="22" y="42" width="20" height="28" fill="#FFFFFF" />
          <path d="M22 42 L42 70 M42 42 L22 70" stroke="#D9483B" strokeWidth="2.5" />
        </g>
      ) : (
        <g transform={`translate(${340} ${h - 4})`}>
          <ellipse cx="0" cy="0" rx="34" ry="8" fill="#8BC77A" />
        </g>
      )}
      {/* Patika */}
      <path
        d={`M160 300 C 180 ${h + 60} 210 ${h + 30} 205 ${h + 2} L 220 ${h + 2} C 230 ${h + 30} 240 ${h + 60} 250 300 Z`}
        fill="#EAD9B5"
        opacity="0.85"
      />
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
