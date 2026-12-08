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
import {
  DEFAULT_SETTINGS,
  SEED_ATTRIBUTE_GROUPS,
  SEED_COLLECTIONS,
  SEED_CONSULTATIONS,
  SEED_COUPONS,
  SEED_DIAMONDS,
  SEED_ORDERS,
} from '../data/seedCatalog';
import {
  BESPOKE_RING_SETTINGS,
  calculateCartTotals,
  getBespokeSettingTotal,
  getCartItemUnitPrice,
  parseDiamondsCsv,
} from '../utils/diamondLogic';

const STORAGE_KEY = 'mv_static_vault_v1';

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

interface StaticVaultState {
  nextId: number;
  diamonds: DiamondItem[];
  attributes: AttributeRecord[];
  collections: CollectionRecord[];
  coupons: Coupon[];
  orders: OrderRecord[];
  consultations: ConsultationRecord[];
  users: StoredUser[];
  addresses: CustomerAddress[];
  wishlists: Record<number, number[]>;
  newsletters: string[];
  settings: SiteSettings;
}

const sessions = new Map<string, number>();
let memoryState: StaticVaultState | null = null;

function createInitialState(): StaticVaultState {
  const now = new Date().toISOString();
  const diamonds: DiamondItem[] = SEED_DIAMONDS.map((d, idx) => ({
    ...d,
    id: idx + 1,
    createdAt: now,
    updatedAt: now,
  }));

  let attrId = 1;
  const attributes: AttributeRecord[] = [];
  for (const [groupName, values] of Object.entries(SEED_ATTRIBUTE_GROUPS)) {
    values.forEach((value, sortOrder) => {
      attributes.push({
        id: attrId++,
        groupName: groupName as AttributeRecord['groupName'],
        value,
        sortOrder,
      });
    });
  }

  const collections: CollectionRecord[] = SEED_COLLECTIONS.map((c, idx) => ({
    ...c,
    id: idx + 1,
  }));

  const coupons: Coupon[] = SEED_COUPONS.map((c, idx) => ({
    ...c,
    id: idx + 1,
  }));

  const orders: OrderRecord[] = SEED_ORDERS.map((o, idx) => ({
    ...o,
    id: idx + 1,
    userId: null,
  }));

  const consultations: ConsultationRecord[] = SEED_CONSULTATIONS.map((c, idx) => ({
    ...c,
    id: idx + 1,
  }));

  return {
    nextId: 1000,
    diamonds,
    attributes,
    collections,
    coupons,
    orders,
    consultations,
    users: [],
    addresses: [],
    wishlists: {},
    newsletters: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function loadState(): StaticVaultState {
  if (memoryState) return memoryState;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as StaticVaultState;
      if (parsed && Array.isArray(parsed.diamonds) && parsed.diamonds.length > 0) {
        memoryState = parsed;
        return memoryState;
      }
    }
  } catch {
    // Fall back to fresh seeded state
  }
  memoryState = createInitialState();
  saveState(memoryState);
  return memoryState;
}

function saveState(state: StaticVaultState): void {
  memoryState = state;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota limitations
  }
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic non-crypto fallback only for environments without SubtleCrypto
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function randomHex(len = 16): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

function toPublicUser(u: StoredUser): UserProfile {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    phone: u.phone,
    createdAt: u.createdAt,
  };
}

function getSessionUser(token: string | null): StoredUser | null {
  if (!token) return null;
  const userId = sessions.get(token);
  if (!userId) return null;
  const state = loadState();
  return state.users.find((u) => u.id === userId) ?? null;
}

