import type { CategoryKey, GameId, GameMeta } from '@/types/game';

/** Profil avatar seçenekleri (insan odaklı, çeşitli ten tonları — şartname 3.1) */
export const PROFILE_AVATARS: string[] = [
  '🧒', '🧒🏻', '🧒🏼', '🧒🏽', '🧒🏾', '🧒🏿',
  '👧', '👧🏻', '👧🏼', '👧🏽', '👧🏾', '👧🏿',
  '👦', '👦🏻', '👦🏼', '👦🏽', '👦🏾', '👦🏿',
  '👶', '👶🏻',
];

/** 8.5 Dinle ve yap: Nesneler (belirtme + yönelme ekleri) */
export interface DyObject {
  id: string;
  emoji: string;
  iconKey: string;
  name: string;
  acc: string; // belirtme hâli (-ı/-i)
  dat: string; // yönelme hâli (-a/-e)
}

export const DY_OBJECTS: DyObject[] = [
  { id: 'araba', emoji: '🚗', iconKey: 'car', name: 'araba', acc: 'arabayı', dat: 'arabaya' },
  { id: 'top', emoji: '⚽', iconKey: 'ball', name: 'top', acc: 'topu', dat: 'topa' },
  { id: 'zil', emoji: '🔔', iconKey: 'bell', name: 'zil', acc: 'zili', dat: 'zile' },
  { id: 'elma', emoji: '🍎', iconKey: 'apple', name: 'elma', acc: 'elmayı', dat: 'elmaya' },
  { id: 'kedi', emoji: '🐱', iconKey: 'cat', name: 'kedi', acc: 'kediyi', dat: 'kediye' },
  { id: 'balık', emoji: '🐟', iconKey: 'fish', name: 'balık', acc: 'balığı', dat: 'balığa' },
  { id: 'ev', emoji: '🏠', iconKey: 'house', name: 'ev', acc: 'evi', dat: 'eve' },
  { id: 'ağaç', emoji: '🌳', iconKey: 'tree', name: 'ağaç', acc: 'ağacı', dat: 'ağaca' },
  { id: 'şemsiye', emoji: '☂️', iconKey: 'umbrella', name: 'şemsiye', acc: 'şemsiyeyi', dat: 'şemsiyeye' },
  { id: 'ayakkabı', emoji: '👟', iconKey: 'shoe', name: 'ayakkabı', acc: 'ayakkabıyı', dat: 'ayakkabıya' },
  { id: 'çiçek', emoji: '🌸', iconKey: 'flower', name: 'çiçek', acc: 'çiçeği', dat: 'çiçeğe' },
  { id: 'bisiklet', emoji: '🚲', iconKey: 'bicycle', name: 'bisiklet', acc: 'bisikleti', dat: 'bisiklete' },
  { id: 'uçak', emoji: '✈️', iconKey: 'airplane', name: 'uçak', acc: 'uçağı', dat: 'uçağa' },
  { id: 'kuş', emoji: '🐦', iconKey: 'bird', name: 'kuş', acc: 'kuşu', dat: 'kuşa' },
  { id: 'kitap', emoji: '📖', iconKey: 'book', name: 'kitap', acc: 'kitabı', dat: 'kitaba' },
  { id: 'kaşık', emoji: '🥄', iconKey: 'spoon', name: 'kaşık', acc: 'kaşığı', dat: 'kaşığa' },
];

export type ColorName = 'kırmızı' | 'mavi' | 'sarı' | 'yeşil' | 'turuncu' | 'mor';

export const COLOR_META: Record<ColorName, { hex: string; pattern: string }> = {
  kırmızı: { hex: '#E03131', pattern: 'Dolu' },
  mavi: { hex: '#1971C2', pattern: 'Çizgili' },
  sarı: { hex: '#F08C00', pattern: 'Noktalı' },
  yeşil: { hex: '#2B8A3E', pattern: 'Kareli' },
  turuncu: { hex: '#E8590C', pattern: 'Dalgalı' },
  mor: { hex: '#7048E8', pattern: 'Yıldızlı' },
};

