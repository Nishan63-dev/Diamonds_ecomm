import React, { useState } from 'react';
import { Check, Lock, Printer, ShieldCheck } from 'lucide-react';
import type {
  AppRoute,
  CartItem,
  Coupon,
  OrderRecord,
  SiteSettings,
  UserProfile,
} from '../types';
import {
  calculateCartTotals,
  formatCurrency,
  getCartItemUnitPrice,
} from '../utils/diamondLogic';
import { api } from '../lib/api';

interface CheckoutViewProps {
  items: CartItem[];
  coupon: Coupon | null;
  settings: SiteSettings;
  user: UserProfile | null;
  onOrderComplete: (order: OrderRecord) => void;
  onNavigate: (route: AppRoute) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  coupon,
  settings,
  user,
  onOrderComplete,
  onNavigate,
}) => {
  const [form, setForm] = useState({
    customerName: user?.name ?? '',
    customerEmail: user?.email ?? '',
    customerPhone: user?.phone ?? '',
    shippingAddress: '',
    city: '',
    country: 'United States',
    postalCode: '',
    paymentMethod: 'Atelier Insured Card',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const totals = calculateCartTotals(
    items,
    coupon,
    settings.taxRate,
    settings.freeShippingThreshold,
    settings.shippingFlatRate
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!acceptedTerms) {
      setError('Please accept the Terms of Sale, Privacy Policy, and Return Policy to continue.');
      return;
    }
    setSubmitting(true);
    try {
      const order = await api.createOrder({
        ...form,
        couponCode: coupon?.code ?? null,
        items: items.map((i) => ({
          diamondId: i.diamond.id,
          quantity: i.quantity,
          selectedMetal: i.selectedMetal,
          bespokeSettingId: i.bespokeSettingId,
        })),
      });
      setConfirmedOrder(order);
      onOrderComplete(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div
          id="printable-invoice"
          className="bg-white border border-[#C5A059] p-8 sm:p-10 space-y-6"
        >
          <div className="flex items-start justify-between gap-4 border-b border-[#E4DFD5] pb-6">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#A6823F] mb-1">
                Order Confirmed · Insured Dispatch
              </p>
              <h1 className="font-serif text-3xl text-[#0E0E10]">
                Thank you, {confirmedOrder.customerName}
              </h1>
              <p className="text-sm text-[#5C5852] mt-1 font-mono tabular-nums">
                Reference #{confirmedOrder.orderNumber}
              </p>
            </div>
            <div className="w-11 h-11 bg-[#0E0E10] text-[#C5A059] flex items-center justify-center shrink-0">
              <Check className="w-5 h-5" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <p className="uppercase tracking-[0.12em] text-[#5C5852] mb-1">Insured Destination</p>
              <p className="text-[#0E0E10] font-medium">{confirmedOrder.customerName}</p>
              <p className="text-[#5C5852]">{confirmedOrder.shippingAddress}</p>
              <p className="text-[#5C5852]">
                {confirmedOrder.city}, {confirmedOrder.postalCode}, {confirmedOrder.country}
              </p>
            </div>
            <div>
              <p className="uppercase tracking-[0.12em] text-[#5C5852] mb-1">Dossier &amp; Payment</p>
              <p className="text-[#0E0E10] font-medium">{confirmedOrder.paymentMethod}</p>
              <p className="text-[#5C5852]">{confirmedOrder.customerEmail}</p>
              <p className="text-[#A6823F] capitalize mt-1">Status: {confirmedOrder.status}</p>
            </div>
          </div>

          <div className="border-t border-[#E4DFD5] pt-4 space-y-3">
            {confirmedOrder.items.map((li, idx) => (
              <div
                key={`${li.sku}-${idx}`}
                className="flex justify-between text-sm py-2 border-b border-[#F2EFE9] tabular-nums"
              >
                <div>
                  <p className="font-medium text-[#0E0E10]">{li.title}</p>
                  <p className="text-xs text-[#5C5852]">
                    SKU {li.sku} · Qty {li.quantity}
                    {li.selectedMetal ? ` · ${li.selectedMetal}` : ''}
                  </p>
                </div>
                <span className="font-medium">
                  {formatCurrency(li.unitPrice * li.quantity, settings.currencySymbol)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-sm tabular-nums pt-2">
            <div className="flex justify-between text-[#5C5852]">
              <span>Subtotal</span>
              <span>{formatCurrency(confirmedOrder.subtotal, settings.currencySymbol)}</span>
            </div>
            {confirmedOrder.discount > 0 && (
              <div className="flex justify-between text-[#A6823F]">
                <span>Discount ({confirmedOrder.couponCode})</span>
                <span>-{formatCurrency(confirmedOrder.discount, settings.currencySymbol)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5C5852]">
              <span>Insured Shipping</span>
              <span>
                {confirmedOrder.shippingCost === 0
                  ? 'Complimentary'
                  : formatCurrency(confirmedOrder.shippingCost, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between text-lg font-medium text-[#0E0E10] pt-2 border-t border-[#E4DFD5]">
              <span>Total Paid</span>
              <span>{formatCurrency(confirmedOrder.total, settings.currencySymbol)}</span>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-5 py-2.5 border border-[#0E0E10] text-xs tracking-[0.12em] uppercase inline-flex items-center gap-2 hover:bg-[#0E0E10] hover:text-white transition-colors"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF Invoice
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track-order')}
              className="px-5 py-2.5 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.12em] uppercase"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className="px-5 py-2.5 text-xs tracking-[0.12em] uppercase text-[#5C5852] hover:text-[#0E0E10]"
            >
              Continue Exploring
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#0E0E10]">Your Shopping Bag is Empty</h1>
        <p className="text-sm text-[#5C5852]">
          Select a certified natural or lab-grown diamond to proceed with insured checkout.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="px-6 py-3 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.14em] uppercase"
        >
          Return to Vault
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10 pb-6 border-b border-[#E4DFD5]">
        <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F] mb-1">
          {user ? `Signed in as ${user.name}` : 'Guest or Registered Checkout'}
        </p>
        <h1 className="font-serif text-4xl font-normal text-[#0E0E10]">
          Insured Atelier Checkout
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-[#E4DFD5] p-7 space-y-6">
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#0E0E10]">01. Client &amp; Delivery Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#5C5852] mb-1" htmlFor="chk-name">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E0E10]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C5852] mb-1" htmlFor="chk-email">
                  Email Address *
                </label>
                <input
                  id="chk-email"
                  type="email"
                  required
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E0E10]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#5C5852] mb-1" htmlFor="chk-phone">
                Telephone (Required for Brink’s Courier Signature)
              </label>
              <input
                id="chk-phone"
                value={form.customerPhone}
                onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E0E10]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#5C5852] mb-1" htmlFor="chk-addr">
                Street Address *
              </label>
              <input
                id="chk-addr"
                required
                value={form.shippingAddress}
                onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E0E10]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#5C5852] mb-1" htmlFor="chk-city">
                  City *
                </label>
                <input
                  id="chk-city"
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E0E10]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C5852] mb-1" htmlFor="chk-zip">
                  Postal Code *
                </label>
                <input
                  id="chk-zip"
                  required
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E0E10]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C5852] mb-1" htmlFor="chk-country">
                  Country *
                </label>
                <input
                  id="chk-country"
                  required
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0E0E10]"
                />
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-[#EAE5DC] space-y-4">
            <h2 className="font-serif text-2xl text-[#0E0E10]">02. Payment Arrangement</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {['Atelier Insured Card', 'Bank Wire Transfer (2% Private Reserve)'].map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: method })}
                  className={`p-4 border text-left text-xs transition-colors ${
                    form.paymentMethod === method
                      ? 'border-[#C5A059] bg-[#F9F6EF] text-[#0E0E10] font-medium'
                      : 'border-[#E4DFD5] bg-white text-[#5C5852]'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {totals.total >= 10000 && (
            <div className="bg-[#FBF8F1] border border-[#C5A059]/50 p-3.5 text-xs text-[#5C5852] leading-relaxed">
              <strong className="text-[#0E0E10]">High-Value Compliance Notice (AML/KYC):</strong>{' '}
              Orders of {formatCurrency(10000, settings.currencySymbol)} or more may require
              government-issued identity verification prior to insured dispatch.
            </div>
          )}

          <label className="flex items-start gap-2.5 text-xs text-[#5C5852] leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 accent-[#0E0E10]"
              required
            />
            <span>
              I agree to the{' '}
              <span className="text-[#0E0E10] underline">Terms of Sale</span>,{' '}
              <span className="text-[#0E0E10] underline">Privacy &amp; Cookie Policy</span>, and{' '}
              <span className="text-[#0E0E10] underline">30-Day Return Policy</span> (including
              custom/engraved order terms and applicable local customs/import duties).
            </span>
          </label>

          {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.16em] uppercase font-medium inline-flex items-center justify-center gap-2 hover:bg-[#232328] disabled:opacity-50"
          >
            <Lock className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>
              {submitting
                ? 'Confirming Reservation...'
                : `Complete Order · ${formatCurrency(totals.total, settings.currencySymbol)}`}
            </span>
          </button>
        </form>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 bg-white border border-[#E4DFD5] p-7 space-y-5">
          <h2 className="font-serif text-2xl text-[#0E0E10]">Vault Summary</h2>
          <div className="space-y-4 divide-y divide-[#EFECE6]">
            {items.map((entry) => (
              <div
                key={`${entry.diamond.id}-${entry.bespokeSettingId ?? 'loose'}-${entry.selectedMetal ?? 'default'}`}
                className="pt-4 first:pt-0 flex justify-between gap-4 text-sm"
              >
                <div>
                  <p className="font-medium text-[#0E0E10]">
                    {entry.bespokeSettingName
                      ? `${entry.diamond.title} + ${entry.bespokeSettingName}`
                      : entry.diamond.title}
                  </p>
                  <p className="text-xs text-[#5C5852]">
                    {entry.diamond.certLab} {entry.diamond.certNumber} · Qty {entry.quantity}
                    {entry.selectedMetal ? ` · ${entry.selectedMetal}` : ''}
                  </p>
                </div>
                <span className="tabular-nums font-medium shrink-0">
                  {formatCurrency(
                    getCartItemUnitPrice(entry) * entry.quantity,
                    settings.currencySymbol
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E4DFD5] space-y-2 text-xs tabular-nums">
            <div className="flex justify-between text-[#5C5852]">
              <span>Subtotal</span>
              <span>{formatCurrency(totals.subtotal, settings.currencySymbol)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-[#A6823F]">
                <span>Coupon ({coupon?.code})</span>
                <span>-{formatCurrency(totals.discount, settings.currencySymbol)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5C5852]">
              <span>Insured Delivery</span>
              <span>
                {totals.shippingCost === 0
                  ? 'Complimentary'
                  : formatCurrency(totals.shippingCost, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between text-base font-medium text-[#0E0E10] pt-3 border-t border-[#EAE5DC]">
              <span>Total</span>
              <span>{formatCurrency(totals.total, settings.currencySymbol)}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE5DC] flex items-start gap-2.5 text-xs text-[#5C5852]">
            <ShieldCheck className="w-4 h-4 text-[#A6823F] shrink-0 mt-0.5" />
            <p>
              All shipments are fully insured until adult signature confirmation. Original laboratory
              dossier ships inside sealed presentation coffret.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
