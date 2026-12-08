import React from 'react';
import { Eye, Heart, Scale } from 'lucide-react';
import type { DiamondItem } from '../types';
import { formatCurrency, getEffectivePrice } from '../utils/diamondLogic';
import { LuxuryImage } from './ShapeIcon';

interface DiamondCardProps {
  diamond: DiamondItem;
  currencySymbol: string;
  isWishlisted: boolean;
  isCompared: boolean;
  variant?: 'light' | 'dark';
  onSelect: (diamond: DiamondItem) => void;
  onQuickView: (diamond: DiamondItem) => void;
  onToggleWishlist: (diamondId: number) => void;
  onToggleCompare: (diamond: DiamondItem) => void;
}

export const DiamondCard: React.FC<DiamondCardProps> = ({
  diamond,
  currencySymbol,
  isWishlisted,
  isCompared,
  variant = 'light',
  onSelect,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
}) => {
  const effectivePrice = getEffectivePrice(diamond);
  const hasSale = diamond.salePrice !== null && diamond.salePrice < diamond.price;
  const isDark = variant === 'dark';

  return (
    <article
      className={`group border transition-all duration-300 hover:-translate-y-0.5 flex flex-col ${
        isDark
          ? 'bg-[#16161B] border-[#2A2A32] hover:border-[#C5A059]/80'
          : 'bg-white border-[#E4DFD5] hover:border-[#C5A059]/70'
      }`}
    >
      <div
        className={`relative aspect-square overflow-hidden luxury-shimmer ${
          isDark ? 'bg-[#1D1D23]' : 'bg-[#F2EFE9]'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelect(diamond)}
          aria-label={`View details for ${diamond.title}`}
          className="block w-full h-full focus-visible:outline-2 focus-visible:outline-[#C5A059]"
        >
          <LuxuryImage
            src={diamond.images[0] ?? ''}
            alt={diamond.title}
            shape={diamond.shape}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </button>

        {/* Subtle Top-Left Provenance Line (Clean, single unboxed architectural label) */}
        <span
          className={`pointer-events-none absolute top-3 left-3 px-2.5 py-1 text-[11px] tracking-[0.12em] uppercase font-medium ${
            isDark
              ? 'bg-[#0E0E10]/90 text-[#DFC797] border border-[#C5A059]/30'
              : 'bg-[#0E0E10]/85 text-[#F9F8F5]'
          }`}
        >
          {diamond.type === 'natural' ? 'Natural' : 'Lab-Grown'}
        </span>

        {/* Top-Right Functional Utility Icons */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => onToggleWishlist(diamond.id)}
            aria-label={
              isWishlisted ? `Remove ${diamond.title} from wishlist` : `Save ${diamond.title} to wishlist`
            }
            aria-pressed={isWishlisted}
            className={`w-9 h-9 flex items-center justify-center transition-colors border ${
              isWishlisted
                ? 'bg-[#C5A059] text-[#0E0E10] border-[#C5A059]'
                : isDark
                  ? 'bg-[#141418]/90 text-[#F9F8F5] border-[#34343E] hover:border-[#C5A059]'
                  : 'bg-white/90 text-[#141416] border-[#E4DFD5] hover:border-[#C5A059]'
            }`}
          >
            <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => onToggleCompare(diamond)}
            aria-label={
              isCompared ? `Remove ${diamond.title} from compare` : `Compare ${diamond.title}`
            }
            aria-pressed={isCompared}
            className={`w-9 h-9 flex items-center justify-center transition-colors border ${
              isCompared
                ? 'bg-[#C5A059] text-[#0E0E10] border-[#C5A059]'
                : isDark
                  ? 'bg-[#141418]/90 text-[#F9F8F5] border-[#34343E] hover:border-[#C5A059]'
                  : 'bg-white/90 text-[#141416] border-[#E4DFD5] hover:border-[#C5A059]'
            }`}
          >
            <Scale className="w-4 h-4" />
          </button>
        </div>

        {/* Hover Quick-View Action */}
        <div className="absolute inset-x-3 bottom-3 opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 focus-within:opacity-100 focus-within:translate-y-0 transition-all duration-200">
          <button
            type="button"
            onClick={() => onQuickView(diamond)}
            className="w-full py-2.5 px-4 bg-[#0E0E10]/92 text-[#F9F8F5] text-xs tracking-[0.12em] uppercase font-medium flex items-center justify-center gap-2 hover:bg-[#1E1E22] transition-colors border border-[#C5A059]/30"
          >
            <Eye className="w-3.5 h-3.5 text-[#C5A059]" />
            Quick View
          </button>
        </div>
      </div>

      {/* Card Body — Identical Field Order & Unboxed Metadata */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div
            className={`flex items-center flex-wrap gap-1.5 text-xs tabular-nums ${
              isDark ? 'text-[#B8B2A7]' : 'text-[#5C5852]'
            }`}
          >
            <span>{diamond.certLab}</span>
            <span aria-hidden="true">·</span>
            <span>{diamond.carat.toFixed(2)} ct</span>
            <span aria-hidden="true">·</span>
            <span>{diamond.color} Color</span>
            <span aria-hidden="true">·</span>
            <span>{diamond.clarity}</span>
          </div>

          <h3
            className={`font-serif text-lg leading-snug font-medium ${
              isDark ? 'text-[#F9F8F5]' : 'text-[#141416]'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(diamond)}
              className={`text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#C5A059] ${
                isDark ? 'hover:text-[#DFC797]' : 'hover:text-[#A6823F]'
              }`}
            >
              {diamond.title}
            </button>
          </h3>

          <p className={`text-xs ${isDark ? 'text-[#9E988E]' : 'text-[#5C5852]'}`}>
            {diamond.shape} · {diamond.cut} Cut · {diamond.origin || 'Antwerp Vault'}
          </p>
        </div>

        <div
          className={`pt-3 border-t flex items-baseline justify-between gap-3 ${
            isDark ? 'border-[#2A2A32]' : 'border-[#E4DFD5]'
          }`}
        >
          <div className="flex items-baseline gap-2 tabular-nums">
            <span
              className={`text-base font-medium ${
                isDark ? 'text-[#F9F8F5]' : 'text-[#141416]'
              }`}
            >
              {formatCurrency(effectivePrice, currencySymbol)}
            </span>
            {hasSale && (
              <span
                className={`text-xs line-through ${
                  isDark ? 'text-[#8E8980]' : 'text-[#7D776E]'
                }`}
              >
                {formatCurrency(diamond.price, currencySymbol)}
              </span>
            )}
          </div>
          <span
            className={`text-xs ${
              isDark
                ? diamond.status === 'available' && diamond.stockQty > 0
                  ? 'text-[#DFC797]'
                  : 'text-[#8E8980]'
                : 'text-[#5C5852]'
            }`}
          >
            {diamond.status === 'available' && diamond.stockQty > 0
              ? 'In Vault'
              : diamond.status === 'reserved'
                ? 'Reserved'
                : 'Sold'}
          </span>
        </div>
      </div>
    </article>
  );
};