export interface DyColorType {
  type: 'kalp' | 'top' | 'kare' | 'kitap';
  acc: string;
  dat: string;
  colors: Partial<Record<ColorName, string>>;
}

export const DY_COLOR_TYPES: DyColorType[] = [
  {
    type: 'kalp',
    acc: 'kalbi',
    dat: 'kalbe',
    colors: { kırmızı: '❤️', mavi: '💙', sarı: '💛', yeşil: '💚', turuncu: '🧡', mor: '💜' },
  },
  {
    type: 'top',
    acc: 'topu',
    dat: 'topa',
    colors: { kırmızı: '🔴', mavi: '🔵', sarı: '🟡', yeşil: '🟢', turuncu: '🟠', mor: '🟣' },
  },
  {
    type: 'kare',
    acc: 'kareyi',
    dat: 'kareye',
    colors: { kırmızı: '🟥', mavi: '🟦', sarı: '🟨', yeşil: '🟩', turuncu: '🟧', mor: '🟪' },
  },
  {
    type: 'kitap',
    acc: 'kitabı',
    dat: 'kitaba',
    colors: { kırmızı: '📕', mavi: '📘', yeşil: '📗', turuncu: '📙' },
  },
];

export interface DyContainer {
  id: 'kirmizi-kutu' | 'mavi-kutu';
  emoji: string;
  name: string;
  dat: string;
  colorHex: string;
}

export const DY_CONTAINERS: DyContainer[] = [
  { id: 'kirmizi-kutu', emoji: '🟥', name: 'kırmızı kutu', dat: 'kırmızı kutuya', colorHex: '#E03131' },
  { id: 'mavi-kutu', emoji: '🟦', name: 'mavi kutu', dat: 'mavi kutuya', colorHex: '#1971C2' },
];

export interface CategoryDef {
  key: CategoryKey;
  plural: string;
  emoji: string;
  iconKey: string;
  items: Array<{ id: string; emoji: string; iconKey: string; name: string }>;
}

export const CATEGORIES: Record<CategoryKey, CategoryDef> = {
  hayvan: {
    key: 'hayvan',
    plural: 'hayvanlar',
    emoji: '🐾',
    iconKey: 'paw',
    items: [
      { id: 'kedi', emoji: '🐱', iconKey: 'cat', name: 'kedi' },
      { id: 'köpek', emoji: '🐶', iconKey: 'dog', name: 'köpek' },
      { id: 'kuş', emoji: '🐦', iconKey: 'bird', name: 'kuş' },
      { id: 'balık', emoji: '🐟', iconKey: 'fish', name: 'balık' },
      { id: 'at', emoji: '🐴', iconKey: 'horse', name: 'at' },
      { id: 'inek', emoji: '🐮', iconKey: 'cow', name: 'inek' },
    ],
  },
  yiyecek: {
    key: 'yiyecek',
    plural: 'yiyecekler',
    emoji: '🍽️',
    iconKey: 'plate',
    items: [
      { id: 'elma', emoji: '🍎', iconKey: 'apple', name: 'elma' },
      { id: 'muz', emoji: '🍌', iconKey: 'banana', name: 'muz' },
      { id: 'ekmek', emoji: '🍞', iconKey: 'bread', name: 'ekmek' },
      { id: 'süt', emoji: '🥛', iconKey: 'milk', name: 'süt' },
      { id: 'havuç', emoji: '🥕', iconKey: 'carrot', name: 'havuç' },
      { id: 'çilek', emoji: '🍓', iconKey: 'strawberry', name: 'çilek' },
    ],
  },
  taşıt: {
    key: 'taşıt',
    plural: 'taşıtlar',
    emoji: '🚦',
    iconKey: 'traffic',
    items: [
      { id: 'araba', emoji: '🚗', iconKey: 'car', name: 'araba' },
      { id: 'uçak', emoji: '✈️', iconKey: 'airplane', name: 'uçak' },
      { id: 'bisiklet', emoji: '🚲', iconKey: 'bicycle', name: 'bisiklet' },
      { id: 'tren', emoji: '🚂', iconKey: 'train', name: 'tren' },
      { id: 'gemi', emoji: '🚢', iconKey: 'ship', name: 'gemi' },
      { id: 'otobüs', emoji: '🚌', iconKey: 'bus', name: 'otobüs' },
    ],
  },
  giyecek: {
    key: 'giyecek',
    plural: 'giyecekler',
    emoji: '👗',
    iconKey: 'dress',
    items: [
      { id: 'ayakkabı', emoji: '👟', iconKey: 'shoe', name: 'ayakkabı' },
      { id: 'şapka', emoji: '🧢', iconKey: 'cap', name: 'şapka' },
      { id: 'çorap', emoji: '🧦', iconKey: 'sock', name: 'çorap' },
      { id: 'tişört', emoji: '👕', iconKey: 'tshirt', name: 'tişört' },
      { id: 'eldiven', emoji: '🧤', iconKey: 'gloves', name: 'eldiven' },
      { id: 'mont', emoji: '🧥', iconKey: 'coat', name: 'mont' },
    ],
  },
};

