import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FILTERS,
  buildProductJsonLd,
  buildShareableCompareUrl,
  calculateCartTotals,
  computeOnHandScale,
  computeProportionProfile,
  diamondsToCsv,
  filterAndSortDiamonds,
  findEquivalentOppositeDiamond,
  getBespokeSettingTotal,
  getEffectivePrice,
  getPricePerCarat,
  parseCompareSkusFromQuery,
  parseDiamondsCsv,
  parseMeasurementsMm,
} from './diamondLogic';
import type { Coupon, DiamondItem } from '../types';

const sampleDiamonds: DiamondItem[] = [
  {
    id: 1,
    sku: 'MV-NAT-001',
    title: '1.52 ct Round Brilliant Natural Diamond',
    slug: '1-52-ct-round-brilliant-natural',
    description: 'Ideal cut Antwerp-selected natural round diamond.',
    category: 'diamond',
    jewelryType: null,
    metalOptions: [],
    type: 'natural',
    shape: 'Round',
    carat: 1.52,
    cut: 'Ideal',
    color: 'D',
    clarity: 'VVS1',
    polish: 'Excellent',
    symmetry: 'Excellent',
    fluorescence: 'None',
    measurements: '7.38 x 7.41 x 4.55 mm',
    tablePct: 57,
    depthPct: 61.5,
    certLab: 'GIA',
    certNumber: 'GIA-2194857201',
    certUrl: 'https://www.gia.edu/report-check',
    price: 18400,
    salePrice: 17200,
    stockQty: 1,
    status: 'available',
    origin: 'Botswana',
    images: ['/src/assets/images/natural_diamond_macro_1796711850741.jpg'],
    video360Url: null,
    featured: true,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
  },
  {
    id: 2,
    sku: 'MV-LAB-002',
    title: '2.10 ct Oval Lab-Grown Diamond',
    slug: '2-10-ct-oval-lab-grown',
    description: 'Type IIa CVD lab-grown oval diamond with crisp symmetry.',
    category: 'diamond',
    jewelryType: null,
    metalOptions: [],
    type: 'lab-grown',
    shape: 'Oval',
    carat: 2.1,
    cut: 'Excellent',
    color: 'E',
    clarity: 'VS1',
    polish: 'Excellent',
    symmetry: 'Excellent',
    fluorescence: 'None',
    measurements: '10.12 x 7.18 x 4.42 mm',
    tablePct: 59,
    depthPct: 61.6,
    certLab: 'IGI',
    certNumber: 'IGI-LG619482012',
    certUrl: 'https://www.igi.org/verify-your-report',
    price: 3450,
    salePrice: null,
    stockQty: 2,
    status: 'available',
    origin: 'Antwerp CVD Atelier',
    images: ['/src/assets/images/lab_diamond_macro_1796711851962.jpg'],
    video360Url: null,
    featured: false,
    createdAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-15T10:00:00.000Z',
  },
  {
    id: 3,
    sku: 'MV-LAB-003',
    title: '1.55 ct Round Brilliant Lab-Grown Diamond',
    slug: '1-55-ct-round-brilliant-lab-grown',
    description: 'Type IIa CVD lab-grown round diamond.',
    category: 'diamond',
    jewelryType: null,
    metalOptions: [],
    type: 'lab-grown',
    shape: 'Round',
    carat: 1.55,
    cut: 'Ideal',
    color: 'D',
    clarity: 'VVS2',
    polish: 'Excellent',
    symmetry: 'Excellent',
    fluorescence: 'None',
    measurements: '7.44 x 7.46 x 4.58 mm',
    tablePct: 57,
    depthPct: 61.4,
    certLab: 'IGI',
    certNumber: 'IGI-LG994820111',
    certUrl: 'https://www.igi.org/verify-your-report',
    price: 2150,
    salePrice: null,
    stockQty: 2,
    status: 'available',
    origin: 'Antwerp CVD Atelier',
    images: ['/src/assets/images/natural_diamond_macro_1796711850741.jpg'],
    video360Url: null,
    featured: false,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
];

test('getEffectivePrice uses valid lower salePrice and ignores invalid salePrice', () => {
  assert.equal(getEffectivePrice({ price: 18400, salePrice: 17200 }), 17200);
  assert.equal(getEffectivePrice({ price: 3450, salePrice: null }), 3450);
  assert.equal(getEffectivePrice({ price: 3450, salePrice: 4000 }), 3450);
});

test('filterAndSortDiamonds separates natural and lab-grown, shapes, ranges, and sorting', () => {
  const labOnly = filterAndSortDiamonds(sampleDiamonds, {
    ...DEFAULT_FILTERS,
    type: 'lab-grown',
  });
  assert.equal(labOnly.length, 2);
  assert.equal(labOnly[0].type, 'lab-grown');

  const sortedByPrice = filterAndSortDiamonds(sampleDiamonds, {
    ...DEFAULT_FILTERS,
    sortBy: 'price_asc',
  });
  assert.equal(sortedByPrice[0].sku, 'MV-LAB-003');
  assert.equal(sortedByPrice[2].sku, 'MV-NAT-001');

  const searchByCert = filterAndSortDiamonds(sampleDiamonds, {
    ...DEFAULT_FILTERS,
    search: 'GIA-219485',
  });
  assert.equal(searchByCert.length, 1);
  assert.equal(searchByCert[0].id, 1);
});

test('calculateCartTotals computes percentage coupons, bespoke setting fees, tax, and free insured shipping', () => {
  const percentCoupon: Coupon = {
    id: 1,
    code: 'VALEN10',
    discountType: 'percent',
    discountValue: 10,
    minOrder: 1000,
    active: true,
    usesCount: 0,
    maxUses: 100,
  };

  const totals = calculateCartTotals(
    [{ diamond: sampleDiamonds[1], quantity: 1 }],
    percentCoupon,
    0.05,
    2500,
    75
  );
  assert.equal(totals.subtotal, 3450);
  assert.equal(totals.discount, 345);
  assert.equal(totals.tax, 155); // round(3105 * 0.05) = 155
  assert.equal(totals.shippingCost, 0); // 3105 >= 2500
  assert.equal(totals.total, 3260);

  const settingFee = getBespokeSettingTotal('hidden-halo-pave', 'Platinum 950');
  assert.equal(settingFee, 2200); // 1850 + 350
  const ringTotals = calculateCartTotals(
    [
      {
        diamond: sampleDiamonds[2],
        quantity: 1,
        selectedMetal: 'Platinum 950 · Size 6.5',
        bespokeSettingId: 'hidden-halo-pave',
        bespokeSettingName: 'Lumière Hidden Halo Pavé',
        bespokeSettingPrice: settingFee,
      },
    ],
    null,
    0,
    2500,
    75
  );
  assert.equal(ringTotals.subtotal, 4350); // 2150 + 2200
  assert.equal(ringTotals.shippingCost, 0);
  assert.equal(ringTotals.total, 4350);
});

test('CSV export and import round-trips diamond inventory and reports invalid rows', () => {
  const csv = diamondsToCsv(sampleDiamonds);
  const parsed = parseDiamondsCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.records.length, 3);
  assert.equal(parsed.records[0].sku, 'MV-NAT-001');
  assert.equal(parsed.records[1].type, 'lab-grown');

  const badCsv = `sku,title,price\n,Missing SKU,1200\nMV-OK,Valid Stone,2500`;
  const badParsed = parseDiamondsCsv(badCsv);
  assert.equal(badParsed.records.length, 1);
  assert.equal(badParsed.errors.length, 1);
});

