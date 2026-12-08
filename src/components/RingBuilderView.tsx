import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import type { AppRoute, DiamondItem, SiteSettings } from '../types';
import {
  BESPOKE_METALS,
  BESPOKE_RING_SETTINGS,
  DIAMOND_SHAPES,
  RING_SIZE_TABLE,
  formatCurrency,
  getBespokeSettingTotal,
  getEffectivePrice,
} from '../utils/diamondLogic';
import { OnHandVisualizer } from './OnHandVisualizer';
import { LuxuryImage, ShapeIcon } from './ShapeIcon';

interface RingBuilderViewProps {
  diamonds: DiamondItem[];
  initialDiamond: DiamondItem | null;
  settings: SiteSettings;
  onAddBespokeRingToCart: (payload: {
    diamond: DiamondItem;
    settingId: string;
    settingName: string;
    settingPrice: number;
    selectedMetalLabel: string;
  }) => void;
  onSelectDiamond: (d: DiamondItem) => void;
  onNavigate: (route: AppRoute) => void;
}

export const RingBuilderView: React.FC<RingBuilderViewProps> = ({
  diamonds,
  initialDiamond,
  settings,
  onAddBespokeRingToCart,
  onSelectDiamond,
  onNavigate,
}) => {
  const looseDiamonds = useMemo(
    () =>
      diamonds.filter(
        (d) => d.category === 'diamond' && d.status === 'available' && d.stockQty > 0
      ),
    [diamonds]
  );

  const [selectedDiamondId, setSelectedDiamondId] = useState<number | null>(
    initialDiamond?.category === 'diamond' ? initialDiamond.id : null
  );
  const [step, setStep] = useState<1 | 2>(
    initialDiamond?.category === 'diamond' ? 2 : 1
  );

  // Step 1 filters
  const [typeFilter, setTypeFilter] = useState<'all' | 'natural' | 'lab-grown'>('all');
  const [shapeFilter, setShapeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'carat_desc'>('featured');

  // Step 2 setting configuration
  const [selectedSettingId, setSelectedSettingId] = useState<string>(
    BESPOKE_RING_SETTINGS[0].id
  );
  const [selectedMetal, setSelectedMetal] = useState<string>(BESPOKE_METALS[3].name);
  const [usRingSize, setUsRingSize] = useState<number>(6);
  const [engraving, setEngraving] = useState<string>('');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const selectedDiamond = useMemo(
    () =>
      looseDiamonds.find((d) => d.id === selectedDiamondId) ??
      (initialDiamond?.category === 'diamond' ? initialDiamond : null),
    [looseDiamonds, selectedDiamondId, initialDiamond]
  );

  const activeSetting =
    BESPOKE_RING_SETTINGS.find((s) => s.id === selectedSettingId) ??
    BESPOKE_RING_SETTINGS[0];

  const settingTotal = getBespokeSettingTotal(activeSetting.id, selectedMetal);
  const diamondPrice = selectedDiamond ? getEffectivePrice(selectedDiamond) : 0;
  const combinedTotal = diamondPrice + settingTotal;

  const filteredStones = useMemo(() => {
    const list = looseDiamonds.filter((d) => {
      if (typeFilter !== 'all' && d.type !== typeFilter) return false;
      if (shapeFilter !== 'all' && d.shape !== shapeFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return getEffectivePrice(a) - getEffectivePrice(b);
      if (sortBy === 'carat_desc') return b.carat - a.carat;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.id - b.id;
    });
  }, [looseDiamonds, typeFilter, shapeFilter, sortBy]);

  const handleChooseStone = (d: DiamondItem) => {
    setSelectedDiamondId(d.id);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleCompleteBespokeRing = () => {
    if (!selectedDiamond) return;
    const cleanEngraving = engraving.trim().slice(0, 20);
    const metaParts = [selectedMetal, `US Size ${usRingSize}`];
    if (cleanEngraving) metaParts.push(`Engraving: "${cleanEngraving}"`);

    onAddBespokeRingToCart({
      diamond: selectedDiamond,
      settingId: activeSetting.id,
      settingName: activeSetting.name,
      settingPrice: settingTotal,
      selectedMetalLabel: metaParts.join(' · '),
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-7 border-b border-[#E4DFD5] mb-8">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#A6823F] mb-2">
            Antwerp Bespoke Atelier
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#0E0E10]">
            Design Your Bespoke Ring
          </h1>
          <p className="text-sm text-[#5C5852] mt-2 max-w-2xl">
            Pair any independently certified natural or lab-grown diamond from our vault with a
            hand-forged Maison Valen setting in 18K gold or Platinum 950.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="text-xs tracking-[0.14em] uppercase text-[#5C5852] hover:text-[#0E0E10] self-start md:self-auto"
        >
          Browse Loose Vault Instead
        </button>
      </div>

      {/* 2-Step Atelier Progress Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E4DFD5] bg-white mb-10">
        <button
          type="button"
          onClick={() => setStep(1)}
          aria-current={step === 1 ? 'step' : undefined}
          className={`p-5 text-left border-b md:border-b-0 md:border-r border-[#E4DFD5] transition-colors ${
            step === 1 ? 'bg-[#0E0E10] text-[#F9F8F5]' : 'hover:bg-[#F9F8F5]'
          }`}
        >
          <p
            className={`font-mono text-[11px] uppercase tracking-[0.14em] mb-1 ${
              step === 1 ? 'text-[#DFC797]' : 'text-[#A6823F]'
            }`}
          >
            01. Choose Certified Diamond
          </p>
          {selectedDiamond ? (
            <div className="flex items-center justify-between gap-2">
              <p className="font-serif text-lg truncate">
                {selectedDiamond.carat.toFixed(2)} ct {selectedDiamond.shape} · {selectedDiamond.color}/{selectedDiamond.clarity}
              </p>
              <span className="text-xs font-mono tabular-nums shrink-0">
                {formatCurrency(diamondPrice, settings.currencySymbol)}
              </span>
            </div>
          ) : (
            <p className="font-serif text-lg opacity-80">Select a natural or lab-grown stone</p>
          )}
        </button>

        <button
          type="button"
          disabled={!selectedDiamond}
          onClick={() => selectedDiamond && setStep(2)}
          aria-current={step === 2 ? 'step' : undefined}
          className={`p-5 text-left border-b md:border-b-0 md:border-r border-[#E4DFD5] transition-colors disabled:opacity-50 ${
            step === 2 ? 'bg-[#0E0E10] text-[#F9F8F5]' : 'hover:bg-[#F9F8F5]'
          }`}
        >
          <p
            className={`font-mono text-[11px] uppercase tracking-[0.14em] mb-1 ${
              step === 2 ? 'text-[#DFC797]' : 'text-[#A6823F]'
            }`}
          >
            02. Select Setting &amp; Size
          </p>
          <div className="flex items-center justify-between gap-2">
            <p className="font-serif text-lg truncate">
              {activeSetting.name} · {selectedMetal}
            </p>
            <span className="text-xs font-mono tabular-nums shrink-0">
              {formatCurrency(settingTotal, settings.currencySymbol)}
            </span>
          </div>
        </button>

        <div className="p-5 flex items-center justify-between bg-[#F9F6EF]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5C5852]">
              Complete Ring Estimate
            </p>
            <p className="font-serif text-2xl text-[#0E0E10] tabular-nums">
              {selectedDiamond
                ? formatCurrency(combinedTotal, settings.currencySymbol)
                : formatCurrency(settingTotal, settings.currencySymbol)}
            </p>
          </div>
          {selectedDiamond && step === 1 && (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2.5 bg-[#0E0E10] text-[#F9F8F5] text-xs uppercase tracking-[0.12em] inline-flex items-center gap-1.5"
            >
              <span>Configure</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C5A059]" />
            </button>
          )}
        </div>
      </div>

      {/* STEP 1: SELECT CERTIFIED DIAMOND */}
      {step === 1 && (
        <section className="space-y-6">
          <div className="bg-white border border-[#E4DFD5] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4">
              <div className="grid grid-cols-3 w-full sm:w-auto sm:flex items-center gap-1 p-1 bg-[#F2EFE9]">
                {(
                  [
                    { id: 'all', label: 'All Origins' },
                    { id: 'natural', label: 'Natural' },
                    { id: 'lab-grown', label: 'Lab-Grown' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`px-2.5 sm:px-3.5 py-2 sm:py-1.5 text-xs transition-colors whitespace-nowrap text-center ${
                      typeFilter === opt.id
                        ? 'bg-[#0E0E10] text-[#F9F8F5]'
                        : 'text-[#5C5852] hover:text-[#0E0E10]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 text-xs w-full sm:w-auto">
                <span className="text-[#5C5852] tabular-nums">
                  {filteredStones.length} certified stones
                </span>
                <select
                  aria-label="Sort diamonds for ring builder"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-1.5 text-xs text-[#141416]"
                >
                  <option value="featured">Curated Order</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="carat_desc">Carat: High to Low</option>
                </select>
              </div>
            </div>

            <div className="flex overflow-x-auto sm:flex-wrap items-center gap-2 pt-3 pb-1 sm:pb-0 border-t border-[#EFECE6]">
              <button
                type="button"
                onClick={() => setShapeFilter('all')}
                className={`px-3 py-1.5 text-xs border transition-colors whitespace-nowrap shrink-0 ${
                  shapeFilter === 'all'
                    ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                    : 'bg-white text-[#5C5852] border-[#E4DFD5] hover:border-[#C5A059]'
                }`}
              >
                All Shapes
              </button>
              {DIAMOND_SHAPES.map((shape) => (
                <button
                  key={shape}
                  type="button"
                  onClick={() => setShapeFilter(shape)}
                  className={`px-3 py-1.5 text-xs border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    shapeFilter === shape
                      ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                      : 'bg-white text-[#141416] border-[#E4DFD5] hover:border-[#C5A059]'
                  }`}
                >
                  <ShapeIcon shape={shape} className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>{shape}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredStones.map((stone) => {
              const isSelected = selectedDiamond?.id === stone.id;
              return (
                <article
                  key={stone.id}
                  className={`bg-white border flex flex-col transition-colors ${
                    isSelected ? 'border-[#C5A059] ring-1 ring-[#C5A059]' : 'border-[#E4DFD5]'
                  }`}
                >
                  <div className="aspect-[4/3] bg-[#F2EFE9] overflow-hidden relative">
                    <LuxuryImage
                      src={stone.images[0] ?? ''}
                      alt={stone.title}
                      shape={stone.shape}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#A6823F]">
                        {stone.type === 'natural' ? 'Natural' : 'Lab-Grown'} · {stone.certLab} · {stone.sku}
                      </p>
                      <h2 className="font-serif text-xl text-[#0E0E10] leading-snug">
                        {stone.title}
                      </h2>
                      <p className="text-xs text-[#5C5852] tabular-nums">
                        {stone.carat.toFixed(2)} ct · {stone.cut} · {stone.color} · {stone.clarity}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-3">
                      <span className="text-base font-medium text-[#0E0E10] tabular-nums">
                        {formatCurrency(getEffectivePrice(stone), settings.currencySymbol)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectDiamond(stone)}
                          className="px-2.5 py-2 text-xs text-[#5C5852] hover:text-[#0E0E10] underline underline-offset-4"
                        >
                          Dossier
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChooseStone(stone)}
                          className="px-4 py-2 bg-[#0E0E10] text-[#F9F8F5] text-xs uppercase tracking-[0.1em] hover:bg-[#232328] whitespace-nowrap"
                        >
                          {isSelected ? 'Selected' : 'Select Stone'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 2: SELECT SETTING, PRECIOUS METAL, SIZE & ENGRAVING */}
      {step === 2 && selectedDiamond && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Live Scaled Hand Preview + Selected Stone Card */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <div className="border border-[#E4DFD5] bg-white overflow-hidden">
              <OnHandVisualizer
                shape={selectedDiamond.shape}
                carat={selectedDiamond.carat}
                measurements={selectedDiamond.measurements}
                ringSize={usRingSize}
                onRingSizeChange={setUsRingSize}
                metalName={selectedMetal}
                onMetalChange={setSelectedMetal}
                settingId={activeSetting.id}
                compact
              />
            </div>

            <div className="bg-white border border-[#E4DFD5] p-5 flex items-center gap-4">
              <div className="w-16 h-16 bg-[#F2EFE9] border border-[#E4DFD5] shrink-0 overflow-hidden">
                <LuxuryImage
                  src={selectedDiamond.images[0] ?? ''}
                  alt={selectedDiamond.title}
                  shape={selectedDiamond.shape}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#A6823F]">
                  Selected Center Stone · {selectedDiamond.certLab}
                </p>
                <p className="font-serif text-lg text-[#0E0E10] truncate">
                  {selectedDiamond.title}
                </p>
                <p className="text-xs text-[#5C5852] tabular-nums">
                  {selectedDiamond.carat.toFixed(2)} ct · {selectedDiamond.color} · {selectedDiamond.clarity} ·{' '}
                  {formatCurrency(diamondPrice, settings.currencySymbol)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs text-[#5C5852] hover:text-[#0E0E10] underline underline-offset-4 shrink-0"
              >
                Change
              </button>
            </div>

            {engraving.trim() && (
              <div className="bg-[#0E0E10] text-[#F9F8F5] px-5 py-4 text-center space-y-1">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#DFC797]">
                  Complimentary Inner-Band Engraving Preview
                </p>
                <p className="font-serif italic text-xl tracking-[0.08em] text-[#F9F8F5]">
                  {engraving.trim()}
                </p>
              </div>
            )}
          </div>

          {/* Right Column: Setting Style, Precious Metal, Ring Size, Engraving & Summary */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-serif text-2xl text-[#0E0E10]">
                  01. Choose Architectural Mounting
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 text-xs text-[#5C5852] hover:text-[#0E0E10] self-start sm:self-auto"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Stones
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {BESPOKE_RING_SETTINGS.map((setting) => {
                  const isActive = setting.id === activeSetting.id;
                  return (
                    <button
                      key={setting.id}
                      type="button"
                      onClick={() => setSelectedSettingId(setting.id)}
                      aria-pressed={isActive}
                      className={`p-5 border text-left transition-colors flex flex-col justify-between gap-3 ${
                        isActive
                          ? 'border-[#C5A059] bg-[#F9F6EF]'
                          : 'border-[#E4DFD5] bg-white hover:border-[#C5A059]/70'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-serif text-xl text-[#0E0E10] leading-tight">
                            {setting.name}
                          </span>
                          <span className="text-sm font-medium text-[#0E0E10] tabular-nums shrink-0">
                            {formatCurrency(setting.basePrice, settings.currencySymbol)}
                          </span>
                        </div>
                        <p className="text-xs text-[#A6823F]">{setting.subtitle}</p>
                        <p className="text-xs text-[#5C5852] leading-relaxed pt-1">
                          {setting.description}
                        </p>
                      </div>
                      <p className="text-[11px] font-mono text-[#5C5852] pt-2 border-t border-[#EAE5DC]">
                        {setting.prongStyle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Metal Selection */}
            <div className="space-y-3 pt-4 border-t border-[#E4DFD5]">
              <h2 className="font-serif text-2xl text-[#0E0E10]">
                02. Precious Metal Alloy
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {BESPOKE_METALS.map((metal) => {
                  const active = selectedMetal === metal.name;
                  return (
                    <button
                      key={metal.name}
                      type="button"
                      onClick={() => setSelectedMetal(metal.name)}
                      aria-pressed={active}
                      className={`p-3.5 border text-left transition-colors space-y-2 ${
                        active
                          ? 'border-[#0E0E10] bg-[#0E0E10] text-[#F9F8F5]'
                          : 'border-[#E4DFD5] bg-white text-[#141416] hover:border-[#C5A059]'
                      }`}
                    >
                      <span
                        className="block w-6 h-6 rounded-full border border-black/15"
                        style={{ backgroundColor: metal.swatchHex }}
                      />
                      <div>
                        <p className="text-xs font-medium">{metal.name}</p>
                        <p
                          className={`text-[11px] tabular-nums ${
                            active ? 'text-[#DFC797]' : 'text-[#5C5852]'
                          }`}
                        >
                          {metal.surcharge > 0
                            ? `+${formatCurrency(metal.surcharge, settings.currencySymbol)}`
                            : 'Included'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ring Size & Engraving */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#E4DFD5]">
              <div>
                <label
                  htmlFor="builder-ring-size"
                  className="block text-xs uppercase tracking-[0.12em] text-[#5C5852] mb-2"
                >
                  03. Ring Size (Complimentary Resizing Included)
                </label>
                <select
                  id="builder-ring-size"
                  value={usRingSize}
                  onChange={(e) => setUsRingSize(Number(e.target.value))}
                  className="w-full bg-white border border-[#E4DFD5] px-3.5 py-2.5 text-sm text-[#0E0E10] focus:outline-none focus:border-[#0E0E10]"
                >
                  {RING_SIZE_TABLE.map((entry) => (
                    <option key={entry.us} value={entry.us}>
                      US {entry.us} · EU {entry.eu} ({entry.innerDiameterMm} mm)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="builder-engraving"
                  className="block text-xs uppercase tracking-[0.12em] text-[#5C5852] mb-2"
                >
                  04. Inner-Band Engraving (Optional, Free)
                </label>
                <input
                  id="builder-engraving"
                  type="text"
                  maxLength={20}
                  value={engraving}
                  onChange={(e) => setEngraving(e.target.value)}
                  placeholder="e.g. A & L · 2026"
                  className="w-full bg-white border border-[#E4DFD5] px-3.5 py-2.5 text-sm text-[#0E0E10] placeholder:text-[#8E8980] focus:outline-none focus:border-[#0E0E10]"
                />
              </div>
            </div>

            {/* Transparent Itemized Summary & CTA */}
            <div className="bg-white border border-[#C5A059] p-6 space-y-4">
              <div className="space-y-2 text-sm tabular-nums">
                <div className="flex justify-between text-[#5C5852]">
                  <span>
                    Center Stone ({selectedDiamond.carat.toFixed(2)} ct {selectedDiamond.shape} · {selectedDiamond.type})
                  </span>
                  <span className="text-[#0E0E10] font-medium">
                    {formatCurrency(diamondPrice, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5C5852]">
                  <span>
                    {activeSetting.name} in {selectedMetal}
                  </span>
                  <span className="text-[#0E0E10] font-medium">
                    {formatCurrency(settingTotal, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5C5852]">
                  <span>Master Hand-Setting, Polishing &amp; Engraving</span>
                  <span className="text-[#A6823F]">Complimentary</span>
                </div>
                <div className="flex justify-between text-lg font-medium text-[#0E0E10] pt-3 border-t border-[#E4DFD5]">
                  <span>Complete Bespoke Ring</span>
                  <span>{formatCurrency(combinedTotal, settings.currencySymbol)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCompleteBespokeRing}
                className="w-full py-4 px-6 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.16em] uppercase font-medium flex items-center justify-center gap-2.5 hover:bg-[#232328] transition-colors luxury-shimmer"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4 text-[#C5A059]" />
                    <span>Bespoke Ring Added to Bag</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-[#C5A059]" />
                    <span>
                      Add Bespoke Ring to Bag · {formatCurrency(combinedTotal, settings.currencySymbol)}
                    </span>
                  </>
                )}
              </button>

              <p className="text-xs text-[#5C5852] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#A6823F] shrink-0" />
                <span>
                  Crafted in 10–14 business days at our Antwerp bench · Ships with original{' '}
                  {selectedDiamond.certLab} certificate &amp; Brink’s full-value transit insurance.
                </span>
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
