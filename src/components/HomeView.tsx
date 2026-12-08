import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import type { AppRoute, DiamondItem, SiteSettings } from '../types';
import { DIAMOND_SHAPES } from '../utils/diamondLogic';
import { api } from '../lib/api';
import { DiamondCard } from './DiamondCard';
import { LuxuryImage, ShapeIcon } from './ShapeIcon';

gsap.registerPlugin(ScrollTrigger);

interface HomeViewProps {
  diamonds: DiamondItem[];
  settings: SiteSettings;
  wishlistIds: number[];
  compareIds: number[];
  onNavigate: (
    route: AppRoute,
    opts?: { shape?: string; type?: 'all' | 'natural' | 'lab-grown'; category?: 'all' | 'diamond' | 'jewelry' }
  ) => void;
  onSelectDiamond: (diamond: DiamondItem) => void;
  onQuickView: (diamond: DiamondItem) => void;
  onToggleWishlist: (diamondId: number) => void;
  onToggleCompare: (diamond: DiamondItem) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  diamonds,
  settings,
  wishlistIds,
  compareIds,
  onNavigate,
  onSelectDiamond,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroBgRef = useRef<HTMLDivElement>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      if (heroBgRef.current) {
        gsap.to(heroBgRef.current, {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: {
            trigger: rootRef.current,
            start: 'top top',
            end: '600px top',
            scrub: true,
          },
        });
      }

