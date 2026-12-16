import type { ReactNode } from 'react';
import { ChevronDown, Ear } from 'lucide-react';
import type { Profile } from '@/types/game';
import { linkProps } from '@/router';
import { cx, useStickyOffset } from '@/components/common';

/**
 * Uygulamanın ortak üst barı.
 *
 * Sol: marka (Ana sayfa bağlantısı) + aktif kişi rozeti.
 * Sağ: isteğe bağlı uç alan (ör. Metodoloji düğmesi).
 * `tools` verilirse yetişkin araçları geniş ekranda (≥1200px) aynı satırın sağında,
 * daha dar ekranda barın ikinci kademesinde (hafif araç şeridi) durur.
 *
 * Tek satırlı bar her genişlikte yapışkandır. Araçlı bar yalnız tek satıra sığdığı
 * geniş ekranda yapışkandır; dar ekranda akışta kalır, böylece kaydırırken hiçbir
 * zaman içeriğin üstüne binmez ve ekranın üçte birini kaplamaz.
 */
export function AppBar(props: {
  onHome: () => void;
  profile?: Profile | null;
  onSwitchProfile?: () => void;
  end?: ReactNode;
  tools?: ReactNode;
  toolsLabel?: string;
}) {
  const ref = useStickyOffset<HTMLElement>();
  const { profile } = props;
  return (
    <header ref={ref} className={cx('appbar', props.tools ? 'appbar--tools' : null)}>
      <div className="appbar__row">
        <a className="appbar__brand" aria-label="Dinleme Oyunları — Ana sayfa" {...linkProps('/', props.onHome)}>
          <span className="appbar__logo" aria-hidden>
            <Ear size={20} strokeWidth={2.4} />
          </span>
          <span className="appbar__name">Dinleme Oyunları</span>
        </a>

        {profile && props.onSwitchProfile ? (
          <a
            className="appbar__who"
            aria-label={`Aktif kişi: ${profile.name}, ${profile.ageGroup} yaş. Kişi değiştir`}
            {...linkProps('/kisiler', props.onSwitchProfile)}
          >
            <span className="appbar__avatar" aria-hidden>
              {profile.avatar}
            </span>
            <span className="appbar__who-text" aria-hidden>
              <span className="appbar__who-name">{profile.name}</span>
              <span className="appbar__who-meta">
                {profile.ageGroup} yaş · değiştir
              </span>
            </span>
            <ChevronDown className="appbar__who-chev" size={16} strokeWidth={2.6} aria-hidden />
          </a>
        ) : null}

        {props.end ? <div className="appbar__end">{props.end}</div> : null}

        {props.tools ? (
          <nav className="appbar__tools" aria-label={props.toolsLabel ?? 'Yetişkin araçları'}>
            {props.tools}
          </nav>
        ) : null}
      </div>
    </header>
  );
}

/** Üst bar aracı: yol varsa gerçek bağlantı (yeni sekmede açılabilir), yoksa düğme */
export function AppBarTool(props: {
  label: string;
  title?: string;
  icon: ReactNode;
  href?: string;
  onClick: () => void;
}) {
  const body = (
    <>
      {props.icon}
      <span className="appbar-tool__label">{props.label}</span>
    </>
  );
  if (props.href) {
    return (
      <a className="appbar-tool" title={props.title} {...linkProps(props.href, props.onClick)}>
        {body}
      </a>
    );
  }
  return (
    <button type="button" className="appbar-tool" title={props.title} onClick={props.onClick}>
      {body}
    </button>
  );
}
