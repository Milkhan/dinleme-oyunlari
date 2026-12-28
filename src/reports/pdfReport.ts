import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import { CLINICIAN_CONFIG } from '@/config/clinician';
import { ERBER_LABELS, GAME_CATALOG } from '@/data/activities';
import { DINLE_MAX_LEVEL } from '@/engine/dinleVeYap';
import { computeGameCups } from '@/engine/storage';
import type { ErberStage, GameId, Profile } from '@/types/game';

// pdfmake sanal dosya sistemi (Roboto Türkçe karakterleri ğ, ş, ı, İ, ç, ö, ü tam destekler)
const vfs =
  (pdfFonts as unknown as { pdfMake?: { vfs?: Record<string, string> }; vfs?: Record<string, string> }).pdfMake
    ?.vfs ?? (pdfFonts as unknown as { vfs?: Record<string, string> }).vfs;
if (vfs) {
  (pdfMake as unknown as { vfs: Record<string, string> }).vfs = vfs;
}

export type ReportAudience = 'parent' | 'specialist';

const LING6_COND_LABELS: Record<'free-field' | 'left' | 'right', string> = {
  'free-field': 'Serbest alan',
  left: 'Sol kulak',
  right: 'Sağ kulak',
};

function formatDateTr(iso: string | null): string {
  if (!iso) return 'Henüz çalışılmadı';
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/**
 * Opus düzeltmesi (Madde 24 & 35):
 * - Belge adı "Ev Çalışma Özeti"dir (klinik tanı raporu algısı oluşturmaz).
 * - Ebeveyn görünümünde normsuz yüzde/renkli tanı puanı yoktur; yalnızca ne çalışıldığı ve tur sayıları yer alır.
 * - Uzman görünümünde ilk-deneme doğrusu, tekrar sayıları, ses çifti karışıklık tablosu ve Ling-6 günlüğü eklenir.
 */
export function buildSummaryDocDefinition(
  profile: Profile,
  audience: ReportAudience
): TDocumentDefinitions {
  const today = formatDateTr(new Date().toISOString());
  const gameIds = (Object.keys(GAME_CATALOG) as GameId[]).filter((id) =>
    GAME_CATALOG[id].ageGroups.includes(profile.ageGroup)
  );

  // Etkinlik tablosu
  const activityHeader =
    audience === 'parent'
      ? [
          { text: 'Etkinlik', bold: true, fillColor: '#EAF2FA' },
          { text: 'Seviye', bold: true, fillColor: '#EAF2FA', alignment: 'center' as const },
          { text: 'Tamamlanan Tur', bold: true, fillColor: '#EAF2FA', alignment: 'center' as const },
          { text: 'Kupa', bold: true, fillColor: '#EAF2FA', alignment: 'center' as const },
        ]
      : [
          { text: 'Etkinlik', bold: true, fillColor: '#EAF2FA' },
          { text: 'Erber Basamağı', bold: true, fillColor: '#EAF2FA' },
          { text: 'Seviye', bold: true, fillColor: '#EAF2FA', alignment: 'center' as const },
          { text: 'İlk Deneme Doğru / Toplam', bold: true, fillColor: '#EAF2FA', alignment: 'center' as const },
          { text: 'Tekrar', bold: true, fillColor: '#EAF2FA', alignment: 'center' as const },
        ];

  const activityRows = gameIds.map((id) => {
    const meta = GAME_CATALOG[id];
    const st = profile.stats[id];
    const total = st.firstTryOk + st.firstTryFail;
    const cups = computeGameCups(profile, id);
    const erberText = meta.erberStages.map((e) => ERBER_LABELS[e].tr).join(', ');
    const levelLabel = !meta.scored
      ? 'Puansız'
      : id === 'dinle'
        ? `Koy ${profile.dinleProgress.koy.level}/${DINLE_MAX_LEVEL.koy}, Bahçe ${profile.dinleProgress.bahce.level}/${DINLE_MAX_LEVEL.bahce}`
        : `${profile.levels[id]} / ${meta.maxLevel}`;

    if (audience === 'parent') {
      return [
        meta.title,
        { text: levelLabel, alignment: 'center' as const },
        { text: String(total), alignment: 'center' as const },
        { text: meta.scored ? String(cups) : '—', alignment: 'center' as const },
      ];
    }

    return [
      meta.title,
      erberText,
      { text: levelLabel, alignment: 'center' as const },
      { text: total > 0 ? `${st.firstTryOk} / ${total}` : '—', alignment: 'center' as const },
      { text: String(st.totalRepeats), alignment: 'center' as const },
    ];
  });

  // Erber basamak özeti (yalnız uzman görünümünde)
  const erberSummaryRows: Array<Array<{ text: string; bold?: boolean; fillColor?: string; alignment?: 'center' | 'left' }>> = [];
  if (audience === 'specialist') {
    const stages: ErberStage[] = ['detection', 'discrimination', 'identification', 'comprehension'];
    erberSummaryRows.push([
      { text: 'Erber Basamağı', bold: true, fillColor: '#EAF2FA' },
      { text: 'İlk Deneme Doğru', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
      { text: 'Toplam Tur', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
    ]);
    for (const stage of stages) {
      let ok = 0;
      let tot = 0;
      for (const id of gameIds) {
        if (GAME_CATALOG[id].erberStages.includes(stage)) {
          ok += profile.stats[id].firstTryOk;
          tot += profile.stats[id].firstTryOk + profile.stats[id].firstTryFail;
        }
      }
      erberSummaryRows.push([
        { text: `${ERBER_LABELS[stage].tr} (${ERBER_LABELS[stage].en})` },
        { text: String(ok), alignment: 'center' },
        { text: String(tot), alignment: 'center' },
      ]);
    }
  }

  // Ses çifti karışıklık tablosu (yalnız uzman görünümünde; L1-3 sözcük vs L4 ilk-ses ayrı)
  const pairMap = new Map<string, { ok: number; total: number }>();
  const l4Map = new Map<string, { ok: number; total: number }>();
  for (const rec of profile.confusionLog) {
    const targetMap = rec.taskType === 'initial-sound' ? l4Map : pairMap;
    const cur = targetMap.get(rec.pairKey) ?? { ok: 0, total: 0 };
    cur.total++;
    if (rec.correct) cur.ok++;
    targetMap.set(rec.pairKey, cur);
  }

  const content: NonNullable<TDocumentDefinitions['content']> = [
    {
      columns: [
        {
          stack: [
            { text: 'EV ÇALIŞMA ÖZETİ', style: 'kicker' },
            { text: CLINICIAN_CONFIG.appName, style: 'title' },
            {
              text:
                audience === 'parent'
                  ? 'Ebeveyn Ev Çalışma Takip Özeti'
                  : 'Uzman / Terapist Görünümü (İlk Deneme & Hata Dağılımı)',
              style: 'subtitle',
            },
          ],
        },
        {
          width: 150,
          alignment: 'right',
          stack: [
            { text: `Tarih: ${today}`, fontSize: 9, color: '#51608A' },
            { text: `Yaş Grubu: ${profile.ageGroup} yaş`, fontSize: 9, color: '#51608A' },
            { text: `Son Çalışma: ${formatDateTr(profile.lastPlayedAt)}`, fontSize: 9, color: '#51608A' },
          ],
        },
      ],
      margin: [0, 0, 0, 14],
    },
    {
      table: {
        widths: ['*', '*'],
        body: [
          [
            { text: `Profil Kodu / Adı: ${profile.name}`, bold: true, border: [false, true, false, true], margin: [0, 6, 0, 6] },
            {
              text: `Hazırlayan: ${CLINICIAN_CONFIG.author.fullName}`,
              alignment: 'right',
              border: [false, true, false, true],
              margin: [0, 6, 0, 6],
            },
          ],
        ],
      },
      layout: { hLineColor: () => '#CBD9EC' },
      margin: [0, 0, 0, 14],
    },
    { text: 'Etkinlik Çalışma Özeti', style: 'section' },
    {
      table: {
        headerRows: 1,
        widths: audience === 'parent' ? ['*', 75, 85, 55] : ['*', 110, 55, 100, 50],
        body: [activityHeader, ...activityRows],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 4, 0, 14],
    },
  ];

  if (audience === 'specialist' && erberSummaryRows.length > 1) {
    content.push(
      { text: 'Erber İşitsel Hiyerarşisi Dağılımı', style: 'section' },
      {
        table: {
          headerRows: 1,
          widths: ['*', 100, 90],
          body: erberSummaryRows,
        },
        layout: 'lightHorizontalLines',
        margin: [0, 4, 0, 14],
      }
    );
  }

  if (audience === 'specialist' && pairMap.size > 0) {
    content.push(
      { text: 'Sık Karışan Ses Çiftleri (Son Denemeler)', style: 'section' },
      {
        table: {
          headerRows: 1,
          widths: ['*', 90, 90],
          body: [
            [
              { text: 'Ses Çifti', bold: true, fillColor: '#EAF2FA' },
              { text: 'İlk Deneme Doğru', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
              { text: 'Toplam Deneme', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
            ],
            ...Array.from(pairMap.entries()).map(([pair, v]) => [
              pair,
              { text: String(v.ok), alignment: 'center' as const },
              { text: String(v.total), alignment: 'center' as const },
            ]),
          ],
        },
        layout: 'lightHorizontalLines',
        margin: [0, 4, 0, 14],
      }
    );
  }

  if (audience === 'specialist' && l4Map.size > 0) {
    content.push(
      { text: 'İlk Ses / Harf Bulma (Seviye 4 — Ayrı Takip)', style: 'section' },
      {
        table: {
          headerRows: 1,
          widths: ['*', 90, 90],
          body: [
            [
              { text: 'Ses Çifti', bold: true, fillColor: '#EAF2FA' },
              { text: 'İlk Deneme Doğru', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
              { text: 'Toplam Deneme', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
            ],
            ...Array.from(l4Map.entries()).map(([pair, v]) => [
              pair,
              { text: String(v.ok), alignment: 'center' as const },
              { text: String(v.total), alignment: 'center' as const },
            ]),
          ],
        },
        layout: 'lightHorizontalLines',
        margin: [0, 4, 0, 14],
      }
    );
  }

  if (profile.ling6History.length > 0) {
    content.push(
      { text: 'Son Ebeveyn Rehberli Ling-6 Günlükleri (Canlı Ses)', style: 'section' },
      {
        table: {
          headerRows: 1,
          widths: [75, 70, 52, '*', 85],
          body: [
            [
              { text: 'Tarih', bold: true, fillColor: '#EAF2FA' },
              { text: 'Koşul', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
              { text: 'Mesafe', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
              { text: 'Tepki Alınan Sesler', bold: true, fillColor: '#EAF2FA' },
              { text: 'Sessiz Deneme', bold: true, fillColor: '#EAF2FA', alignment: 'center' },
            ],
            ...profile.ling6History.slice(0, 6).map((s) => {
              const heard = s.entries
                .filter((e) => !e.isCatchTrial && e.detected)
                .map((e) => `/${e.sound}/`)
                .join(' ');
              const catchTrials = s.entries.filter((e) => e.isCatchTrial);
              const catchFalse = catchTrials.filter((e) => e.detected).length;
              return [
                s.date,
                { text: LING6_COND_LABELS[s.condition] ?? 'Serbest alan', alignment: 'center' as const },
                { text: `${s.distanceMeters} m`, alignment: 'center' as const },
                heard || '—',
                {
                  text: catchTrials.length > 0 ? `${catchTrials.length - catchFalse}/${catchTrials.length} sakin` : '—',
                  alignment: 'center' as const,
                },
              ];
            }),
          ],
        },
        layout: 'lightHorizontalLines',
        margin: [0, 4, 0, 14],
      }
    );
  }

  // Sabit hukuki/etik kapsam notu
  content.push({
    table: {
      widths: ['*'],
      body: [
        [
          {
            text: `Önemli Bilgilendirme: ${CLINICIAN_CONFIG.legal.scopeBanner} Bu özet normatif puan veya tanı içermez; yalnızca ev ortamı çalışma takibi amacıyla üretilmiştir.`,
            fontSize: 8.5,
            color: '#42526E',
            fillColor: '#F5F8FC',
            margin: [8, 6, 8, 6],
            border: [true, true, true, true],
          },
        ],
      ],
    },
    layout: {
      hLineColor: () => '#CBD9EC',
      vLineColor: () => '#CBD9EC',
    },
    margin: [0, 8, 0, 0],
  });

  return {
    pageSize: 'A4',
    pageMargins: [36, 36, 36, 42],
    defaultStyle: { font: 'Roboto', fontSize: 10, color: '#1C2A52' },
    styles: {
      kicker: { fontSize: 8.5, bold: true, color: '#3B5B8C', margin: [0, 0, 0, 2] },
      title: { fontSize: 18, bold: true, color: '#1C2A52' },
      subtitle: { fontSize: 10, color: '#51608A', margin: [0, 2, 0, 0] },
      section: { fontSize: 11.5, bold: true, color: '#1E3A5F', margin: [0, 6, 0, 4] },
    },
    footer: (currentPage, pageCount) => ({
      text: `${CLINICIAN_CONFIG.appName} · ${CLINICIAN_CONFIG.author.fullName} · Sayfa ${currentPage}/${pageCount}`,
      alignment: 'center',
      fontSize: 8,
      color: '#6B7A99',
      margin: [0, 10, 0, 0],
    }),
    content,
  };
}

export function downloadSummaryPdf(profile: Profile, audience: ReportAudience): void {
  const docDef = buildSummaryDocDefinition(profile, audience);
  const safeName = profile.name.replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ_-]/g, '_');
  const suffix = audience === 'parent' ? 'Ev-Calisma-Ozeti' : 'Uzman-Ozeti';
  pdfMake.createPdf(docDef).download(`${safeName}-${suffix}.pdf`);
}
