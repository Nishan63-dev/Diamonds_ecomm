import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Copy,
  Download,
  FileSpreadsheet,
  Gem,
  Layers,
  LogOut,
  Pencil,
  Plus,
  Printer,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  AttributeRecord,
  CollectionRecord,
  ConsultationRecord,
  Coupon,
  DiamondItem,
  OrderRecord,
  OrderStatus,
  SiteSettings,
  UserProfile,
  UserRole,
} from '../types';
import { diamondsToCsv, formatCurrency, getEffectivePrice } from '../utils/diamondLogic';
import { api, setAuthToken } from '../lib/api';
import { AdminDiamondModal } from './AdminDiamondModal';

interface AdminPanelProps {
  user: UserProfile | null;
  diamonds: DiamondItem[];
  attributes: AttributeRecord[];
  collections: CollectionRecord[];
  settings: SiteSettings;
  onAuthSuccess: (user: UserProfile, token: string) => void;
  onLogout: () => void;
  onRefreshStorefront: () => Promise<void>;
  onBackToStorefront: () => void;
}

type AdminSection =
  | 'dashboard'
  | 'diamonds'
  | 'attributes'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'settings';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  user,
  diamonds,
  attributes,
  collections,
  settings,
  onAuthSuccess,
  onLogout,
  onRefreshStorefront,
  onBackToStorefront,
}) => {
  const [bootstrap, setBootstrap] = useState<{ claimed: boolean; hasEnvPasscode: boolean } | null>(
    null
  );
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', passcode: '' });
  const [authError, setAuthError] = useState('');
  const [section, setSection] = useState<AdminSection>('dashboard');

  const [dashboard, setDashboard] = useState<Awaited<ReturnType<typeof api.getAdminDashboard>> | null>(
    null
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);

  // Inventory controls
  const [searchInv, setSearchInv] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [editingDiamond, setEditingDiamond] = useState<DiamondItem | null | 'new'>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvResult, setCsvResult] = useState<string>('');
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [toast, setToast] = useState('');

  // Sub-forms
  const [newAttr, setNewAttr] = useState({ groupName: 'shape', value: '' });
  const [newCol, setNewCol] = useState({ name: '', description: '', typeFilter: 'all' });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discountType: 'percent' as 'percent' | 'fixed',
    discountValue: 10,
    minOrder: 1000,
  });
  const [newTeam, setNewTeam] = useState({
    name: '',
    email: '',
    password: '',
    role: 'manager' as UserRole,
  });
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(settings);

  const isAdmin = user !== null && ['super_admin', 'manager', 'staff'].includes(user.role);
  const isManagerPlus = user !== null && ['super_admin', 'manager'].includes(user.role);
  const isSuperAdmin = user?.role === 'super_admin';

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    api.getBootstrapStatus().then(setBootstrap).catch(() => {});
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAdminData = async () => {
    if (!isAdmin) return;
    try {
      const [dash, ord, cons] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminOrders(),
        api.getAdminConsultations(),
      ]);
      setDashboard(dash);
      setOrders(ord);
      setConsultations(cons);

      if (isManagerPlus) {
        const [cp, us] = await Promise.all([api.getAdminCoupons(), api.getAdminUsers()]);
        setCoupons(cp);
        setUsers(us);
      }
    } catch {
      // Handled gracefully per view
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [user?.id, user?.role]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await api.claimAdmin({
        name: authForm.name,
        email: authForm.email,
        password: authForm.password,
      });
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to initialize Super Admin.');
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res =
        bootstrap?.hasEnvPasscode && authForm.passcode
          ? await api.loginWithPasscode(authForm.passcode)
          : await api.login({ email: authForm.email, password: authForm.password });
      if (res.user.role === 'customer') {
        setAuthError('This account does not have Admin panel privileges.');
        return;
      }
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid credentials.');
    }
  };

  // --- AUTH GATE (First-run Claim or Admin Sign-In) ---
  if (!isAdmin) {
    const showClaim = bootstrap && !bootstrap.claimed && !bootstrap.hasEnvPasscode;
    return (
      <div className="min-h-screen bg-[#0E0E10] text-[#F9F8F5] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#16161A] border border-[#2C2C33] p-8 space-y-6">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="text-xs text-[#DFC797] inline-flex items-center gap-1.5 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Storefront
            </button>
            <p className="text-xs tracking-[0.2em] uppercase text-[#C5A059] pt-2">
              Maison Valen · Secure Atelier Portal
            </p>
            <h1 className="font-serif text-3xl text-white">
              {showClaim ? 'Claim Super Admin Account' : 'Atelier Admin Sign In'}
            </h1>
            <p className="text-xs text-[#A9A297] leading-relaxed">
              {showClaim
                ? 'First-run setup: create the primary Super Admin credentials to lock and administer your diamond vault.'
                : 'Sign in with a Super Admin, Manager, or Staff account.'}
            </p>
          </div>

          {showClaim ? (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div>
                <label className="block text-xs text-[#B8B2A7] mb-1" htmlFor="claim-name">
                  Director Full Name *
                </label>
                <input
                  id="claim-name"
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  placeholder="Atelier Director"
                  className="w-full bg-[#0E0E10] border border-[#32323A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B8B2A7] mb-1" htmlFor="claim-email">
                  Super Admin Email *
                </label>
                <input
                  id="claim-email"
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="director@maisonvalen.com"
                  className="w-full bg-[#0E0E10] border border-[#32323A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B8B2A7] mb-1" htmlFor="claim-pw">
                  Password (min. 8 characters) *
                </label>
                <input
                  id="claim-pw"
                  type="password"
                  required
                  minLength={8}
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#32323A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              {authError && <p className="text-xs text-red-400">{authError}</p>}
              <button
                type="submit"
                className="w-full py-3.5 bg-[#C5A059] text-[#0E0E10] text-xs tracking-[0.14em] uppercase font-semibold hover:bg-[#D5B470]"
              >
                Initialize Super Admin
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              {bootstrap?.hasEnvPasscode && (
                <div>
                  <label className="block text-xs text-[#B8B2A7] mb-1" htmlFor="adm-pass">
                    Master Admin Passcode
                  </label>
                  <input
                    id="adm-pass"
                    type="password"
                    value={authForm.passcode}
                    onChange={(e) => setAuthForm({ ...authForm, passcode: e.target.value })}
                    className="w-full bg-[#0E0E10] border border-[#32323A] px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs text-[#B8B2A7] mb-1" htmlFor="adm-email">
                  Email Address
                </label>
                <input
                  id="adm-email"
                  type="email"
                  required={!bootstrap?.hasEnvPasscode}
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#32323A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B8B2A7] mb-1" htmlFor="adm-pw">
                  Password
                </label>
                <input
                  id="adm-pw"
                  type="password"
                  required={!bootstrap?.hasEnvPasscode}
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#32323A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              {authError && <p className="text-xs text-red-400">{authError}</p>}
              <button
                type="submit"
                className="w-full py-3.5 bg-[#C5A059] text-[#0E0E10] text-xs tracking-[0.14em] uppercase font-semibold hover:bg-[#D5B470]"
              >
                Sign In to Admin Portal
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // --- ADMIN ACTION HANDLERS ---

  const handleSaveDiamond = async (payload: Partial<DiamondItem>, existingId?: number) => {
    if (existingId) {
      await api.updateDiamond(existingId, payload);
      showToast('Diamond record updated.');
    } else {
      await api.createDiamond(payload);
      showToast('New certified diamond added to vault.');
    }
    await onRefreshStorefront();
    await loadAdminData();
  };

  const handleDuplicate = async (id: number) => {
    await api.duplicateDiamond(id);
    await onRefreshStorefront();
    await loadAdminData();
    showToast('Diamond duplicated.');
  };

  const handleDeleteDiamond = async (id: number) => {
    await api.deleteDiamond(id);
    await onRefreshStorefront();
    await loadAdminData();
    showToast('Diamond deleted.');
  };

  const handleBulkAction = async (action: string) => {
    if (selectedIds.length === 0) return;
    await api.bulkDiamondAction(selectedIds, action);
    setSelectedIds([]);
    await onRefreshStorefront();
    await loadAdminData();
    showToast(`Applied bulk action to ${selectedIds.length} item(s).`);
  };

  const handleExportCsv = () => {
    const csv = diamondsToCsv(diamonds);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maison-valen-diamonds-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported full diamond inventory to CSV.');
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.importDiamondsCsv(csvText);
      setCsvResult(
        `Imported ${res.imported} diamond(s).${
          res.errors.length > 0 ? ` Skipped ${res.errors.length} invalid row(s).` : ''
        }`
      );
      await onRefreshStorefront();
      await loadAdminData();
    } catch (err) {
      setCsvResult(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  const handleOrderStatus = async (id: number, status: OrderStatus) => {
    const updated = await api.updateOrderStatus(id, status);
    setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
    await loadAdminData();
    showToast(`Order ${updated.orderNumber} updated to ${status.replace('_', ' ')}.`);
  };

  const handleAddAttr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAttr.value.trim()) return;
    await api.addAttribute(newAttr.groupName, newAttr.value.trim());
    setNewAttr({ ...newAttr, value: '' });
    await onRefreshStorefront();
    showToast('Attribute added.');
  };

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.addCollection(newCol);
    setNewCol({ name: '', description: '', typeFilter: 'all' });
    await onRefreshStorefront();
    showToast('Collection added.');
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createCoupon(newCoupon);
    setNewCoupon({ code: '', discountType: 'percent', discountValue: 10, minOrder: 1000 });
    await loadAdminData();
    showToast('Coupon created.');
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createTeamMember(newTeam);
    setNewTeam({ name: '', email: '', password: '', role: 'manager' });
    await loadAdminData();
    showToast('Team account created.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.updateSettings(settingsDraft);
    await onRefreshStorefront();
    showToast('Storefront homepage & settings saved.');
  };

  const filteredDiamonds = diamonds.filter((d) => {
    const q = searchInv.trim().toLowerCase();
    if (!q) return true;
    return (
      d.sku.toLowerCase().includes(q) ||
      d.title.toLowerCase().includes(q) ||
      d.shape.toLowerCase().includes(q) ||
      d.type.toLowerCase().includes(q) ||
      d.certNumber.toLowerCase().includes(q)
    );
  });

  const navLinks: { id: AdminSection; label: string; icon: React.ReactNode; show: boolean }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4" />, show: true },
    { id: 'diamonds', label: 'Diamonds & Jewelry', icon: <Gem className="w-4 h-4" />, show: true },
    { id: 'orders', label: 'Orders & Invoices', icon: <ShoppingBag className="w-4 h-4" />, show: true },
    { id: 'attributes', label: 'Attributes & Collections', icon: <Layers className="w-4 h-4" />, show: isManagerPlus },
    { id: 'coupons', label: 'Coupons & Discounts', icon: <Tag className="w-4 h-4" />, show: isManagerPlus },
    { id: 'customers', label: 'Clients & Consultations', icon: <Users className="w-4 h-4" />, show: true },
    { id: 'settings', label: 'Homepage, Settings & Roles', icon: <Settings className="w-4 h-4" />, show: isSuperAdmin },
  ];

  const maxRev = Math.max(
    1,
    ...(dashboard?.revenueChart.map((m) => m.revenue) ?? [1])
  );

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#141416] flex flex-col lg:flex-row">
      {/* Sidebar (Compact horizontal bar on mobile, fixed 256px sidebar on lg+) */}
      <aside className="w-full lg:w-[256px] bg-[#0E0E10] text-[#D6D1C8] shrink-0 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#242429]">
        <div>
          <div className="px-4 sm:px-6 py-4 lg:py-5 border-b border-[#242429] flex items-center justify-between gap-3 lg:block">
            <div className="min-w-0">
              <p className="font-serif text-lg lg:text-xl tracking-[0.16em] uppercase text-white truncate">
                {settings.storeName}
              </p>
              <p className="text-[10px] lg:text-[11px] uppercase tracking-[0.14em] text-[#C5A059] mt-0.5 lg:mt-1 truncate">
                {user.role.replace('_', ' ')} · {user.name}
              </p>
            </div>
            <div className="flex items-center gap-2 lg:hidden shrink-0">
              <button
                type="button"
                onClick={onBackToStorefront}
                className="px-2.5 py-1.5 border border-[#32323A] text-[11px] text-[#DFC797] hover:bg-[#1A1A1F] inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3 h-3" /> Store
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                className="p-1.5 border border-[#32323A] text-[#9E988E] hover:text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <nav
            aria-label="Admin sections"
            className="flex lg:flex-col overflow-x-auto lg:overflow-visible p-2 lg:p-3 gap-1 lg:gap-0 lg:space-y-1"
          >
            {navLinks
              .filter((l) => l.show)
              .map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSection(l.id)}
                  className={`shrink-0 lg:w-full flex items-center gap-2 lg:gap-3 px-3 lg:px-3.5 py-2 lg:py-2.5 text-xs tracking-[0.04em] transition-colors whitespace-nowrap ${
                    section === l.id
                      ? 'bg-[#1D1D22] text-white border-b-2 lg:border-b-0 lg:border-r-2 border-[#C5A059]'
                      : 'text-[#A9A297] hover:text-white hover:bg-[#17171B]'
                  }`}
                >
                  {l.icon}
                  <span className="lg:truncate">{l.label}</span>
                </button>
              ))}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-[#242429] space-y-2">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="w-full px-3.5 py-2 border border-[#32323A] text-xs text-[#DFC797] hover:bg-[#1A1A1F] flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> View Live Storefront
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-3.5 py-2 text-xs text-[#9E988E] hover:text-white flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract (Breadcrumb left + primary action right) */}
        <header className="bg-white border-b border-[#E4DFD5] px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="text-xs text-[#5C5852] truncate">
            Atelier Admin <span className="mx-1.5">/</span>
            <span className="text-[#0E0E10] font-medium capitalize">{section}</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {toast && (
              <span className="hidden sm:inline text-xs text-[#A6823F] font-medium">{toast}</span>
            )}
            {isManagerPlus && (
              <button
                type="button"
                onClick={() => setEditingDiamond('new')}
                className="px-3 sm:px-4 py-2 bg-[#0E0E10] text-white text-xs tracking-[0.08em] sm:tracking-[0.1em] uppercase inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[#C5A059]" /> Add Diamond
              </button>
            )}
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8 flex-1 overflow-x-auto">
          {/* 1. DASHBOARD */}
          {section === 'dashboard' && dashboard && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  {
                    label: 'Total Vault Revenue',
                    value: formatCurrency(dashboard.totalRevenue, settings.currencySymbol),
                    sub: `${dashboard.orderCount} total orders`,
                  },
                  {
                    label: 'Average Order Value',
                    value: formatCurrency(dashboard.avgOrderValue, settings.currencySymbol),
                    sub: 'Insured transactions',
                  },
                  {
                    label: 'Certified Inventory',
                    value: `${dashboard.counts.totalDiamonds} pcs`,
                    sub: `${dashboard.counts.naturalCount} Natural · ${dashboard.counts.labGrownCount} Lab-Grown`,
                  },
                  {
                    label: 'Low Stock / Unique',
                    value: `${dashboard.lowStock.length} stones`,
                    sub: `${dashboard.counts.pendingConsultations} new consultations`,
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-[#E4DFD5] p-5 space-y-1.5">
                    <p className="text-xs uppercase tracking-[0.1em] text-[#5C5852]">{kpi.label}</p>
                    <p className="font-serif text-3xl text-[#0E0E10] tabular-nums">{kpi.value}</p>
                    <p className="text-xs text-[#7D776E] tabular-nums">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {/* Revenue Bar Chart + Top Pieces */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-[#E4DFD5] p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-2xl text-[#0E0E10]">6-Month Revenue Ledger</h2>
                    <span className="text-xs font-mono text-[#5C5852]">USD</span>
                  </div>
                  <div className="grid grid-cols-6 gap-4 items-end h-52 pt-4">
                    {dashboard.revenueChart.map((pt) => {
                      const pct = Math.max(8, Math.round((pt.revenue / maxRev) * 100));
                      return (
                        <div key={pt.month} className="flex flex-col items-center gap-2 h-full justify-end">
                          <span className="text-[11px] font-mono tabular-nums text-[#5C5852]">
                            {pt.revenue > 0 ? `$${Math.round(pt.revenue / 1000)}k` : '$0'}
                          </span>
                          <div className="w-full max-w-[44px] bg-[#F2EFE9] flex items-end h-36">
                            <div
                              className="w-full bg-[#0E0E10] border-t-2 border-[#C5A059] transition-all duration-300"
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs text-[#5C5852]">{pt.month}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E4DFD5] p-6 space-y-4">
                  <h2 className="font-serif text-2xl text-[#0E0E10]">Top Vault Pieces</h2>
                  <div className="divide-y divide-[#EFECE6] text-xs">
                    {dashboard.topProducts.map((p) => (
                      <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#0E0E10] truncate">{p.title}</p>
                          <p className="text-[#5C5852]">
                            {p.sku} · {p.type} · {p.certLab}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums font-medium shrink-0">
                          {formatCurrency(getEffectivePrice(p), settings.currencySymbol)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent Orders & Low Stock */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E4DFD5] p-6 space-y-4">
                  <h2 className="font-serif text-2xl text-[#0E0E10]">Recent Orders</h2>
                  <div className="divide-y divide-[#EFECE6] text-xs tabular-nums">
                    {dashboard.recentOrders.slice(0, 5).map((o) => (
                      <div key={o.id} className="py-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-[#A6823F]">{o.orderNumber}</p>
                          <p className="text-[#0E0E10] font-medium">{o.customerName}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">
                            {formatCurrency(o.total, settings.currencySymbol)}
                          </p>
                          <p className="text-[#5C5852] capitalize">{o.status.replace('_', ' ')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-[#E4DFD5] p-6 space-y-4">
                  <h2 className="font-serif text-2xl text-[#0E0E10]">Single-Stone Vault Watchlist</h2>
                  <div className="divide-y divide-[#EFECE6] text-xs tabular-nums">
                    {dashboard.lowStock.slice(0, 5).map((d) => (
                      <div key={d.id} className="py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-[#0E0E10] truncate">{d.title}</p>
                          <p className="text-[#5C5852]">
                            {d.sku} · {d.carat.toFixed(2)} ct {d.shape}
                          </p>
                        </div>
                        <span className="text-[#A6823F] font-medium shrink-0">
                          Qty: {d.stockQty}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. DIAMOND INVENTORY MANAGEMENT */}
          {section === 'diamonds' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E4DFD5] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    value={searchInv}
                    onChange={(e) => setSearchInv(e.target.value)}
                    placeholder="Search SKU, title, shape, cert #..."
                    className="border border-[#E4DFD5] px-3 py-2 text-xs w-64 bg-[#F9F8F5]"
                  />
                  {selectedIds.length > 0 && isManagerPlus && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#5C5852] tabular-nums">
                        {selectedIds.length} selected:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('feature')}
                        className="px-2.5 py-1.5 border border-[#E4DFD5] hover:border-[#0E0E10]"
                      >
                        Feature
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('mark_sold')}
                        className="px-2.5 py-1.5 border border-[#E4DFD5] hover:border-[#0E0E10]"
                      >
                        Mark Sold
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('mark_available')}
                        className="px-2.5 py-1.5 border border-[#E4DFD5] hover:border-[#0E0E10]"
                      >
                        Mark Available
                      </button>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleBulkAction('delete')}
                          className="px-2.5 py-1.5 border border-red-300 text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 border border-[#E4DFD5] text-xs inline-flex items-center gap-1.5 hover:border-[#0E0E10]"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  {isManagerPlus && (
                    <button
                      type="button"
                      onClick={() => {
                        setCsvResult('');
                        setCsvModalOpen(true);
                      }}
                      className="px-3.5 py-2 border border-[#E4DFD5] text-xs inline-flex items-center gap-1.5 hover:border-[#0E0E10]"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Import CSV
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#E4DFD5] overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-xs">
                  <thead className="bg-[#FAF9F6] border-b border-[#E4DFD5] text-[#5C5852] uppercase tracking-[0.08em]">
                    <tr>
                      <th className="p-3 w-10">
                        <input
                          type="checkbox"
                          aria-label="Select all diamonds"
                          checked={
                            filteredDiamonds.length > 0 &&
                            selectedIds.length === filteredDiamonds.length
                          }
                          onChange={(e) =>
                            setSelectedIds(
                              e.target.checked ? filteredDiamonds.map((d) => d.id) : []
                            )
                          }
                        />
                      </th>
                      <th className="p-3">SKU</th>
                      <th className="p-3">Piece</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">4Cs / Lab</th>
                      <th className="p-3 text-right">Price</th>
                      <th className="p-3 text-right">Stock</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] tabular-nums">
                    {filteredDiamonds.map((d) => (
                      <tr key={d.id} className="hover:bg-[#FAF9F6]">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${d.sku}`}
                            checked={selectedIds.includes(d.id)}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked
                                  ? [...prev, d.id]
                                  : prev.filter((id) => id !== d.id)
                              )
                            }
                          />
                        </td>
                        <td className="p-3 font-mono text-[#5C5852]">{d.sku}</td>
                        <td className="p-3 font-medium text-[#0E0E10]">
                          {d.title}
                          {d.featured && (
                            <span className="ml-2 text-[10px] uppercase tracking-[0.1em] text-[#A6823F]">
                              Featured
                            </span>
                          )}
                        </td>
                        <td className="p-3 capitalize">{d.type}</td>
                        <td className="p-3">
                          {d.carat.toFixed(2)}ct · {d.shape} · {d.color} · {d.clarity} · {d.certLab}
                        </td>
                        <td className="p-3 text-right font-medium">
                          {formatCurrency(getEffectivePrice(d), settings.currencySymbol)}
                        </td>
                        <td className="p-3 text-right">{d.stockQty}</td>
                        <td className="p-3 capitalize">{d.status}</td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {isManagerPlus && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditingDiamond(d)}
                                  aria-label={`Edit ${d.sku}`}
                                  className="p-1 text-[#5C5852] hover:text-[#0E0E10]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicate(d.id)}
                                  aria-label={`Duplicate ${d.sku}`}
                                  className="p-1 text-[#5C5852] hover:text-[#0E0E10]"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteDiamond(d.id)}
                                aria-label={`Delete ${d.sku}`}
                                className="p-1 text-[#5C5852] hover:text-red-700"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. ORDERS & INVOICES */}
          {section === 'orders' && (
            <div className="bg-white border border-[#E4DFD5] overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E4DFD5] text-[#5C5852] uppercase tracking-[0.08em]">
                  <tr>
                    <th className="p-3.5">Order #</th>
                    <th className="p-3.5">Client</th>
                    <th className="p-3.5">Items</th>
                    <th className="p-3.5 text-right">Total</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Invoice &amp; Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] tabular-nums">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAF9F6]">
                      <td className="p-3.5 font-mono text-[#A6823F]">{o.orderNumber}</td>
                      <td className="p-3.5">
                        <p className="font-medium text-[#0E0E10]">{o.customerName}</p>
                        <p className="text-[#5C5852]">{o.customerEmail}</p>
                      </td>
                      <td className="p-3.5 max-w-xs truncate">
                        {o.items.map((i) => `${i.title} (×${i.quantity})`).join(', ')}
                      </td>
                      <td className="p-3.5 text-right font-medium">
                        {formatCurrency(o.total, settings.currencySymbol)}
                      </td>
                      <td className="p-3.5">
                        <select
                          aria-label={`Order status for ${o.orderNumber}`}
                          value={o.status}
                          onChange={(e) =>
                            handleOrderStatus(o.id, e.target.value as OrderStatus)
                          }
                          className="border border-[#E4DFD5] bg-white px-2 py-1 text-xs"
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="insured_transit">Insured Transit</option>
                          <option value="delivered">Delivered</option>
                          <option value="refunded">Refunded</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(o)}
                          className="px-2.5 py-1 border border-[#E4DFD5] hover:border-[#0E0E10] inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" /> Invoice
                        </button>
                        {o.status !== 'refunded' && isManagerPlus && (
                          <button
                            type="button"
                            onClick={() => handleOrderStatus(o.id, 'refunded')}
                            className="px-2.5 py-1 border border-red-200 text-red-700 hover:bg-red-50"
                          >
                            Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 4. ATTRIBUTES & COLLECTIONS */}
          {section === 'attributes' && isManagerPlus && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E4DFD5] p-6 space-y-5">
                <h2 className="font-serif text-2xl text-[#0E0E10]">Diamond Grading Attributes</h2>
                <form onSubmit={handleAddAttr} className="flex gap-2 text-xs">
                  <select
                    value={newAttr.groupName}
                    onChange={(e) => setNewAttr({ ...newAttr, groupName: e.target.value })}
                    className="border border-[#E4DFD5] px-2.5 py-2 bg-white"
                  >
                    <option value="shape">Shape</option>
                    <option value="color">Color</option>
                    <option value="clarity">Clarity</option>
                    <option value="cut">Cut</option>
                    <option value="lab">Certification Lab</option>
                    <option value="metal">Metal</option>
                  </select>
                  <input
                    required
                    value={newAttr.value}
                    onChange={(e) => setNewAttr({ ...newAttr, value: e.target.value })}
                    placeholder="New attribute value..."
                    className="flex-1 border border-[#E4DFD5] px-3 py-2"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0E0E10] text-white uppercase tracking-[0.1em]"
                  >
                    Add
                  </button>
                </form>

                <div className="space-y-4">
                  {(['shape', 'color', 'clarity', 'cut', 'lab', 'metal'] as const).map((group) => (
                    <div key={group} className="border-t border-[#EFECE6] pt-3">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#A6823F] mb-2">
                        {group}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {attributes
                          .filter((a) => a.groupName === group)
                          .map((a) => (
                            <span
                              key={a.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F9F8F5] border border-[#E4DFD5] text-xs"
                            >
                              {a.value}
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.deleteAttribute(a.id);
                                  await onRefreshStorefront();
                                }}
                                aria-label={`Remove ${a.value}`}
                                className="text-[#7D776E] hover:text-red-700"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E4DFD5] p-6 space-y-5">
                <h2 className="font-serif text-2xl text-[#0E0E10]">Curated Collections</h2>
                <form onSubmit={handleAddCollection} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      placeholder="Collection Name"
                      value={newCol.name}
                      onChange={(e) => setNewCol({ ...newCol, name: e.target.value })}
                      className="border border-[#E4DFD5] px-3 py-2"
                    />
                    <select
                      value={newCol.typeFilter}
                      onChange={(e) => setNewCol({ ...newCol, typeFilter: e.target.value })}
                      className="border border-[#E4DFD5] px-3 py-2 bg-white"
                    >
                      <option value="all">All Types</option>
                      <option value="natural">Natural Only</option>
                      <option value="lab-grown">Lab-Grown Only</option>
                      <option value="jewelry">Fine Jewelry</option>
                    </select>
                  </div>
                  <input
                    placeholder="Editorial description..."
                    value={newCol.description}
                    onChange={(e) => setNewCol({ ...newCol, description: e.target.value })}
                    className="w-full border border-[#E4DFD5] px-3 py-2"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0E0E10] text-white uppercase tracking-[0.1em]"
                  >
                    Add Collection
                  </button>
                </form>

                <div className="divide-y divide-[#EFECE6] text-xs">
                  {collections.map((c) => (
                    <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-[#0E0E10]">{c.name}</p>
                        <p className="text-[#5C5852] mt-0.5">{c.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteCollection(c.id);
                          await onRefreshStorefront();
                        }}
                        aria-label={`Delete ${c.name}`}
                        className="text-[#7D776E] hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. COUPONS */}
          {section === 'coupons' && isManagerPlus && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateCoupon}
                className="lg:col-span-5 bg-white border border-[#E4DFD5] p-6 space-y-4 text-xs"
              >
                <h2 className="font-serif text-2xl text-[#0E0E10]">Create Privilege Code</h2>
                <input
                  required
                  placeholder="Code (e.g. PRIVATE15)"
                  value={newCoupon.code}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
                  }
                  className="w-full border border-[#E4DFD5] px-3 py-2 font-mono"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={newCoupon.discountType}
                    onChange={(e) =>
                      setNewCoupon({
                        ...newCoupon,
                        discountType: e.target.value as 'percent' | 'fixed',
                      })
                    }
                    className="border border-[#E4DFD5] px-3 py-2 bg-white"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="fixed">Fixed Amount ($)</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newCoupon.discountValue}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })
                    }
                    className="border border-[#E4DFD5] px-3 py-2 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#5C5852] mb-1">Minimum Order (USD)</label>
                  <input
                    type="number"
                    min="0"
                    value={newCoupon.minOrder}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, minOrder: Number(e.target.value) })
                    }
                    className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0E0E10] text-white uppercase tracking-[0.12em]"
                >
                  Create Coupon
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-[#E4DFD5] p-6">
                <h2 className="font-serif text-2xl text-[#0E0E10] mb-4">Active &amp; Archived Codes</h2>
                <div className="divide-y divide-[#EFECE6] text-xs tabular-nums">
                  {coupons.map((c) => (
                    <div key={c.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-mono font-medium text-[#0E0E10]">{c.code}</p>
                        <p className="text-[#5C5852]">
                          {c.discountType === 'percent'
                            ? `${c.discountValue}% off`
                            : `${formatCurrency(c.discountValue, settings.currencySymbol)} off`}{' '}
                          · Min {formatCurrency(c.minOrder, settings.currencySymbol)} · Used{' '}
                          {c.usesCount}×
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.toggleCoupon(c.id, !c.active);
                            await loadAdminData();
                          }}
                          className={`px-3 py-1 border ${
                            c.active
                              ? 'border-[#C5A059] text-[#0E0E10]'
                              : 'border-[#E4DFD5] text-[#7D776E]'
                          }`}
                        >
                          {c.active ? 'Active' : 'Paused'}
                        </button>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteCoupon(c.id);
                              await loadAdminData();
                            }}
                            aria-label={`Delete coupon ${c.code}`}
                            className="p-1 text-[#7D776E] hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. CUSTOMERS & CONSULTATIONS */}
          {section === 'customers' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E4DFD5] p-6 space-y-4">
                <h2 className="font-serif text-2xl text-[#0E0E10]">Private Consultation Requests</h2>
                <div className="divide-y divide-[#EFECE6] text-xs">
                  {consultations.map((c) => (
                    <div key={c.id} className="py-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-[#0E0E10]">
                          {c.name} · <span className="text-[#5C5852]">{c.email}</span>
                        </p>
                        <select
                          value={c.status}
                          onChange={async (e) => {
                            await api.updateConsultationStatus(
                              c.id,
                              e.target.value as ConsultationRecord['status']
                            );
                            await loadAdminData();
                          }}
                          className="border border-[#E4DFD5] px-2 py-1 bg-white"
                        >
                          <option value="new">New</option>
                          <option value="scheduled">Scheduled</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                      {c.diamondTitle && (
                        <p className="text-[#A6823F]">Stone: {c.diamondTitle}</p>
                      )}
                      <p className="text-[#5C5852]">{c.notes || 'No additional notes'}</p>
                    </div>
                  ))}
                </div>
              </div>

              {isManagerPlus && (
                <div className="bg-white border border-[#E4DFD5] p-6 space-y-4">
                  <h2 className="font-serif text-2xl text-[#0E0E10]">Registered Accounts</h2>
                  <div className="divide-y divide-[#EFECE6] text-xs">
                    {users.map((u) => (
                      <div key={u.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-[#0E0E10]">{u.name}</p>
                          <p className="text-[#5C5852]">{u.email}</p>
                        </div>
                        <span className="uppercase tracking-[0.1em] text-[#A6823F]">
                          {u.role.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 7. HOMEPAGE CONTENT, SETTINGS & TEAM ROLES (SUPER ADMIN) */}
          {section === 'settings' && isSuperAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-7 bg-white border border-[#E4DFD5] p-6 space-y-5 text-xs"
              >
                <h2 className="font-serif text-2xl text-[#0E0E10]">
                  Homepage Content, Store &amp; SEO Settings
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[#5C5852] mb-1" htmlFor="set-hero-title">
                      Hero Headline
                    </label>
                    <input
                      id="set-hero-title"
                      value={settingsDraft.heroTitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroTitle: e.target.value })
                      }
                      className="w-full border border-[#E4DFD5] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[#5C5852] mb-1" htmlFor="set-hero-sub">
                      Hero Subtitle
                    </label>
                    <textarea
                      id="set-hero-sub"
                      rows={2}
                      value={settingsDraft.heroSubtitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroSubtitle: e.target.value })
                      }
                      className="w-full border border-[#E4DFD5] px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#5C5852] mb-1">Announcement Banner</label>
                      <input
                        value={settingsDraft.bannerText}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, bannerText: e.target.value })
                        }
                        className="w-full border border-[#E4DFD5] px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5C5852] mb-1">Hero CTA Label</label>
                      <input
                        value={settingsDraft.heroCta}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, heroCta: e.target.value })
                        }
                        className="w-full border border-[#E4DFD5] px-3 py-2"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#EFECE6]">
                  <div>
                    <label className="block text-[#5C5852] mb-1">Currency</label>
                    <select
                      value={settingsDraft.currency}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          currency: e.target.value as SiteSettings['currency'],
                        })
                      }
                      className="w-full border border-[#E4DFD5] px-3 py-2 bg-white"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#5C5852] mb-1">Tax Rate (0.00–0.30)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="0.3"
                      value={settingsDraft.taxRate}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, taxRate: Number(e.target.value) })
                      }
                      className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#5C5852] mb-1">Free Insured Shipping ($)</label>
                    <input
                      type="number"
                      min="0"
                      value={settingsDraft.freeShippingThreshold}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          freeShippingThreshold: Number(e.target.value),
                        })
                      }
                      className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-[#EFECE6]">
                  <div>
                    <label className="block text-[#5C5852] mb-1">SEO Page Title</label>
                    <input
                      value={settingsDraft.seoTitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, seoTitle: e.target.value })
                      }
                      className="w-full border border-[#E4DFD5] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[#5C5852] mb-1">SEO Meta Description</label>
                    <textarea
                      rows={2}
                      value={settingsDraft.seoDescription}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, seoDescription: e.target.value })
                      }
                      className="w-full border border-[#E4DFD5] px-3 py-2"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 bg-[#0E0E10] text-white uppercase tracking-[0.14em] font-medium"
                >
                  Save Homepage &amp; Settings
                </button>
              </form>

              <div className="lg:col-span-5 bg-white border border-[#E4DFD5] p-6 space-y-5 text-xs">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#A6823F]" />
                  <h2 className="font-serif text-2xl text-[#0E0E10]">Team Roles &amp; Permissions</h2>
                </div>
                <form onSubmit={handleCreateTeam} className="space-y-3 pb-4 border-b border-[#EFECE6]">
                  <input
                    required
                    placeholder="Team Member Name"
                    value={newTeam.name}
                    onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })}
                    className="w-full border border-[#E4DFD5] px-3 py-2"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Work Email"
                    value={newTeam.email}
                    onChange={(e) => setNewTeam({ ...newTeam, email: e.target.value })}
                    className="w-full border border-[#E4DFD5] px-3 py-2"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      type="password"
                      minLength={8}
                      placeholder="Initial Password (8+)"
                      value={newTeam.password}
                      onChange={(e) => setNewTeam({ ...newTeam, password: e.target.value })}
                      className="border border-[#E4DFD5] px-3 py-2"
                    />
                    <select
                      value={newTeam.role}
                      onChange={(e) =>
                        setNewTeam({ ...newTeam, role: e.target.value as UserRole })
                      }
                      className="border border-[#E4DFD5] px-3 py-2 bg-white"
                    >
                      <option value="staff">Staff</option>
                      <option value="manager">Manager</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0E0E10] text-white uppercase tracking-[0.12em]"
                  >
                    Create Team Account
                  </button>
                </form>

                <div className="divide-y divide-[#EFECE6]">
                  {users.map((u) => (
                    <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-[#0E0E10] truncate">{u.name}</p>
                        <p className="text-[#5C5852] truncate">{u.email}</p>
                      </div>
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role}
                        onChange={async (e) => {
                          await api.updateUserRole(u.id, e.target.value as UserRole);
                          await loadAdminData();
                          showToast('User role updated.');
                        }}
                        className="border border-[#E4DFD5] px-2 py-1 bg-white"
                      >
                        <option value="customer">Customer</option>
                        <option value="staff">Staff</option>
                        <option value="manager">Manager</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add/Edit Diamond Modal */}
      {editingDiamond !== null && (
        <AdminDiamondModal
          initial={editingDiamond === 'new' ? null : editingDiamond}
          attributes={attributes}
          onClose={() => setEditingDiamond(null)}
          onSave={handleSaveDiamond}
        />
      )}

      {/* CSV Bulk Import Modal */}
      {csvModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0E0E10]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E4DFD5] max-w-2xl w-full p-7 space-y-4 relative">
            <button
              type="button"
              onClick={() => setCsvModalOpen(false)}
              aria-label="Close CSV import modal"
              className="absolute top-4 right-4 text-[#5C5852]"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="font-serif text-2xl text-[#0E0E10]">Bulk Import Diamonds via CSV</h2>
            <p className="text-xs text-[#5C5852]">
              Upload a CSV file or paste rows matching exported columns (required: sku, title, price;
              optional: type, shape, carat, cut, color, clarity, certLab, certNumber, stockQty).
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setCsvText(String(reader.result ?? ''));
                reader.readAsText(file);
              }}
              className="text-xs"
            />
            <form onSubmit={handleImportCsv} className="space-y-3">
              <textarea
                rows={7}
                required
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={`sku,title,type,shape,carat,cut,color,clarity,certLab,certNumber,price\nMV-CSV-01,1.60 ct Oval Natural Diamond,natural,Oval,1.60,Ideal,E,VVS2,GIA,GIA-8839201,14800`}
                className="w-full border border-[#E4DFD5] p-3 text-xs font-mono"
              />
              {csvResult && <p className="text-xs text-[#A6823F] font-medium">{csvResult}</p>}
              <button
                type="submit"
                className="px-6 py-2.5 bg-[#0E0E10] text-white text-xs uppercase tracking-[0.12em]"
              >
                Import Inventory
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Order Invoice Modal */}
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
            <div className="border-b border-[#E4DFD5] pb-4">
              <p className="font-serif text-2xl tracking-[0.16em] uppercase">{settings.storeName}</p>
              <p className="text-xs text-[#5C5852]">
                Atelier Invoice · {invoiceOrder.orderNumber} · {invoiceOrder.createdAt.slice(0, 10)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="uppercase text-[#5C5852] mb-1">Billed &amp; Shipped To</p>
                <p className="font-medium text-[#0E0E10]">{invoiceOrder.customerName}</p>
                <p>{invoiceOrder.customerEmail}</p>
                <p>
                  {invoiceOrder.shippingAddress}, {invoiceOrder.city}, {invoiceOrder.postalCode},{' '}
                  {invoiceOrder.country}
                </p>
              </div>
              <div>
                <p className="uppercase text-[#5C5852] mb-1">Settlement</p>
                <p className="font-medium">{invoiceOrder.paymentMethod}</p>
                <p className="capitalize text-[#A6823F]">
                  Status: {invoiceOrder.status.replace('_', ' ')}
                </p>
              </div>
            </div>
            <div className="border-t border-[#E4DFD5] pt-3 space-y-2 text-xs tabular-nums">
              {invoiceOrder.items.map((it, idx) => (
                <div key={idx} className="flex justify-between py-1">
                  <span>
                    {it.title} ({it.sku}) × {it.quantity}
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
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
