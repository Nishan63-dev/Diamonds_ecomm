import type {
  AttributeRecord,
  CollectionRecord,
  ConsultationRecord,
  Coupon,
  CustomerAddress,
  DiamondItem,
  OrderRecord,
  SiteSettings,
  UserProfile,
  UserRole,
} from '../types';
import { createStaticVaultHandlers } from './staticVault';

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

const staticVault = createStaticVaultHandlers(getAuthToken);

type BackendMode = 'server' | 'static';
let resolvedMode: BackendMode | null = null;
let modeProbePromise: Promise<BackendMode> | null = null;

async function detectBackendMode(): Promise<BackendMode> {
  if (resolvedMode) return resolvedMode;
  if (modeProbePromise) return modeProbePromise;

  modeProbePromise = (async () => {
    try {
      const res = await fetch('/api/settings', {
        headers: { Accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data && typeof data === 'object' && typeof data.storeName === 'string') {
          resolvedMode = 'server';
          return 'server';
        }
      }
    } catch {
      // Static edge hosting (e.g. Cloudflare Workers static assets) without Express server
    }
    resolvedMode = 'static';
    return 'static';
  })();

  return modeProbePromise;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  staticFallback: () => Promise<T>
): Promise<T> {
  const mode = await detectBackendMode();
  if (mode === 'static') {
    return staticFallback();
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    // Non-JSON response (e.g. static SPA fallback HTML): switch seamlessly to static vault
    resolvedMode = 'static';
    return staticFallback();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getSettings: () => request<SiteSettings>('/api/settings', {}, () => staticVault.getSettings()),
  getDiamonds: (params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return request<DiamondItem[]>(`/api/diamonds${qs}`, {}, () => staticVault.getDiamonds(params));
  },
  getDiamond: (idOrSlug: string | number) =>
    request<DiamondItem>(`/api/diamonds/${idOrSlug}`, {}, () => staticVault.getDiamond(idOrSlug)),
  getAttributes: () =>
    request<AttributeRecord[]>('/api/attributes', {}, () => staticVault.getAttributes()),
  getCollections: () =>
    request<CollectionRecord[]>('/api/collections', {}, () => staticVault.getCollections()),
  validateCoupon: (code: string, subtotal: number) =>
    request<Coupon>(
      '/api/coupons/validate',
      { method: 'POST', body: JSON.stringify({ code, subtotal }) },
      () => staticVault.validateCoupon(code, subtotal)
    ),
  createOrder: (payload: Record<string, unknown>) =>
    request<OrderRecord>(
      '/api/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.createOrder(payload)
    ),
  trackOrder: (orderNumber: string, email: string) =>
    request<OrderRecord>(
      `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(email)}`,
      {},
      () => staticVault.trackOrder(orderNumber, email)
    ),
  createConsultation: (payload: Record<string, unknown>) =>
    request<{ id: number; status: string }>(
      '/api/consultations',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.createConsultation(payload)
    ),
  subscribeNewsletter: (email: string) =>
    request<{ subscribed: boolean }>(
      '/api/newsletter',
      { method: 'POST', body: JSON.stringify({ email }) },
      () => staticVault.subscribeNewsletter(email)
    ),

  // Auth
  getMe: () => request<{ user: UserProfile | null }>('/api/auth/me', {}, () => staticVault.getMe()),
  getBootstrapStatus: () =>
    request<{ claimed: boolean; hasEnvPasscode: boolean }>(
      '/api/admin/bootstrap-status',
      {},
      () => staticVault.getBootstrapStatus()
    ),
  claimAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>(
      '/api/admin/claim',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.claimAdmin(payload)
    ),
  loginWithPasscode: (passcode: string) =>
    request<{ token: string; user: UserProfile }>(
      '/api/auth/admin-passcode',
      { method: 'POST', body: JSON.stringify({ passcode }) },
      () => staticVault.loginWithPasscode()
    ),
  register: (payload: { name: string; email: string; phone?: string; password: string }) =>
    request<{ token: string; user: UserProfile }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.register(payload)
    ),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.login(payload)
    ),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, () => staticVault.logout()),

  // Account
  getAccountOrders: () =>
    request<OrderRecord[]>('/api/account/orders', {}, () => staticVault.getAccountOrders()),
  getAccountAddresses: () =>
    request<CustomerAddress[]>('/api/account/addresses', {}, () => staticVault.getAccountAddresses()),
  addAccountAddress: (payload: Omit<CustomerAddress, 'id' | 'userId'>) =>
    request<{ id: number }>(
      '/api/account/addresses',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.addAccountAddress(payload)
    ),
  deleteAccountAddress: (id: number) =>
    request<{ ok: boolean }>(
      `/api/account/addresses/${id}`,
      { method: 'DELETE' },
      () => staticVault.deleteAccountAddress(id)
    ),
  getAccountWishlist: () =>
    request<number[]>('/api/account/wishlist', {}, () => staticVault.getAccountWishlist()),
  toggleAccountWishlist: (diamondId: number) =>
    request<{ saved: boolean }>(
      `/api/account/wishlist/${diamondId}`,
      { method: 'POST' },
      () => staticVault.toggleAccountWishlist(diamondId)
    ),

  // Admin
  getAdminDashboard: () =>
    request<{
      totalRevenue: number;
      orderCount: number;
      avgOrderValue: number;
      revenueChart: { month: string; revenue: number }[];
      recentOrders: OrderRecord[];
      lowStock: DiamondItem[];
      topProducts: DiamondItem[];
      counts: {
        totalDiamonds: number;
        naturalCount: number;
        labGrownCount: number;
        customerCount: number;
        pendingConsultations: number;
      };
    }>('/api/admin/dashboard', {}, () => staticVault.getAdminDashboard()),
  createDiamond: (payload: Partial<DiamondItem>) =>
    request<DiamondItem>(
      '/api/admin/diamonds',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.createDiamond(payload)
    ),
  updateDiamond: (id: number, payload: Partial<DiamondItem>) =>
    request<DiamondItem>(
      `/api/admin/diamonds/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      () => staticVault.updateDiamond(id, payload)
    ),
  duplicateDiamond: (id: number) =>
    request<DiamondItem>(
      `/api/admin/diamonds/${id}/duplicate`,
      { method: 'POST' },
      () => staticVault.duplicateDiamond(id)
    ),
  deleteDiamond: (id: number) =>
    request<{ ok: boolean }>(
      `/api/admin/diamonds/${id}`,
      { method: 'DELETE' },
      () => staticVault.deleteDiamond(id)
    ),
  bulkDiamondAction: (ids: number[], action: string) =>
    request<{ ok: boolean; count: number }>(
      '/api/admin/diamonds/bulk-action',
      { method: 'POST', body: JSON.stringify({ ids, action }) },
      () => staticVault.bulkDiamondAction(ids, action)
    ),
  importDiamondsCsv: (csv: string) =>
    request<{ imported: number; errors: string[] }>(
      '/api/admin/diamonds/import-csv',
      { method: 'POST', body: JSON.stringify({ csv }) },
      () => staticVault.importDiamondsCsv(csv)
    ),
  getAdminOrders: () =>
    request<OrderRecord[]>('/api/admin/orders', {}, () => staticVault.getAdminOrders()),
  updateOrderStatus: (id: number, status: OrderRecord['status']) =>
    request<OrderRecord>(
      `/api/admin/orders/${id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      () => staticVault.updateOrderStatus(id, status)
    ),
  addAttribute: (groupName: string, value: string) =>
    request<AttributeRecord>(
      '/api/admin/attributes',
      { method: 'POST', body: JSON.stringify({ groupName, value }) },
      () => staticVault.addAttribute(groupName, value)
    ),
  deleteAttribute: (id: number) =>
    request<{ ok: boolean }>(
      `/api/admin/attributes/${id}`,
      { method: 'DELETE' },
      () => staticVault.deleteAttribute(id)
    ),
  addCollection: (payload: { name: string; description: string; typeFilter: string }) =>
    request<CollectionRecord>(
      '/api/admin/collections',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.addCollection(payload)
    ),
  deleteCollection: (id: number) =>
    request<{ ok: boolean }>(
      `/api/admin/collections/${id}`,
      { method: 'DELETE' },
      () => staticVault.deleteCollection(id)
    ),
  getAdminCoupons: () =>
    request<Coupon[]>('/api/admin/coupons', {}, () => staticVault.getAdminCoupons()),
  createCoupon: (payload: Partial<Coupon>) =>
    request<Coupon>(
      '/api/admin/coupons',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.createCoupon(payload)
    ),
  toggleCoupon: (id: number, active: boolean) =>
    request<{ ok: boolean }>(
      `/api/admin/coupons/${id}`,
      { method: 'PATCH', body: JSON.stringify({ active }) },
      () => staticVault.toggleCoupon(id, active)
    ),
  deleteCoupon: (id: number) =>
    request<{ ok: boolean }>(
      `/api/admin/coupons/${id}`,
      { method: 'DELETE' },
      () => staticVault.deleteCoupon(id)
    ),
  getAdminUsers: () =>
    request<UserProfile[]>('/api/admin/users', {}, () => staticVault.getAdminUsers()),
  createTeamMember: (payload: { name: string; email: string; password: string; role: UserRole }) =>
    request<UserProfile>(
      '/api/admin/team',
      { method: 'POST', body: JSON.stringify(payload) },
      () => staticVault.createTeamMember(payload)
    ),
  updateUserRole: (id: number, role: UserRole) =>
    request<{ ok: boolean }>(
      `/api/admin/users/${id}/role`,
      { method: 'PATCH', body: JSON.stringify({ role }) },
      () => staticVault.updateUserRole(id, role)
    ),
  getAdminConsultations: () =>
    request<ConsultationRecord[]>(
      '/api/admin/consultations',
      {},
      () => staticVault.getAdminConsultations()
    ),
  updateConsultationStatus: (id: number, status: ConsultationRecord['status']) =>
    request<{ ok: boolean }>(
      `/api/admin/consultations/${id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      () => staticVault.updateConsultationStatus(id, status)
    ),
  updateSettings: (payload: Partial<SiteSettings>) =>
    request<SiteSettings>(
      '/api/admin/settings',
      { method: 'PUT', body: JSON.stringify(payload) },
      () => staticVault.updateSettings(payload)
    ),
};
