import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Check,
  ChevronRight,
  ExternalLink,
  Gem,
  Hand,
  Heart,
  Info,
  Rotate3d,
  Scale,
  ShieldCheck,
  ShoppingBag,
  X,
  ZoomIn,
} from 'lucide-react';
import type { AppRoute, DiamondItem, SiteSettings } from '../types';
import {
  FOUR_CS_EXPLAINER,
  buildProductJsonLd,
  findEquivalentOppositeDiamond,
  formatCurrency,
  getEffectivePrice,
} from '../utils/diamondLogic';
import { api } from '../lib/api';
import { DiamondCard } from './DiamondCard';
import { OnHandVisualizer } from './OnHandVisualizer';
import { ProportionBlueprint } from './ProportionBlueprint';
import { LuxuryImage } from './ShapeIcon';

interface ProductDetailViewProps {
  diamond: DiamondItem;
  allDiamonds: DiamondItem[];
  settings: SiteSettings;
  isWishlisted: boolean;
  isCompared: boolean;
  wishlistIds: number[];
  compareIds: number[];
  onNavigate: (route: AppRoute) => void;
  onSelectDiamond: (d: DiamondItem) => void;
  onAddToCart: (diamond: DiamondItem, selectedMetal?: string) => void;
  onToggleWishlist: (diamondId: number) => void;
  onToggleCompare: (diamond: DiamondItem) => void;
  onComparePair: (a: DiamondItem, b: DiamondItem) => void;
  onStartRingBuilder: (diamond: DiamondItem) => void;
  onQuickView: (diamond: DiamondItem) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  diamond,
  allDiamonds,
  settings,
  isWishlisted,
  isCompared,
  wishlistIds,
  compareIds,
  onNavigate,
  onSelectDiamond,
  onAddToCart,
  onToggleWishlist,
  onToggleCompare,
  onComparePair,
  onStartRingBuilder,
  onQuickView,
}) => {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [galleryMode, setGalleryMode] = useState<'photo' | 'turntable' | 'on-hand'>('photo');
  const [turntableAngle, setTurntableAngle] = useState(0);
  const [selectedMetal, setSelectedMetal] = useState<string | undefined>(
    diamond.metalOptions[0]
  );
  const [activeTooltip, setActiveTooltip] = useState<keyof typeof FOUR_CS_EXPLAINER | null>(null);
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [consultModalOpen, setConsultModalOpen] = useState(false);
  const [consultForm, setConsultForm] = useState({
    name: '',
    email: '',
    phone: '',
    preferredDate: '',
    notes: '',
  });
  const [consultSubmitted, setConsultSubmitted] = useState(false);
  const [consultError, setConsultError] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [showMobileBar, setShowMobileBar] = useState(false);
  const primaryCtaRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setActiveImgIdx(0);
    setGalleryMode('photo');
    setZoomActive(false);
    setSelectedMetal(diamond.metalOptions[0]);
    setActiveTooltip(null);
  }, [diamond.id]);

  // Observe primary CTA to reveal compact Mobile Sticky Purchase Bar once scrolled past
  useEffect(() => {
    const el = primaryCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowMobileBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [diamond.id]);

  // Inject Schema.org Product JSON-LD dynamically
  useEffect(() => {
    const scriptId = 'maison-valen-product-jsonld';
    let el = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!el) {
      el = document.createElement('script');
      el.id = scriptId;
      el.type = 'application/ld+json';
      document.head.appendChild(el);
    }
    el.textContent = buildProductJsonLd(diamond, window.location.origin);
    return () => {
      el?.remove();
    };
  }, [diamond]);

  const effectivePrice = getEffectivePrice(diamond);
  const hasSale = diamond.salePrice !== null && diamond.salePrice < diamond.price;
  const inStock = diamond.status === 'available' && diamond.stockQty > 0;

  const equivalentMatch = useMemo(
    () => findEquivalentOppositeDiamond(diamond, allDiamonds),
    [diamond, allDiamonds]
  );

  const related = allDiamonds
    .filter((d) => d.id !== diamond.id && (d.shape === diamond.shape || d.type === diamond.type))
    .slice(0, 3);

  const handleAdd = () => {
    onAddToCart(diamond, selectedMetal);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomPos({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!zoomActive || e.touches.length === 0) return;
    const touch = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((touch.clientX - rect.left) / rect.width) * 100;
    const y = ((touch.clientY - rect.top) / rect.height) * 100;
    setZoomPos({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };

  const handleConsultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConsultError('');
    try {
      await api.createConsultation({
        diamondId: diamond.id,
        ...consultForm,
      });
      setConsultSubmitted(true);
    } catch (err) {
      setConsultError(err instanceof Error ? err.message : 'Unable to book consultation.');
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-14 pb-20 md:pb-14">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-2 text-xs text-[#5C5852] mb-8">
        <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#0E0E10]">
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5" />
        <button
          type="button"
          onClick={() => onNavigate(diamond.type === 'natural' ? 'natural' : 'lab-grown')}
          className="hover:text-[#0E0E10]"
        >
          {diamond.type === 'natural' ? 'Natural Diamonds' : 'Lab-Grown Diamonds'}
        </button>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#0E0E10] font-medium truncate max-w-xs sm:max-w-md">
          {diamond.title}
        </span>
      </nav>

      {/* Main Split: Sticky Gallery Left + Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div
            onMouseMove={handleMouseMove}
            onTouchMove={handleTouchMove}
            onMouseLeave={() => setZoomActive(false)}
            onClick={() => galleryMode === 'photo' && setZoomActive((z) => !z)}
            className={`relative aspect-square bg-[#F2EFE9] border border-[#E4DFD5] overflow-hidden ${
              galleryMode === 'photo' ? 'cursor-zoom-in' : ''
            }`}
          >
            {galleryMode === 'on-hand' ? (
              <OnHandVisualizer
                shape={diamond.shape}
                carat={diamond.carat}
                measurements={diamond.measurements}
              />
            ) : galleryMode === 'turntable' ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#0E0E10] text-[#F9F8F5] p-6 select-none">
                <div
                  className="w-4/5 h-4/5 relative overflow-hidden transition-transform duration-150"
                  style={{
                    transform: `perspective(900px) rotateY(${turntableAngle}deg) scale(${
                      1 + Math.abs(Math.sin((turntableAngle * Math.PI) / 180)) * 0.04
                    })`,
                  }}
                >
                  <LuxuryImage
                    src={diamond.images[activeImgIdx] ?? diamond.images[0] ?? ''}
                    alt={`${diamond.title} 360 degree view`}
                    shape={diamond.shape}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="w-full max-w-md mt-4 space-y-2">
                  <div className="flex justify-between text-[11px] text-[#DFC797] font-mono">
                    <span>360° LOUPE TURNTABLE</span>
                    <span>{turntableAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={turntableAngle}
                    aria-label="Rotate 360 degree diamond view"
                    onChange={(e) => setTurntableAngle(Number(e.target.value))}
                    className="w-full accent-[#C5A059]"
                  />
                </div>
              </div>
            ) : (
              <div className="relative w-full h-full">
                <LuxuryImage
                  src={diamond.images[activeImgIdx] ?? diamond.images[0] ?? ''}
                  alt={diamond.title}
                  shape={diamond.shape}
                  loading="eager"
                  className="w-full h-full object-cover"
                />

                {/* Gemologist 10× Circular Loupe Magnifier Lens */}
                {zoomActive && (
                  <div
                    data-testid="gemologist-loupe-lens"
                    aria-hidden="true"
                    className="pointer-events-none absolute w-36 h-36 sm:w-48 sm:h-48 rounded-full border-2 border-[#C5A059] shadow-[0_18px_48px_rgba(0,0,0,0.55)] overflow-hidden bg-[#0E0E10]"
                    style={{
                      left: `${Math.max(16, Math.min(84, zoomPos.x))}%`,
                      top: `${Math.max(16, Math.min(84, zoomPos.y))}%`,
                      transform: 'translate(-50%, -50%)',
                      backgroundImage: `url("${diamond.images[activeImgIdx] ?? diamond.images[0] ?? ''}")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundSize: '260%',
                      backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                    }}
                  >
                    {/* Subtle Gemological Optical Reticle */}
                    <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/25" />
                    <div className="absolute inset-x-0 top-1/2 h-px bg-[#C5A059]/30" />
                    <div className="absolute inset-y-0 left-1/2 w-px bg-[#C5A059]/30" />
                    <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#0E0E10]/85 text-[#DFC797] font-mono text-[10px] tracking-[0.14em] uppercase whitespace-nowrap">
                      10× Loupe
                    </span>
                  </div>
                )}
              </div>
            )}

            {galleryMode !== 'on-hand' && (
              <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 flex flex-wrap items-center justify-end gap-2">
                {galleryMode === 'photo' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomActive((z) => !z);
                    }}
                    aria-pressed={zoomActive}
                    className={`px-3 py-1.5 text-xs inline-flex items-center gap-1.5 transition-colors ${
                      zoomActive
                        ? 'bg-[#C5A059] text-[#0E0E10] font-medium'
                        : 'bg-[#0E0E10]/85 text-[#F9F8F5] hover:bg-[#0E0E10]'
                    }`}
                  >
                    <ZoomIn className={`w-3.5 h-3.5 ${zoomActive ? 'text-[#0E0E10]' : 'text-[#C5A059]'}`} />
                    {zoomActive ? 'Close 10× Loupe' : '10× Optical Loupe'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoomActive(false);
                    setGalleryMode('on-hand');
                  }}
                  className="hidden sm:inline-flex px-3 py-1.5 bg-[#0E0E10]/85 text-[#F9F8F5] text-xs items-center gap-1.5 hover:bg-[#0E0E10]"
                >
                  <Hand className="w-3.5 h-3.5 text-[#C5A059]" />
                  On-Hand Scale
                </button>
                {diamond.video360Url && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomActive(false);
                      setGalleryMode((m) => (m === 'turntable' ? 'photo' : 'turntable'));
                    }}
                    className="hidden sm:inline-flex px-3 py-1.5 bg-[#0E0E10]/85 text-[#F9F8F5] text-xs items-center gap-1.5 hover:bg-[#0E0E10]"
                  >
                    <Rotate3d className="w-3.5 h-3.5 text-[#C5A059]" />
                    {galleryMode === 'turntable' ? 'Macro Photo' : '360° View'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Gallery Mode Bar + Thumbnails */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
              {diamond.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => {
                    setGalleryMode('photo');
                    setActiveImgIdx(idx);
                  }}
                  aria-label={`View image ${idx + 1} of ${diamond.title}`}
                  className={`w-14 h-14 sm:w-16 sm:h-16 shrink-0 border overflow-hidden bg-[#F2EFE9] ${
                    activeImgIdx === idx && galleryMode === 'photo'
                      ? 'border-[#C5A059]'
                      : 'border-[#E4DFD5] opacity-75 hover:opacity-100'
                  }`}
                >
                  <LuxuryImage src={img} alt={`${diamond.title} angle ${idx + 1}`} shape={diamond.shape} />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EAE5DC] w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setGalleryMode('photo')}
                className={`flex-1 sm:flex-none px-3 py-2 sm:py-1.5 text-xs transition-colors whitespace-nowrap text-center ${
                  galleryMode === 'photo'
                    ? 'bg-white text-[#0E0E10] font-medium'
                    : 'text-[#5C5852] hover:text-[#0E0E10]'
                }`}
              >
                Macro
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomActive(false);
                  setGalleryMode('on-hand');
                }}
                className={`flex-1 sm:flex-none px-3 py-2 sm:py-1.5 text-xs inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  galleryMode === 'on-hand'
                    ? 'bg-[#0E0E10] text-[#F9F8F5] font-medium'
                    : 'text-[#5C5852] hover:text-[#0E0E10]'
                }`}
              >
                <Hand className="w-3.5 h-3.5 text-[#C5A059]" />
                On-Hand
              </button>
              {diamond.video360Url && (
                <button
                  type="button"
                  onClick={() => {
                    setZoomActive(false);
                    setGalleryMode('turntable');
                  }}
                  className={`flex-1 sm:flex-none px-3 py-2 sm:py-1.5 text-xs transition-colors whitespace-nowrap text-center ${
                    galleryMode === 'turntable'
                      ? 'bg-[#0E0E10] text-[#F9F8F5] font-medium'
                      : 'text-[#5C5852] hover:text-[#0E0E10]'
                  }`}
                >
                  360° Loupe
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3 pb-6 border-b border-[#E4DFD5]">
            <div className="flex items-center flex-wrap gap-2 text-xs text-[#A6823F] tracking-[0.12em] uppercase">
              <span>{diamond.type === 'natural' ? 'Natural Diamond' : 'Lab-Grown Diamond'}</span>
              <span aria-hidden="true">·</span>
              <span>{diamond.certLab} Certified</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#5C5852]">{diamond.sku}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#0E0E10] leading-tight">
              {diamond.title}
            </h1>

            <div className="flex items-baseline gap-3 pt-1 tabular-nums">
              <span className="text-2xl font-medium text-[#0E0E10]">
                {formatCurrency(effectivePrice, settings.currencySymbol)}
              </span>
              {hasSale && (
                <span className="text-base text-[#7D776E] line-through">
                  {formatCurrency(diamond.price, settings.currencySymbol)}
                </span>
              )}
              <span className="text-xs text-[#5C5852] ml-auto">
                {inStock
                  ? `Available in Vault (${diamond.stockQty})`
                  : diamond.status === 'reserved'
                    ? 'Reserved'
                    : 'Sold'}
              </span>
            </div>

            <p className="text-sm text-[#5C5852] leading-relaxed pt-1">{diamond.description}</p>
          </div>

          {/* 4Cs Quick Summary with Interactive Explainer Tooltips */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-2">
              {(
                [
                  { key: 'carat', label: 'Carat', val: `${diamond.carat.toFixed(2)} ct` },
                  { key: 'cut', label: 'Cut', val: diamond.cut },
                  { key: 'color', label: 'Color', val: diamond.color },
                  { key: 'clarity', label: 'Clarity', val: diamond.clarity },
                ] as const
              ).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-label={`Explain ${c.label} grade: ${c.val}`}
                  onClick={() =>
                    setActiveTooltip((prev) => (prev === c.key ? null : c.key))
                  }
                  aria-expanded={activeTooltip === c.key}
                  className={`p-3 border text-left transition-colors ${
                    activeTooltip === c.key
                      ? 'border-[#C5A059] bg-[#F9F6EF]'
                      : 'border-[#E4DFD5] bg-white hover:border-[#C5A059]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[#5C5852] mb-1">
                    <span>{c.label}</span>
                    <Info className="w-3 h-3 text-[#A6823F]" />
                  </div>
                  <p className="text-sm font-medium text-[#0E0E10] tabular-nums">{c.val}</p>
                </button>
              ))}
            </div>

            {activeTooltip && (
              <div
                role="region"
                aria-label="4Cs gemological explanation"
                className="bg-[#0E0E10] text-[#F9F8F5] p-4 text-xs leading-relaxed space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#DFC797] uppercase tracking-[0.12em]">
                    {FOUR_CS_EXPLAINER[activeTooltip].title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTooltip(null)}
                    aria-label="Close 4Cs explainer"
                    className="text-[#A9A297] hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[#D6D1C8]">{FOUR_CS_EXPLAINER[activeTooltip].summary}</p>
              </div>
            )}
          </div>

          {/* Precious Metal Selector for Fine Jewelry */}
          {diamond.metalOptions.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852]">
                Precious Metal: <span className="text-[#0E0E10] font-medium">{selectedMetal}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {diamond.metalOptions.map((metal) => (
                  <button
                    key={metal}
                    type="button"
                    onClick={() => setSelectedMetal(metal)}
                    aria-pressed={selectedMetal === metal}
                    className={`px-3.5 py-2 text-xs border transition-colors ${
                      selectedMetal === metal
                        ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                        : 'bg-white text-[#141416] border-[#E4DFD5] hover:border-[#C5A059]'
                    }`}
                  >
                    {metal}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Primary & Secondary Actions */}
          <div className="space-y-3 pt-2">
            <button
              ref={primaryCtaRef}
              type="button"
              disabled={!inStock}
              onClick={handleAdd}
              className="w-full py-4 px-6 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.16em] uppercase font-medium flex items-center justify-center gap-2.5 hover:bg-[#222227] disabled:opacity-50 transition-colors luxury-shimmer"
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4 text-[#C5A059]" />
                  <span>Added to Shopping Bag</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4 text-[#C5A059]" />
                  <span>{inStock ? 'Add to Shopping Bag' : 'Currently Unavailable'}</span>
                </>
              )}
            </button>

            {diamond.category === 'diamond' && inStock && (
              <button
                type="button"
                onClick={() => onStartRingBuilder(diamond)}
                className="w-full py-3.5 px-6 bg-[#F9F6EF] text-[#0E0E10] border border-[#C5A059] text-xs tracking-[0.14em] uppercase font-medium flex items-center justify-center gap-2 hover:bg-[#F1E8D5] transition-colors"
              >
                <Gem className="w-4 h-4 text-[#A6823F]" />
                <span>Set in a Bespoke Ring</span>
              </button>
            )}

            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => onToggleWishlist(diamond.id)}
                className={`py-3 px-2 sm:px-3 border text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  isWishlisted
                    ? 'border-[#0E0E10] bg-[#0E0E10] text-[#DFC797]'
                    : 'border-[#E4DFD5] bg-white text-[#141416] hover:border-[#C5A059]'
                }`}
              >
                <Heart className="w-3.5 h-3.5 shrink-0" fill={isWishlisted ? 'currentColor' : 'none'} />
                <span>{isWishlisted ? 'Saved' : 'Wishlist'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleCompare(diamond)}
                className={`py-3 px-2 sm:px-3 border text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  isCompared
                    ? 'border-[#C5A059] bg-[#F9F6EF] text-[#0E0E10] font-medium'
                    : 'border-[#E4DFD5] bg-white text-[#141416] hover:border-[#C5A059]'
                }`}
              >
                <Scale className="w-3.5 h-3.5 shrink-0" />
                <span>{isCompared ? 'Comparing' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setConsultSubmitted(false);
                  setConsultModalOpen(true);
                }}
                className="py-3 px-2 sm:px-3 border border-[#E4DFD5] bg-white text-[#141416] text-[11px] sm:text-xs flex items-center justify-center gap-1.5 hover:border-[#C5A059] transition-colors whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5 text-[#A6823F] shrink-0" />
                <span>Consult</span>
              </button>
            </div>
          </div>

          {/* Natural vs. Lab-Grown Equivalency Callout */}
          {equivalentMatch && (
            <div
              aria-label="Origin equivalency comparison"
              className="bg-[#FAF8F4] border border-[#E4DFD5] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] tracking-[0.14em] uppercase text-[#A6823F] inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    {diamond.type === 'natural'
                      ? 'Equivalent Lab-Grown Counterpart'
                      : 'Earth-Formed Natural Counterpart'}
                  </p>
                  <p className="font-serif text-lg text-[#0E0E10] mt-0.5 leading-snug">
                    {equivalentMatch.counterpart.carat.toFixed(2)} ct{' '}
                    {equivalentMatch.counterpart.shape} · {equivalentMatch.counterpart.color} ·{' '}
                    {equivalentMatch.counterpart.clarity} ({equivalentMatch.counterpart.certLab})
                  </p>
                </div>
                <span className="text-sm font-medium text-[#0E0E10] tabular-nums shrink-0">
                  {formatCurrency(
                    getEffectivePrice(equivalentMatch.counterpart),
                    settings.currencySymbol
                  )}
                </span>
              </div>

              <p className="text-xs text-[#5C5852] leading-relaxed tabular-nums">
                {equivalentMatch.priceDelta > 0
                  ? `Optically identical Type IIa crystal at ${formatCurrency(
                      equivalentMatch.priceDelta,
                      settings.currencySymbol
                    )} less (${equivalentMatch.savingsPct}% savings).`
                  : `Kimberley-Process earth-formed rarity priced ${formatCurrency(
                      Math.abs(equivalentMatch.priceDelta),
                      settings.currencySymbol
                    )} above this cultivated stone.`}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => onComparePair(diamond, equivalentMatch.counterpart)}
                  className="font-medium text-[#0E0E10] border-b border-[#C5A059] pb-0.5 hover:text-[#A6823F] transition-colors"
                >
                  Compare Side-by-Side
                </button>
                <button
                  type="button"
                  onClick={() => onSelectDiamond(equivalentMatch.counterpart)}
                  className="text-[#5C5852] hover:text-[#0E0E10] transition-colors"
                >
                  Inspect {equivalentMatch.counterpart.sku}
                </button>
              </div>
            </div>
          )}

          {/* Certification Dossier & Trust Signals */}
          <div className="bg-white border border-[#E4DFD5] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#0E0E10] font-medium">
                <ShieldCheck className="w-4 h-4 text-[#A6823F]" />
                <span>
                  {diamond.certLab} Report #{diamond.certNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCertModalOpen(true)}
                className="text-[#A6823F] hover:text-[#0E0E10] underline underline-offset-4"
              >
                View Certificate
              </button>
            </div>
            <p className="text-[#5C5852]">
              Complimentary Brink’s insured shipping · 30-day natural-light inspection return ·
              Lifetime diamond upgrade privilege.
            </p>
          </div>
        </div>
      </div>

      {/* Complete Gemological Specifications Table + Architectural Proportion Blueprint */}
      <section className="mt-16 pt-12 border-t border-[#E4DFD5]">
        <div className="mb-8">
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F] mb-2">
            Gemological Dossier
          </p>
          <h2 className="font-serif text-3xl text-[#0E0E10]">
            Optical &amp; Physical Specifications
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <ProportionBlueprint diamond={diamond} />
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#E4DFD5] bg-white">
            {[
              ['Stock ID / SKU', diamond.sku],
              ['Origin Category', diamond.type === 'natural' ? 'Natural (Earth-Formed)' : 'Lab-Grown (Type IIa)'],
              ['Shape', diamond.shape],
              ['Carat Weight', `${diamond.carat.toFixed(2)} ct`],
              ['Cut Grade', diamond.cut],
              ['Color Grade', diamond.color],
              ['Clarity Grade', diamond.clarity],
              ['Polish', diamond.polish],
              ['Symmetry', diamond.symmetry],
              ['Fluorescence', diamond.fluorescence],
              ['Measurements (L × W × H)', diamond.measurements || 'Verified on dossier'],
              ['Table % / Depth %', `${diamond.tablePct}% / ${diamond.depthPct}%`],
              ['Certification Lab', diamond.certLab],
              ['Certificate Number', diamond.certNumber],
              ['Provenance / Origin', diamond.origin || 'Antwerp Vault'],
              ['Availability', inStock ? 'In Vault — Ready to Dispatch' : diamond.status],
            ].map(([label, val]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-r border-[#E4DFD5] text-sm"
              >
                <span className="text-[#5C5852]">{label}</span>
                <span className="font-medium text-[#0E0E10] tabular-nums text-right">{val}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Related Certified Stones */}
      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#E4DFD5]">
          <h2 className="font-serif text-3xl text-[#0E0E10] mb-8">Comparable Vault Selections</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {related.map((item) => (
              <DiamondCard
                key={item.id}
                diamond={item}
                currencySymbol={settings.currencySymbol}
                isWishlisted={wishlistIds.includes(item.id)}
                isCompared={compareIds.includes(item.id)}
                onSelect={onSelectDiamond}
                onQuickView={onQuickView}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        </section>
      )}

      {/* Certificate Preview Modal */}
      {certModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0E0E10]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-modal-title"
        >
          <div className="bg-[#F9F8F5] border border-[#C5A059] max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-7 space-y-5 relative">
            <button
              type="button"
              onClick={() => setCertModalOpen(false)}
              aria-label="Close certificate preview"
              className="absolute top-4 right-4 text-[#5C5852] hover:text-[#0E0E10]"
            >
              <X className="w-5 h-5" />
            </button>
            <p className="text-xs tracking-[0.2em] uppercase text-[#A6823F]">
              {diamond.certLab} Independent Grading Dossier
            </p>
            <h3 id="cert-modal-title" className="font-serif text-2xl text-[#0E0E10]">
              Certificate #{diamond.certNumber}
            </h3>
            <div className="bg-white border border-[#E4DFD5] p-5 space-y-2 text-xs tabular-nums">
              <div className="flex justify-between py-1 border-b border-[#EFECE6]">
                <span className="text-[#5C5852]">Shape &amp; Cutting Style</span>
                <span className="font-medium">{diamond.shape} Brilliant</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#EFECE6]">
                <span className="text-[#5C5852]">Measurements</span>
                <span className="font-medium">{diamond.measurements}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#EFECE6]">
                <span className="text-[#5C5852]">Carat / Color / Clarity / Cut</span>
                <span className="font-medium">
                  {diamond.carat.toFixed(2)} ct · {diamond.color} · {diamond.clarity} · {diamond.cut}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#EFECE6]">
                <span className="text-[#5C5852]">Proportions</span>
                <span className="font-medium">
                  Table {diamond.tablePct}% · Depth {diamond.depthPct}%
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#5C5852]">Finish &amp; Fluorescence</span>
                <span className="font-medium">
                  {diamond.polish} / {diamond.symmetry} / {diamond.fluorescence}
                </span>
              </div>
            </div>
            {diamond.certUrl && (
              <a
                href={diamond.certUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.12em] uppercase"
              >
                <span>Verify on {diamond.certLab} Registry</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#C5A059]" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Book Private Consultation Modal */}
      {consultModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0E0E10]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="consult-modal-title"
        >
          <div className="bg-[#F9F8F5] border border-[#E4DFD5] max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-7 relative">
            <button
              type="button"
              onClick={() => setConsultModalOpen(false)}
              aria-label="Close consultation modal"
              className="absolute top-4 right-4 text-[#5C5852] hover:text-[#0E0E10]"
            >
              <X className="w-5 h-5" />
            </button>

            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F] mb-1">
              Antwerp &amp; Virtual Atelier
            </p>
            <h3 id="consult-modal-title" className="font-serif text-2xl text-[#0E0E10] mb-1">
              Book a Private Gemologist Viewing
            </h3>
            <p className="text-xs text-[#5C5852] mb-5">
              Regarding: {diamond.title} ({diamond.sku})
            </p>

            {consultSubmitted ? (
              <div className="bg-white border border-[#C5A059] p-6 text-center space-y-3">
                <Check className="w-7 h-7 text-[#A6823F] mx-auto" />
                <p className="font-serif text-xl text-[#0E0E10]">Appointment Requested</p>
                <p className="text-xs text-[#5C5852]">
                  Our senior gemologist will confirm your private viewing slot and prepare macro
                  imagery for {diamond.sku}.
                </p>
                <button
                  type="button"
                  onClick={() => setConsultModalOpen(false)}
                  className="mt-2 px-5 py-2 bg-[#0E0E10] text-[#F9F8F5] text-xs uppercase tracking-[0.12em]"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleConsultSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs text-[#5C5852] mb-1" htmlFor="c-name">
                    Full Name *
                  </label>
                  <input
                    id="c-name"
                    required
                    value={consultForm.name}
                    onChange={(e) => setConsultForm({ ...consultForm, name: e.target.value })}
                    className="w-full bg-white border border-[#E4DFD5] px-3 py-2 text-sm focus:outline-none focus:border-[#0E0E10]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#5C5852] mb-1" htmlFor="c-email">
                      Email Address *
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      required
                      value={consultForm.email}
                      onChange={(e) => setConsultForm({ ...consultForm, email: e.target.value })}
                      className="w-full bg-white border border-[#E4DFD5] px-3 py-2 text-sm focus:outline-none focus:border-[#0E0E10]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5C5852] mb-1" htmlFor="c-phone">
                      Phone / WhatsApp
                    </label>
                    <input
                      id="c-phone"
                      value={consultForm.phone}
                      onChange={(e) => setConsultForm({ ...consultForm, phone: e.target.value })}
                      className="w-full bg-white border border-[#E4DFD5] px-3 py-2 text-sm focus:outline-none focus:border-[#0E0E10]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#5C5852] mb-1" htmlFor="c-date">
                    Preferred Date
                  </label>
                  <input
                    id="c-date"
                    type="date"
                    value={consultForm.preferredDate}
                    onChange={(e) =>
                      setConsultForm({ ...consultForm, preferredDate: e.target.value })
                    }
                    className="w-full bg-white border border-[#E4DFD5] px-3 py-2 text-sm focus:outline-none focus:border-[#0E0E10]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5C5852] mb-1" htmlFor="c-notes">
                    Notes or Bespoke Setting Preferences
                  </label>
                  <textarea
                    id="c-notes"
                    rows={3}
                    value={consultForm.notes}
                    onChange={(e) => setConsultForm({ ...consultForm, notes: e.target.value })}
                    className="w-full bg-white border border-[#E4DFD5] px-3 py-2 text-sm focus:outline-none focus:border-[#0E0E10]"
                  />
                </div>
                {consultError && <p className="text-xs text-red-700">{consultError}</p>}
                <button
                  type="submit"
                  className="w-full py-3 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.14em] uppercase font-medium hover:bg-[#232328]"
                >
                  Confirm Consultation Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Compact Mobile Sticky Purchase Bar (54px tall -> honors <= 15% mobile sticky cap with 64px scrolled header) */}
      {showMobileBar && (
        <div
          data-testid="mobile-sticky-purchase-bar"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[54px] bg-[#F9F8F5]/95 backdrop-blur-md border-t border-[#E4DFD5] px-3 flex items-center justify-between gap-2 shadow-lg"
        >
          <div className="min-w-0 leading-tight">
            <p className="text-sm font-medium text-[#0E0E10] tabular-nums">
              {formatCurrency(effectivePrice, settings.currencySymbol)}
            </p>
            <p className="text-[11px] text-[#5C5852] truncate tabular-nums">
              {diamond.carat.toFixed(2)} ct {diamond.shape} · {diamond.color} · {diamond.clarity}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleWishlist(diamond.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`w-10 h-10 border flex items-center justify-center ${
                isWishlisted
                  ? 'border-[#0E0E10] bg-[#0E0E10] text-[#DFC797]'
                  : 'border-[#E4DFD5] bg-white text-[#141416]'
              }`}
            >
              <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              disabled={!inStock}
              onClick={handleAdd}
              className="h-10 px-4 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.12em] uppercase font-medium whitespace-nowrap disabled:opacity-50"
            >
              {addedFeedback ? 'Added' : 'Add to Bag'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
