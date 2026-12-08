import React, { useState } from 'react';
import { Minus, Plus, ShieldCheck, Tag, Trash2, X } from 'lucide-react';
import type { CartItem, Coupon, SiteSettings } from '../types';
import {
  calculateCartTotals,
  formatCurrency,
  getCartItemUnitPrice,
} from '../utils/diamondLogic';
import { api } from '../lib/api';
import { LuxuryImage } from './ShapeIcon';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  coupon: Coupon | null;
  settings: SiteSettings;
  onClose: () => void;
  onUpdateQty: (diamondId: number, selectedMetal: string | undefined, qty: number) => void;
  onRemove: (diamondId: number, selectedMetal: string | undefined) => void;
  onApplyCoupon: (coupon: Coupon | null) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  coupon,
  settings,
  onClose,
  onUpdateQty,
  onRemove,
  onApplyCoupon,
  onCheckout,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [validating, setValidating] = useState(false);

  if (!open) return null;

  const totals = calculateCartTotals(
    items,
    coupon,
    settings.taxRate,
    settings.freeShippingThreshold,
    settings.shippingFlatRate
  );

  const handleApplyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    setValidating(true);
    try {
      const valid = await api.validateCoupon(codeInput, totals.subtotal);
      onApplyCoupon(valid);
      setCodeInput('');
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon code.');
    } finally {
      setValidating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0E0E10]/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div className="bg-[#F9F8F5] w-full max-w-md h-full flex flex-col border-l border-[#E4DFD5] shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-[#E4DFD5] flex items-center justify-between bg-white">
          <div>
            <h2 className="font-serif text-2xl text-[#0E0E10]">Shopping Bag</h2>
            <p className="text-xs text-[#5C5852] tabular-nums">
              {items.reduce((s, i) => s + i.quantity, 0)} selected piece(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-2 text-[#5C5852] hover:text-[#0E0E10]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Insured Shipping Notice */}
        {items.length > 0 && (
          <div className="px-4 sm:px-6 py-2.5 bg-[#0E0E10] text-[#DFC797] text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            {totals.shippingCost === 0 ? (
              <span>Qualifies for complimentary Brink’s insured worldwide delivery.</span>
            ) : (
              <span>
                Add {formatCurrency(totals.freeShippingRemaining, settings.currencySymbol)} more for
                complimentary insured delivery.
              </span>
            )}
          </div>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-serif text-2xl text-[#0E0E10]">Your bag is empty</p>
              <p className="text-xs text-[#5C5852]">
                Explore our GIA, IGI, and HRD certified natural and lab-grown diamonds.
              </p>
            </div>
          ) : (
            items.map((entry) => {
              const unit = getCartItemUnitPrice(entry);
              return (
                <div
                  key={`${entry.diamond.id}-${entry.bespokeSettingId ?? 'loose'}-${entry.selectedMetal ?? 'default'}`}
                  className="flex gap-4 pb-5 border-b border-[#E4DFD5]"
                >
                  <div className="w-20 h-20 bg-[#F2EFE9] border border-[#E4DFD5] shrink-0 overflow-hidden">
                    <LuxuryImage
                      src={entry.diamond.images[0] ?? ''}
                      alt={entry.diamond.title}
                      shape={entry.diamond.shape}
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[11px] uppercase tracking-[0.1em] text-[#A6823F]">
                      {entry.diamond.type} · {entry.diamond.certLab}
                    </p>
                    <p className="font-serif text-base text-[#0E0E10] leading-snug">
                      {entry.diamond.title}
                    </p>
                    {entry.bespokeSettingName && (
                      <p className="text-xs text-[#A6823F] font-medium">
                        Setting: {entry.bespokeSettingName}
                      </p>
                    )}
                    {entry.selectedMetal && (
                      <p className="text-xs text-[#5C5852]">{entry.selectedMetal}</p>
                    )}
                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center border border-[#E4DFD5] bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(entry.diamond.id, entry.selectedMetal, entry.quantity - 1)
                          }
                          aria-label={`Decrease quantity for ${entry.diamond.title}`}
                          className="w-7 h-7 flex items-center justify-center text-[#141416] hover:bg-[#F2EFE9]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs tabular-nums">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(
                              entry.diamond.id,
                              entry.selectedMetal,
                              Math.min(entry.diamond.stockQty, entry.quantity + 1)
                            )
                          }
                          aria-label={`Increase quantity for ${entry.diamond.title}`}
                          className="w-7 h-7 flex items-center justify-center text-[#141416] hover:bg-[#F2EFE9]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-medium tabular-nums">
                        {formatCurrency(unit * entry.quantity, settings.currencySymbol)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemove(entry.diamond.id, entry.selectedMetal)}
                        aria-label={`Remove ${entry.diamond.title} from bag`}
                        className="text-[#7D776E] hover:text-red-700 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Totals & Coupon */}
        {items.length > 0 && (
          <div className="px-4 sm:px-6 py-4 sm:py-5 bg-white border-t border-[#E4DFD5] space-y-4">
            {/* Coupon Form */}
            {coupon ? (
              <div className="flex items-center justify-between text-xs bg-[#F9F6EF] border border-[#C5A059] px-3 py-2 gap-2">
                <span className="inline-flex items-center gap-1.5 text-[#0E0E10] font-medium min-w-0">
                  <Tag className="w-3.5 h-3.5 text-[#A6823F] shrink-0" />
                  <span className="truncate">
                    Coupon {coupon.code} (-{formatCurrency(totals.discount, settings.currencySymbol)})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onApplyCoupon(null)}
                  className="text-[#5C5852] hover:text-[#0E0E10] shrink-0"
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCode} className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="Atelier code (try VALEN10)"
                    aria-label="Coupon code"
                    className="flex-1 min-w-0 bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-2 text-xs focus:outline-none focus:border-[#0E0E10]"
                  />
                  <button
                    type="submit"
                    disabled={validating}
                    className="px-4 py-2 border border-[#0E0E10] text-xs uppercase tracking-[0.1em] hover:bg-[#0E0E10] hover:text-white transition-colors shrink-0"
                  >
                    Apply
                  </button>
                </div>
                {couponError && <p className="text-xs text-red-700">{couponError}</p>}
              </form>
            )}

            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[#5C5852]">
                <span>Subtotal</span>
                <span>{formatCurrency(totals.subtotal, settings.currencySymbol)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#A6823F]">
                  <span>Atelier Privilege</span>
                  <span>-{formatCurrency(totals.discount, settings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#5C5852]">
                <span>Insured Armored Shipping</span>
                <span>
                  {totals.shippingCost === 0
                    ? 'Complimentary'
                    : formatCurrency(totals.shippingCost, settings.currencySymbol)}
                </span>
              </div>
              {totals.tax > 0 && (
                <div className="flex justify-between text-[#5C5852]">
                  <span>Estimated Tax</span>
                  <span>{formatCurrency(totals.tax, settings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-medium text-[#0E0E10] pt-2 border-t border-[#EAE5DC]">
                <span>Total</span>
                <span>{formatCurrency(totals.total, settings.currencySymbol)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3.5 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.16em] uppercase font-medium hover:bg-[#232328] transition-colors luxury-shimmer"
            >
              Proceed to Insured Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
