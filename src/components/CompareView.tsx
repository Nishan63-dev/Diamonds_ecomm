import React, { useState } from 'react';
import { Check, Link2, Plus, Printer, ShoppingBag, Trash2 } from 'lucide-react';
import type { AppRoute, DiamondItem, SiteSettings } from '../types';
import {
  buildShareableCompareUrl,
  formatCurrency,
  getEffectivePrice,
} from '../utils/diamondLogic';
import { LuxuryImage } from './ShapeIcon';

interface CompareViewProps {
  compareItems: DiamondItem[];
  allDiamonds: DiamondItem[];
  settings: SiteSettings;
  onRemove: (diamond: DiamondItem) => void;
  onAddCompare: (diamond: DiamondItem) => void;
  onAddToCart: (diamond: DiamondItem) => void;
  onSelectDiamond: (diamond: DiamondItem) => void;
  onNavigate: (route: AppRoute) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  compareItems,
  allDiamonds,
  settings,
  onRemove,
  onAddCompare,
  onAddToCart,
  onSelectDiamond,
  onNavigate,
}) => {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const suggestions = allDiamonds
    .filter((d) => !compareItems.some((c) => c.id === d.id))
    .slice(0, 4);

  const minPrice =
    compareItems.length >= 2
      ? Math.min(...compareItems.map((d) => getEffectivePrice(d)))
      : null;
  const maxCarat =
    compareItems.length >= 2
      ? Math.max(...compareItems.map((d) => d.carat))
      : null;

  const handleShareShortlist = async () => {
    const url = buildShareableCompareUrl(
      `${window.location.origin}${window.location.pathname}`,
      compareItems.map((d) => d.sku)
    );
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback: still display URL inline so user can copy directly
    }
    try {
      window.history.replaceState(null, '', url);
    } catch {
      // Ignore history restrictions in sandboxed iframes
    }
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 4000);
  };

  const specRows: { label: string; render: (d: DiamondItem) => string }[] = [
    { label: 'Origin Type', render: (d) => (d.type === 'natural' ? 'Natural' : 'Lab-Grown') },
    { label: 'Shape', render: (d) => d.shape },
    { label: 'Carat Weight', render: (d) => `${d.carat.toFixed(2)} ct` },
    { label: 'Cut Grade', render: (d) => d.cut },
    { label: 'Color Grade', render: (d) => d.color },
    { label: 'Clarity Grade', render: (d) => d.clarity },
    { label: 'Certification', render: (d) => `${d.certLab} ${d.certNumber}` },
    { label: 'Polish / Symmetry', render: (d) => `${d.polish} / ${d.symmetry}` },
    { label: 'Fluorescence', render: (d) => d.fluorescence },
    { label: 'Measurements', render: (d) => d.measurements || '—' },
    { label: 'Table / Depth', render: (d) => `${d.tablePct}% / ${d.depthPct}%` },
    { label: 'Origin', render: (d) => d.origin || 'Antwerp Vault' },
  ];

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 sm:pb-8 border-b border-[#E4DFD5] mb-6 sm:mb-8">
        <div>
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F] mb-2">
            Side-by-Side Optical Analysis
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#0E0E10]">
            Compare Certified Diamonds ({compareItems.length}/4)
          </h1>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
          {compareItems.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleShareShortlist}
                className="justify-center px-4 py-2.5 border border-[#E4DFD5] bg-white text-xs tracking-[0.1em] uppercase text-[#0E0E10] inline-flex items-center gap-2 hover:border-[#C5A059] transition-colors whitespace-nowrap"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#A6823F]" />
                    <span>Shortlist Link Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5 text-[#A6823F]" />
                    <span>Share Shortlist Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="justify-center px-4 py-2.5 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2 hover:bg-[#232328] transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Print / Save PDF Dossier</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="text-xs tracking-[0.14em] uppercase border-b border-[#0E0E10] pb-1 self-start sm:self-auto sm:ml-1 whitespace-nowrap"
          >
            Browse Inventory
          </button>
        </div>
      </div>

      {copiedUrl && (
        <div
          role="status"
          className="mb-6 bg-[#F9F6EF] border border-[#C5A059] px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <span className="text-[#0E0E10]">
            Shareable shortlist ready — anyone with this link opens these exact {compareItems.length} stones:
          </span>
          <code className="font-mono text-[11px] text-[#5C5852] truncate max-w-md">
            {copiedUrl}
          </code>
        </div>
      )}

      {compareItems.length === 0 ? (
        <div className="bg-white border border-[#E4DFD5] p-12 text-center space-y-4">
          <p className="font-serif text-2xl text-[#0E0E10]">No diamonds selected for comparison</p>
          <p className="text-sm text-[#5C5852] max-w-md mx-auto">
            Select up to four natural or lab-grown diamonds from the catalog to evaluate proportions,
            certification, and pricing side by side.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="px-6 py-3 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.14em] uppercase"
          >
            Explore Certified Stones
          </button>
        </div>
      ) : (
        <div id="printable-comparison" className="bg-white border border-[#E4DFD5]">
          {/* Print-only luxury dossier masthead */}
          <div className="hidden print:flex items-end justify-between px-6 py-5 border-b border-[#C5A059]">
            <div>
              <p className="font-serif text-2xl tracking-[0.18em] uppercase text-[#0E0E10]">
                {settings.storeName}
              </p>
              <p className="text-xs text-[#5C5852]">{settings.tagline}</p>
            </div>
            <div className="text-right text-xs text-[#5C5852]">
              <p className="font-medium text-[#0E0E10]">Private Comparison Dossier</p>
              <p>{new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}</p>
            </div>
          </div>

          <p className="sm:hidden px-3.5 py-2 text-[11px] text-[#5C5852] bg-[#FAF9F6] border-b border-[#E4DFD5] print:hidden">
            Swipe horizontally to compare stones side by side →
          </p>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] sm:min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4DFD5]">
                  <th className="w-28 sm:w-48 p-3 sm:p-5 text-[10px] sm:text-xs tracking-[0.12em] sm:tracking-[0.14em] uppercase text-[#5C5852] align-top sticky left-0 z-10 bg-white border-r border-[#E4DFD5]">
                    Spec
                  </th>
                  {compareItems.map((d) => {
                    const price = getEffectivePrice(d);
                    const isBestValue = minPrice !== null && price === minPrice;
                    const isLargestCarat = maxCarat !== null && d.carat === maxCarat;
                    return (
                      <th
                        key={d.id}
                        className="min-w-[215px] sm:min-w-[240px] p-3.5 sm:p-5 border-l border-[#E4DFD5] align-top"
                      >
                        <div className="space-y-2.5 sm:space-y-3">
                          <div className="relative aspect-square bg-[#F2EFE9] overflow-hidden">
                            <LuxuryImage
                              src={d.images[0] ?? ''}
                              alt={d.title}
                              shape={d.shape}
                            />
                            <button
                              type="button"
                              onClick={() => onRemove(d)}
                              aria-label={`Remove ${d.title} from comparison`}
                              className="print:hidden absolute top-2 right-2 w-8 h-8 bg-white/90 text-[#141416] flex items-center justify-center border border-[#E4DFD5] hover:text-red-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {(isBestValue || isLargestCarat) && (
                            <p className="text-[10px] sm:text-[11px] tracking-[0.1em] sm:tracking-[0.12em] uppercase text-[#A6823F]">
                              {[
                                isBestValue ? 'Lowest Price' : null,
                                isLargestCarat ? 'Largest Carat' : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectDiamond(d)}
                            className="font-serif text-base sm:text-lg font-medium text-[#0E0E10] hover:text-[#A6823F] text-left block leading-snug"
                          >
                            {d.title}
                          </button>
                          <p className="text-sm sm:text-base font-medium tabular-nums text-[#0E0E10]">
                            {formatCurrency(price, settings.currencySymbol)}
                          </p>
                          <button
                            type="button"
                            onClick={() => onAddToCart(d)}
                            className="print:hidden w-full py-2.5 px-3 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.12em] uppercase inline-flex items-center justify-center gap-1.5 hover:bg-[#242429]"
                          >
                            <ShoppingBag className="w-3.5 h-3.5 text-[#C5A059]" />
                            Add to Bag
                          </button>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="text-xs sm:text-sm tabular-nums">
                {specRows.map((row) => (
                  <tr key={row.label} className="border-b border-[#EAE5DC]">
                    <td className="px-3 sm:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs uppercase tracking-[0.08em] sm:tracking-[0.1em] text-[#5C5852] bg-[#FAF9F6] sticky left-0 z-10 border-r border-[#E4DFD5]">
                      {row.label}
                    </td>
                    {compareItems.map((d) => (
                      <td key={d.id} className="px-3.5 sm:px-5 py-3 sm:py-3.5 border-l border-[#E4DFD5] text-[#141416]">
                        {row.render(d)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="hidden print:flex items-center justify-between px-6 py-4 border-t border-[#E4DFD5] text-[11px] text-[#5C5852]">
            <span>{settings.address}</span>
            <span>
              {settings.contactEmail} · {settings.contactPhone}
            </span>
          </div>
        </div>
      )}

      {/* Quick Add Suggestions when < 4 */}
      {compareItems.length < 4 && suggestions.length > 0 && (
        <div className="mt-10 print:hidden">
          <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852] mb-4">
            Quickly Add Another Stone to Compare
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {suggestions.map((d) => (
              <div
                key={d.id}
                className="bg-white border border-[#E4DFD5] p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#A6823F] uppercase">
                    {d.type} · {d.carat.toFixed(2)} ct {d.shape}
                  </p>
                  <p className="text-sm font-medium text-[#0E0E10] truncate">{d.title}</p>
                  <p className="text-xs text-[#5C5852] tabular-nums">
                    {formatCurrency(getEffectivePrice(d), settings.currencySymbol)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onAddCompare(d)}
                  aria-label={`Add ${d.title} to comparison`}
                  className="w-9 h-9 shrink-0 border border-[#E4DFD5] flex items-center justify-center hover:border-[#C5A059] hover:bg-[#F9F6EF]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