/** 8.6 Bahçe ve Çiftlik Sahneleri */
export interface SceneObjectDef {
  id: string;
  name: string;
  emoji: string;
  iconKey: string;
  leftPct: number;
  topPct: number;
  sizePx: number;
  /** Gövdeli karakterler (çocuk, çiftçi) */
  bodyStack?: string[];
}

export interface SceneActionDef {
  kind: 'tap' | 'move';
  text: string;
  sourceId: string;
  targetId?: string;
  /** 'topla' eylemlerinde nesne sahneden kaybolur */
  vanish?: boolean;
}

export interface SceneDef {
  id: 'bahce' | 'ciftlik';
  title: string;
  skyColor: string;
  groundColor: string;
  horizonPct: number;
  objects: SceneObjectDef[];
  tapActions: SceneActionDef[];
  moveActions: SceneActionDef[];
}

export const SCENES: SceneDef[] = [
  {
    id: 'bahce',
    title: 'Bahçe',
    skyColor: '#D6ECFF',
    groundColor: '#C9E8B7',
    horizonPct: 52,
    objects: [
      { id: 'agac', name: 'ağaç', emoji: '🌳', iconKey: 'tree', leftPct: 22, topPct: 40, sizePx: 84 },
      { id: 'elma', name: 'elma', emoji: '🍎', iconKey: 'apple', leftPct: 27, topPct: 24, sizePx: 28 },
      { id: 'ev', name: 'ev', emoji: '🏠', iconKey: 'house', leftPct: 78, topPct: 38, sizePx: 72 },
      { id: 'cocuk', name: 'çocuk', emoji: '🧒', iconKey: 'child', leftPct: 50, topPct: 66, sizePx: 44, bodyStack: ['🧒', '👕', '👖'] },
      { id: 'top', name: 'top', emoji: '⚽', iconKey: 'ball', leftPct: 14, topPct: 80, sizePx: 34 },
      { id: 'kedi', name: 'kedi', emoji: '🐈', iconKey: 'cat', leftPct: 80, topPct: 78, sizePx: 46 },
      { id: 'kus', name: 'kuş', emoji: '🐦', iconKey: 'bird', leftPct: 48, topPct: 18, sizePx: 36 },
      { id: 'sepet', name: 'sepet', emoji: '🧺', iconKey: 'basket', leftPct: 32, topPct: 88, sizePx: 38 },
      { id: 'cicek', name: 'çiçek', emoji: '🌸', iconKey: 'flower', leftPct: 64, topPct: 88, sizePx: 30 },
    ],
    tapActions: [
      { kind: 'tap', text: 'ağaçtan elmayı topla', sourceId: 'elma', vanish: true },
      { kind: 'tap', text: 'çiçeği topla', sourceId: 'cicek', vanish: true },
      { kind: 'tap', text: 'kuşa dokun', sourceId: 'kus' },
      { kind: 'tap', text: 'kediyi göster', sourceId: 'kedi' },
      { kind: 'tap', text: 'evi göster', sourceId: 'ev' },
    ],
    moveActions: [
      { kind: 'move', text: 'topu çocuğa ver', sourceId: 'top', targetId: 'cocuk' },
      { kind: 'move', text: 'kediyi eve götür', sourceId: 'kedi', targetId: 'ev' },
      { kind: 'move', text: 'kuşu ağaca kondur', sourceId: 'kus', targetId: 'agac' },
      { kind: 'move', text: 'çocuğu eve götür', sourceId: 'cocuk', targetId: 'ev' },
      { kind: 'move', text: 'topu kediye at', sourceId: 'top', targetId: 'kedi' },
      { kind: 'move', text: 'elmayı sepete koy', sourceId: 'elma', targetId: 'sepet' },
      { kind: 'move', text: 'çiçeği çocuğa ver', sourceId: 'cicek', targetId: 'cocuk' },
    ],
  },
  {
    id: 'ciftlik',
    title: 'Çiftlik',
    skyColor: '#FFF3C4',
    groundColor: '#C9E8B7',
    horizonPct: 50,
    objects: [
      { id: 'inek', name: 'inek', emoji: '🐄', iconKey: 'cow', leftPct: 22, topPct: 62, sizePx: 58 },
      { id: 'koyun', name: 'koyun', emoji: '🐑', iconKey: 'sheep', leftPct: 72, topPct: 66, sizePx: 50 },
      { id: 'tavuk', name: 'tavuk', emoji: '🐔', iconKey: 'chicken', leftPct: 46, topPct: 82, sizePx: 38 },
      { id: 'yumurta', name: 'yumurta', emoji: '🥚', iconKey: 'egg', leftPct: 36, topPct: 92, sizePx: 26 },
      { id: 'sut', name: 'süt', emoji: '🥛', iconKey: 'milk', leftPct: 10, topPct: 84, sizePx: 32 },
      { id: 'ciftci', name: 'çiftçi', emoji: '🧑‍🌾', iconKey: 'farmer', leftPct: 52, topPct: 44, sizePx: 44, bodyStack: ['🧑‍🌾', '👖', '👢'] },
      { id: 'traktor', name: 'traktör', emoji: '🚜', iconKey: 'tractor', leftPct: 84, topPct: 30, sizePx: 60 },
      { id: 'ot', name: 'ot', emoji: '🌾', iconKey: 'wheat', leftPct: 88, topPct: 88, sizePx: 32 },
      { id: 'sepet', name: 'sepet', emoji: '🧺', iconKey: 'basket', leftPct: 24, topPct: 90, sizePx: 34 },
    ],
    tapActions: [
      { kind: 'tap', text: 'yumurtayı topla', sourceId: 'yumurta', vanish: true },
      { kind: 'tap', text: 'ineği göster', sourceId: 'inek' },
      { kind: 'tap', text: 'koyuna dokun', sourceId: 'koyun' },
      { kind: 'tap', text: 'tavuğu göster', sourceId: 'tavuk' },
      { kind: 'tap', text: 'traktörü göster', sourceId: 'traktor' },
    ],
    moveActions: [
      { kind: 'move', text: 'sütü çiftçiye ver', sourceId: 'sut', targetId: 'ciftci' },
      { kind: 'move', text: 'yumurtayı sepete koy', sourceId: 'yumurta', targetId: 'sepet' },
      { kind: 'move', text: 'otu koyuna ver', sourceId: 'ot', targetId: 'koyun' },
      { kind: 'move', text: 'otu ineğe ver', sourceId: 'ot', targetId: 'inek' },
      { kind: 'move', text: 'tavuğu traktöre bindir', sourceId: 'tavuk', targetId: 'traktor' },
      { kind: 'move', text: 'çiftçiyi traktöre bindir', sourceId: 'ciftci', targetId: 'traktor' },
    ],
  },
];