function requireRoles(token: string | null, roles: UserRole[]): StoredUser {
  const user = getSessionUser(token);
  if (!user) throw new Error('Authentication required.');
  if (!roles.includes(user.role)) throw new Error('Insufficient role permissions for this action.');
  return user;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function createStaticVaultHandlers(getToken: () => string | null) {
  return {
    getSettings: async (): Promise<SiteSettings> => ({ ...loadState().settings }),

    getDiamonds: async (params?: Record<string, string>): Promise<DiamondItem[]> => {
      let list = [...loadState().diamonds];
      if (params?.type === 'natural' || params?.type === 'lab-grown') {
        list = list.filter((d) => d.type === params.type);
      }
      if (params?.category === 'diamond' || params?.category === 'jewelry') {
        list = list.filter((d) => d.category === params.category);
      }
      if (params?.shape) {
        list = list.filter((d) => d.shape === params.shape);
      }
      if (params?.featured === '1') {
        list = list.filter((d) => d.featured);
      }
      return list;
    },

    getDiamond: async (idOrSlug: string | number): Promise<DiamondItem> => {
      const found = loadState().diamonds.find(
        (d) => String(d.id) === String(idOrSlug) || d.slug === String(idOrSlug)
      );
      if (!found) throw new Error('Diamond not found.');
      return found;
    },

    getAttributes: async (): Promise<AttributeRecord[]> => [...loadState().attributes],

    getCollections: async (): Promise<CollectionRecord[]> => [...loadState().collections],

    validateCoupon: async (code: string, subtotal: number): Promise<Coupon> => {
      const clean = code.trim().toUpperCase();
      if (!clean) throw new Error('Please enter a coupon code.');
      const cp = loadState().coupons.find((c) => c.code.toUpperCase() === clean && c.active);
      if (!cp) throw new Error('Coupon code is invalid or expired.');
      if (cp.maxUses !== null && cp.usesCount >= cp.maxUses) {
        throw new Error('This coupon has reached its redemption limit.');
      }
      if (subtotal > 0 && subtotal < cp.minOrder) {
        throw new Error(
          `Minimum order of $${cp.minOrder.toLocaleString('en-US')} required for ${cp.code}.`
        );
      }
      return cp;
    },

    createOrder: async (payload: Record<string, unknown>): Promise<OrderRecord> => {
      const state = loadState();
      const customerName = String(payload.customerName ?? '').trim();
      const customerEmail = String(payload.customerEmail ?? '').trim().toLowerCase();
      const customerPhone = String(payload.customerPhone ?? '').trim();
      const shippingAddress = String(payload.shippingAddress ?? '').trim();
      const city = String(payload.city ?? '').trim();
      const country = String(payload.country ?? '').trim();
      const postalCode = String(payload.postalCode ?? '').trim();
      const paymentMethod = String(payload.paymentMethod ?? 'Atelier Insured Card').trim();
      const couponCode = payload.couponCode
        ? String(payload.couponCode).trim().toUpperCase()
        : null;
      const rawItems = Array.isArray(payload.items) ? payload.items : [];

      if (!customerName || !customerEmail || !shippingAddress || !city || !country || !postalCode) {
        throw new Error('All shipping and contact fields are required.');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
        throw new Error('Please provide a valid email address.');
      }
      if (rawItems.length === 0) throw new Error('Your shopping bag is empty.');

      const cartEntries: {
        diamond: DiamondItem;
        quantity: number;
        selectedMetal?: string;
        bespokeSettingId?: string;
        bespokeSettingName?: string;
        bespokeSettingPrice?: number;
      }[] = [];

      for (const entry of rawItems as Record<string, unknown>[]) {
        const diamondId = Number(entry?.diamondId);
        const qty = Math.max(1, Math.min(10, Math.round(Number(entry?.quantity ?? 1))));
        const diamond = state.diamonds.find((d) => d.id === diamondId);
        if (!diamond) throw new Error(`Item #${diamondId} is no longer available.`);
        if (diamond.status !== 'available' || diamond.stockQty < qty) {
          throw new Error(`${diamond.title} has insufficient stock.`);
        }
        const selectedMetal = entry?.selectedMetal
          ? String(entry.selectedMetal).slice(0, 140)
          : undefined;
        const rawSettingId = entry?.bespokeSettingId ? String(entry.bespokeSettingId).trim() : '';
        const matchedSetting = rawSettingId
          ? BESPOKE_RING_SETTINGS.find((s) => s.id === rawSettingId)
          : undefined;
        const metalName = selectedMetal?.split('·')[0]?.trim() ?? '18K Yellow Gold';
        const settingPrice = matchedSetting
          ? getBespokeSettingTotal(matchedSetting.id, metalName)
          : undefined;

        cartEntries.push({
          diamond,
          quantity: qty,
          selectedMetal,
          bespokeSettingId: matchedSetting?.id,
          bespokeSettingName: matchedSetting?.name,
          bespokeSettingPrice: settingPrice,
        });
      }

      const validCoupon = couponCode
        ? state.coupons.find((c) => c.code.toUpperCase() === couponCode && c.active) ?? null
        : null;

      const totals = calculateCartTotals(
        cartEntries,
        validCoupon,
        state.settings.taxRate,
        state.settings.freeShippingThreshold,
        state.settings.shippingFlatRate
      );

      for (const entry of cartEntries) {
        const target = state.diamonds.find((d) => d.id === entry.diamond.id);
        if (target) {
          target.stockQty = Math.max(0, target.stockQty - entry.quantity);
          if (target.stockQty === 0) target.status = 'sold';
        }
      }
      if (validCoupon) validCoupon.usesCount += 1;

      const sessionUser = getSessionUser(getToken());
      const order: OrderRecord = {
        id: state.nextId++,
        orderNumber: `MV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: sessionUser?.id ?? null,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        city,
        country,
        postalCode,
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        shippingCost: totals.shippingCost,
        total: totals.total,
        couponCode: validCoupon ? validCoupon.code : null,
        status: 'confirmed',
        paymentMethod,
        items: cartEntries.map((c) => ({
          diamondId: c.diamond.id,
          sku: c.diamond.sku,
          title: c.bespokeSettingName
            ? `${c.diamond.title} + ${c.bespokeSettingName}`
            : c.diamond.title,
          type: c.diamond.type,
          shape: c.diamond.shape,
          carat: c.diamond.carat,
          selectedMetal: c.selectedMetal,
          unitPrice: getCartItemUnitPrice(c),
          quantity: c.quantity,
        })),
        createdAt: new Date().toISOString(),
      };

      state.orders.unshift(order);
      saveState(state);
      return order;
    },

    trackOrder: async (orderNumber: string, email: string): Promise<OrderRecord> => {
      const cleanNum = orderNumber.trim().toUpperCase();
      const cleanEmail = email.trim().toLowerCase();
      const found = loadState().orders.find(
        (o) =>
          o.orderNumber.toUpperCase() === cleanNum &&
          o.customerEmail.toLowerCase() === cleanEmail
      );
      if (!found) {
        throw new Error('No order found matching that reference number and email address.');
      }
      return found;
    },

    createConsultation: async (
      payload: Record<string, unknown>
    ): Promise<{ id: number; status: string }> => {
      const state = loadState();
      const name = String(payload.name ?? '').trim();
      const email = String(payload.email ?? '').trim().toLowerCase();
      if (!name || !email) throw new Error('Name and email are required.');
      const diamondId = payload.diamondId ? Number(payload.diamondId) : null;
      const diamondTitle = diamondId
        ? state.diamonds.find((d) => d.id === diamondId)?.title
        : undefined;
      const record: ConsultationRecord = {
        id: state.nextId++,
        diamondId,
        diamondTitle,
        name,
        email,
        phone: String(payload.phone ?? '').trim(),
        preferredDate: String(payload.preferredDate ?? '').trim(),
        notes: String(payload.notes ?? '').trim(),
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      state.consultations.unshift(record);
      saveState(state);
      return { id: record.id, status: record.status };
    },

    subscribeNewsletter: async (email: string): Promise<{ subscribed: boolean }> => {
      const clean = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        throw new Error('Please enter a valid email address.');
      }
      const state = loadState();
      if (!state.newsletters.includes(clean)) {
        state.newsletters.push(clean);
        saveState(state);
      }
      return { subscribed: true };
    },

    getMe: async (): Promise<{ user: UserProfile | null }> => {
      const user = getSessionUser(getToken());
      return { user: user ? toPublicUser(user) : null };
    },

    getBootstrapStatus: async (): Promise<{ claimed: boolean; hasEnvPasscode: boolean }> => {
      const state = loadState();
      const claimed = state.users.some((u) => u.role === 'super_admin');
      return { claimed, hasEnvPasscode: false };
    },

    claimAdmin: async (payload: {
      name: string;
      email: string;
      password: string;
    }): Promise<{ token: string; user: UserProfile }> => {
      const state = loadState();
      if (state.users.some((u) => u.role === 'super_admin')) {
        throw new Error('A Super Admin account has already been claimed.');
      }
      const name = payload.name.trim();
      const email = payload.email.trim().toLowerCase();
      if (!name || !email || payload.password.length < 8) {
        throw new Error('Name, valid email, and a password of at least 8 characters are required.');
      }
      const salt = randomHex(12);
      const hash = await sha256Hex(`${salt}:${payload.password}`);
      const user: StoredUser = {
        id: state.nextId++,
        email,
        name,
        role: 'super_admin',
        phone: '',
        createdAt: new Date().toISOString(),
        passwordSalt: salt,
        passwordHash: hash,
      };
      state.users.push(user);
      saveState(state);
      const token = randomHex(24);
      sessions.set(token, user.id);
      return { token, user: toPublicUser(user) };
    },

    loginWithPasscode: async (): Promise<{ token: string; user: UserProfile }> => {
      throw new Error('Passcode login is only available when running with a backend ADMIN_PASSCODE.');
    },

    register: async (payload: {
      name: string;
      email: string;
      phone?: string;
      password: string;
    }): Promise<{ token: string; user: UserProfile }> => {
      const state = loadState();
      const email = payload.email.trim().toLowerCase();
      const name = payload.name.trim();
      if (!name || !email || payload.password.length < 6) {
        throw new Error('Name, email, and a password of at least 6 characters are required.');
      }
      if (state.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('An account with this email already exists.');
      }
      const salt = randomHex(12);
      const hash = await sha256Hex(`${salt}:${payload.password}`);
      const user: StoredUser = {
        id: state.nextId++,
        email,
        name,
        role: 'customer',
        phone: payload.phone?.trim() ?? '',
        createdAt: new Date().toISOString(),
        passwordSalt: salt,
        passwordHash: hash,
      };
      state.users.push(user);
      saveState(state);
      const token = randomHex(24);
      sessions.set(token, user.id);
      return { token, user: toPublicUser(user) };
    },

    login: async (payload: {
      email: string;
      password: string;
    }): Promise<{ token: string; user: UserProfile }> => {
      const state = loadState();
      const email = payload.email.trim().toLowerCase();
      const user = state.users.find((u) => u.email.toLowerCase() === email);
      if (!user) throw new Error('Invalid email or password.');
      const hash = await sha256Hex(`${user.passwordSalt}:${payload.password}`);
      if (hash !== user.passwordHash) throw new Error('Invalid email or password.');
      const token = randomHex(24);
      sessions.set(token, user.id);
      return { token, user: toPublicUser(user) };
    },

    logout: async (): Promise<{ ok: boolean }> => {
      const token = getToken();
      if (token) sessions.delete(token);
      return { ok: true };
    },

    getAccountOrders: async (): Promise<OrderRecord[]> => {
      const user = requireRoles(getToken(), ['customer', 'staff', 'manager', 'super_admin']);
      return loadState().orders.filter(
        (o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase()
      );
    },

    getAccountAddresses: async (): Promise<CustomerAddress[]> => {
      const user = requireRoles(getToken(), ['customer', 'staff', 'manager', 'super_admin']);
      return loadState().addresses.filter((a) => a.userId === user.id);
    },

    addAccountAddress: async (
      payload: Omit<CustomerAddress, 'id' | 'userId'>
    ): Promise<{ id: number }> => {
      const user = requireRoles(getToken(), ['customer', 'staff', 'manager', 'super_admin']);
      const state = loadState();
      const addr: CustomerAddress = { ...payload, id: state.nextId++, userId: user.id };
      state.addresses.push(addr);
      saveState(state);
      return { id: addr.id };
    },

    deleteAccountAddress: async (id: number): Promise<{ ok: boolean }> => {
      const user = requireRoles(getToken(), ['customer', 'staff', 'manager', 'super_admin']);
      const state = loadState();
      state.addresses = state.addresses.filter((a) => !(a.id === id && a.userId === user.id));
      saveState(state);
      return { ok: true };
    },

    getAccountWishlist: async (): Promise<number[]> => {
      const user = requireRoles(getToken(), ['customer', 'staff', 'manager', 'super_admin']);
      return loadState().wishlists[user.id] ?? [];
    },

    toggleAccountWishlist: async (diamondId: number): Promise<{ saved: boolean }> => {
      const user = requireRoles(getToken(), ['customer', 'staff', 'manager', 'super_admin']);
      const state = loadState();
      const curr = state.wishlists[user.id] ?? [];
      const exists = curr.includes(diamondId);
      state.wishlists[user.id] = exists
        ? curr.filter((id) => id !== diamondId)
        : [...curr, diamondId];
      saveState(state);
      return { saved: !exists };
    },

    // --- ADMIN ENDPOINTS ---
    getAdminDashboard: async () => {
      requireRoles(getToken(), ['staff', 'manager', 'super_admin']);
      const state = loadState();
      const nonCancelled = state.orders.filter(
        (o) => o.status !== 'cancelled' && o.status !== 'refunded'
      );
      const totalRevenue = nonCancelled.reduce((s, o) => s + o.total, 0);
      const orderCount = nonCancelled.length;
      const avgOrderValue = orderCount > 0 ? Math.round(totalRevenue / orderCount) : 0;

      const monthNames = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthBuckets = new Map<string, number>(monthNames.map((m) => [m, 0]));
      for (const o of nonCancelled) {
        const dt = new Date(o.createdAt);
        const label = dt.toLocaleString('en-US', { month: 'short' });
        if (monthBuckets.has(label)) {
          monthBuckets.set(label, (monthBuckets.get(label) ?? 0) + o.total);
        }
      }

      return {
        totalRevenue,
        orderCount,
        avgOrderValue,
        revenueChart: monthNames.map((month) => ({
          month,
          revenue: monthBuckets.get(month) ?? 0,
        })),
        recentOrders: state.orders.slice(0, 6),
        lowStock: state.diamonds.filter((d) => d.stockQty <= 1 && d.status === 'available').slice(0, 6),
        topProducts: [...state.diamonds]
          .sort((a, b) => b.price - a.price)
          .slice(0, 5),
        counts: {
          totalDiamonds: state.diamonds.length,
          naturalCount: state.diamonds.filter((d) => d.type === 'natural').length,
          labGrownCount: state.diamonds.filter((d) => d.type === 'lab-grown').length,
          customerCount: state.users.filter((u) => u.role === 'customer').length,
          pendingConsultations: state.consultations.filter((c) => c.status !== 'completed').length,
        },
      };
    },

    createDiamond: async (payload: Partial<DiamondItem>): Promise<DiamondItem> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const now = new Date().toISOString();
      const title = String(payload.title ?? '').trim();
      const sku = String(payload.sku ?? '').trim() || `MV-${state.nextId}`;
      if (!title) throw new Error('Diamond title is required.');
      const item: DiamondItem = {
        id: state.nextId++,
        sku,
        title,
        slug: slugify(`${sku}-${title}`),
        description: String(payload.description ?? ''),
        category: payload.category === 'jewelry' ? 'jewelry' : 'diamond',
        jewelryType: payload.jewelryType ?? null,
        metalOptions: Array.isArray(payload.metalOptions) ? payload.metalOptions : [],
        type: payload.type === 'lab-grown' ? 'lab-grown' : 'natural',
        shape: String(payload.shape ?? 'Round'),
        carat: Number(payload.carat ?? 1.0),
        cut: String(payload.cut ?? 'Ideal'),
        color: String(payload.color ?? 'E'),
        clarity: String(payload.clarity ?? 'VVS2'),
        polish: String(payload.polish ?? 'Excellent'),
        symmetry: String(payload.symmetry ?? 'Excellent'),
        fluorescence: String(payload.fluorescence ?? 'None'),
        measurements: String(payload.measurements ?? ''),
        tablePct: Number(payload.tablePct ?? 57),
        depthPct: Number(payload.depthPct ?? 61.5),
        certLab: String(payload.certLab ?? 'GIA'),
        certNumber: String(payload.certNumber ?? ''),
        certUrl: String(payload.certUrl ?? ''),
        price: Number(payload.price ?? 1000),
        salePrice: payload.salePrice ? Number(payload.salePrice) : null,
        stockQty: Math.max(0, Number(payload.stockQty ?? 1)),
        status: payload.status ?? 'available',
        origin: String(payload.origin ?? 'Antwerp Vault'),
        images:
          Array.isArray(payload.images) && payload.images.length > 0
            ? payload.images
            : ['/src/assets/images/natural_diamond_macro_1796711850741.jpg'],
        video360Url: payload.video360Url ?? null,
        featured: Boolean(payload.featured),
        createdAt: now,
        updatedAt: now,
      };
      state.diamonds.unshift(item);
      saveState(state);
      return item;
    },

    updateDiamond: async (id: number, payload: Partial<DiamondItem>): Promise<DiamondItem> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const idx = state.diamonds.findIndex((d) => d.id === id);
      if (idx === -1) throw new Error('Diamond not found.');
      const updated: DiamondItem = {
        ...state.diamonds[idx],
        ...payload,
        id,
        updatedAt: new Date().toISOString(),
      };
      state.diamonds[idx] = updated;
      saveState(state);
      return updated;
    },

    duplicateDiamond: async (id: number): Promise<DiamondItem> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const orig = state.diamonds.find((d) => d.id === id);
      if (!orig) throw new Error('Diamond not found.');
      const now = new Date().toISOString();
      const copy: DiamondItem = {
        ...orig,
        id: state.nextId++,
        sku: `${orig.sku}-COPY-${state.nextId}`,
        title: `${orig.title} (Copy)`,
        slug: `${orig.slug}-copy-${state.nextId}`,
        createdAt: now,
        updatedAt: now,
      };
      state.diamonds.unshift(copy);
      saveState(state);
      return copy;
    },

    deleteDiamond: async (id: number): Promise<{ ok: boolean }> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      state.diamonds = state.diamonds.filter((d) => d.id !== id);
      saveState(state);
      return { ok: true };
    },

    bulkDiamondAction: async (
      ids: number[],
      action: string
    ): Promise<{ ok: boolean; count: number }> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const idSet = new Set(ids);
      if (action === 'delete') {
        state.diamonds = state.diamonds.filter((d) => !idSet.has(d.id));
      } else {
        for (const d of state.diamonds) {
          if (!idSet.has(d.id)) continue;
          if (action === 'feature') d.featured = true;
          if (action === 'unfeature') d.featured = false;
          if (action === 'mark_available') d.status = 'available';
          if (action === 'mark_reserved') d.status = 'reserved';
          if (action === 'mark_sold') d.status = 'sold';
        }
      }
      saveState(state);
      return { ok: true, count: ids.length };
    },

    importDiamondsCsv: async (csv: string): Promise<{ imported: number; errors: string[] }> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const parsed = parseDiamondsCsv(csv);
      const state = loadState();
      const now = new Date().toISOString();
      for (const rec of parsed.records) {
        state.diamonds.unshift({
          ...rec,
          id: state.nextId++,
          slug: slugify(`${rec.sku}-${rec.title}`),
          description: `${rec.carat.toFixed(2)} ct ${rec.shape} ${rec.type} diamond certified by ${rec.certLab}.`,
          metalOptions: [],
          certUrl: '',
          images: [
            rec.type === 'lab-grown'
              ? '/src/assets/images/lab_diamond_macro_1796711851962.jpg'
              : '/src/assets/images/natural_diamond_macro_1796711850741.jpg',
          ],
          video360Url: null,
          featured: false,
          createdAt: now,
          updatedAt: now,
        });
      }
      saveState(state);
      return { imported: parsed.records.length, errors: parsed.errors };
    },

    getAdminOrders: async (): Promise<OrderRecord[]> => {
      requireRoles(getToken(), ['staff', 'manager', 'super_admin']);
      return [...loadState().orders];
    },

    updateOrderStatus: async (
      id: number,
      status: OrderRecord['status']
    ): Promise<OrderRecord> => {
      requireRoles(getToken(), ['staff', 'manager', 'super_admin']);
      const state = loadState();
      const order = state.orders.find((o) => o.id === id);
      if (!order) throw new Error('Order not found.');
      order.status = status;
      saveState(state);
      return order;
    },

    addAttribute: async (groupName: string, value: string): Promise<AttributeRecord> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const attr: AttributeRecord = {
        id: state.nextId++,
        groupName: groupName as AttributeRecord['groupName'],
        value: value.trim(),
        sortOrder: state.attributes.length,
      };
      state.attributes.push(attr);
      saveState(state);
      return attr;
    },

    deleteAttribute: async (id: number): Promise<{ ok: boolean }> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      state.attributes = state.attributes.filter((a) => a.id !== id);
      saveState(state);
      return { ok: true };
    },

    addCollection: async (payload: {
      name: string;
      description: string;
      typeFilter: string;
    }): Promise<CollectionRecord> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const col: CollectionRecord = {
        id: state.nextId++,
        name: payload.name.trim(),
        slug: slugify(payload.name),
        description: payload.description.trim(),
        typeFilter: payload.typeFilter,
        active: true,
      };
      state.collections.push(col);
      saveState(state);
      return col;
    },

    deleteCollection: async (id: number): Promise<{ ok: boolean }> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      state.collections = state.collections.filter((c) => c.id !== id);
      saveState(state);
      return { ok: true };
    },

    getAdminCoupons: async (): Promise<Coupon[]> => {
      requireRoles(getToken(), ['staff', 'manager', 'super_admin']);
      return [...loadState().coupons];
    },

    createCoupon: async (payload: Partial<Coupon>): Promise<Coupon> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const code = String(payload.code ?? '').trim().toUpperCase();
      if (!code) throw new Error('Coupon code is required.');
      const cp: Coupon = {
        id: state.nextId++,
        code,
        discountType: payload.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: Number(payload.discountValue ?? 10),
        minOrder: Number(payload.minOrder ?? 0),
        active: true,
        usesCount: 0,
        maxUses: payload.maxUses ? Number(payload.maxUses) : null,
      };
      state.coupons.unshift(cp);
      saveState(state);
      return cp;
    },

    toggleCoupon: async (id: number, active: boolean): Promise<{ ok: boolean }> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      const cp = state.coupons.find((c) => c.id === id);
      if (cp) cp.active = active;
      saveState(state);
      return { ok: true };
    },

    deleteCoupon: async (id: number): Promise<{ ok: boolean }> => {
      requireRoles(getToken(), ['manager', 'super_admin']);
      const state = loadState();
      state.coupons = state.coupons.filter((c) => c.id !== id);
      saveState(state);
      return { ok: true };
    },

    getAdminUsers: async (): Promise<UserProfile[]> => {
      requireRoles(getToken(), ['super_admin', 'manager']);
      return loadState().users.map(toPublicUser);
    },

    createTeamMember: async (payload: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
    }): Promise<UserProfile> => {
      requireRoles(getToken(), ['super_admin']);
      const state = loadState();
      const email = payload.email.trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('User with this email already exists.');
      }
      const salt = randomHex(12);
      const hash = await sha256Hex(`${salt}:${payload.password}`);
      const u: StoredUser = {
        id: state.nextId++,
        name: payload.name.trim(),
        email,
        role: payload.role,
        phone: '',
        createdAt: new Date().toISOString(),
        passwordSalt: salt,
        passwordHash: hash,
      };
      state.users.push(u);
      saveState(state);
      return toPublicUser(u);
    },

    updateUserRole: async (id: number, role: UserRole): Promise<{ ok: boolean }> => {
      requireRoles(getToken(), ['super_admin']);
      const state = loadState();
      const u = state.users.find((x) => x.id === id);
      if (u) u.role = role;
      saveState(state);
      return { ok: true };
    },

    getAdminConsultations: async (): Promise<ConsultationRecord[]> => {
      requireRoles(getToken(), ['staff', 'manager', 'super_admin']);
      return [...loadState().consultations];
    },

    updateConsultationStatus: async (
      id: number,
      status: ConsultationRecord['status']
    ): Promise<{ ok: boolean }> => {
      requireRoles(getToken(), ['staff', 'manager', 'super_admin']);
      const state = loadState();
      const c = state.consultations.find((x) => x.id === id);
      if (c) c.status = status;
      saveState(state);
      return { ok: true };
    },

    updateSettings: async (payload: Partial<SiteSettings>): Promise<SiteSettings> => {
      requireRoles(getToken(), ['super_admin', 'manager']);
      const state = loadState();
      state.settings = { ...state.settings, ...payload };
      saveState(state);
      return { ...state.settings };
    },
  };
}
