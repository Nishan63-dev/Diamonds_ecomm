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
  onSelect,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
}) => {
  const effectivePrice = getEffectivePrice(diamond);
  const hasSale = diamond.salePrice !== null && diamond.salePrice < diamond.price;

  return (
    <article className="group bg-white border border-[#E4DFD5] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C5A059]/70 flex flex-col">
      <div className="relative aspect-square overflow-hidden bg-[#F2EFE9] luxury-shimmer">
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
        <span className="pointer-events-none absolute top-3 left-3 bg-[#0E0E10]/85 text-[#F9F8F5] px-2.5 py-1 text-[11px] tracking-[0.12em] uppercase font-medium">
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
                ? 'bg-[#0E0E10] text-[#C5A059] border-[#0E0E10]'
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
            className="w-full py-2.5 px-4 bg-[#0E0E10]/92 text-[#F9F8F5] text-xs tracking-[0.12em] uppercase font-medium flex items-center justify-center gap-2 hover:bg-[#1E1E22] transition-colors"
          >
            <Eye className="w-3.5 h-3.5 text-[#C5A059]" />
            Quick View
          </button>
        </div>
      </div>

      {/* Card Body — Identical Field Order & Unboxed Metadata */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#5C5852] tabular-nums">
            <span>{diamond.certLab}</span>
            <span aria-hidden="true">·</span>
            <span>{diamond.carat.toFixed(2)} ct</span>
            <span aria-hidden="true">·</span>
            <span>{diamond.color} Color</span>
            <span aria-hidden="true">·</span>
            <span>{diamond.clarity}</span>
          </div>

          <h3 className="font-serif text-lg leading-snug font-medium text-[#141416]">
            <button
              type="button"
              onClick={() => onSelect(diamond)}
              className="text-left hover:text-[#A6823F] transition-colors focus-visible:outline-2 focus-visible:outline-[#C5A059]"
            >
              {diamond.title}
            </button>
          </h3>

          <p className="text-xs text-[#5C5852]">
            {diamond.shape} · {diamond.cut} Cut · {diamond.origin || 'Antwerp Vault'}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E4DFD5] flex items-baseline justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-medium text-[#141416]">
              {formatCurrency(effectivePrice, currencySymbol)}
            </span>
            {hasSale && (
              <span className="text-xs text-[#7D776E] line-through">
                {formatCurrency(diamond.price, currencySymbol)}
              </span>
            )}
          </div>
          <span className="text-xs text-[#5C5852]">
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
