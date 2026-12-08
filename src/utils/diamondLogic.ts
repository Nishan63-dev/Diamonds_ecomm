import type {
  CartItem,
  Coupon,
  DiamondFilterState,
  DiamondItem,
} from '../types';

export const DIAMOND_SHAPES = [
  'Round',
  'Princess',
  'Oval',
  'Emerald',
  'Cushion',
  'Pear',
  'Marquise',
  'Radiant',
  'Asscher',
  'Heart',
] as const;

export const COLOR_GRADES = ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'] as const;
export const CLARITY_GRADES = [
  'FL',
  'IF',
  'VVS1',
  'VVS2',
  'VS1',
  'VS2',
  'SI1',
  'SI2',
] as const;
export const CUT_GRADES = ['Ideal', 'Excellent', 'Very Good', 'Good'] as const;
export const CERT_LABS = ['GIA', 'IGI', 'HRD', 'GCAL'] as const;

export const DEFAULT_FILTERS: DiamondFilterState = {
  type: 'all',
  category: 'all',
  jewelryType: 'all',
  shapes: [],
  caratMin: 0.3,
  caratMax: 5.0,
  priceMin: 500,
  priceMax: 65000,
  cuts: [],
  colors: [],
  clarities: [],
  certLabs: [],
  search: '',
  sortBy: 'featured',
};

export function getEffectivePrice(item: Pick<DiamondItem, 'price' | 'salePrice'>): number {
  if (item.salePrice !== null && item.salePrice > 0 && item.salePrice < item.price) {
    return item.salePrice;
  }
  return item.price;
}

