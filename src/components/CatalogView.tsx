import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Eye,
  Heart,
  LayoutGrid,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  TableProperties,
  X,
} from 'lucide-react';
import type {
  AppRoute,
  AttributeRecord,
  DiamondFilterState,
  DiamondItem,
  SiteSettings,
} from '../types';
import {
  CERT_LABS,
  CLARITY_GRADES,
  COLOR_GRADES,
  CUT_GRADES,
  DEFAULT_FILTERS,
  DIAMOND_SHAPES,
  filterAndSortDiamonds,
  formatCurrency,
  getEffectivePrice,
  getPricePerCarat,
} from '../utils/diamondLogic';
import { DiamondCard } from './DiamondCard';
import { LuxuryImage, ShapeIcon } from './ShapeIcon';

interface CatalogViewProps {
  route: AppRoute;
  diamonds: DiamondItem[];
  attributes: AttributeRecord[];
  filters: DiamondFilterState;
  settings: SiteSettings;
  wishlistIds: number[];
  compareIds: number[];
  onChangeFilters: (next: DiamondFilterState) => void;
  onNavigate: (route: AppRoute) => void;
  onSelectDiamond: (diamond: DiamondItem) => void;
  onQuickView: (diamond: DiamondItem) => void;
  onToggleWishlist: (diamondId: number) => void;
  onToggleCompare: (diamond: DiamondItem) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  route,
  diamonds,
  attributes,
  filters,
  settings,
  wishlistIds,
  compareIds,
  onChangeFilters,
  onNavigate,
  onSelectDiamond,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
}) => {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'ledger'>('grid');

  const shapeList = useMemo(() => {
    const dynamic = attributes.filter((a) => a.groupName === 'shape').map((a) => a.value);
    return dynamic.length > 0 ? dynamic : [...DIAMOND_SHAPES];
  }, [attributes]);

  const colorList = useMemo(() => {
    const dynamic = attributes.filter((a) => a.groupName === 'color').map((a) => a.value);
    return dynamic.length > 0 ? dynamic : [...COLOR_GRADES];
  }, [attributes]);

  const clarityList = useMemo(() => {
    const dynamic = attributes.filter((a) => a.groupName === 'clarity').map((a) => a.value);
    return dynamic.length > 0 ? dynamic : [...CLARITY_GRADES];
  }, [attributes]);

  const cutList = useMemo(() => {
    const dynamic = attributes.filter((a) => a.groupName === 'cut').map((a) => a.value);
    return dynamic.length > 0 ? dynamic : [...CUT_GRADES];
  }, [attributes]);

  const labList = useMemo(() => {
    const dynamic = attributes.filter((a) => a.groupName === 'lab').map((a) => a.value);
    return dynamic.length > 0 ? dynamic : [...CERT_LABS];
  }, [attributes]);

  const results = useMemo(
    () => filterAndSortDiamonds(diamonds, filters),
    [diamonds, filters]
  );

  const toggleMulti = (
    key: 'shapes' | 'cuts' | 'colors' | 'clarities' | 'certLabs',
    value: string
  ) => {
    const current = filters[key];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChangeFilters({ ...filters, [key]: next });
  };

  const resetFilters = () => {
    onChangeFilters({
      ...DEFAULT_FILTERS,
      type: route === 'natural' ? 'natural' : route === 'lab-grown' ? 'lab-grown' : 'all',
      category: route === 'jewelry' ? 'jewelry' : 'all',
    });
  };

  const pageHeading =
    route === 'natural'
      ? 'Natural Diamonds'
      : route === 'lab-grown'
        ? 'Lab-Grown Diamonds'
        : route === 'jewelry'
          ? 'Fine Diamond Jewelry'
          : 'Certified Diamond Inventory';

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-7 lg:py-9">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#5C5852] mb-4">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="hover:text-[#0E0E10]"
        >
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#0E0E10] font-medium">{pageHeading}</span>
      </nav>

      {/* Dedicated Landing Explainer for Natural / Lab-Grown / Fine Jewelry */}
      <section className="mb-7 pb-7 border-b border-[#E4DFD5]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-2">
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F]">
              {route === 'natural'
                ? 'Kimberley Process · Earth-Formed Rarity'
                : route === 'lab-grown'
                  ? 'Type IIa CVD & HPHT · Conscious Precision'
                  : route === 'jewelry'
                    ? '14K / 18K Gold & Platinum 950'
                    : 'Antwerp Live Vault'}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#0E0E10]">
              {pageHeading}
            </h1>
            <p className="text-sm text-[#5C5852] leading-relaxed max-w-2xl">
              {route === 'natural' &&
                'Each natural diamond formed deep within the earth over 1–3 billion years ago. Individually graded by GIA, HRD Antwerp, or IGI for lasting geological rarity and heirloom resale value.'}
              {route === 'lab-grown' &&
                'Chemically, physically, and optically identical to mined diamonds (100% pure crystallized carbon). Cultivated with renewable energy and certified by IGI, GCAL, and GIA—delivering 60–75% price savings.'}
              {route === 'jewelry' &&
                'Architectural solitaire rings, matched martini stud earrings, floating pendants, and rivière bracelets crafted to order in recycled 14K/18K gold and Platinum 950.'}
              {route === 'catalog' &&
                'Filter our complete Antwerp vault across natural diamonds, lab-grown diamonds, and finished jewelry with live optical proportion specs and independent laboratory dossiers.'}
            </p>
          </div>

          {(route === 'natural' || route === 'lab-grown') && (
            <div className="lg:col-span-5 grid grid-cols-2 gap-3.5 bg-white border border-[#E4DFD5] p-4 text-xs">
              <div>
                <p className="text-[#A6823F] uppercase tracking-[0.12em] mb-0.5">Origin</p>
                <p className="text-[#141416] font-medium">
                  {route === 'natural'
                    ? 'Botswana, Canada, Namibia'
                    : 'Antwerp & Geneva Renewable Labs'}
                </p>
              </div>
              <div>
                <p className="text-[#A6823F] uppercase tracking-[0.12em] mb-0.5">Value Profile</p>
                <p className="text-[#141416] font-medium">
                  {route === 'natural'
                    ? 'Rare geological heirloom'
                    : '60–75% savings vs. natural'}
                </p>
              </div>
              <div>
                <p className="text-[#A6823F] uppercase tracking-[0.12em] mb-0.5">Sustainability</p>
                <p className="text-[#141416] font-medium">
                  {route === 'natural'
                    ? 'Kimberley Process conflict-free'
                    : 'Zero earth excavation'}
                </p>
              </div>
              <div>
                <p className="text-[#A6823F] uppercase tracking-[0.12em] mb-0.5">Certification</p>
                <p className="text-[#141416] font-medium">
                  {route === 'natural' ? 'GIA · HRD Antwerp · IGI' : 'IGI · GCAL 8X · GIA'}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Filter Bar — Responsive & Instant (Zero Page Reload) */}
      <div className="bg-white border border-[#E4DFD5] p-3.5 sm:p-5 mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#EAE5DC]">
          {/* Type & Category Segmented Controls */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
            <div className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex border border-[#E4DFD5] bg-[#F9F8F5] p-0.5">
              {(['all', 'natural', 'lab-grown'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, type: t })}
                  className={`px-2 sm:px-3.5 py-2 sm:py-1.5 text-[11px] sm:text-xs tracking-[0.05em] sm:tracking-[0.08em] uppercase transition-colors whitespace-nowrap text-center ${
                    filters.type === t
                      ? 'bg-[#0E0E10] text-[#F9F8F5] font-medium'
                      : 'text-[#5C5852] hover:text-[#0E0E10]'
                  }`}
                >
                  {t === 'all' ? 'All Types' : t === 'natural' ? 'Natural' : 'Lab-Grown'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex border border-[#E4DFD5] bg-[#F9F8F5] p-0.5">
              {(['all', 'diamond', 'jewelry'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() =>
                    onChangeFilters({
                      ...filters,
                      category: c,
                      jewelryType: c === 'jewelry' ? filters.jewelryType : 'all',
                    })
                  }
                  className={`px-1.5 sm:px-3.5 py-2 sm:py-1.5 text-[10.5px] sm:text-xs tracking-[0.04em] sm:tracking-[0.08em] uppercase transition-colors whitespace-nowrap text-center ${
                    filters.category === c
                      ? 'bg-[#0E0E10] text-[#F9F8F5] font-medium'
                      : 'text-[#5C5852] hover:text-[#0E0E10]'
                  }`}
                >
                  {c === 'all' ? 'All Items' : c === 'diamond' ? 'Loose Stones' : 'Fine Jewelry'}
                </button>
              ))}
            </div>

            {filters.category === 'jewelry' && (
              <div className="flex overflow-x-auto max-w-full border border-[#E4DFD5] bg-[#F9F8F5] p-0.5">
                {(['all', 'ring', 'earrings', 'pendant', 'bracelet'] as const).map((jt) => (
                  <button
                    key={jt}
                    type="button"
                    onClick={() => onChangeFilters({ ...filters, jewelryType: jt })}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs capitalize transition-colors whitespace-nowrap shrink-0 ${
                      filters.jewelryType === jt
                        ? 'bg-[#C5A059] text-[#0E0E10] font-medium'
                        : 'text-[#5C5852] hover:text-[#0E0E10]'
                    }`}
                  >
                    {jt === 'all' ? 'All Jewelry' : `${jt}s`}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3 w-full lg:w-auto pt-1 lg:pt-0">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 border border-[#E4DFD5] bg-[#F9F8F5] text-xs uppercase tracking-[0.1em]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#A6823F]" />
              {mobileFiltersOpen ? 'Hide Filters' : 'Filters'}
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs text-[#5C5852] hover:text-[#0E0E10] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        {/* Shape Selector Row */}
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block space-y-6`}>
          <div>
            <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852] mb-2.5">Shape</p>
            <div className="grid grid-cols-5 lg:grid-cols-10 gap-1.5 sm:gap-2">
              {shapeList.map((shape) => {
                const active = filters.shapes.includes(shape);
                return (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => toggleMulti('shapes', shape)}
                    aria-pressed={active}
                    className={`flex flex-col items-center py-2 sm:py-2.5 px-1 sm:px-1.5 border text-[10px] sm:text-xs transition-colors ${
                      active
                        ? 'border-[#C5A059] bg-[#F9F6EF] text-[#0E0E10] font-medium'
                        : 'border-[#E4DFD5] bg-white text-[#5C5852] hover:border-[#C5A059]/60'
                    }`}
                  >
                    <ShapeIcon shape={shape} className="w-5 h-5 sm:w-6 sm:h-6 mb-1" />
                    <span className="truncate max-w-full">{shape}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dual-Range Sliders: Carat & Price */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
            {/* Carat Dual Range */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="tracking-[0.14em] uppercase text-[#5C5852]">Carat Weight</span>
                <span className="font-mono tabular-nums text-[#0E0E10] font-medium">
                  {filters.caratMin.toFixed(2)} ct — {filters.caratMax.toFixed(2)} ct
                </span>
              </div>
              <div className="relative h-6 flex items-center">
                <div className="w-full h-1 bg-[#E4DFD5] relative">
                  <div
                    className="absolute h-1 bg-[#C5A059]"
                    style={{
                      left: `${((filters.caratMin - 0.3) / (5.0 - 0.3)) * 100}%`,
                      right: `${100 - ((filters.caratMax - 0.3) / (5.0 - 0.3)) * 100}%`,
                    }}
                  />
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={5.0}
                  step={0.05}
                  aria-label="Minimum carat"
                  value={filters.caratMin}
                  onChange={(e) => {
                    const val = Math.min(Number(e.target.value), filters.caratMax - 0.1);
                    onChangeFilters({ ...filters, caratMin: Number(val.toFixed(2)) });
                  }}
                  className="valen-range absolute inset-0 w-full"
                />
                <input
                  type="range"
                  min={0.3}
                  max={5.0}
                  step={0.05}
                  aria-label="Maximum carat"
                  value={filters.caratMax}
                  onChange={(e) => {
                    const val = Math.max(Number(e.target.value), filters.caratMin + 0.1);
                    onChangeFilters({ ...filters, caratMax: Number(val.toFixed(2)) });
                  }}
                  className="valen-range absolute inset-0 w-full"
                />
              </div>
            </div>

            {/* Price Dual Range */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="tracking-[0.14em] uppercase text-[#5C5852]">Price Range</span>
                <span className="font-mono tabular-nums text-[#0E0E10] font-medium">
                  {formatCurrency(filters.priceMin, settings.currencySymbol)} —{' '}
                  {formatCurrency(filters.priceMax, settings.currencySymbol)}
                </span>
              </div>
              <div className="relative h-6 flex items-center">
                <div className="w-full h-1 bg-[#E4DFD5] relative">
                  <div
                    className="absolute h-1 bg-[#C5A059]"
                    style={{
                      left: `${((filters.priceMin - 500) / (65000 - 500)) * 100}%`,
                      right: `${100 - ((filters.priceMax - 500) / (65000 - 500)) * 100}%`,
                    }}
                  />
                </div>
                <input
                  type="range"
                  min={500}
                  max={65000}
                  step={500}
                  aria-label="Minimum price"
                  value={filters.priceMin}
                  onChange={(e) => {
                    const val = Math.min(Number(e.target.value), filters.priceMax - 500);
                    onChangeFilters({ ...filters, priceMin: val });
                  }}
                  className="valen-range absolute inset-0 w-full"
                />
                <input
                  type="range"
                  min={500}
                  max={65000}
                  step={500}
                  aria-label="Maximum price"
                  value={filters.priceMax}
                  onChange={(e) => {
                    const val = Math.max(Number(e.target.value), filters.priceMin + 500);
                    onChangeFilters({ ...filters, priceMax: val });
                  }}
                  className="valen-range absolute inset-0 w-full"
                />
              </div>
            </div>
          </div>

          {/* 4Cs & Certification Lab Multi-Select Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
            <div>
              <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852] mb-2">Cut</p>
              <div className="flex flex-wrap gap-1.5">
                {cutList.map((cut) => {
                  const active = filters.cuts.includes(cut);
                  return (
                    <button
                      key={cut}
                      type="button"
                      onClick={() => toggleMulti('cuts', cut)}
                      aria-pressed={active}
                      className={`px-2.5 py-1.5 text-xs border transition-colors ${
                        active
                          ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                          : 'bg-[#F9F8F5] text-[#3A3733] border-[#E4DFD5] hover:border-[#C5A059]'
                      }`}
                    >
                      {cut}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852] mb-2">Color (D–K)</p>
              <div className="flex flex-wrap gap-1.5">
                {colorList.map((color) => {
                  const active = filters.colors.includes(color);
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => toggleMulti('colors', color)}
                      aria-pressed={active}
                      className={`w-8 py-1.5 text-xs border text-center transition-colors ${
                        active
                          ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                          : 'bg-[#F9F8F5] text-[#3A3733] border-[#E4DFD5] hover:border-[#C5A059]'
                      }`}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852] mb-2">Clarity</p>
              <div className="flex flex-wrap gap-1.5">
                {clarityList.map((cl) => {
                  const active = filters.clarities.includes(cl);
                  return (
                    <button
                      key={cl}
                      type="button"
                      onClick={() => toggleMulti('clarities', cl)}
                      aria-pressed={active}
                      className={`px-2.5 py-1.5 text-xs border transition-colors ${
                        active
                          ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                          : 'bg-[#F9F8F5] text-[#3A3733] border-[#E4DFD5] hover:border-[#C5A059]'
                      }`}
                    >
                      {cl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852] mb-2">
                Certification
              </p>
              <div className="flex flex-wrap gap-1.5">
                {labList.map((lab) => {
                  const active = filters.certLabs.includes(lab);
                  return (
                    <button
                      key={lab}
                      type="button"
                      onClick={() => toggleMulti('certLabs', lab)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 text-xs border transition-colors ${
                        active
                          ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                          : 'bg-[#F9F8F5] text-[#3A3733] border-[#E4DFD5] hover:border-[#C5A059]'
                      }`}
                    >
                      {lab}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Results Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center flex-wrap gap-3 text-sm text-[#5C5852]">
          <span className="tabular-nums font-medium text-[#0E0E10]">
            {results.length} {results.length === 1 ? 'Certified Piece' : 'Certified Pieces'}
          </span>
          {filters.search && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, search: '' })}
              className="inline-flex items-center gap-1.5 text-xs text-[#0E0E10] bg-[#EAE5DC] px-2.5 py-1"
            >
              Query: “{filters.search}” <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="Filter by SKU, cert #, or keyword..."
            aria-label="Filter catalog by keyword"
            className="bg-white border border-[#E4DFD5] px-3 py-2 text-xs text-[#141416] w-full sm:w-56 focus:outline-none focus:border-[#0E0E10]"
          />
          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <label className="sr-only" htmlFor="catalog-sort">
              Sort diamonds
            </label>
            <select
              id="catalog-sort"
              value={filters.sortBy}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  sortBy: e.target.value as DiamondFilterState['sortBy'],
                })
              }
              className="flex-1 sm:flex-none min-w-0 bg-white border border-[#E4DFD5] px-2.5 sm:px-3 py-2 text-xs text-[#141416] focus:outline-none focus:border-[#0E0E10]"
            >
              <option value="featured">Sort: Atelier Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="carat_desc">Carat: High to Low</option>
              <option value="newest">Newest Arrivals</option>
            </select>

            <div
              role="group"
              aria-label="Catalog view mode"
              className="inline-flex border border-[#E4DFD5] bg-white p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={`px-2.5 sm:px-3 py-1.5 text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'grid'
                    ? 'bg-[#0E0E10] text-[#F9F8F5] font-medium'
                    : 'text-[#5C5852] hover:text-[#0E0E10]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('ledger')}
                aria-pressed={viewMode === 'ledger'}
                className={`px-2.5 sm:px-3 py-1.5 text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'ledger'
                    ? 'bg-[#0E0E10] text-[#F9F8F5] font-medium'
                    : 'text-[#5C5852] hover:text-[#0E0E10]'
                }`}
              >
                <TableProperties className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Bourse Ledger</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results Display: Editorial Grid or Antwerp Bourse Ledger */}
      {results.length === 0 ? (
        <div className="bg-white border border-[#E4DFD5] py-16 px-6 text-center space-y-4">
          <p className="font-serif text-2xl text-[#0E0E10]">
            No diamonds match your exact specification
          </p>
          <p className="text-sm text-[#5C5852] max-w-md mx-auto">
            Try broadening your carat, color, or price range—or contact our Antwerp gemologists to
            source a bespoke stone to order.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-2.5 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.14em] uppercase"
          >
            Reset All Filters
          </button>
        </div>
      ) : viewMode === 'ledger' ? (
        <div
          data-testid="bourse-ledger-table"
          className="bg-white border border-[#E4DFD5] overflow-x-auto"
        >
          <p className="sm:hidden px-3.5 py-2 text-[11px] text-[#5C5852] bg-[#FAF8F4] border-b border-[#E4DFD5]">
            Swipe horizontally to view all grades &amp; price per carat →
          </p>
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-[#0E0E10] text-[#DFC797] text-[11px] tracking-[0.14em] uppercase">
                <th className="py-3.5 px-4 font-medium">Piece / SKU</th>
                <th className="py-3.5 px-3 font-medium">Origin</th>
                <th className="py-3.5 px-3 font-medium">Shape</th>
                <th className="py-3.5 px-3 font-medium text-right">Carat</th>
                <th className="py-3.5 px-3 font-medium">Cut</th>
                <th className="py-3.5 px-3 font-medium">Color</th>
                <th className="py-3.5 px-3 font-medium">Clarity</th>
                <th className="py-3.5 px-3 font-medium">Lab</th>
                <th className="py-3.5 px-3 font-medium text-right">Price / ct</th>
                <th className="py-3.5 px-4 font-medium text-right">Total Price</th>
                <th className="py-3.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE5DC] text-xs">
              {results.map((diamond) => {
                const effectivePrice = getEffectivePrice(diamond);
                const pricePerCarat = getPricePerCarat(diamond);
                const isWishlisted = wishlistIds.includes(diamond.id);
                const isCompared = compareIds.includes(diamond.id);

                return (
                  <tr
                    key={diamond.id}
                    className="hover:bg-[#FAF8F4] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectDiamond(diamond)}
                          aria-label={`Inspect ${diamond.title}`}
                          className="w-11 h-11 bg-[#F2EFE9] border border-[#E4DFD5] overflow-hidden shrink-0"
                        >
                          <LuxuryImage
                            src={diamond.images[0] ?? ''}
                            alt={diamond.title}
                            shape={diamond.shape}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectDiamond(diamond)}
                            className="font-serif text-sm text-[#0E0E10] hover:text-[#A6823F] text-left block truncate max-w-[230px]"
                          >
                            {diamond.title}
                          </button>
                          <span className="font-mono text-[11px] text-[#7D776E]">
                            {diamond.sku}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-[#3A3733]">
                      {diamond.type === 'natural' ? 'Natural' : 'Lab-Grown'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[#141416]">
                        <ShapeIcon shape={diamond.shape} className="w-4 h-4 text-[#A6823F]" />
                        {diamond.shape}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#0E0E10]">
                      {diamond.carat.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-[#3A3733]">{diamond.cut}</td>
                    <td className="py-3 px-3 font-medium text-[#0E0E10]">{diamond.color}</td>
                    <td className="py-3 px-3 font-medium text-[#0E0E10]">{diamond.clarity}</td>
                    <td className="py-3 px-3 font-mono text-[#5C5852]">{diamond.certLab}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C5852]">
                      {pricePerCarat > 0
                        ? `${formatCurrency(pricePerCarat, settings.currencySymbol)}/ct`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-medium tabular-nums text-[#0E0E10] text-sm">
                      {formatCurrency(effectivePrice, settings.currencySymbol)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onQuickView(diamond)}
                          aria-label={`Quick view ${diamond.title}`}
                          className="w-8 h-8 border border-[#E4DFD5] bg-white text-[#3A3733] hover:border-[#C5A059] hover:text-[#0E0E10] inline-flex items-center justify-center"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleCompare(diamond)}
                          aria-label={
                            isCompared
                              ? `Remove ${diamond.title} from compare`
                              : `Compare ${diamond.title}`
                          }
                          aria-pressed={isCompared}
                          className={`w-8 h-8 border inline-flex items-center justify-center ${
                            isCompared
                              ? 'border-[#C5A059] bg-[#C5A059] text-[#0E0E10]'
                              : 'border-[#E4DFD5] bg-white text-[#3A3733] hover:border-[#C5A059]'
                          }`}
                        >
                          <Scale className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(diamond.id)}
                          aria-label={
                            isWishlisted
                              ? `Remove ${diamond.title} from wishlist`
                              : `Save ${diamond.title} to wishlist`
                          }
                          aria-pressed={isWishlisted}
                          className={`w-8 h-8 border inline-flex items-center justify-center ${
                            isWishlisted
                              ? 'border-[#0E0E10] bg-[#0E0E10] text-[#DFC797]'
                              : 'border-[#E4DFD5] bg-white text-[#3A3733] hover:border-[#C5A059]'
                          }`}
                        >
                          <Heart className="w-3.5 h-3.5" fill={isWishlisted ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectDiamond(diamond)}
                          className="px-3 h-8 bg-[#0E0E10] text-[#F9F8F5] text-[11px] tracking-[0.1em] uppercase hover:bg-[#232328] whitespace-nowrap"
                        >
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {results.map((diamond) => (
            <DiamondCard
              key={diamond.id}
              diamond={diamond}
              currencySymbol={settings.currencySymbol}
              isWishlisted={wishlistIds.includes(diamond.id)}
              isCompared={compareIds.includes(diamond.id)}
              onSelect={onSelectDiamond}
              onQuickView={onQuickView}
              onToggleWishlist={onToggleWishlist}
              onToggleCompare={onToggleCompare}
            />
          ))}
        </div>
      )}
    </div>
  );
};