      gsap.from('.reveal-section', {
        y: 22,
        opacity: 0,
        duration: 0.7,
        ease: 'power2.out',
        stagger: 0.12,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.reveal-section',
          start: 'top 92%',
          once: true,
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const featuredDiamonds = diamonds.filter((d) => d.featured).slice(0, 6);
  const naturalCount = diamonds.filter((d) => d.type === 'natural' && d.category === 'diamond').length;
  const labCount = diamonds.filter((d) => d.type === 'lab-grown' && d.category === 'diamond').length;

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterStatus('idle');
    try {
      await api.subscribeNewsletter(newsletterEmail);
      setNewsletterStatus('saved');
      setNewsletterMsg('Welcome to the Maison Valen Private Ledger.');
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterStatus('error');
      setNewsletterMsg(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  };

  return (
    <div ref={rootRef}>
      {/* 1. Full-Viewport Editorial Hero */}
      <section className="relative overflow-hidden bg-[#0E0E10] text-[#F9F8F5] min-h-[540px] sm:min-h-[600px] lg:min-h-[680px] flex items-end sm:items-center">
        <div
          ref={heroBgRef}
          className="absolute inset-0 will-change-transform"
          aria-hidden="true"
        >
          <LuxuryImage
            src={settings.heroImage}
            alt="Maison Valen certified natural and lab-grown loose diamonds on dark basalt"
            loading="eager"
            className="w-full h-full object-cover object-[72%_center] sm:object-center opacity-85 sm:opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E10]/95 via-[#0E0E10]/80 to-[#0E0E10]/45 lg:bg-gradient-to-r lg:from-[#0E0E10]/95 lg:via-[#0E0E10]/70 lg:to-[#0E0E10]/20" />
        </div>

        <div className="relative z-10 max-w-[1360px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-28">
          <div className="max-w-xl space-y-5 sm:space-y-6">
            <p className="text-[11px] sm:text-xs tracking-[0.2em] sm:tracking-[0.22em] uppercase text-[#DFC797]">
              Antwerp &amp; Geneva · Certified Atelier
            </p>
            <h1 className="font-serif text-[34px] sm:text-5xl lg:text-[58px] leading-[1.08] sm:leading-[1.06] font-normal tracking-[-0.01em] text-[#F9F8F5]">
              {settings.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-[#E2DDD4] sm:text-[#D6D1C8] leading-relaxed max-w-lg">
              {settings.heroSubtitle}
            </p>
            <div className="pt-2 sm:pt-3 flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => onNavigate('catalog', { type: 'all', category: 'diamond' })}
                className="w-full sm:w-auto justify-center px-7 py-3.5 bg-[#C5A059] text-[#0E0E10] text-xs tracking-[0.14em] uppercase font-semibold hover:bg-[#D5B470] transition-colors inline-flex items-center gap-2.5 luxury-shimmer whitespace-nowrap"
              >
                <span>{settings.heroCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ring-builder')}
                className="text-xs tracking-[0.14em] uppercase text-[#F9F8F5] border-b border-[#C5A059]/80 pb-1 hover:text-[#DFC797] transition-colors whitespace-nowrap"
              >
                Design a Bespoke Ring
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Shape (All 10 Shapes) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 border-b border-[#E4DFD5]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F] mb-2">
              Curated Silhouettes
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#0E0E10]">
              Shop by Diamond Shape
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalog', { type: 'all', category: 'diamond' })}
            className="text-xs tracking-[0.14em] uppercase text-[#141416] border-b border-[#0E0E10] pb-1 self-start sm:self-auto hover:text-[#A6823F] hover:border-[#A6823F] transition-colors"
          >
            View All {diamonds.length} Certified Pieces
          </button>
        </div>

        <div className="grid grid-cols-5 lg:grid-cols-10 gap-2 sm:gap-3">
          {DIAMOND_SHAPES.map((shape) => (
            <button
              key={shape}
              type="button"
              onClick={() => onNavigate('catalog', { shape, type: 'all', category: 'diamond' })}
              className="group flex flex-col items-center justify-center py-3.5 sm:py-5 px-1 sm:px-2 bg-white border border-[#E4DFD5] hover:border-[#C5A059] transition-all duration-200 hover:-translate-y-0.5"
            >
              <ShapeIcon
                shape={shape}
                className="w-7 h-7 sm:w-9 sm:h-9 text-[#3A3733] group-hover:text-[#A6823F] transition-colors mb-1.5 sm:mb-2.5"
              />
              <span className="text-[10px] sm:text-xs font-medium text-[#141416] truncate max-w-full">
                {shape}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Two Diamond Origins: Natural vs. Lab-Grown */}
      <section className="reveal-section max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          {/* Natural Diamonds */}
          <article className="bg-white border border-[#E4DFD5] flex flex-col">
            <div className="aspect-[4/3] overflow-hidden bg-[#F2EFE9]">
              <LuxuryImage
                src="/src/assets/images/natural_diamond_macro_1796711850741.jpg"
                alt="Natural round brilliant diamond on warm honed travertine stone"
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
            <div className="p-5 sm:p-8 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs tracking-[0.16em] uppercase text-[#A6823F] tabular-nums">
                  Natural Origin · {naturalCount} Certified Stones
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#0E0E10]">Natural Diamonds</h2>
                <p className="text-sm text-[#5C5852] leading-relaxed">
                  Formed over billions of years beneath the earth’s crust and sourced strictly under
                  the Kimberley Process from Botswana, Canada, and Namibia. Each stone is GIA or HRD
                  Antwerp certified for heirloom rarity and enduring generational value.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('natural')}
                className="self-start inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase font-medium text-[#0E0E10] border-b border-[#C5A059] pb-1.5 hover:text-[#A6823F] transition-colors"
              >
                <span>Explore Natural Diamonds</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>

          {/* Lab-Grown Diamonds */}
          <article className="bg-white border border-[#E4DFD5] flex flex-col">
            <div className="aspect-[4/3] overflow-hidden bg-[#F2EFE9]">
              <LuxuryImage
                src="/src/assets/images/lab_diamond_macro_1796711851962.jpg"
                alt="Type IIa lab-grown oval diamond on pale limestone with architectural shadow"
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
            <div className="p-5 sm:p-8 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs tracking-[0.16em] uppercase text-[#A6823F] tabular-nums">
                  Type IIa Cultivated · {labCount} Certified Stones
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#0E0E10]">Lab-Grown Diamonds</h2>
                <p className="text-sm text-[#5C5852] leading-relaxed">
                  Atomically, optically, and chemically identical to mined diamonds—cultivated via
                  CVD and HPHT in renewable-powered laboratories and certified by IGI, GCAL, and
                  GIA. Achieve 60–75% greater carat weight at comparable clarity and color.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('lab-grown')}
                className="self-start inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase font-medium text-[#0E0E10] border-b border-[#C5A059] pb-1.5 hover:text-[#A6823F] transition-colors"
              >
                <span>Explore Lab-Grown Diamonds</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* 4. Featured Certified Diamonds & Fine Jewelry — Obsidian "Velvet Tray" Contrast Band */}
      <section
        data-testid="obsidian-velvet-showcase"
        className="bg-[#0E0E10] text-[#F9F8F5] border-y border-[#24242C] py-20 lg:py-24"
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12 pb-6 border-b border-[#24242C]">
            <div>
              <p className="text-xs tracking-[0.18em] uppercase text-[#C5A059] mb-2">
                Vault Selection · Obsidian Presentation
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#F9F8F5]">
                Featured Certified Stones &amp; Creations
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => onNavigate('ring-builder')}
                className="text-xs tracking-[0.14em] uppercase text-[#DFC797] hover:text-[#F9F8F5] transition-colors whitespace-nowrap"
              >
                Bespoke Ring Builder
              </button>
              <button
                type="button"
                onClick={() => onNavigate('jewelry')}
                className="text-xs tracking-[0.14em] uppercase text-[#B8B2A7] hover:text-[#F9F8F5] transition-colors whitespace-nowrap"
              >
                Fine Jewelry
              </button>
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="text-xs tracking-[0.14em] uppercase font-medium text-[#F9F8F5] border-b border-[#C5A059] pb-1 hover:text-[#DFC797] transition-colors whitespace-nowrap"
              >
                Full Inventory
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {featuredDiamonds.map((item) => (
              <DiamondCard
                key={item.id}
                diamond={item}
                currencySymbol={settings.currencySymbol}
                isWishlisted={wishlistIds.includes(item.id)}
                isCompared={compareIds.includes(item.id)}
                variant="dark"
                onSelect={onSelectDiamond}
                onQuickView={onQuickView}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Why Choose Maison Valen & Independent Certification Trust + Testimonials */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F]">
              The Maison Standard
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#0E0E10]">
              Independent Grading, Uncompromising Transparency
            </h2>
            <p className="text-sm text-[#5C5852] leading-relaxed">
              Fewer than 2% of graded stones we inspect in Antwerp meet our internal optical
              proportion tolerances. Every loose diamond and finished piece ships with verifiable
              laboratory documentation and full door-to-door armored transit insurance.
            </p>
            <div className="pt-4 flex flex-wrap items-center gap-6 text-xs tracking-[0.18em] uppercase font-mono text-[#3A3733]">
              <span>GIA</span>
              <span aria-hidden="true">·</span>
              <span>IGI</span>
              <span aria-hidden="true">·</span>
              <span>HRD ANTWERP</span>
              <span aria-hidden="true">·</span>
              <span>GCAL 8X</span>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              {
                num: '01.',
                title: '100% Certified Provenance',
                body: 'Every diamond includes a laser-inscribed GIA, IGI, HRD, or GCAL dossier verifiable directly with the issuing laboratory.',
              },
              {
                num: '02.',
                title: 'Complimentary Insured Delivery',
                body: 'Fully insured Brink’s and FedEx Priority armored courier delivery worldwide on all orders over $2,500.',
              },
              {
                num: '03.',
                title: '30-Day Inspection & Returns',
                body: 'Examine your stone in natural daylight at home with complimentary return shipping and zero restocking fees.',
              },
              {
                num: '04.',
                title: 'Private Gemologist Consultations',
                body: 'Schedule a 1-on-1 live macro loupe session with our GIA-trained gemologists in Antwerp or Geneva.',
              },
            ].map((pillar) => (
              <div key={pillar.num} className="bg-white border border-[#E4DFD5] p-6 space-y-2.5">
                <p className="font-mono text-xs text-[#A6823F]">{pillar.num}</p>
                <h3 className="font-serif text-xl text-[#0E0E10]">{pillar.title}</h3>
                <p className="text-sm text-[#5C5852] leading-relaxed">{pillar.body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Attributable Client Testimonials adjacent to Trust Pillars */}
        <div className="pt-12 border-t border-[#E4DFD5]">
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823F] mb-2">
            Client Impressions
          </p>
          <h2 className="font-serif text-3xl text-[#0E0E10] mb-10">
            Trusted by Collectors Worldwide
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {settings.testimonials.map((t) => (
              <blockquote
                key={t.id}
                className="bg-white border border-[#E4DFD5] p-7 flex flex-col justify-between gap-6"
              >
                <p className="font-serif text-lg leading-relaxed text-[#141416] italic">
                  “{t.quote}”
                </p>
                <footer className="pt-4 border-t border-[#EAE5DC]">
                  <p className="text-sm font-medium text-[#0E0E10]">{t.author}</p>
                  <p className="text-xs text-[#5C5852] mt-0.5">
                    {t.role} · {t.location}
                  </p>
                  <p className="text-xs text-[#A6823F] mt-1.5">{t.piece}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Private List Newsletter */}
      <section className="bg-[#0E0E10] text-[#F9F8F5] py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <ShieldCheck className="w-6 h-6 text-[#C5A059] mx-auto" />
          <h2 className="font-serif text-3xl sm:text-4xl font-normal">
            Join the Antwerp Private Ledger
          </h2>
          <p className="text-sm text-[#B8B2A7] max-w-xl mx-auto">
            Receive early access to newly certified investment-grade natural parcels, bespoke
            atelier releases, and private viewing invitations.
          </p>
          <form
            onSubmit={handleNewsletter}
            className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-lg mx-auto"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address for private newsletter"
              className="flex-1 bg-[#1A1A1E] border border-[#323238] px-4 py-3 text-sm text-[#F9F8F5] placeholder:text-[#8E8980] focus:outline-none focus:border-[#C5A059]"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-[#C5A059] text-[#0E0E10] text-xs tracking-[0.14em] uppercase font-semibold hover:bg-[#D5B470] transition-colors whitespace-nowrap shrink-0"
            >
              Subscribe
            </button>
          </form>
          {newsletterStatus === 'saved' && (
            <p className="text-xs text-[#DFC797] inline-flex items-center gap-1.5 justify-center">
              <Check className="w-3.5 h-3.5" /> {newsletterMsg}
            </p>
          )}
          {newsletterStatus === 'error' && (
            <p className="text-xs text-red-400">{newsletterMsg}</p>
          )}
        </div>
      </section>
    </div>
  );
};
