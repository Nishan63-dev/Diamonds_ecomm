import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppRoute,
  CustomerAddress,
  DiamondItem,
  OrderRecord,
  SiteSettings,
  UserProfile,
} from '../types';
import { FOUR_CS_EXPLAINER, formatCurrency, getEffectivePrice } from '../utils/diamondLogic';
import { api, setAuthToken } from '../lib/api';
import { DiamondCard } from './DiamondCard';
import { LuxuryImage } from './ShapeIcon';

/* ----------------- CUSTOMER ACCOUNT VIEW ----------------- */

interface AccountViewProps {
  user: UserProfile | null;
  diamonds: DiamondItem[];
  wishlistIds: number[];
  compareIds: number[];
  settings: SiteSettings;
  onAuthSuccess: (user: UserProfile, token: string) => void;
  onLogout: () => void;
  onSelectDiamond: (d: DiamondItem) => void;
  onQuickView: (d: DiamondItem) => void;
  onToggleWishlist: (id: number) => void;
  onToggleCompare: (d: DiamondItem) => void;
  onNavigate: (route: AppRoute) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  diamonds,
  wishlistIds,
  compareIds,
  settings,
  onAuthSuccess,
  onLogout,
  onSelectDiamond,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
  onNavigate,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState<'orders' | 'wishlist' | 'addresses'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [newAddr, setNewAddr] = useState({
    label: 'Residence',
    recipient: '',
    line1: '',
    city: '',
    country: 'United States',
    postalCode: '',
    isDefault: true,
  });
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!user) return;
    api.getAccountOrders().then(setOrders).catch(() => {});
    api.getAccountAddresses().then(setAddresses).catch(() => {});
  }, [user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res =
        mode === 'login'
          ? await api.login({ email: authForm.email, password: authForm.password })
          : await api.register(authForm);
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.addAccountAddress(newAddr);
    const refreshed = await api.getAccountAddresses();
    setAddresses(refreshed);
    setNewAddr({
      label: 'Office',
      recipient: '',
      line1: '',
      city: '',
      country: 'United States',
      postalCode: '',
      isDefault: false,
    });
  };

  const handleDeleteAddress = async (id: number) => {
    await api.deleteAccountAddress(id);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white border border-[#E4DFD5] p-8 space-y-6">
          <div className="text-center space-y-2">
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F]">Private Client Vault</p>
            <h1 className="font-serif text-3xl text-[#0E0E10]">
              {mode === 'login' ? 'Sign In to Maison Valen' : 'Create Client Account'}
            </h1>
          </div>

          <div className="grid grid-cols-2 border border-[#E4DFD5] bg-[#F9F8F5] p-0.5">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-2 text-xs uppercase tracking-[0.12em] ${
                mode === 'login' ? 'bg-[#0E0E10] text-white' : 'text-[#5C5852]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-2 text-xs uppercase tracking-[0.12em] ${
                mode === 'register' ? 'bg-[#0E0E10] text-white' : 'text-[#5C5852]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs text-[#5C5852] mb-1" htmlFor="acc-name">
                  Full Name
                </label>
                <input
                  id="acc-name"
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-[#5C5852] mb-1" htmlFor="acc-email">
                Email Address
              </label>
              <input
                id="acc-email"
                type="email"
                required
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C5852] mb-1" htmlFor="acc-pw">
                Password (min. 8 characters)
              </label>
              <input
                id="acc-pw"
                type="password"
                required
                minLength={8}
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
              />
            </div>
            {authError && <p className="text-xs text-red-700">{authError}</p>}
            <button
              type="submit"
              className="w-full py-3.5 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.14em] uppercase"
            >
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#EAE5DC] text-center">
            <button
              type="button"
              onClick={() => onNavigate('track-order')}
              className="text-xs text-[#A6823F] hover:text-[#0E0E10] underline underline-offset-4"
            >
              Track a Guest Order Without Signing In
            </button>
          </div>
        </div>
      </div>
    );
  }

  const wishlistedDiamonds = diamonds.filter((d) => wishlistIds.includes(d.id));

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4DFD5]">
        <div>
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F] mb-1">
            Client Dossier · {user.role.replace('_', ' ')}
          </p>
          <h1 className="font-serif text-4xl text-[#0E0E10]">{user.name}</h1>
          <p className="text-sm text-[#5C5852]">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role !== 'customer' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="px-4 py-2 bg-[#C5A059] text-[#0E0E10] text-xs uppercase tracking-[0.12em] font-medium"
            >
              Open Admin Portal
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="px-4 py-2 border border-[#E4DFD5] bg-white text-xs uppercase tracking-[0.12em] inline-flex items-center gap-2 hover:border-[#0E0E10]"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="flex gap-6 border-b border-[#E4DFD5]">
        {(
          [
            ['orders', `Orders (${orders.length})`],
            ['wishlist', `Wishlist (${wishlistedDiamonds.length})`],
            ['addresses', `Addresses (${addresses.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`pb-3 text-xs tracking-[0.14em] uppercase border-b-2 transition-colors ${
              tab === id
                ? 'border-[#C5A059] text-[#0E0E10] font-medium'
                : 'border-transparent text-[#5C5852]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <p className="text-sm text-[#5C5852] bg-white border border-[#E4DFD5] p-8">
              No orders recorded under this account yet.
            </p>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-[#E4DFD5] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-mono text-xs text-[#A6823F]">{order.orderNumber}</p>
                  <p className="text-sm font-medium text-[#0E0E10]">
                    {order.items.map((i) => i.title).join(', ')}
                  </p>
                  <p className="text-xs text-[#5C5852] capitalize">
                    Status: {order.status.replace('_', ' ')} · {order.createdAt.slice(0, 10)}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-base font-medium tabular-nums">
                    {formatCurrency(order.total, settings.currencySymbol)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInvoiceOrder(order)}
                    className="px-3.5 py-2 border border-[#E4DFD5] text-xs uppercase tracking-[0.1em] inline-flex items-center gap-1.5 hover:border-[#0E0E10]"
                  >
                    <Printer className="w-3.5 h-3.5" /> Invoice
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {wishlistedDiamonds.length === 0 ? (
            <p className="text-sm text-[#5C5852] bg-white border border-[#E4DFD5] p-8 col-span-full">
              Your wishlist is empty. Click the heart icon on any certified diamond to curate your
              personal selection.
            </p>
          ) : (
            wishlistedDiamonds.map((d) => (
              <DiamondCard
                key={d.id}
                diamond={d}
                currencySymbol={settings.currencySymbol}
                isWishlisted={true}
                isCompared={compareIds.includes(d.id)}
                onSelect={onSelectDiamond}
                onQuickView={onQuickView}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white border border-[#E4DFD5] p-5 flex items-start justify-between gap-4"
              >
                <div className="text-sm space-y-1">
                  <p className="text-xs uppercase tracking-[0.12em] text-[#A6823F] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> {addr.label}
                  </p>
                  <p className="font-medium text-[#0E0E10]">{addr.recipient}</p>
                  <p className="text-xs text-[#5C5852]">
                    {addr.line1}, {addr.city} {addr.postalCode}, {addr.country}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label={`Delete ${addr.label} address`}
                  className="text-[#7D776E] hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="lg:col-span-6 bg-white border border-[#E4DFD5] p-6 space-y-3.5"
          >
            <h2 className="font-serif text-xl text-[#0E0E10]">Add Insured Delivery Address</h2>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Label (e.g. Residence)"
                value={newAddr.label}
                onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                className="bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Recipient Name"
                value={newAddr.recipient}
                onChange={(e) => setNewAddr({ ...newAddr, recipient: e.target.value })}
                className="bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-2 text-xs"
              />
            </div>
            <input
              required
              placeholder="Street Address"
              value={newAddr.line1}
              onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })}
              className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-3 gap-3">
              <input
                required
                placeholder="City"
                value={newAddr.city}
                onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                className="bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Postal Code"
                value={newAddr.postalCode}
                onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })}
                className="bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Country"
                value={newAddr.country}
                onChange={(e) => setNewAddr({ ...newAddr, country: e.target.value })}
                className="bg-[#F9F8F5] border border-[#E4DFD5] px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#0E0E10] text-white text-xs uppercase tracking-[0.12em]"
            >
              Save Address
            </button>
          </form>
        </div>
      )}

      {invoiceOrder && (
        <div
          className="fixed inset-0 z-50 bg-[#0E0E10]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            id="printable-invoice"
            className="bg-white border border-[#C5A059] max-w-xl w-full p-8 space-y-5 relative"
          >
            <button
              type="button"
              onClick={() => setInvoiceOrder(null)}
              aria-label="Close invoice"
              className="absolute top-4 right-4 text-[#5C5852] print:hidden"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <p className="font-serif text-2xl tracking-[0.15em] uppercase">{settings.storeName}</p>
              <p className="text-xs text-[#5C5852]">Official Atelier Invoice · {invoiceOrder.orderNumber}</p>
            </div>
            <div className="text-xs space-y-1">
              <p className="font-medium text-[#0E0E10]">{invoiceOrder.customerName}</p>
              <p className="text-[#5C5852]">
                {invoiceOrder.shippingAddress}, {invoiceOrder.city}, {invoiceOrder.country}
              </p>
            </div>
            <div className="border-t border-[#E4DFD5] pt-3 space-y-2 text-xs tabular-nums">
              {invoiceOrder.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {it.title} × {it.quantity}
                  </span>
                  <span>{formatCurrency(it.unitPrice * it.quantity, settings.currencySymbol)}</span>
                </div>
              ))}
              <div className="flex justify-between font-medium text-sm pt-2 border-t border-[#E4DFD5]">
                <span>Total</span>
                <span>{formatCurrency(invoiceOrder.total, settings.currencySymbol)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-5 py-2.5 bg-[#0E0E10] text-white text-xs uppercase tracking-[0.12em] inline-flex items-center gap-2 print:hidden"
            >
              <Printer className="w-3.5 h-3.5" /> Print PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ----------------- ORDER TRACKING VIEW ----------------- */

export const TrackOrderView: React.FC<{ settings: SiteSettings }> = ({ settings }) => {
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [error, setError] = useState('');

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    try {
      const res = await api.trackOrder(orderNumber, email);
      setOrder(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    }
  };

  const steps = ['pending', 'confirmed', 'insured_transit', 'delivered'] as const;

  return (
    <div className="max-w-2xl mx-auto px-4 py-14 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F]">Brink’s Armored Courier</p>
        <h1 className="font-serif text-4xl text-[#0E0E10]">Track Your Atelier Order</h1>
        <p className="text-sm text-[#5C5852]">
          Enter your order reference (e.g. MV-2026-1043) and email address to check live vault and
          courier status.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white border border-[#E4DFD5] p-7 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#5C5852] mb-1" htmlFor="trk-num">
              Order Number *
            </label>
            <input
              id="trk-num"
              required
              placeholder="MV-2026-1043"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-[#5C5852] mb-1" htmlFor="trk-email">
              Email Address *
            </label>
            <input
              id="trk-email"
              type="email"
              required
              placeholder="client@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
        {error && <p className="text-xs text-red-700">{error}</p>}
        <button
          type="submit"
          className="w-full py-3.5 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.14em] uppercase"
        >
          Locate Shipment
        </button>
      </form>

      {order && (
        <div className="bg-white border border-[#C5A059] p-7 space-y-6">
          <div className="flex items-center justify-between border-b border-[#E4DFD5] pb-4">
            <div>
              <p className="font-mono text-xs text-[#A6823F]">{order.orderNumber}</p>
              <h2 className="font-serif text-2xl text-[#0E0E10]">{order.customerName}</h2>
            </div>
            <Package className="w-6 h-6 text-[#A6823F]" />
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            {steps.map((s, idx) => {
              const currentIdx = steps.indexOf(order.status as (typeof steps)[number]);
              const reached = currentIdx >= idx;
              return (
                <div
                  key={s}
                  className={`p-3 border ${
                    reached
                      ? 'border-[#C5A059] bg-[#F9F6EF] text-[#0E0E10] font-medium'
                      : 'border-[#E4DFD5] text-[#8E8980]'
                  }`}
                >
                  <p className="capitalize">{s.replace('_', ' ')}</p>
                </div>
              );
            })}
          </div>

          <div className="text-sm space-y-2 tabular-nums">
            {order.items.map((it, idx) => (
              <div key={idx} className="flex justify-between">
                <span>
                  {it.title} × {it.quantity}
                </span>
                <span>{formatCurrency(it.unitPrice * it.quantity, settings.currencySymbol)}</span>
              </div>
            ))}
            <div className="flex justify-between font-medium pt-2 border-t border-[#E4DFD5]">
              <span>Total</span>
              <span>{formatCurrency(order.total, settings.currencySymbol)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ----------------- EDUCATION GUIDE VIEW ----------------- */

export const EducationView: React.FC<{ onNavigate: (route: AppRoute) => void }> = ({
  onNavigate,
}) => (
  <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
    <header className="max-w-3xl space-y-3">
      <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F]">Antwerp Gemology Primer</p>
      <h1 className="font-serif text-4xl sm:text-5xl font-normal text-[#0E0E10]">
        The 4Cs &amp; Diamond Provenance Guide
      </h1>
      <p className="text-sm sm:text-base text-[#5C5852] leading-relaxed">
        An objective guide to optical cut performance, color &amp; clarity grading, and the exact
        differences between natural and lab-grown diamonds.
      </p>
    </header>

    <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {Object.entries(FOUR_CS_EXPLAINER).map(([key, info], idx) => (
        <article key={key} className="bg-white border border-[#E4DFD5] p-7 space-y-3">
          <p className="font-mono text-xs text-[#A6823F]">0{idx + 1}.</p>
          <h2 className="font-serif text-2xl text-[#0E0E10]">{info.title}</h2>
          <p className="text-sm text-[#5C5852] leading-relaxed">{info.summary}</p>
          <div className="pt-2 flex flex-wrap gap-2 text-xs font-mono text-[#141416]">
            {info.scale.map((s) => (
              <span key={s} className="px-2.5 py-1 bg-[#F9F8F5] border border-[#E4DFD5]">
                {s}
              </span>
            ))}
          </div>
        </article>
      ))}
    </section>

    <section className="bg-white border border-[#E4DFD5] overflow-x-auto">
      <div className="p-7 border-b border-[#E4DFD5]">
        <h2 className="font-serif text-3xl text-[#0E0E10]">Natural vs. Lab-Grown Diamonds</h2>
      </div>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-[#E4DFD5] bg-[#FAF9F6] text-xs uppercase tracking-[0.12em] text-[#5C5852]">
            <th className="p-4">Criterion</th>
            <th className="p-4 border-l border-[#E4DFD5]">Natural Diamonds</th>
            <th className="p-4 border-l border-[#E4DFD5]">Lab-Grown Diamonds</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EAE5DC]">
          {[
            ['Chemical & Optical Structure', '100% crystallized carbon (Mohs 10)', '100% crystallized carbon (Mohs 10, Type IIa)'],
            ['Origin', 'Formed 1–3 billion years ago underground', 'Cultivated in 4–8 weeks via CVD or HPHT'],
            ['Price Differential', 'Reflects finite geological scarcity', '60–75% lower price for equal carat & grade'],
            ['Independent Certification', 'GIA, HRD Antwerp, IGI', 'IGI, GCAL 8X, GIA'],
            ['Long-Term Value', 'Traditional heirloom rarity & collector market', 'Maximum carat scale & ethical transparency'],
          ].map(([c, nat, lab]) => (
            <tr key={c}>
              <td className="p-4 font-medium text-[#0E0E10]">{c}</td>
              <td className="p-4 border-l border-[#E4DFD5] text-[#5C5852]">{nat}</td>
              <td className="p-4 border-l border-[#E4DFD5] text-[#5C5852]">{lab}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="p-6 flex flex-wrap gap-4 border-t border-[#E4DFD5]">
        <button
          type="button"
          onClick={() => onNavigate('natural')}
          className="px-6 py-3 bg-[#0E0E10] text-white text-xs tracking-[0.14em] uppercase"
        >
          Shop Natural Diamonds
        </button>
        <button
          type="button"
          onClick={() => onNavigate('lab-grown')}
          className="px-6 py-3 border border-[#0E0E10] text-[#0E0E10] text-xs tracking-[0.14em] uppercase hover:bg-[#0E0E10] hover:text-white transition-colors"
        >
          Shop Lab-Grown Diamonds
        </button>
      </div>
    </section>
  </div>
);

/* ----------------- CONTACT, FAQ, POLICIES ----------------- */

export const ContactAndFaqView: React.FC<{
  mode: 'contact' | 'faq' | 'policy';
  settings: SiteSettings;
}> = ({ mode, settings }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [form, setForm] = useState({ name: '', email: '', phone: '', notes: '' });
  const [sent, setSent] = useState(false);

  const faqs = [
    [
      'Are lab-grown diamonds real diamonds?',
      'Yes. Lab-grown diamonds possess the identical crystal lattice, refractive index (2.42), dispersion, and Mohs 10 hardness as earth-mined diamonds.',
    ],
    [
      'How is my diamond insured during shipping?',
      'Every shipment travels via Brink’s or FedEx Priority Insured courier with full door-to-door Lloyds of London coverage until adult signature.',
    ],
    [
      'Can I verify my GIA, IGI, or HRD certificate independently?',
      'Yes. Each stone’s laser-inscribed girdle number matches the online registry of GIA, IGI, HRD Antwerp, or GCAL.',
    ],
    [
      'What is your return and upgrade policy?',
      'All loose diamonds and standard jewelry carry a 30-day complimentary return window and a lifetime trade-up allowance toward a higher-value natural diamond.',
    ],
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createConsultation({ ...form, preferredDate: '' });
    setSent(true);
  };

  if (mode === 'policy') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 space-y-10 text-sm text-[#5C5852] leading-relaxed">
        <div className="space-y-2 border-b border-[#E5DFD3] pb-6">
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F]">
            Global Legal &amp; Compliance
          </p>
          <h1 className="font-serif text-4xl text-[#0E0E10]">
            Terms of Sale, Privacy &amp; Compliance
          </h1>
          <p className="text-xs text-[#8C857B]">
            Please update the bracketed corporate placeholders below with your registered legal
            entity details and have qualified legal counsel review before commercial launch.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl text-[#0E0E10]">1. Terms of Sale &amp; Custom Orders</h2>
          <p>
            All orders placed through {settings.storeName} are subject to acceptance, inventory
            verification, and payment authorization. Bespoke, engraved, or custom-sized settings
            crafted to client specifications are final sale once production begins, except where
            mandatory local consumer law provides otherwise.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl text-[#0E0E10]">2. 30-Day Inspection &amp; Returns</h2>
          <p>
            Clients may return any unworn, unaltered loose diamond or standard jewelry piece in its
            original sealed dossier and certification condition within 30 calendar days of delivery
            for a full refund or exchange. {settings.storeName} provides prepaid, fully insured
            return courier labels where supported.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl text-[#0E0E10]">
            3. Privacy Policy &amp; Global Data Rights (GDPR / CCPA)
          </h2>
          <p>
            Client contact records, insured shipping addresses, and consultation notes are processed
            exclusively for order fulfillment, fraud prevention, legal compliance, and concierge
            correspondence. Credentials are protected using strong salted cryptographic hashing and
            never sold to third parties.
          </p>
          <p>
            Depending on your jurisdiction (including the EU/UK GDPR and California CCPA/CPRA), you
            have the right to request access to, correction of, portability of, or deletion of your
            personal data, as well as to object to or restrict certain processing. Contact{' '}
            <span className="text-[#0E0E10] font-medium">{settings.contactEmail}</span> to exercise
            these rights.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl text-[#0E0E10]">4. Cookie Policy</h2>
          <p>
            We use strictly necessary cookies/local storage for shopping bag persistence, session
            security, and checkout. Optional analytics cookies are only used if you consent via the
            cookie preferences banner. You may clear browser storage at any time to reset your
            choice.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl text-[#0E0E10]">
            5. International Shipping, Customs &amp; Taxes
          </h2>
          <p>
            All shipments are dispatched via insured armored or specialist courier. Depending on the
            destination country, local VAT, GST, sales tax, and import customs duties may apply and
            are calculated at checkout or collected by the carrier upon import (DDP/DDU as stated
            at checkout).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl text-[#0E0E10]">
            6. Ethical Sourcing, Kimberley Process &amp; Diamond Disclosures
          </h2>
          <p>
            All natural diamonds offered by {settings.storeName} are sourced in compliance with the
            Kimberley Process Certification Scheme (KPCS). Natural and lab-grown diamonds are
            explicitly and separately labeled across all product listings, cart summaries, and
            invoices in accordance with international consumer protection standards.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-2xl text-[#0E0E10]">
            7. High-Value Order Verification (AML / KYC)
          </h2>
          <p>
            To comply with international Anti-Money Laundering (AML) and Know Your Customer (KYC)
            regulations, orders exceeding applicable regional thresholds (typically \$10,000 USD /
            €10,000 EUR or local equivalent) may require government-issued identity verification
            prior to insured dispatch.
          </p>
        </section>

        <section className="space-y-2 bg-[#F7F5F0] border border-[#E5DFD3] p-5">
          <h2 className="font-serif text-xl text-[#0E0E10]">
            8. Corporate &amp; Regulatory Information (Impressum)
          </h2>
          <p>
            <strong>Legal Entity:</strong> [Your Registered Company Name]
            <br />
            <strong>Registered Address:</strong> [Street, City, Postal Code, Country]
            <br />
            <strong>Company Registration / VAT ID:</strong> [Registration Number / Tax ID]
            <br />
            <strong>Compliance &amp; Privacy Contact:</strong> {settings.contactEmail} |{' '}
            {settings.contactPhone}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-4">
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F]">
            Antwerp &amp; Geneva Salons
          </p>
          <h1 className="font-serif text-4xl text-[#0E0E10]">
            {mode === 'faq' ? 'Frequently Asked Questions' : 'Private Concierge & Contact'}
          </h1>
          <p className="text-sm text-[#5C5852] leading-relaxed">
            Speak directly with a GIA-trained gemologist for loose stone sourcing, bespoke settings,
            or international insured delivery arrangements.
          </p>
          <div className="pt-4 space-y-2 text-sm text-[#141416]">
            <p>{settings.address}</p>
            <p>{settings.contactEmail}</p>
            <p className="tabular-nums">{settings.contactPhone}</p>
          </div>
          <a
            href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
              'Hello Maison Valen, I would like to inquire about a certified diamond.'
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.12em] uppercase"
          >
            <MessageCircle className="w-4 h-4 text-[#C5A059]" />
            WhatsApp Gemologist Concierge
          </a>
        </div>

        <div className="lg:col-span-7">
          {mode === 'faq' ? (
            <div className="bg-white border border-[#E4DFD5] divide-y divide-[#E4DFD5]">
              {faqs.map(([q, a], idx) => (
                <div key={q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    aria-expanded={openFaq === idx}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4"
                  >
                    <span className="font-serif text-xl text-[#0E0E10]">{q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#A6823F] transition-transform ${
                        openFaq === idx ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openFaq === idx && (
                    <p className="px-6 pb-5 text-sm text-[#5C5852] leading-relaxed">{a}</p>
                  )}
                </div>
              ))}
            </div>
          ) : sent ? (
            <div className="bg-white border border-[#C5A059] p-8 space-y-2">
              <Check className="w-6 h-6 text-[#A6823F]" />
              <h2 className="font-serif text-2xl text-[#0E0E10]">Inquiry Received</h2>
              <p className="text-sm text-[#5C5852]">
                Our Antwerp concierge team will respond within one business day.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-white border border-[#E4DFD5] p-7 space-y-4">
              <h2 className="font-serif text-2xl text-[#0E0E10]">Send a Private Inquiry</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  required
                  placeholder="Full Name *"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  type="email"
                  placeholder="Email Address *"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
                />
              </div>
              <input
                placeholder="Phone / WhatsApp (Optional)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
              />
              <textarea
                required
                rows={4}
                placeholder="Share your desired shape, carat weight, budget, or bespoke setting..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full bg-[#F9F8F5] border border-[#E4DFD5] px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="px-6 py-3 bg-[#0E0E10] text-white text-xs tracking-[0.14em] uppercase"
              >
                Dispatch Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

/* ----------------- QUICK VIEW MODAL ----------------- */

export const QuickViewModal: React.FC<{
  diamond: DiamondItem | null;
  settings: SiteSettings;
  onClose: () => void;
  onAddToCart: (d: DiamondItem, metal?: string) => void;
  onViewFull: (d: DiamondItem) => void;
}> = ({ diamond, settings, onClose, onAddToCart, onViewFull }) => {
  if (!diamond) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E0E10]/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view for ${diamond.title}`}
    >
      <div className="bg-[#F9F8F5] border border-[#E4DFD5] max-w-3xl w-full grid grid-cols-1 md:grid-cols-2 relative overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 w-8 h-8 bg-white/90 flex items-center justify-center border border-[#E4DFD5]"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="aspect-square bg-[#F2EFE9]">
          <LuxuryImage src={diamond.images[0] ?? ''} alt={diamond.title} shape={diamond.shape} />
        </div>
        <div className="p-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <p className="text-xs tracking-[0.14em] uppercase text-[#A6823F]">
              {diamond.type === 'natural' ? 'Natural' : 'Lab-Grown'} · {diamond.certLab}{' '}
              {diamond.certNumber}
            </p>
            <h3 className="font-serif text-2xl text-[#0E0E10]">{diamond.title}</h3>
            <p className="text-lg font-medium tabular-nums">
              {formatCurrency(getEffectivePrice(diamond), settings.currencySymbol)}
            </p>
            <p className="text-xs text-[#5C5852] leading-relaxed">{diamond.description}</p>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs tabular-nums">
              <div className="bg-white border border-[#E4DFD5] p-2.5">
                <span className="text-[#5C5852] block">Carat / Shape</span>
                <span className="font-medium">
                  {diamond.carat.toFixed(2)} ct {diamond.shape}
                </span>
              </div>
              <div className="bg-white border border-[#E4DFD5] p-2.5">
                <span className="text-[#5C5852] block">Color / Clarity / Cut</span>
                <span className="font-medium">
                  {diamond.color} · {diamond.clarity} · {diamond.cut}
                </span>
              </div>
            </div>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onAddToCart(diamond, diamond.metalOptions[0]);
                onClose();
              }}
              className="w-full py-3 bg-[#0E0E10] text-white text-xs tracking-[0.14em] uppercase"
            >
              Add to Shopping Bag
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewFull(diamond);
              }}
              className="w-full py-2.5 border border-[#0E0E10] text-[#0E0E10] text-xs tracking-[0.14em] uppercase"
            >
              Inspect Full Dossier
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ----------------- LUXURY FOOTER ----------------- */

export const Footer: React.FC<{
  settings: SiteSettings;
  onNavigate: (route: AppRoute) => void;
}> = ({ settings, onNavigate }) => (
  <footer className="bg-[#0E0E10] text-[#D6D1C8] border-t border-[#242429]">
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
      <div className="space-y-3">
        <p className="font-serif text-2xl tracking-[0.18em] uppercase text-[#F9F8F5]">
          {settings.storeName}
        </p>
        <p className="text-xs text-[#9E988E] leading-relaxed">{settings.tagline}</p>
        <p className="text-xs text-[#9E988E]">{settings.address}</p>
      </div>

      <div className="space-y-2.5 text-xs">
        <p className="text-[#DFC797] uppercase tracking-[0.14em] mb-3">Collections</p>
        {(
          [
            ['natural', 'Natural Diamonds'],
            ['lab-grown', 'Lab-Grown Diamonds'],
            ['jewelry', 'Fine Diamond Jewelry'],
            ['catalog', 'Complete Vault'],
            ['compare', 'Compare Stones'],
          ] as [AppRoute, string][]
        ).map(([r, label]) => (
          <button
            key={r}
            type="button"
            onClick={() => onNavigate(r)}
            className="block text-[#B8B2A7] hover:text-white transition-colors"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-2.5 text-xs">
        <p className="text-[#DFC797] uppercase tracking-[0.14em] mb-3">Client Care</p>
        {(
          [
            ['education', '4Cs & Provenance Guide'],
            ['track-order', 'Track Order'],
            ['faq', 'Frequently Asked Questions'],
            ['contact', 'Contact & Private Viewing'],
            ['policy', 'Returns, Privacy & Terms'],
          ] as [AppRoute, string][]
        ).map(([r, label]) => (
          <button
            key={r}
            type="button"
            onClick={() => onNavigate(r)}
            className="block text-[#B8B2A7] hover:text-white transition-colors"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-3 text-xs">
        <p className="text-[#DFC797] uppercase tracking-[0.14em] mb-3">Direct Concierge</p>
        <p className="text-[#B8B2A7]">{settings.contactEmail}</p>
        <p className="text-[#B8B2A7] tabular-nums">{settings.contactPhone}</p>
        <a
          href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 mt-2 px-4 py-2 border border-[#C5A059]/60 text-[#DFC797] hover:bg-[#C5A059] hover:text-[#0E0E10] transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          WhatsApp Concierge
        </a>
      </div>
    </div>

    <div className="border-t border-[#202026]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8E8980]">
        <p>© {new Date().getFullYear()} {settings.storeName}. All rights reserved.</p>
        <div className="flex items-center gap-5">
          <span>GIA · IGI · HRD · GCAL Verified</span>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="hover:text-[#DFC797] transition-colors"
          >
            Atelier Admin
          </button>
        </div>
      </div>
    </div>
  </footer>
);