test('buildProductJsonLd emits valid Schema.org Product JSON', () => {
  const json = buildProductJsonLd(sampleDiamonds[0], 'https://maisonvalen.example');
  const parsed = JSON.parse(json);
  assert.equal(parsed['@type'], 'Product');
  assert.equal(parsed.sku, 'MV-NAT-001');
  assert.equal(parsed.offers.price, '17200');
  assert.equal(parsed.offers.availability, 'https://schema.org/InStock');
});

test('computeOnHandScale parses exact measurements and adjusts finger coverage by ring size', () => {
  const dims = parseMeasurementsMm('10.12 x 7.18 x 4.42 mm');
  assert.deepEqual(dims, { lengthMm: 10.12, widthMm: 7.18 });

  const size5 = computeOnHandScale({
    shape: 'Round',
    carat: 1.52,
    measurements: '7.38 x 7.41 x 4.55 mm',
    usRingSize: 5,
  });
  const size8 = computeOnHandScale({
    shape: 'Round',
    carat: 1.52,
    measurements: '7.38 x 7.41 x 4.55 mm',
    usRingSize: 8,
  });

  assert.equal(size5.lengthMm, 7.41);
  assert.equal(size5.widthMm, 7.38);
  assert.equal(size5.euRingSize, 49);
  assert.equal(size8.euRingSize, 57);
  assert.ok(size5.widthCoveragePct > size8.widthCoveragePct);
});

test('findEquivalentOppositeDiamond prefers matching shape and computes transparent savings', () => {
  const match = findEquivalentOppositeDiamond(sampleDiamonds[0], sampleDiamonds);
  assert.ok(match);
  assert.equal(match.counterpart.sku, 'MV-LAB-003');
  assert.equal(match.sameShape, true);
  assert.equal(match.priceDelta, 17200 - 2150);
  assert.equal(match.savingsPct, 88);
});

test('buildShareableCompareUrl and parseCompareSkusFromQuery round-trip up to 4 SKUs', () => {
  const url = buildShareableCompareUrl('https://maisonvalen.example/', [
    'MV-NAT-001',
    'MV-LAB-003',
  ]);
  assert.equal(url, 'https://maisonvalen.example/?compare=MV-NAT-001%2CMV-LAB-003');
  const query = url.slice(url.indexOf('?'));
  assert.deepEqual(parseCompareSkusFromQuery(query), ['MV-NAT-001', 'MV-LAB-003']);
});

test('getPricePerCarat uses effective sale price and guards invalid carat weights', () => {
  assert.equal(getPricePerCarat(sampleDiamonds[0]), Math.round(17200 / 1.52));
  assert.equal(getPricePerCarat(sampleDiamonds[1]), Math.round(3450 / 2.1));
  assert.equal(getPricePerCarat({ price: 5000, salePrice: null, carat: 0 }), 0);
});

test('computeProportionProfile plots exact table/depth geometry and classifies optical balance', () => {
  const ideal = computeProportionProfile(57, 61.5);
  assert.equal(ideal.opticalLabel, 'Ideal Optical Balance');
  assert.equal(ideal.inIdealTableBand, true);
  assert.equal(ideal.inIdealDepthBand, true);
  assert.ok(ideal.geometry.tableRightX > ideal.geometry.tableLeftX);
  assert.ok(ideal.geometry.culetY > ideal.geometry.girdleBottomY);

  const wide = computeProportionProfile(67, 56.5);
  assert.equal(wide.opticalLabel, 'Generous Spread');
  assert.ok(
    wide.geometry.tableRightX - wide.geometry.tableLeftX >
      ideal.geometry.tableRightX - ideal.geometry.tableLeftX
  );
});

