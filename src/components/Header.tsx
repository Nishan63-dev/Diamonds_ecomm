import React, { useEffect, useState } from 'react';
import {
  Menu,
  Scale,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import type { AppRoute, SiteSettings, UserProfile } from '../types';
import { DIAMOND_SHAPES } from '../utils/diamondLogic';
import { ShapeIcon } from './ShapeIcon';

interface HeaderProps {
  route: AppRoute;
  settings: SiteSettings;
  user: UserProfile | null;
  cartCount: number;
  compareCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (route: AppRoute, opts?: { shape?: string; type?: 'all' | 'natural' | 'lab-grown'; category?: 'all' | 'diamond' | 'jewelry' }) => void;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  route,
  settings,
  user,
  cartCount,
  compareCount,
  searchQuery,
  onSearchChange,
  onNavigate,
  onOpenCart,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [megaOpen, setMegaOpen] = useState<'natural' | 'lab-grown' | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems: { id: AppRoute; label: string; hasMega?: 'natural' | 'lab-grown' }[] = [
    { id: 'natural', label: 'Natural', hasMega: 'natural' },
    { id: 'lab-grown', label: 'Lab-Grown', hasMega: 'lab-grown' },
    { id: 'jewelry', label: 'Jewelry' },
    { id: 'education', label: 'Education' },
    { id: 'admin', label: 'Admin' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    onNavigate('catalog');
  };

  return (
    <header
      className="sticky top-0 z-40 w-full bg-[#F9F8F5]/95 backdrop-blur-md border-b border-[#E4DFD5] transition-all duration-200"
      onMouseLeave={() => setMegaOpen(null)}
    >
      {/* Slim Dismissible Announcement Bar (Desktop only to honor 15% mobile sticky cap) */}
      {settings.bannerActive && !bannerDismissed && !scrolled && (
        <div className="hidden md:flex items-center justify-center relative bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.06em] py-2 px-10">
          <span>{settings.bannerText}</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-4 text-[#A9A297] hover:text-white p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Strict Three-Zone Top Bar Contract */}
      <div
        className={`max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8 transition-all duration-200 ${
          scrolled ? 'h-16' : 'h-[72px] sm:h-20'
        }`}
      >
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home');
          }}
          className="font-serif text-lg sm:text-2xl tracking-[0.12em] sm:tracking-[0.18em] uppercase font-medium text-[#0E0E10] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A059]"
        >
          {settings.storeName}
        </a>

        {/* Zone 2: 5 Single-line Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm text-[#3A3733]"
        >
          {navItems.map((item) => {
            const isActive = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setMegaOpen(item.hasMega ?? null)}
                onClick={() => {
                  setMegaOpen(null);
                  onNavigate(item.id);
                }}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#0E0E10] ${
                  isActive ? 'text-[#0E0E10] font-medium' : ''
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 -bottom-0.5 h-[1px] bg-[#C5A059] transition-transform duration-200 origin-left ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Utility Icons + Primary Bag Action */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search diamonds"
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#141416] hover:text-[#A6823F] transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('compare')}
            aria-label={`Compare diamonds (${compareCount})`}
            className="hidden sm:flex items-center gap-1.5 h-10 px-2.5 text-xs text-[#141416] hover:text-[#A6823F] transition-colors whitespace-nowrap shrink-0"
          >
            <Scale className="w-[17px] h-[17px]" />
            <span className="tabular-nums">{compareCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('account')}
            aria-label={user ? `Account (${user.name})` : 'Client account'}
            className="hidden sm:flex items-center justify-center w-10 h-10 text-[#141416] hover:text-[#A6823F] transition-colors"
          >
            <User className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping bag (${cartCount} items)`}
            className="h-9 sm:h-10 px-2.5 sm:px-4 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.1em] sm:tracking-[0.12em] uppercase font-medium flex items-center gap-1.5 sm:gap-2 hover:bg-[#232328] transition-colors whitespace-nowrap shrink-0 luxury-shimmer"
          >
            <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C5A059]" />
            <span>Bag</span>
            <span className="tabular-nums text-[#DFC797]">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden w-9 h-9 flex items-center justify-center text-[#141416]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Persistent Search Bar Drawer */}
      {searchOpen && (
        <div className="border-t border-[#E4DFD5] bg-[#F9F8F5] py-3.5 px-3 sm:px-6 lg:px-8">
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-3xl mx-auto flex items-center gap-2 sm:gap-3"
          >
            <Search className="w-4 h-4 text-[#5C5852] shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search shape, carat, GIA/IGI #, or SKU..."
              aria-label="Search diamond inventory"
              autoFocus
              className="flex-1 min-w-0 bg-transparent border-b border-[#CFC8BC] py-2 text-sm text-[#141416] placeholder:text-[#7D776E] focus:outline-none focus:border-[#0E0E10]"
            />
            <button
              type="submit"
              className="px-3.5 sm:px-5 py-2 bg-[#0E0E10] text-[#F9F8F5] text-xs tracking-[0.1em] uppercase whitespace-nowrap shrink-0"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="p-2 text-[#5C5852] hover:text-[#0E0E10] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Desktop Mega Menu for Natural & Lab-Grown */}
      {megaOpen && (
        <div className="hidden lg:block absolute inset-x-0 top-full bg-[#F9F8F5] border-b border-[#E4DFD5] shadow-lg">
          <div className="max-w-[1360px] mx-auto px-8 py-8 grid grid-cols-12 gap-8">
            <div className="col-span-4 pr-6 border-r border-[#E4DFD5]">
              <p className="text-xs tracking-[0.14em] uppercase text-[#A6823F] mb-2">
                {megaOpen === 'natural' ? 'Earth-Formed Provenance' : 'Type IIa Cultivated'}
              </p>
              <h3 className="font-serif text-2xl text-[#0E0E10] mb-3">
                {megaOpen === 'natural' ? 'Natural Diamonds' : 'Lab-Grown Diamonds'}
              </h3>
              <p className="text-sm text-[#5C5852] leading-relaxed mb-5">
                {megaOpen === 'natural'
                  ? 'Kimberley-Process natural diamonds independently graded by GIA and HRD Antwerp, hand-vetted for optical fire.'
                  : 'Chemically and optically identical Type IIa diamonds cultivated with renewable energy—up to 70% greater carat value.'}
              </p>
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => {
                    const target = megaOpen;
                    setMegaOpen(null);
                    onNavigate(target);
                  }}
                  className="text-xs tracking-[0.12em] uppercase font-medium text-[#0E0E10] border-b border-[#C5A059] pb-1 hover:text-[#A6823F]"
                >
                  Explore All {megaOpen === 'natural' ? 'Natural' : 'Lab-Grown'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMegaOpen(null);
                    onNavigate('ring-builder');
                  }}
                  className="text-xs tracking-[0.12em] uppercase text-[#5C5852] hover:text-[#0E0E10]"
                >
                  Bespoke Ring Builder
                </button>
              </div>
            </div>

            <div className="col-span-8">
              <p className="text-xs tracking-[0.14em] uppercase text-[#5C5852] mb-4">
                Shop {megaOpen === 'natural' ? 'Natural' : 'Lab-Grown'} by Shape
              </p>
              <div className="grid grid-cols-5 gap-3">
                {DIAMOND_SHAPES.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => {
                      const targetType = megaOpen;
                      setMegaOpen(null);
                      onNavigate('catalog', { type: targetType, shape, category: 'diamond' });
                    }}
                    className="flex items-center gap-2.5 p-2.5 text-left border border-transparent hover:border-[#E4DFD5] hover:bg-white transition-colors"
                  >
                    <ShapeIcon shape={shape} className="w-6 h-6 text-[#A6823F] shrink-0" />
                    <span className="text-xs font-medium text-[#141416]">{shape}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E4DFD5] bg-[#F9F8F5] px-4 py-4 max-h-[calc(100dvh-72px)] overflow-y-auto shadow-xl">
          <div className="flex flex-col">
            {[
              { id: 'home' as AppRoute, label: 'Home' },
              { id: 'natural' as AppRoute, label: 'Natural Diamonds' },
              { id: 'lab-grown' as AppRoute, label: 'Lab-Grown Diamonds' },
              { id: 'ring-builder' as AppRoute, label: 'Bespoke Ring Builder' },
              { id: 'jewelry' as AppRoute, label: 'Fine Jewelry' },
              { id: 'catalog' as AppRoute, label: 'All Inventory' },
              { id: 'compare' as AppRoute, label: `Compare (${compareCount})` },
              { id: 'education' as AppRoute, label: 'Diamond Education' },
              { id: 'track-order' as AppRoute, label: 'Track Order' },
              { id: 'account' as AppRoute, label: user ? `Account (${user.name})` : 'Sign In / Account' },
              { id: 'contact' as AppRoute, label: 'Contact & Atelier' },
              { id: 'admin' as AppRoute, label: 'Admin Portal' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(item.id);
                }}
                className="text-left py-3 px-2 text-sm text-[#141416] border-b border-[#EAE5DC] last:border-b-0 hover:text-[#A6823F]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