export function formatCurrency(amount: number, symbol = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${Math.round(safe).toLocaleString('en-US')}`;
}

export function filterAndSortDiamonds(
  items: DiamondItem[],
  filters: DiamondFilterState
): DiamondItem[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (filters.type !== 'all' && item.type !== filters.type) return false;
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (
      filters.jewelryType !== 'all' &&
      filters.jewelryType !== '' &&
      item.jewelryType !== filters.jewelryType
    ) {
      return false;
    }
    if (filters.shapes.length > 0 && !filters.shapes.includes(item.shape)) {
      return false;
    }
    if (item.carat < filters.caratMin || item.carat > filters.caratMax) {
      return false;
    }
    const price = getEffectivePrice(item);
    if (price < filters.priceMin || price > filters.priceMax) {
      return false;
    }
    if (filters.cuts.length > 0 && !filters.cuts.includes(item.cut)) {
      return false;
    }
    if (filters.colors.length > 0 && !filters.colors.includes(item.color)) {
      return false;
    }
    if (filters.clarities.length > 0 && !filters.clarities.includes(item.clarity)) {
      return false;
    }
    if (filters.certLabs.length > 0 && !filters.certLabs.includes(item.certLab)) {
      return false;
    }
    if (query) {
      const haystack = [
        item.sku,
        item.title,
        item.shape,
        item.type,
        item.certLab,
        item.certNumber,
        item.color,
        item.clarity,
        item.origin,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'price_asc':
        return getEffectivePrice(a) - getEffectivePrice(b);
      case 'price_desc':
        return getEffectivePrice(b) - getEffectivePrice(a);
      case 'carat_desc':
        return b.carat - a.carat;
      case 'newest':
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case 'featured':
      default:
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return b.id - a.id;
    }
  });
}

export interface CartTotals {
  subtotal: number;
  discount: number;
  tax: number;
  shippingCost: number;
  total: number;
  freeShippingRemaining: number;
}

export function getCartItemUnitPrice(entry: Pick<CartItem, 'diamond' | 'bespokeSettingPrice'>): number {
  const base = getEffectivePrice(entry.diamond);
  const settingFee =
    entry.bespokeSettingPrice && Number.isFinite(entry.bespokeSettingPrice) && entry.bespokeSettingPrice > 0
      ? Math.round(entry.bespokeSettingPrice)
      : 0;
  return base + settingFee;
}

export function calculateCartTotals(
  items: CartItem[],
  coupon: Coupon | null,
  taxRate = 0.0,
  freeShippingThreshold = 2500,
  shippingFlatRate = 75
): CartTotals {
  const subtotal = items.reduce(
    (sum, entry) => sum + getCartItemUnitPrice(entry) * Math.max(1, entry.quantity),
    0
  );

  let discount = 0;
  if (coupon && coupon.active && subtotal >= coupon.minOrder) {
    if (coupon.discountType === 'percent') {
      discount = Math.round((subtotal * coupon.discountValue) / 100);
    } else {
      discount = Math.min(subtotal, Math.round(coupon.discountValue));
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const tax = Math.round(discountedSubtotal * Math.max(0, taxRate));
  const shippingCost =
    subtotal === 0 || discountedSubtotal >= freeShippingThreshold ? 0 : shippingFlatRate;
  const freeShippingRemaining = Math.max(0, freeShippingThreshold - discountedSubtotal);
  const total = discountedSubtotal + tax + shippingCost;

  return {
    subtotal,
    discount,
    tax,
    shippingCost,
    total,
    freeShippingRemaining,
  };
}

export function buildProductJsonLd(item: DiamondItem, originUrl = ''): string {
  const price = getEffectivePrice(item);
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    sku: item.sku,
    name: item.title,
    description: item.description,
    image: item.images.map((img) =>
      img.startsWith('http') ? img : `${originUrl}${img}`
    ),
    brand: {
      '@type': 'Brand',
      name: 'Maison Valen',
    },
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'Diamond Origin', value: item.type === 'natural' ? 'Natural' : 'Lab-Grown' },
      { '@type': 'PropertyValue', name: 'Shape', value: item.shape },
      { '@type': 'PropertyValue', name: 'Carat Weight', value: `${item.carat.toFixed(2)} ct` },
      { '@type': 'PropertyValue', name: 'Color Grade', value: item.color },
      { '@type': 'PropertyValue', name: 'Clarity Grade', value: item.clarity },
      { '@type': 'PropertyValue', name: 'Cut Grade', value: item.cut },
      { '@type': 'PropertyValue', name: 'Certification', value: `${item.certLab} ${item.certNumber}` },
    ],
    offers: {
      '@type': 'Offer',
      priceCurrency: 'USD',
      price: String(price),
      availability:
        item.status === 'available' && item.stockQty > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
  };
  return JSON.stringify(payload);
}

const CSV_HEADERS = [
  'sku',
  'title',
  'category',
  'jewelryType',
  'type',
  'shape',
  'carat',
  'cut',
  'color',
  'clarity',
  'polish',
  'symmetry',
  'fluorescence',
  'measurements',
  'tablePct',
  'depthPct',
  'certLab',
  'certNumber',
  'price',
  'salePrice',
  'stockQty',
  'status',
  'origin',
] as const;

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function diamondsToCsv(items: DiamondItem[]): string {
  const headerLine = CSV_HEADERS.join(',');
  const rows = items.map((d) =>
    CSV_HEADERS.map((h) => escapeCsvCell(d[h])).join(',')
  );
  return [headerLine, ...rows].join('\n');
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

export interface ParsedCsvDiamond {
  sku: string;
  title: string;
  category: 'diamond' | 'jewelry';
  jewelryType: 'ring' | 'earrings' | 'pendant' | 'bracelet' | null;
  type: 'natural' | 'lab-grown';
  shape: string;
  carat: number;
  cut: string;
  color: string;
  clarity: string;
  polish: string;
  symmetry: string;
  fluorescence: string;
  measurements: string;
  tablePct: number;
  depthPct: number;
  certLab: string;
  certNumber: string;
  price: number;
  salePrice: number | null;
  stockQty: number;
  status: 'available' | 'reserved' | 'sold';
  origin: string;
}

export function parseDiamondsCsv(csvText: string): {
  records: ParsedCsvDiamond[];
  errors: string[];
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { records: [], errors: ['CSV must include a header row and at least one diamond row.'] };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (name: string) => headers.indexOf(name.toLowerCase());

  if (idx('sku') === -1 || idx('title') === -1 || idx('price') === -1) {
    return { records: [], errors: ['CSV header must contain at least sku, title, and price columns.'] };
  }

  const records: ParsedCsvDiamond[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const get = (name: string, fallback = '') => {
      const i = idx(name);
      return i >= 0 && cols[i] !== undefined && cols[i] !== '' ? cols[i] : fallback;
    };

    const sku = get('sku');
    const title = get('title');
    const price = Number(get('price'));
    const carat = Number(get('carat', '1.0'));

    if (!sku || !title || !Number.isFinite(price) || price <= 0) {
      errors.push(`Row ${r + 1}: missing valid sku, title, or positive price.`);
      continue;
    }

    const rawType = get('type', 'natural').toLowerCase();
    const type: 'natural' | 'lab-grown' =
      rawType === 'lab-grown' || rawType === 'lab' ? 'lab-grown' : 'natural';

    const rawCategory = get('category', 'diamond').toLowerCase();
    const category: 'diamond' | 'jewelry' = rawCategory === 'jewelry' ? 'jewelry' : 'diamond';

    const rawJewelry = get('jewelryType', '').toLowerCase();
    const jewelryType =
      rawJewelry === 'ring' ||
      rawJewelry === 'earrings' ||
      rawJewelry === 'pendant' ||
      rawJewelry === 'bracelet'
        ? rawJewelry
        : null;

    const rawSale = get('salePrice', '');
    const saleNum = rawSale ? Number(rawSale) : null;

    const rawStatus = get('status', 'available').toLowerCase();
    const status: 'available' | 'reserved' | 'sold' =
      rawStatus === 'reserved' || rawStatus === 'sold' ? rawStatus : 'available';

    records.push({
      sku,
      title,
      category,
      jewelryType,
      type,
      shape: get('shape', 'Round'),
      carat: Number.isFinite(carat) && carat > 0 ? carat : 1.0,
      cut: get('cut', 'Ideal'),
      color: get('color', 'E'),
      clarity: get('clarity', 'VVS2'),
      polish: get('polish', 'Excellent'),
      symmetry: get('symmetry', 'Excellent'),
      fluorescence: get('fluorescence', 'None'),
      measurements: get('measurements', '6.45 x 6.48 x 3.98 mm'),
      tablePct: Number(get('tablePct', '57')) || 57,
      depthPct: Number(get('depthPct', '61.8')) || 61.8,
      certLab: get('certLab', type === 'natural' ? 'GIA' : 'IGI'),
      certNumber: get('certNumber', `MV-${Date.now()}-${r}`),
      price,
      salePrice: saleNum && Number.isFinite(saleNum) && saleNum > 0 ? saleNum : null,
      stockQty: Math.max(0, Math.round(Number(get('stockQty', '1')) || 1)),
      status,
      origin: get('origin', type === 'natural' ? 'Botswana' : 'Antwerp CVD Atelier'),
    });
  }

  return { records, errors };
}

export const FOUR_CS_EXPLAINER = {
  cut: {
    title: 'Cut Grade',
    summary:
      'Cut governs how light enters, refracts, and returns as white brilliance and prismatic fire. Ideal and Excellent cuts maximize optical life.',
    scale: ['Ideal', 'Excellent', 'Very Good', 'Good'],
  },
  color: {
    title: 'Color Grade (D–Z)',
    summary:
      'Measures the absence of body tint. D–F are truly colorless; G–H appear icy white to the unaided eye and pair seamlessly with platinum or 18k gold.',
    scale: ['D', 'E', 'F', 'G', 'H', 'I', 'J'],
  },
  clarity: {
    title: 'Clarity Grade (FL–I3)',
    summary:
      'Assesses microscopic natural inclusions under 10× gemological magnification. FL–VVS2 are virtually immaculate; VS1–VS2 are eye-clean with exceptional value.',
    scale: ['FL', 'IF', 'VVS1', 'VVS2', 'VS1', 'VS2', 'SI1'],
  },
  carat: {
    title: 'Carat Weight',
    summary:
      'One metric carat equals 200 milligrams. Visual spread also depends on shape—elongated Oval, Emerald, and Marquise cuts appear larger per carat.',
    scale: ['0.50 ct', '1.00 ct', '1.50 ct', '2.00 ct', '3.00+ ct'],
  },
} as const;

// --- TRUE-TO-SCALE ON-HAND VISUALIZER MATH ---

export const RING_SIZE_TABLE: { us: number; eu: number; innerDiameterMm: number }[] = [
  { us: 4, eu: 47, innerDiameterMm: 14.9 },
  { us: 4.5, eu: 48, innerDiameterMm: 15.3 },
  { us: 5, eu: 49, innerDiameterMm: 15.7 },
  { us: 5.5, eu: 50, innerDiameterMm: 16.1 },
  { us: 6, eu: 52, innerDiameterMm: 16.5 },
  { us: 6.5, eu: 53, innerDiameterMm: 16.9 },
  { us: 7, eu: 54, innerDiameterMm: 17.3 },
  { us: 7.5, eu: 56, innerDiameterMm: 17.7 },
  { us: 8, eu: 57, innerDiameterMm: 18.1 },
  { us: 8.5, eu: 58, innerDiameterMm: 18.5 },
  { us: 9, eu: 59, innerDiameterMm: 19.0 },
  { us: 9.5, eu: 61, innerDiameterMm: 19.4 },
  { us: 10, eu: 62, innerDiameterMm: 19.8 },
];

const SHAPE_BASE_1CT_MM: Record<string, { length: number; width: number }> = {
  Round: { length: 6.5, width: 6.5 },
  Princess: { length: 5.5, width: 5.5 },
  Oval: { length: 7.7, width: 5.7 },
  Emerald: { length: 7.0, width: 5.0 },
  Cushion: { length: 6.0, width: 5.6 },
  Pear: { length: 8.5, width: 5.5 },
  Marquise: { length: 10.0, width: 5.0 },
  Radiant: { length: 7.0, width: 5.2 },
  Asscher: { length: 5.5, width: 5.5 },
  Heart: { length: 6.5, width: 6.5 },
};

export function parseMeasurementsMm(measurements: string): { lengthMm: number; widthMm: number } | null {
  if (!measurements) return null;
  const match = measurements.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
  if (!match) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
  return {
    lengthMm: Math.max(a, b),
    widthMm: Math.min(a, b),
  };
}

export function estimateMillimetersFromCarat(
  shape: string,
  carat: number
): { lengthMm: number; widthMm: number } {
  const safeCarat = Math.max(0.25, Number.isFinite(carat) ? carat : 1.0);
  const base = SHAPE_BASE_1CT_MM[shape] ?? SHAPE_BASE_1CT_MM.Round;
  const scale = Math.cbrt(safeCarat);
  return {
    lengthMm: Number((base.length * scale).toFixed(2)),
    widthMm: Number((base.width * scale).toFixed(2)),
  };
}

export interface OnHandScaleResult {
  lengthMm: number;
  widthMm: number;
  fingerWidthMm: number;
  euRingSize: number;
  widthCoveragePct: number;
}

export function computeOnHandScale(params: {
  shape: string;
  carat: number;
  measurements?: string;
  usRingSize: number;
  useExactMeasurements?: boolean;
}): OnHandScaleResult {
  const ringEntry =
    RING_SIZE_TABLE.find((r) => r.us === params.usRingSize) ??
    RING_SIZE_TABLE.find((r) => r.us === 6) ??
    RING_SIZE_TABLE[4];

  const parsed =
    params.useExactMeasurements !== false && params.measurements
      ? parseMeasurementsMm(params.measurements)
      : null;

  const dims = parsed ?? estimateMillimetersFromCarat(params.shape, params.carat);
  // Finger anatomical face-up width is slightly wider (~1.06x) than inner ring diameter
  const fingerWidthMm = Number((ringEntry.innerDiameterMm * 1.06).toFixed(2));
  const widthCoveragePct = Math.min(
    95,
    Math.round((dims.widthMm / fingerWidthMm) * 100)
  );

  return {
    lengthMm: dims.lengthMm,
    widthMm: dims.widthMm,
    fingerWidthMm,
    euRingSize: ringEntry.eu,
    widthCoveragePct,
  };
}

// --- NATURAL VS. LAB-GROWN EQUIVALENCY FINDER ---

export interface EquivalentMatchResult {
  counterpart: DiamondItem;
  priceDelta: number; // positive means current stone is more expensive than counterpart
  savingsPct: number; // percentage savings when choosing the less expensive stone
  sameShape: boolean;
}

export function findEquivalentOppositeDiamond(
  current: DiamondItem,
  allDiamonds: DiamondItem[]
): EquivalentMatchResult | null {
  if (current.category !== 'diamond') return null;

  const targetType = current.type === 'natural' ? 'lab-grown' : 'natural';
  const candidates = allDiamonds.filter(
    (d) =>
      d.id !== current.id &&
      d.category === 'diamond' &&
      d.type === targetType &&
      d.status === 'available' &&
      d.stockQty > 0
  );

  if (candidates.length === 0) return null;

  const colorIdx = (c: string) => {
    const i = COLOR_GRADES.indexOf(c as (typeof COLOR_GRADES)[number]);
    return i === -1 ? 3 : i;
  };
  const clarityIdx = (cl: string) => {
    const i = CLARITY_GRADES.indexOf(cl as (typeof CLARITY_GRADES)[number]);
    return i === -1 ? 4 : i;
  };

  let best: DiamondItem = candidates[0];
  let bestScore = Infinity;

  for (const cand of candidates) {
    const shapePenalty = cand.shape === current.shape ? 0 : 12;
    const caratDiff = Math.abs(cand.carat - current.carat) * 5;
    const colorDiff = Math.abs(colorIdx(cand.color) - colorIdx(current.color)) * 0.6;
    const clarityDiff = Math.abs(clarityIdx(cand.clarity) - clarityIdx(current.clarity)) * 0.5;
    const score = shapePenalty + caratDiff + colorDiff + clarityDiff;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  const currentPrice = getEffectivePrice(current);
  const counterPrice = getEffectivePrice(best);
  const priceDelta = currentPrice - counterPrice;
  const higher = Math.max(currentPrice, counterPrice);
  const savingsPct = higher > 0 ? Math.round((Math.abs(priceDelta) / higher) * 100) : 0;

  return {
    counterpart: best,
    priceDelta,
    savingsPct,
    sameShape: best.shape === current.shape,
  };
}

// --- 2-STEP BESPOKE RING BUILDER CATALOG ---

export const BESPOKE_RING_SETTINGS = [
  {
    id: 'cathedral-solitaire',
    name: 'Valen Cathedral Solitaire',
    subtitle: 'Architectural tapered arches · 1.8 mm band',
    description:
      'Our signature sculpted cathedral gallery lifts the center diamond to maximize lateral light entry while sitting flush with an eternity band.',
    basePrice: 1250,
    bandWidthMm: 1.8,
    prongStyle: '4-Prong Whisper Claw',
  },
  {
    id: 'hidden-halo-pave',
    name: 'Lumière Hidden Halo Pavé',
    subtitle: '0.32 ctw micro-pavé collar · 1.9 mm band',
    description:
      'A discreet diamond-set under-gallery illuminates the pavilion from profile view, paired with French-cut pavé shoulders.',
    basePrice: 1850,
    bandWidthMm: 1.9,
    prongStyle: '4-Prong Gallery Basket',
    pavéCarat: 0.32,
  },
  {
    id: 'bezel-architectural',
    name: 'Antwerp Architectural Bezel',
    subtitle: 'Low-profile satin gold rim · 2.2 mm band',
    description:
      'A sleek, continuous hand-burnished bezel encircles the girdle for contemporary minimalism and effortless daily wear.',
    basePrice: 1550,
    bandWidthMm: 2.2,
    prongStyle: 'Full-Rim Hand-Burnished Bezel',
  },
  {
    id: 'three-stone-tapered',
    name: 'Geneva Three-Stone Baguette',
    subtitle: '0.45 ctw tapered side baguettes · 2.0 mm band',
    description:
      'Matched step-cut tapered diamond baguettes flank your chosen center stone in a balanced heirloom silhouette.',
    basePrice: 2450,
    bandWidthMm: 2.0,
    prongStyle: '4-Prong + Bar-Set Side Baguettes',
    pavéCarat: 0.45,
  },
] as const;

export const BESPOKE_METALS = [
  { name: '18K Yellow Gold', surcharge: 0, swatchHex: '#D8B772' },
  { name: '18K Rose Gold', surcharge: 0, swatchHex: '#D9A796' },
  { name: '18K White Gold', surcharge: 0, swatchHex: '#D9DCDF' },
  { name: 'Platinum 950', surcharge: 350, swatchHex: '#C6CBD0' },
] as const;

export function getBespokeSettingTotal(settingId: string, metalName: string): number {
  const setting = BESPOKE_RING_SETTINGS.find((s) => s.id === settingId);
  if (!setting) return 0;
  const metal = BESPOKE_METALS.find((m) => m.name === metalName);
  return setting.basePrice + (metal?.surcharge ?? 0);
}

// --- SHAREABLE SHORTLIST URL HELPERS ---

export function buildShareableCompareUrl(originAndPath: string, skus: string[]): string {
  const cleanSkus = skus.map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const base = originAndPath.split('?')[0].split('#')[0];
  if (cleanSkus.length === 0) return base;
  return `${base}?compare=${encodeURIComponent(cleanSkus.join(','))}`;
}

export function parseCompareSkusFromQuery(search: string): string[] {
  if (!search) return [];
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = params.get('compare');
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .slice(0, 4);
}

// --- BOURSE LEDGER PRICE-PER-CARAT & ARCHITECTURAL PROPORTION PROFILE ---

export function getPricePerCarat(
  item: Pick<DiamondItem, 'price' | 'salePrice' | 'carat'>
): number {
  if (!Number.isFinite(item.carat) || item.carat <= 0) return 0;
  return Math.round(getEffectivePrice(item) / item.carat);
}

export interface DiamondProportionProfile {
  tablePct: number;
  depthPct: number;
  crownPct: number;
  pavilionPct: number;
  opticalLabel:
    | 'Ideal Optical Balance'
    | 'Classic Proportions'
    | 'Generous Spread'
    | 'Deep Pavilion Profile';
  inIdealTableBand: boolean;
  inIdealDepthBand: boolean;
  /** Precomputed SVG coordinates for a 320x215 architectural schematic */
  geometry: {
    cx: number;
    tableLeftX: number;
    tableRightX: number;
    tableY: number;
    girdleLeftX: number;
    girdleRightX: number;
    girdleTopY: number;
    girdleBottomY: number;
    culetY: number;
  };
}

export function computeProportionProfile(
  rawTablePct: number,
  rawDepthPct: number
): DiamondProportionProfile {
  const safeTable = Number.isFinite(rawTablePct) && rawTablePct > 0
    ? Math.max(48, Math.min(74, rawTablePct))
    : 57;
  const safeDepth = Number.isFinite(rawDepthPct) && rawDepthPct > 0
    ? Math.max(50, Math.min(74, rawDepthPct))
    : 61.8;

  const crownPct = Number(Math.max(11, Math.min(18, 15.2 - (safeTable - 57) * 0.25)).toFixed(1));
  const girdleThicknessPct = 3.2;
  const pavilionPct = Number(Math.max(36, safeDepth - crownPct - girdleThicknessPct).toFixed(1));

  const inIdealTableBand = safeTable >= 54 && safeTable <= 60;
  const inIdealDepthBand = safeDepth >= 59 && safeDepth <= 63;

  let opticalLabel: DiamondProportionProfile['opticalLabel'] = 'Classic Proportions';
  if (inIdealTableBand && inIdealDepthBand) {
    opticalLabel = 'Ideal Optical Balance';
  } else if (safeTable >= 52 && safeTable <= 64 && safeDepth >= 57.5 && safeDepth <= 65.5) {
    opticalLabel = 'Classic Proportions';
  } else if (safeDepth < 57.5 || safeTable > 64) {
    opticalLabel = 'Generous Spread';
  } else {
    opticalLabel = 'Deep Pavilion Profile';
  }

  const cx = 148;
  const girdleWidth = 192;
  const tableWidth = Math.round(girdleWidth * (safeTable / 100));
  const totalHeight = Math.round(girdleWidth * (safeDepth / 100));
  const tableY = 50;
  const crownHeight = Math.max(18, Math.round(girdleWidth * (crownPct / 100)));
  const girdleHeight = 5;
  const girdleTopY = tableY + crownHeight;
  const girdleBottomY = girdleTopY + girdleHeight;
  const culetY = Math.min(198, tableY + totalHeight);

  return {
    tablePct: Number(safeTable.toFixed(1)),
    depthPct: Number(safeDepth.toFixed(1)),
    crownPct,
    pavilionPct,
    opticalLabel,
    inIdealTableBand,
    inIdealDepthBand,
    geometry: {
      cx,
      tableLeftX: Math.round(cx - tableWidth / 2),
      tableRightX: Math.round(cx + tableWidth / 2),
      tableY,
      girdleLeftX: Math.round(cx - girdleWidth / 2),
      girdleRightX: Math.round(cx + girdleWidth / 2),
      girdleTopY,
      girdleBottomY,
      culetY,
    },
  };
}

