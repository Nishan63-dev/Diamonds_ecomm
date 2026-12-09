import React, { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import type {
  AppRoute,
  AttributeRecord,
  CartItem,
  CollectionRecord,
  Coupon,
  DiamondFilterState,
  DiamondItem,
  SiteSettings,
  UserProfile,
} from './types';
import { DEFAULT_FILTERS, parseCompareSkusFromQuery } from './utils/diamondLogic';
import { api, setAuthToken } from './lib/api';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { ProductDetailView } from './components/ProductDetailView';
import { RingBuilderView } from './components/RingBuilderView';
import { CompareView } from './components/CompareView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import {
  AccountView,
  ContactAndFaqView,
  EducationView,
  Footer,
  QuickViewModal,
  TrackOrderView,
} from './components/AccountAndInfoViews';
import { AdminPanel } from './components/AdminPanel';
import { CookieConsent } from './components/CookieConsent';

const FALLBACK_SETTINGS: SiteSettings = {
  storeName: 'Maison Valen',
  tagline: 'Antwerp & Geneva Certified Diamonds',
  contactEmail: 'concierge@maisonvalen.com',
  contactPhone: '+32 3 231 48 90',
  whatsappNumber: '3232314890',
  address: 'Hoveniersstraat 48, 2018 Antwerp, Belgium',
  currency: 'USD',
  currencySymbol: '$',
  taxRate: 0,
  freeShippingThreshold: 2500,
  shippingFlatRate: 75,
  seoTitle: 'Maison Valen — Certified Natural & Lab-Grown Diamonds',
  seoDescription:
    'Discover GIA, IGI, and HRD certified natural and lab-grown loose diamonds and bespoke 18k gold & platinum fine jewelry.',
  heroTitle: 'Rare Light, Cut to Endure Generations',
  heroSubtitle:
    'Independent gemological certification across Kimberley-Process natural stones and Type IIa lab-grown diamonds—sourced directly from our Antwerp cutting bench.',
  heroCta: 'Explore Loose Diamonds',
  heroImage: '/src/assets/images/hero_diamond_atelier_1796711849197.jpg',
  bannerText: 'Complimentary Brink’s Insured Delivery Worldwide on Orders Above $2,500',
  bannerActive: true,
  testimonials: [],
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SETTINGS);
  const [diamonds, setDiamonds] = useState<DiamondItem[]>([]);
  const [attributes, setAttributes] = useState<AttributeRecord[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [filters, setFilters] = useState<DiamondFilterState>(DEFAULT_FILTERS);
  const [selectedDiamond, setSelectedDiamond] = useState<DiamondItem | null>(null);
  const [builderDiamond, setBuilderDiamond] = useState<DiamondItem | null>(null);
  const [quickViewDiamond, setQuickViewDiamond] = useState<DiamondItem | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem('mv_wishlist');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [notice, setNotice] = useState('');
  const [didHydrateQuery, setDidHydrateQuery] = useState(false);

  const refreshStorefront = useCallback(async () => {
    try {
      const [s, d, a, c] = await Promise.all([
        api.getSettings(),
        api.getDiamonds(),
        api.getAttributes(),
        api.getCollections(),
      ]);
      setSettings(s);
      setDiamonds(d);
      setAttributes(a);
      setCollections(c);
      setLoadError('');
      if (s.seoTitle) document.title = s.seoTitle;
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load diamond catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
  }, [refreshStorefront]);

  // Hydrate shared comparison shortlist URL (?compare=SKU1,SKU2) once inventory loads
  useEffect(() => {
    if (didHydrateQuery || diamonds.length === 0) return;
    const sharedSkus = parseCompareSkusFromQuery(window.location.search);
    if (sharedSkus.length > 0) {
      const matchedIds = sharedSkus
        .map((sku) => diamonds.find((d) => d.sku.toUpperCase() === sku)?.id)
        .filter((id): id is number => typeof id === 'number');
      if (matchedIds.length > 0) {
        setCompareIds(matchedIds);
        setRoute('compare');
      }
    }
    setDidHydrateQuery(true);
  }, [diamonds, didHydrateQuery]);

  useEffect(() => {
    try {
      localStorage.setItem('mv_wishlist', JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [wishlistIds]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2800);
  };

  const handleNavigate = (
    nextRoute: AppRoute,
    opts?: {
      shape?: string;
      type?: 'all' | 'natural' | 'lab-grown';
      category?: 'all' | 'diamond' | 'jewelry';
    }
  ) => {
    if (nextRoute === 'natural') {
      setFilters({ ...DEFAULT_FILTERS, type: 'natural', category: 'diamond' });
    } else if (nextRoute === 'lab-grown') {
      setFilters({ ...DEFAULT_FILTERS, type: 'lab-grown', category: 'diamond' });
    } else if (nextRoute === 'jewelry') {
      setFilters({ ...DEFAULT_FILTERS, type: 'all', category: 'jewelry' });
    } else if (nextRoute === 'ring-builder') {
      setBuilderDiamond(null);
    } else if (nextRoute === 'catalog' && opts) {
      setFilters({
        ...DEFAULT_FILTERS,
        type: opts.type ?? 'all',
        category: opts.category ?? 'all',
        shapes: opts.shape ? [opts.shape] : [],
      });
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleSelectDiamond = (d: DiamondItem) => {
    setSelectedDiamond(d);
    setRoute('product');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleStartRingBuilder = (diamond?: DiamondItem) => {
    setBuilderDiamond(diamond ?? null);
    setRoute('ring-builder');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleComparePair = (a: DiamondItem, b: DiamondItem) => {
    setCompareIds((prev) => {
      const merged = Array.from(new Set([a.id, b.id, ...prev])).slice(0, 4);
      return merged;
    });
    setRoute('compare');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleAddToCart = (diamond: DiamondItem, selectedMetal?: string) => {
    const metal = selectedMetal ?? diamond.metalOptions[0];
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.diamond.id === diamond.id && !i.bespokeSettingId && i.selectedMetal === metal
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(diamond.stockQty, next[idx].quantity + 1),
        };
        return next;
      }
      return [...prev, { diamond, quantity: 1, selectedMetal: metal }];
    });
    setCartOpen(true);
  };

  const handleAddBespokeRingToCart = (payload: {
    diamond: DiamondItem;
    settingId: string;
    settingName: string;
    settingPrice: number;
    selectedMetalLabel: string;
  }) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) =>
          i.diamond.id === payload.diamond.id &&
          i.bespokeSettingId === payload.settingId &&
          i.selectedMetal === payload.selectedMetalLabel
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(payload.diamond.stockQty, next[idx].quantity + 1),
        };
        return next;
      }
      return [
        ...prev,
        {
          diamond: payload.diamond,
          quantity: 1,
          selectedMetal: payload.selectedMetalLabel,
          bespokeSettingId: payload.settingId,
          bespokeSettingName: payload.settingName,
          bespokeSettingPrice: payload.settingPrice,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateCartQty = (
    diamondId: number,
    selectedMetal: string | undefined,
    qty: number
  ) => {
    if (qty <= 0) {
      setCart((prev) =>
        prev.filter((i) => !(i.diamond.id === diamondId && i.selectedMetal === selectedMetal))
      );
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.diamond.id === diamondId && i.selectedMetal === selectedMetal
          ? { ...i, quantity: qty }
          : i
      )
    );
  };

  const handleRemoveCart = (diamondId: number, selectedMetal: string | undefined) => {
    setCart((prev) =>
      prev.filter((i) => !(i.diamond.id === diamondId && i.selectedMetal === selectedMetal))
    );
  };

  const handleToggleWishlist = async (diamondId: number) => {
    const exists = wishlistIds.includes(diamondId);
    setWishlistIds((prev) =>
      exists ? prev.filter((id) => id !== diamondId) : [...prev, diamondId]
    );
    if (user) {
      api.toggleAccountWishlist(diamondId).catch(() => {});
    }
    showNotice(exists ? 'Removed from wishlist.' : 'Saved to your wishlist.');
  };

  const handleToggleCompare = (diamond: DiamondItem) => {
    setCompareIds((prev) => {
      if (prev.includes(diamond.id)) {
        showNotice(`Removed ${diamond.sku} from comparison.`);
        return prev.filter((id) => id !== diamond.id);
      }
      if (prev.length >= 4) {
        showNotice('Compare supports up to 4 diamonds side by side.');
        return prev;
      }
      showNotice(`Added ${diamond.sku} to comparison (${prev.length + 1}/4).`);
      return [...prev, diamond.id];
    });
  };

  const handleAuthSuccess = (nextUser: UserProfile, token: string) => {
    setAuthToken(token);
    setUser(nextUser);
    api
      .getAccountWishlist()
      .then((serverIds) => {
        if (serverIds.length > 0) {
          setWishlistIds((prev) => Array.from(new Set([...prev, ...serverIds])));
        }
      })
      .catch(() => {});
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setAuthToken(null);
    setUser(null);
    if (route === 'admin') {
      setRoute('home');
    }
  };

  // Dedicated full-screen Admin Workspace
  if (route === 'admin') {
    return (
      <AdminPanel
        user={user}
        diamonds={diamonds}
        attributes={attributes}
        collections={collections}
        settings={settings}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
        onRefreshStorefront={refreshStorefront}
        onBackToStorefront={() => handleNavigate('home')}
      />
    );
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const compareItems = diamonds.filter((d) => compareIds.includes(d.id));

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F5] text-[#141416]">
      <Header
        route={route}
        settings={settings}
        user={user}
        cartCount={cartCount}
        compareCount={compareIds.length}
        searchQuery={filters.search}
        onSearchChange={(q) => setFilters((prev) => ({ ...prev, search: q }))}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      {notice && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-6 inset-x-4 sm:inset-x-auto sm:left-6 z-40 bg-[#0E0E10] text-[#F9F8F5] border border-[#C5A059] px-4 py-2.5 text-xs tracking-[0.06em] shadow-lg text-center sm:text-left"
        >
          {notice}
        </div>
      )}

      <main className="flex-1">
        {loadError && (
          <div className="max-w-3xl mx-auto mt-8 px-4">
            <div className="bg-white border border-red-300 p-4 text-xs text-red-800 flex items-center justify-between">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={refreshStorefront}
                className="underline font-medium"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="max-w-[1360px] mx-auto px-6 py-24 space-y-6">
            <div className="h-96 bg-[#EAE5DC] animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="h-80 bg-[#EAE5DC] animate-pulse" />
              <div className="h-80 bg-[#EAE5DC] animate-pulse" />
              <div className="h-80 bg-[#EAE5DC] animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {route === 'home' && (
              <HomeView
                diamonds={diamonds}
                settings={settings}
                wishlistIds={wishlistIds}
                compareIds={compareIds}
                onNavigate={handleNavigate}
                onSelectDiamond={handleSelectDiamond}
                onQuickView={setQuickViewDiamond}
                onToggleWishlist={handleToggleWishlist}
                onToggleCompare={handleToggleCompare}
              />
            )}

            {(route === 'catalog' ||
              route === 'natural' ||
              route === 'lab-grown' ||
              route === 'jewelry') && (
              <CatalogView
                route={route}
                diamonds={diamonds}
                attributes={attributes}
                filters={filters}
                settings={settings}
                wishlistIds={wishlistIds}
                compareIds={compareIds}
                onChangeFilters={setFilters}
                onNavigate={handleNavigate}
                onSelectDiamond={handleSelectDiamond}
                onQuickView={setQuickViewDiamond}
                onToggleWishlist={handleToggleWishlist}
                onToggleCompare={handleToggleCompare}
              />
            )}

            {route === 'product' && selectedDiamond && (
              <ProductDetailView
                diamond={
                  diamonds.find((d) => d.id === selectedDiamond.id) ?? selectedDiamond
                }
                allDiamonds={diamonds}
                settings={settings}
                isWishlisted={wishlistIds.includes(selectedDiamond.id)}
                isCompared={compareIds.includes(selectedDiamond.id)}
                wishlistIds={wishlistIds}
                compareIds={compareIds}
                onNavigate={handleNavigate}
                onSelectDiamond={handleSelectDiamond}
                onAddToCart={handleAddToCart}
                onToggleWishlist={handleToggleWishlist}
                onToggleCompare={handleToggleCompare}
                onComparePair={handleComparePair}
                onStartRingBuilder={handleStartRingBuilder}
                onQuickView={setQuickViewDiamond}
              />
            )}

            {route === 'ring-builder' && (
              <RingBuilderView
                diamonds={diamonds}
                initialDiamond={builderDiamond}
                settings={settings}
                onAddBespokeRingToCart={handleAddBespokeRingToCart}
                onSelectDiamond={handleSelectDiamond}
                onNavigate={handleNavigate}
              />
            )}

            {route === 'compare' && (
              <CompareView
                compareItems={compareItems}
                allDiamonds={diamonds}
                settings={settings}
                onRemove={handleToggleCompare}
                onAddCompare={handleToggleCompare}
                onAddToCart={(d) => handleAddToCart(d, d.metalOptions[0])}
                onSelectDiamond={handleSelectDiamond}
                onNavigate={handleNavigate}
              />
            )}

            {route === 'checkout' && (
              <CheckoutView
                items={cart}
                coupon={coupon}
                settings={settings}
                user={user}
                onOrderComplete={() => {
                  setCart([]);
                  setCoupon(null);
                  refreshStorefront();
                }}
                onNavigate={handleNavigate}
              />
            )}

            {route === 'account' && (
              <AccountView
                user={user}
                diamonds={diamonds}
                wishlistIds={wishlistIds}
                compareIds={compareIds}
                settings={settings}
                onAuthSuccess={handleAuthSuccess}
                onLogout={handleLogout}
                onSelectDiamond={handleSelectDiamond}
                onQuickView={setQuickViewDiamond}
                onToggleWishlist={handleToggleWishlist}
                onToggleCompare={handleToggleCompare}
                onNavigate={handleNavigate}
              />
            )}

            {route === 'track-order' && <TrackOrderView settings={settings} />}

            {route === 'education' && <EducationView onNavigate={handleNavigate} />}

            {(route === 'contact' || route === 'faq' || route === 'policy') && (
              <ContactAndFaqView mode={route} settings={settings} />
            )}
          </>
        )}
      </main>

      <Footer settings={settings} onNavigate={handleNavigate} />

      <CookieConsent onNavigatePolicy={() => handleNavigate('policy')} />

      {/* Subtle Floating WhatsApp / Concierge Button (Desktop only to preserve mobile sticky cap) */}
      <a
        href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
          'Hello Maison Valen Concierge, I would like assistance selecting a certified diamond.'
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Inquire via WhatsApp Concierge"
        className="hidden md:inline-flex fixed bottom-6 right-6 z-30 items-center gap-2 px-4 py-2.5 bg-[#0E0E10] text-[#F9F8F5] border border-[#C5A059]/70 text-xs tracking-[0.1em] uppercase hover:bg-[#1E1E24] transition-colors shadow-lg"
      >
        <MessageCircle className="w-4 h-4 text-[#C5A059]" />
        <span>Concierge</span>
      </a>

      <CartDrawer
        open={cartOpen}
        items={cart}
        coupon={coupon}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCart}
        onApplyCoupon={setCoupon}
        onCheckout={() => {
          setCartOpen(false);
          handleNavigate('checkout');
        }}
      />

      <QuickViewModal
        diamond={quickViewDiamond}
        settings={settings}
        onClose={() => setQuickViewDiamond(null)}
        onAddToCart={handleAddToCart}
        onViewFull={handleSelectDiamond}
      />
    </div>
  );
}