/** 13 Etkinlik Kataloğu (Şartname Bölüm 6 & 7 sırasıyla) */
export const GAME_CATALOG: Record<GameId, GameMeta> = {
  // 0–3 yaş
  kesfet: {
    id: 'kesfet',
    title: 'Sesleri keşfet',
    shortDesc: 'Resme dokun, gerçek hayvan ve günlük sesleri dinle',
    emoji: '🔊',
    iconKey: 'speaker',
    ageGroups: ['0-3'],
    maxLevel: 1,
    erberStages: ['detection'],
    scored: false,
    therapistTip: 'Resme dokunun, gerçek sesi birlikte dinleyip çocuğun tepkisini bekleyin.',
  },
  kimin: {
    id: 'kimin',
    title: 'Bu ses kimin?',
    shortDesc: 'Gerçek hayvan sesini dinle, hayvanı bul',
    emoji: '🐶',
    iconKey: 'dog',
    ageGroups: ['0-3'],
    maxLevel: 3,
    erberStages: ['identification'],
    scored: true,
    therapistTip: 'Hayvan sesini dinledikten sonra çocuğun doğru resme dokunmasını bekleyin.',
  },
  nesesi: {
    id: 'nesesi',
    title: 'Ne sesi bu?',
    shortDesc: 'Gerçek günlük sesi dinle, nesneyi bul',
    emoji: '🚪',
    iconKey: 'door',
    ageGroups: ['0-3'],
    maxLevel: 3,
    erberStages: ['identification'],
    scored: true,
    therapistTip: 'Gerçek ses çalınır; günlük rutinlerde aynı sesi birlikte eşleştirin.',
  },
  // 3–6 yaş
  kalin: {
    id: 'kalin',
    title: 'Kalın mı, ince mi?',
    shortDesc: 'Ayı (kalın) ve kuş (ince) tonlarını ayırt et',
    emoji: '🐻',
    iconKey: 'bear',
    ageGroups: ['3-6'],
    maxLevel: 3,
    erberStages: ['discrimination'],
    scored: true,
    therapistTip: 'İlk girişte tanışma ekranıyla kalın ve ince tonları birlikte dinleyin.',
  },
  kackere: {
    id: 'kackere',
    title: 'Kaç kere çaldı?',
    shortDesc: 'Ses vuruşlarını say, ritmi yakala',
    emoji: '🔔',
    iconKey: 'bell',
    ageGroups: ['3-6'],
    maxLevel: 3,
    erberStages: ['detection', 'discrimination'],
    scored: true,
    therapistTip: 'Seviye arttıkça vuruş sayısı artar ve aralık kısalır.',
  },
  yon: {
    id: 'yon',
    title: 'Ses nerede?',
    shortDesc: 'İki hoparlör veya kulaklıkla yönü bul',
    emoji: '👂',
    iconKey: 'ear',
    ageGroups: ['3-6'],
    maxLevel: 3,
    erberStages: ['detection', 'discrimination'],
    scored: true,
    therapistTip: 'İşitme cihazı kullanan çocuklarda kulaklık cihaza çok yakınsa ötme olabilir; kalıbı kontrol edip dikkatli ilerleyin.',
  },
  hangisi: {
    id: 'hangisi',
    title: 'Hangisini duydun?',
    shortDesc: '7 seviyede kolay kelimelerden kafiyeli dörtlülere',
    emoji: '🗣️',
    iconKey: 'speech',
    ageGroups: ['3-6'],
    maxLevel: 7,
    erberStages: ['identification'],
    scored: true,
    therapistTip: 'Seviye 7, yalnızca ilk ünsüzü değişen kafiyeli dörtlü çeldiriciler sunar.',
  },
  gurultu: {
    id: 'gurultu',
    title: 'Gürültüde dinle',
    shortDesc: 'Artan arka plan gürültüsünde kelimeyi yakala',
    emoji: '🌧️',
    iconKey: 'rain',
    ageGroups: ['3-6'],
    maxLevel: 3,
    erberStages: ['identification'],
    scored: true,
    therapistTip: 'Etkinlik sırasında odadaki diğer gürültüleri (TV, konuşma vb.) mümkün olduğunca azaltın.',
  },
  ses: {
    id: 'ses',
    title: 'Sık karışan sesler',
    shortDesc: 'p–b, t–d, k–g, s–z, r–l, n–m, k–t, ç–ş, s–ş (4 seviye)',
    emoji: '🔤',
    iconKey: 'abc',
    ageGroups: ['3-6'],
    maxLevel: 4,
    erberStages: ['discrimination', 'identification'],
    scored: true,
    therapistTip: 'Seviye 1–3 sözcük ayırt etme, Seviye 4 ilk ses/harf bulmadır (6+ yaşla da çalışılabilir).',
  },
  bellek: {
    id: 'bellek',
    title: 'İşitsel bellek',
    shortDesc: '1–3 öğelik karışık diziyi dinle, aynı sırayla dokun',
    emoji: '🧠',
    iconKey: 'brain',
    ageGroups: ['3-6'],
    maxLevel: 3,
    erberStages: ['identification', 'comprehension'],
    scored: true,
    therapistTip: 'Dizi bitene kadar bekleyin; çocuğun kendi hızında sırayla dokunmasını destekleyin.',
  },
  dinle: {
    id: 'dinle',
    title: 'Dinle ve yap',
    shortDesc: 'Kutuya koy ve Bahçe sahnesinde yönerge takibi',
    emoji: '🎯',
    iconKey: 'target',
    ageGroups: ['3-6'],
    maxLevel: 4,
    erberStages: ['comprehension'],
    scored: true,
    therapistTip: 'Yönerge metni varsayılan olarak gizlidir; yetişkin gerekirse açabilir.',
  },
  ktgt: {
    id: 'ktgt',
    title: 'Kategorileri tanıyalım',
    shortDesc: 'Hayvanlar, yiyecekler, taşıtlar ve giyecekler',
    emoji: '🧩',
    iconKey: 'puzzle',
    ageGroups: ['3-6'],
    maxLevel: 1,
    erberStages: ['identification', 'comprehension'],
    scored: false,
    therapistTip: 'Resme dokunup adını dinleyin; çocukla birlikte "başka neler var?" diye konuşun.',
  },
  ktg: {
    id: 'ktg',
    title: 'Kategori oyunu',
    shortDesc: 'Hangisi? Hangisi değil?',
    emoji: '🗂️',
    iconKey: 'folder',
    ageGroups: ['3-6'],
    maxLevel: 3,
    erberStages: ['comprehension'],
    scored: true,
    therapistTip: 'İki oyun türüyle kavramsal sınıflama ve işitsel anlamayı pekiştirin.',
  },
};

export const MENU_ORDER_0_3: GameId[] = ['kesfet', 'kimin', 'nesesi'];
export const MENU_ORDER_3_6: GameId[] = [
  'kalin',
  'kackere',
  'yon',
  'hangisi',
  'gurultu',
  'ses',
  'bellek',
  'dinle',
  'ktgt',
  'ktg',
];

export const ERBER_LABELS = {
  detection: { tr: 'Algılama', en: 'Detection', desc: 'Sesin varlığını ve ritmini fark etme' },
  discrimination: { tr: 'Ayırt Etme', en: 'Discrimination', desc: 'İki sesin benzer/farklı özelliklerini seçme' },
  identification: { tr: 'Tanıma', en: 'Identification', desc: 'Kapalı listeden duyulan sözcüğü eşleştirme' },
  comprehension: { tr: 'Anlama', en: 'Comprehension', desc: 'Yönerge, sıralama ve kategori ilişkisi kurma' },
} as const;
