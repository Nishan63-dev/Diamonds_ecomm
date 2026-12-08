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

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getSettings: () => request<SiteSettings>('/api/settings'),
  getDiamonds: (params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return request<DiamondItem[]>(`/api/diamonds${qs}`);
  },
  getDiamond: (idOrSlug: string | number) => request<DiamondItem>(`/api/diamonds/${idOrSlug}`),
  getAttributes: () => request<AttributeRecord[]>('/api/attributes'),
  getCollections: () => request<CollectionRecord[]>('/api/collections'),
  validateCoupon: (code: string, subtotal: number) =>
    request<Coupon>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    }),
  createOrder: (payload: Record<string, unknown>) =>
    request<OrderRecord>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackOrder: (orderNumber: string, email: string) =>
    request<OrderRecord>(
      `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(email)}`
    ),
  createConsultation: (payload: Record<string, unknown>) =>
    request<{ id: number; status: string }>('/api/consultations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  subscribeNewsletter: (email: string) =>
    request<{ subscribed: boolean }>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  // Auth
  getMe: () => request<{ user: UserProfile | null }>('/api/auth/me'),
  getBootstrapStatus: () =>
    request<{ claimed: boolean; hasEnvPasscode: boolean }>('/api/admin/bootstrap-status'),
  claimAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  loginWithPasscode: (passcode: string) =>
    request<{ token: string; user: UserProfile }>('/api/auth/admin-passcode', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  register: (payload: { name: string; email: string; phone?: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Account
  getAccountOrders: () => request<OrderRecord[]>('/api/account/orders'),
  getAccountAddresses: () => request<CustomerAddress[]>('/api/account/addresses'),
  addAccountAddress: (payload: Omit<CustomerAddress, 'id' | 'userId'>) =>
    request<{ id: number }>('/api/account/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAccountAddress: (id: number) =>
    request<{ ok: boolean }>(`/api/account/addresses/${id}`, { method: 'DELETE' }),
  getAccountWishlist: () => request<number[]>('/api/account/wishlist'),
  toggleAccountWishlist: (diamondId: number) =>
    request<{ saved: boolean }>(`/api/account/wishlist/${diamondId}`, { method: 'POST' }),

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
    }>('/api/admin/dashboard'),
  createDiamond: (payload: Partial<DiamondItem>) =>
    request<DiamondItem>('/api/admin/diamonds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDiamond: (id: number, payload: Partial<DiamondItem>) =>
    request<DiamondItem>(`/api/admin/diamonds/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  duplicateDiamond: (id: number) =>
    request<DiamondItem>(`/api/admin/diamonds/${id}/duplicate`, { method: 'POST' }),
  deleteDiamond: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/diamonds/${id}`, { method: 'DELETE' }),
  bulkDiamondAction: (ids: number[], action: string) =>
    request<{ ok: boolean; count: number }>('/api/admin/diamonds/bulk-action', {
      method: 'POST',
      body: JSON.stringify({ ids, action }),
    }),
  importDiamondsCsv: (csv: string) =>
    request<{ imported: number; errors: string[] }>('/api/admin/diamonds/import-csv', {
      method: 'POST',
      body: JSON.stringify({ csv }),
    }),
  getAdminOrders: () => request<OrderRecord[]>('/api/admin/orders'),
  updateOrderStatus: (id: number, status: OrderRecord['status']) =>
    request<OrderRecord>(`/api/admin/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  addAttribute: (groupName: string, value: string) =>
    request<AttributeRecord>('/api/admin/attributes', {
      method: 'POST',
      body: JSON.stringify({ groupName, value }),
    }),
  deleteAttribute: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/attributes/${id}`, { method: 'DELETE' }),
  addCollection: (payload: { name: string; description: string; typeFilter: string }) =>
    request<CollectionRecord>('/api/admin/collections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCollection: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/collections/${id}`, { method: 'DELETE' }),
  getAdminCoupons: () => request<Coupon[]>('/api/admin/coupons'),
  createCoupon: (payload: Partial<Coupon>) =>
    request<Coupon>('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleCoupon: (id: number, active: boolean) =>
    request<{ ok: boolean }>(`/api/admin/coupons/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),
  deleteCoupon: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/coupons/${id}`, { method: 'DELETE' }),
  getAdminUsers: () => request<UserProfile[]>('/api/admin/users'),
  createTeamMember: (payload: { name: string; email: string; password: string; role: UserRole }) =>
    request<UserProfile>('/api/admin/team', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUserRole: (id: number, role: UserRole) =>
    request<{ ok: boolean }>(`/api/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  getAdminConsultations: () => request<ConsultationRecord[]>('/api/admin/consultations'),
  updateConsultationStatus: (id: number, status: ConsultationRecord['status']) =>
    request<{ ok: boolean }>(`/api/admin/consultations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateSettings: (payload: Partial<SiteSettings>) =>
    request<SiteSettings>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
