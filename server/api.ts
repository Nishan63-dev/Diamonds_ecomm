import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createSessionToken,
  hashPassword,
  sqlite,
  verifyPassword,
} from './db.ts';
import { getDefaultSettings } from './seed.ts';
import type {
  DiamondItem,
  OrderRecord,
  SiteSettings,
  UserProfile,
  UserRole,
} from '../src/types.ts';
import {
  BESPOKE_RING_SETTINGS,
  calculateCartTotals,
  getBespokeSettingTotal,
  getCartItemUnitPrice,
  parseDiamondsCsv,
} from '../src/utils/diamondLogic.ts';

interface AuthRequest extends Request {
  user?: UserProfile;
  sessionToken?: string;
}

function mapDiamondRow(row: Record<string, unknown>): DiamondItem {
  return {
    id: Number(row.id),
    sku: String(row.sku),
    title: String(row.title),
    slug: String(row.slug),
    description: String(row.description ?? ''),
    category: row.category === 'jewelry' ? 'jewelry' : 'diamond',
    jewelryType: (row.jewelry_type as DiamondItem['jewelryType']) ?? null,
    metalOptions: safeParseJson<string[]>(String(row.metal_options_json ?? '[]'), []),
    type: row.type === 'lab-grown' ? 'lab-grown' : 'natural',
    shape: String(row.shape),
    carat: Number(row.carat),
    cut: String(row.cut),
    color: String(row.color),
    clarity: String(row.clarity),
    polish: String(row.polish),
    symmetry: String(row.symmetry),
    fluorescence: String(row.fluorescence),
    measurements: String(row.measurements ?? ''),
    tablePct: Number(row.table_pct ?? 57),
    depthPct: Number(row.depth_pct ?? 61.5),
    certLab: String(row.cert_lab),
    certNumber: String(row.cert_number ?? ''),
    certUrl: String(row.cert_url ?? ''),
    price: Number(row.price),
    salePrice: row.sale_price !== null && row.sale_price !== undefined ? Number(row.sale_price) : null,
    stockQty: Number(row.stock_qty ?? 1),
    status: (row.status as DiamondItem['status']) ?? 'available',
    origin: String(row.origin ?? ''),
    images: safeParseJson<string[]>(String(row.images_json ?? '[]'), []),
    video360Url: row.video_360_url ? String(row.video_360_url) : null,
    featured: Boolean(row.featured),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapOrderRow(row: Record<string, unknown>): OrderRecord {
  return {
    id: Number(row.id),
    orderNumber: String(row.order_number),
    userId: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone ?? ''),
    shippingAddress: String(row.shipping_address),
    city: String(row.city),
    country: String(row.country),
    postalCode: String(row.postal_code),
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    tax: Number(row.tax),
    shippingCost: Number(row.shipping_cost),
    total: Number(row.total),
    couponCode: row.coupon_code ? String(row.coupon_code) : null,
    status: row.status as OrderRecord['status'],
    paymentMethod: String(row.payment_method),
    items: safeParseJson(String(row.items_json ?? '[]'), []),
    createdAt: String(row.created_at),
  };
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isSafeUrl(url: string, allowDataImage = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 2_500_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

function getSettingsFromDb(): SiteSettings {
  const row = sqlite
    .prepare("SELECT value_json FROM site_settings WHERE key = 'main'")
    .get() as { value_json: string } | undefined;
  if (!row) return getDefaultSettings();
  return { ...getDefaultSettings(), ...safeParseJson<Partial<SiteSettings>>(row.value_json, {}) };
}

function createUserSession(userId: number): string {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  sqlite
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .run(token, userId, expiresAt);
  return token;
}

function attachOptionalUser(req: AuthRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const row = sqlite
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.phone, u.created_at, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token) as (Record<string, unknown> & { expires_at: string }) | undefined;

    if (row && new Date(row.expires_at).getTime() > Date.now()) {
      req.user = {
        id: Number(row.id),
        email: String(row.email),
        name: String(row.name),
        role: row.role as UserRole,
        phone: String(row.phone ?? ''),
        createdAt: String(row.created_at),
      };
      req.sessionToken = token;
    }
  }
  next();
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

function requireRoles(roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient role permissions for this action.' });
      return;
    }
    next();
  };
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createApiRouter(): express.Router {
  const router = express.Router();
  router.use(attachOptionalUser);

  // --- PUBLIC STOREFRONT ENDPOINTS ---

  router.get('/settings', (_req, res) => {
    res.json(getSettingsFromDb());
  });

  router.get('/attributes', (_req, res) => {
    const rows = sqlite
      .prepare('SELECT id, group_name, value, sort_order FROM attributes ORDER BY group_name, sort_order, value')
      .all() as Record<string, unknown>[];
    res.json(
      rows.map((r) => ({
        id: Number(r.id),
        groupName: String(r.group_name),
        value: String(r.value),
        sortOrder: Number(r.sort_order),
      }))
    );
  });

  router.get('/collections', (_req, res) => {
    const rows = sqlite
      .prepare('SELECT id, name, slug, description, type_filter, active FROM collections ORDER BY id')
      .all() as Record<string, unknown>[];
    res.json(
      rows.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        slug: String(r.slug),
        description: String(r.description),
        typeFilter: String(r.type_filter),
        active: Boolean(r.active),
      }))
    );
  });

  router.get('/diamonds', (req, res) => {
    const { type, category, shape, search, featured } = req.query;
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (type === 'natural' || type === 'lab-grown') {
      clauses.push('type = ?');
      params.push(type);
    }
    if (category === 'diamond' || category === 'jewelry') {
      clauses.push('category = ?');
      params.push(category);
    }
    if (typeof shape === 'string' && shape.trim()) {
      clauses.push('shape = ?');
      params.push(shape.trim());
    }
    if (featured === '1' || featured === 'true') {
      clauses.push('featured = 1');
    }
    if (typeof search === 'string' && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      clauses.push(
        '(LOWER(title) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(shape) LIKE ? OR LOWER(cert_number) LIKE ?)'
      );
      params.push(q, q, q, q);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = sqlite
      .prepare(`SELECT * FROM diamonds ${whereSql} ORDER BY featured DESC, id DESC`)
      .all(...params) as Record<string, unknown>[];

    res.json(rows.map(mapDiamondRow));
  });

  router.get('/diamonds/:idOrSlug', (req, res) => {
    const param = req.params.idOrSlug;
    const isNumeric = /^\d+$/.test(param);
    const row = sqlite
      .prepare(isNumeric ? 'SELECT * FROM diamonds WHERE id = ?' : 'SELECT * FROM diamonds WHERE slug = ?')
      .get(isNumeric ? Number(param) : param) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Diamond not found.' });
      return;
    }
    res.json(mapDiamondRow(row));
  });

  router.post('/coupons/validate', (req, res) => {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const subtotal = Number(req.body?.subtotal ?? 0);
    if (!code) {
      res.status(400).json({ error: 'Please enter a coupon code.' });
      return;
    }
    const row = sqlite
      .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1')
      .get(code) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Coupon code is invalid or expired.' });
      return;
    }
    const maxUses = row.max_uses !== null ? Number(row.max_uses) : null;
    if (maxUses !== null && Number(row.uses_count) >= maxUses) {
      res.status(400).json({ error: 'This coupon has reached its redemption limit.' });
      return;
    }
    const minOrder = Number(row.min_order ?? 0);
    if (subtotal > 0 && subtotal < minOrder) {
      res.status(400).json({
        error: `Minimum order of $${minOrder.toLocaleString('en-US')} required for ${code}.`,
      });
      return;
    }

    res.json({
      id: Number(row.id),
      code: String(row.code),
      discountType: row.discount_type as 'percent' | 'fixed',
      discountValue: Number(row.discount_value),
      minOrder,
      active: Boolean(row.active),
      usesCount: Number(row.uses_count),
      maxUses,
    });
  });

  router.post('/orders', (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const customerName = String(body.customerName ?? '').trim();
    const customerEmail = String(body.customerEmail ?? '').trim().toLowerCase();
    const customerPhone = String(body.customerPhone ?? '').trim();
    const shippingAddress = String(body.shippingAddress ?? '').trim();
    const city = String(body.city ?? '').trim();
    const country = String(body.country ?? '').trim();
    const postalCode = String(body.postalCode ?? '').trim();
    const paymentMethod = String(body.paymentMethod ?? 'Atelier Insured Card').trim();
    const couponCode = body.couponCode ? String(body.couponCode).trim().toUpperCase() : null;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !customerEmail || !shippingAddress || !city || !country || !postalCode) {
      res.status(400).json({ error: 'All shipping and contact fields are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const cartEntries: {
      diamond: DiamondItem;
      quantity: number;
      selectedMetal?: string;
      bespokeSettingId?: string;
      bespokeSettingName?: string;
      bespokeSettingPrice?: number;
    }[] = [];
    for (const entry of rawItems) {
      const diamondId = Number(entry?.diamondId);
      const qty = Math.max(1, Math.min(10, Math.round(Number(entry?.quantity ?? 1))));
      const row = sqlite.prepare('SELECT * FROM diamonds WHERE id = ?').get(diamondId) as
        | Record<string, unknown>
        | undefined;
      if (!row) {
        res.status(400).json({ error: `Item #${diamondId} is no longer available.` });
        return;
      }
      const diamond = mapDiamondRow(row);
      if (diamond.status !== 'available' || diamond.stockQty < qty) {
        res.status(400).json({ error: `${diamond.title} has insufficient stock.` });
        return;
      }
      const selectedMetal = entry?.selectedMetal ? String(entry.selectedMetal).slice(0, 140) : undefined;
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

    let validCoupon = null;
    if (couponCode) {
      const cRow = sqlite
        .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1')
        .get(couponCode) as Record<string, unknown> | undefined;
      if (cRow) {
        validCoupon = {
          id: Number(cRow.id),
          code: String(cRow.code),
          discountType: cRow.discount_type as 'percent' | 'fixed',
          discountValue: Number(cRow.discount_value),
          minOrder: Number(cRow.min_order),
          active: true,
          usesCount: Number(cRow.uses_count),
          maxUses: cRow.max_uses !== null ? Number(cRow.max_uses) : null,
        };
      }
    }

    const settings = getSettingsFromDb();
    const totals = calculateCartTotals(
      cartEntries,
      validCoupon,
      settings.taxRate,
      settings.freeShippingThreshold,
      settings.shippingFlatRate
    );

    const lineItems = cartEntries.map((c) => ({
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
    }));

    const orderNumber = `MV-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const insertTx = sqlite.transaction(() => {
      const info = sqlite
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, customer_name, customer_email, customer_phone,
            shipping_address, city, country, postal_code, subtotal, discount, tax,
            shipping_cost, total, coupon_code, status, payment_method, items_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`
        )
        .run(
          orderNumber,
          req.user?.id ?? null,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          city,
          country,
          postalCode,
          totals.subtotal,
          totals.discount,
          totals.tax,
          totals.shippingCost,
          totals.total,
          validCoupon ? validCoupon.code : null,
          paymentMethod,
          JSON.stringify(lineItems)
        );

      for (const c of cartEntries) {
        const newQty = Math.max(0, c.diamond.stockQty - c.quantity);
        const newStatus = newQty === 0 ? 'sold' : 'available';
        sqlite
          .prepare('UPDATE diamonds SET stock_qty = ?, status = ?, updated_at = datetime(\'now\') WHERE id = ?')
          .run(newQty, newStatus, c.diamond.id);
      }

      if (validCoupon) {
        sqlite
          .prepare('UPDATE coupons SET uses_count = uses_count + 1 WHERE id = ?')
          .run(validCoupon.id);
      }

      return Number(info.lastInsertRowid);
    });

    const orderId = insertTx();
    const created = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<
      string,
      unknown
    >;
    res.status(201).json(mapOrderRow(created));
  });

  router.get('/orders/track', (req, res) => {
    const orderNumber = String(req.query.orderNumber ?? '').trim().toUpperCase();
    const email = String(req.query.email ?? '').trim().toLowerCase();
    if (!orderNumber || !email) {
      res.status(400).json({ error: 'Order number and email address are required.' });
      return;
    }
    const row = sqlite
      .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ? AND LOWER(customer_email) = ?')
      .get(orderNumber, email) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'No matching order found for that order number and email.' });
      return;
    }
    res.json(mapOrderRow(row));
  });

  router.post('/consultations', (req, res) => {
    const { diamondId, name, email, phone, preferredDate, notes } = req.body ?? {};
    if (!name?.trim() || !email?.trim()) {
      res.status(400).json({ error: 'Name and email are required to book a consultation.' });
      return;
    }
    const info = sqlite
      .prepare(
        `INSERT INTO consultations (diamond_id, name, email, phone, preferred_date, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, 'new')`
      )
      .run(
        diamondId ? Number(diamondId) : null,
        String(name).trim(),
        String(email).trim().toLowerCase(),
        String(phone ?? '').trim(),
        String(preferredDate ?? '').trim(),
        String(notes ?? '').trim()
      );
    res.status(201).json({ id: Number(info.lastInsertRowid), status: 'new' });
  });

  router.post('/newsletter', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    sqlite
      .prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)')
      .run(email);
    res.status(201).json({ subscribed: true });
  });

  // --- AUTHENTICATION & ADMIN FIRST-RUN CLAIM ---

  router.get('/auth/me', (req: AuthRequest, res) => {
    res.json({ user: req.user ?? null });
  });

  router.get('/admin/bootstrap-status', (_req, res) => {
    const adminRow = sqlite
      .prepare("SELECT id FROM users WHERE role = 'super_admin' LIMIT 1")
      .get();
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    res.json({
      claimed: Boolean(adminRow),
      hasEnvPasscode,
    });
  });

  router.post('/admin/claim', (req, res) => {
    const existing = sqlite
      .prepare("SELECT id FROM users WHERE role = 'super_admin' LIMIT 1")
      .get();
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    if (existing || hasEnvPasscode) {
      res.status(409).json({ error: 'Super Admin credentials are already configured. Please sign in.' });
      return;
    }

    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      res.status(400).json({
        error: 'Provide a name, valid email, and password of at least 8 characters.',
      });
      return;
    }

    const hash = hashPassword(password);
    try {
      const info = sqlite
        .prepare(
          "INSERT INTO users (email, name, password_hash, role, phone) VALUES (?, ?, ?, 'super_admin', '')"
        )
        .run(email, name, hash);
      const userId = Number(info.lastInsertRowid);
      const token = createUserSession(userId);
      const user = sqlite
        .prepare('SELECT id, email, name, role, phone, created_at FROM users WHERE id = ?')
        .get(userId) as Record<string, unknown>;
      res.status(201).json({
        token,
        user: {
          id: Number(user.id),
          email: String(user.email),
          name: String(user.name),
          role: user.role as UserRole,
          phone: String(user.phone ?? ''),
          createdAt: String(user.created_at),
        },
      });
    } catch {
      res.status(409).json({ error: 'That email address is already registered.' });
    }
  });

  router.post('/auth/admin-passcode', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const supplied = String(req.body?.passcode ?? '');
    if (!envPasscode) {
      res.status(400).json({ error: 'Environment admin passcode is not configured.' });
      return;
    }
    if (!timingSafeStringEqual(supplied, envPasscode)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    let admin = sqlite
      .prepare("SELECT id, email, name, role, phone, created_at FROM users WHERE role = 'super_admin' LIMIT 1")
      .get() as Record<string, unknown> | undefined;
    if (!admin) {
      const hash = hashPassword(crypto.randomBytes(24).toString('hex'));
      const info = sqlite
        .prepare(
          "INSERT INTO users (email, name, password_hash, role, phone) VALUES ('director@maisonvalen.com', 'Atelier Director', ?, 'super_admin', '')"
        )
        .run(hash);
      admin = sqlite
        .prepare('SELECT id, email, name, role, phone, created_at FROM users WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
    }
    const token = createUserSession(Number(admin.id));
    res.json({
      token,
      user: {
        id: Number(admin.id),
        email: String(admin.email),
        name: String(admin.name),
        role: admin.role as UserRole,
        phone: String(admin.phone ?? ''),
        createdAt: String(admin.created_at),
      },
    });
  });

  router.post('/auth/register', (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const phone = String(req.body?.phone ?? '').trim();
    const password = String(req.body?.password ?? '');

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      res.status(400).json({
        error: 'Please enter your name, a valid email, and a password of at least 8 characters.',
      });
      return;
    }

    const hash = hashPassword(password);
    try {
      const info = sqlite
        .prepare("INSERT INTO users (email, name, password_hash, role, phone) VALUES (?, ?, ?, 'customer', ?)")
        .run(email, name, hash, phone);
      const userId = Number(info.lastInsertRowid);
      const token = createUserSession(userId);
      const user = sqlite
        .prepare('SELECT id, email, name, role, phone, created_at FROM users WHERE id = ?')
        .get(userId) as Record<string, unknown>;
      res.status(201).json({
        token,
        user: {
          id: Number(user.id),
          email: String(user.email),
          name: String(user.name),
          role: user.role as UserRole,
          phone: String(user.phone ?? ''),
          createdAt: String(user.created_at),
        },
      });
    } catch {
      res.status(409).json({ error: 'An account with this email already exists.' });
    }
  });

  router.post('/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const row = sqlite
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createUserSession(Number(row.id));
    res.json({
      token,
      user: {
        id: Number(row.id),
        email: String(row.email),
        name: String(row.name),
        role: row.role as UserRole,
        phone: String(row.phone ?? ''),
        createdAt: String(row.created_at),
      },
    });
  });

  router.post('/auth/logout', (req: AuthRequest, res) => {
    if (req.sessionToken) {
      sqlite.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionToken);
    }
    res.json({ ok: true });
  });

  // --- CUSTOMER ACCOUNT ROUTES ---

  router.get('/account/orders', requireAuth, (req: AuthRequest, res) => {
    const rows = sqlite
      .prepare(
        'SELECT * FROM orders WHERE user_id = ? OR LOWER(customer_email) = ? ORDER BY created_at DESC'
      )
      .all(req.user!.id, req.user!.email.toLowerCase()) as Record<string, unknown>[];
    res.json(rows.map(mapOrderRow));
  });

  router.get('/account/addresses', requireAuth, (req: AuthRequest, res) => {
    const rows = sqlite
      .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json(
      rows.map((r) => ({
        id: Number(r.id),
        userId: Number(r.user_id),
        label: String(r.label),
        recipient: String(r.recipient),
        line1: String(r.line1),
        city: String(r.city),
        country: String(r.country),
        postalCode: String(r.postal_code),
        isDefault: Boolean(r.is_default),
      }))
    );
  });

  router.post('/account/addresses', requireAuth, (req: AuthRequest, res) => {
    const { label, recipient, line1, city, country, postalCode, isDefault } = req.body ?? {};
    if (!recipient?.trim() || !line1?.trim() || !city?.trim() || !country?.trim() || !postalCode?.trim()) {
      res.status(400).json({ error: 'All address fields are required.' });
      return;
    }
    if (isDefault) {
      sqlite.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
    }
    const info = sqlite
      .prepare(
        'INSERT INTO addresses (user_id, label, recipient, line1, city, country, postal_code, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        req.user!.id,
        String(label || 'Primary').trim(),
        String(recipient).trim(),
        String(line1).trim(),
        String(city).trim(),
        String(country).trim(),
        String(postalCode).trim(),
        isDefault ? 1 : 0
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.delete('/account/addresses/:id', requireAuth, (req: AuthRequest, res) => {
    sqlite
      .prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')
      .run(Number(req.params.id), req.user!.id);
    res.json({ ok: true });
  });

  router.get('/account/wishlist', requireAuth, (req: AuthRequest, res) => {
    const rows = sqlite
      .prepare('SELECT diamond_id FROM wishlist_items WHERE user_id = ?')
      .all(req.user!.id) as { diamond_id: number }[];
    res.json(rows.map((r) => r.diamond_id));
  });

  router.post('/account/wishlist/:diamondId', requireAuth, (req: AuthRequest, res) => {
    const diamondId = Number(req.params.diamondId);
    const exists = sqlite
      .prepare('SELECT id FROM wishlist_items WHERE user_id = ? AND diamond_id = ?')
      .get(req.user!.id, diamondId);
    if (exists) {
      sqlite
        .prepare('DELETE FROM wishlist_items WHERE user_id = ? AND diamond_id = ?')
        .run(req.user!.id, diamondId);
      res.json({ saved: false });
    } else {
      sqlite
        .prepare('INSERT OR IGNORE INTO wishlist_items (user_id, diamond_id) VALUES (?, ?)')
        .run(req.user!.id, diamondId);
      res.json({ saved: true });
    }
  });

  // --- SECURE ROLE-BASED ADMIN ROUTES ---

  const ANY_ADMIN: UserRole[] = ['super_admin', 'manager', 'staff'];
  const MANAGER_PLUS: UserRole[] = ['super_admin', 'manager'];
  const SUPER_ONLY: UserRole[] = ['super_admin'];

  router.get('/admin/dashboard', requireRoles(ANY_ADMIN), (_req, res) => {
    const orders = sqlite
      .prepare('SELECT * FROM orders ORDER BY created_at DESC')
      .all() as Record<string, unknown>[];
    const mappedOrders = orders.map(mapOrderRow);
    const activeOrders = mappedOrders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const avgOrderValue = activeOrders.length > 0 ? Math.round(totalRevenue / activeOrders.length) : 0;

    // Group monthly revenue for last 6 months
    const monthBuckets = new Map<string, number>();
    const monthNames = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    monthNames.forEach((m) => monthBuckets.set(m, 0));
    for (const o of activeOrders) {
      const dt = new Date(o.createdAt);
      const label = dt.toLocaleString('en-US', { month: 'short' });
      if (monthBuckets.has(label)) {
        monthBuckets.set(label, (monthBuckets.get(label) ?? 0) + o.total);
      }
    }
    const revenueChart = Array.from(monthBuckets.entries()).map(([month, revenue]) => ({
      month,
      revenue,
    }));

    const lowStock = (
      sqlite
        .prepare("SELECT * FROM diamonds WHERE stock_qty <= 1 AND status = 'available' ORDER BY price DESC LIMIT 8")
        .all() as Record<string, unknown>[]
    ).map(mapDiamondRow);

    const topProducts = (
      sqlite
        .prepare('SELECT * FROM diamonds ORDER BY featured DESC, price DESC LIMIT 5')
        .all() as Record<string, unknown>[]
    ).map(mapDiamondRow);

    const counts = {
      totalDiamonds: (sqlite.prepare('SELECT COUNT(*) as c FROM diamonds').get() as { c: number }).c,
      naturalCount: (
        sqlite.prepare("SELECT COUNT(*) as c FROM diamonds WHERE type = 'natural'").get() as { c: number }
      ).c,
      labGrownCount: (
        sqlite.prepare("SELECT COUNT(*) as c FROM diamonds WHERE type = 'lab-grown'").get() as { c: number }
      ).c,
      customerCount: (
        sqlite.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'customer'").get() as { c: number }
      ).c,
      pendingConsultations: (
        sqlite.prepare("SELECT COUNT(*) as c FROM consultations WHERE status = 'new'").get() as { c: number }
      ).c,
    };

    res.json({
      totalRevenue,
      orderCount: mappedOrders.length,
      avgOrderValue,
      revenueChart,
      recentOrders: mappedOrders.slice(0, 8),
      lowStock,
      topProducts,
      counts,
    });
  });

  // Diamond CRUD
  router.post('/admin/diamonds', requireRoles(MANAGER_PLUS), (req, res) => {
    const b = req.body ?? {};
    const sku = String(b.sku ?? '').trim();
    const title = String(b.title ?? '').trim();
    const price = Number(b.price);
    const carat = Number(b.carat);

    if (!sku || !title || !Number.isFinite(price) || price <= 0 || !Number.isFinite(carat) || carat <= 0) {
      res.status(400).json({ error: 'Valid SKU, title, positive carat, and positive price are required.' });
      return;
    }

    const images = Array.isArray(b.images)
      ? b.images.map(String).filter((u: string) => isSafeUrl(u, true))
      : ['/src/assets/images/natural_diamond_macro_1796711850741.jpg'];
    const certUrl = isSafeUrl(String(b.certUrl ?? '')) ? String(b.certUrl ?? '') : '';
    const slug = `${slugify(b.slug || title)}-${Date.now().toString(36).slice(-4)}`;

    try {
      const info = sqlite
        .prepare(
          `INSERT INTO diamonds (
            sku, title, slug, description, category, jewelry_type, metal_options_json,
            type, shape, carat, cut, color, clarity, polish, symmetry, fluorescence,
            measurements, table_pct, depth_pct, cert_lab, cert_number, cert_url,
            price, sale_price, stock_qty, status, origin, images_json, video_360_url, featured
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          sku,
          title,
          slug,
          String(b.description ?? ''),
          b.category === 'jewelry' ? 'jewelry' : 'diamond',
          b.jewelryType || null,
          JSON.stringify(Array.isArray(b.metalOptions) ? b.metalOptions : []),
          b.type === 'lab-grown' ? 'lab-grown' : 'natural',
          String(b.shape || 'Round'),
          carat,
          String(b.cut || 'Ideal'),
          String(b.color || 'E'),
          String(b.clarity || 'VVS2'),
          String(b.polish || 'Excellent'),
          String(b.symmetry || 'Excellent'),
          String(b.fluorescence || 'None'),
          String(b.measurements || ''),
          Number(b.tablePct ?? 57),
          Number(b.depthPct ?? 61.5),
          String(b.certLab || 'GIA'),
          String(b.certNumber || ''),
          certUrl,
          price,
          b.salePrice ? Number(b.salePrice) : null,
          Math.max(0, Math.round(Number(b.stockQty ?? 1))),
          b.status === 'reserved' || b.status === 'sold' ? b.status : 'available',
          String(b.origin || ''),
          JSON.stringify(images.length > 0 ? images : ['/src/assets/images/natural_diamond_macro_1796711850741.jpg']),
          b.video360Url ? String(b.video360Url) : null,
          b.featured ? 1 : 0
        );
      const row = sqlite
        .prepare('SELECT * FROM diamonds WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
      res.status(201).json(mapDiamondRow(row));
    } catch {
      res.status(409).json({ error: 'SKU or slug already exists.' });
    }
  });

  router.put('/admin/diamonds/:id', requireRoles(MANAGER_PLUS), (req, res) => {
    const id = Number(req.params.id);
    const existing = sqlite.prepare('SELECT * FROM diamonds WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Diamond not found.' });
      return;
    }
    const b = req.body ?? {};
    const images = Array.isArray(b.images)
      ? b.images.map(String).filter((u: string) => isSafeUrl(u, true))
      : [];
    const certUrl = isSafeUrl(String(b.certUrl ?? '')) ? String(b.certUrl ?? '') : '';

    try {
      sqlite
        .prepare(
          `UPDATE diamonds SET
            sku = ?, title = ?, description = ?, category = ?, jewelry_type = ?, metal_options_json = ?,
            type = ?, shape = ?, carat = ?, cut = ?, color = ?, clarity = ?, polish = ?, symmetry = ?,
            fluorescence = ?, measurements = ?, table_pct = ?, depth_pct = ?, cert_lab = ?, cert_number = ?,
            cert_url = ?, price = ?, sale_price = ?, stock_qty = ?, status = ?, origin = ?,
            images_json = ?, video_360_url = ?, featured = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(
          String(b.sku).trim(),
          String(b.title).trim(),
          String(b.description ?? ''),
          b.category === 'jewelry' ? 'jewelry' : 'diamond',
          b.jewelryType || null,
          JSON.stringify(Array.isArray(b.metalOptions) ? b.metalOptions : []),
          b.type === 'lab-grown' ? 'lab-grown' : 'natural',
          String(b.shape || 'Round'),
          Number(b.carat),
          String(b.cut || 'Ideal'),
          String(b.color || 'E'),
          String(b.clarity || 'VVS2'),
          String(b.polish || 'Excellent'),
          String(b.symmetry || 'Excellent'),
          String(b.fluorescence || 'None'),
          String(b.measurements || ''),
          Number(b.tablePct ?? 57),
          Number(b.depthPct ?? 61.5),
          String(b.certLab || 'GIA'),
          String(b.certNumber || ''),
          certUrl,
          Number(b.price),
          b.salePrice ? Number(b.salePrice) : null,
          Math.max(0, Math.round(Number(b.stockQty ?? 1))),
          b.status === 'reserved' || b.status === 'sold' ? b.status : 'available',
          String(b.origin || ''),
          JSON.stringify(images.length > 0 ? images : ['/src/assets/images/natural_diamond_macro_1796711850741.jpg']),
          b.video360Url ? String(b.video360Url) : null,
          b.featured ? 1 : 0,
          id
        );
      const updated = sqlite.prepare('SELECT * FROM diamonds WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      res.json(mapDiamondRow(updated));
    } catch {
      res.status(409).json({ error: 'Unable to update diamond (SKU may already exist).' });
    }
  });

  router.post('/admin/diamonds/:id/duplicate', requireRoles(MANAGER_PLUS), (req, res) => {
    const id = Number(req.params.id);
    const row = sqlite.prepare('SELECT * FROM diamonds WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Diamond not found.' });
      return;
    }
    const suffix = Date.now().toString(36).slice(-4).toUpperCase();
    const info = sqlite
      .prepare(
        `INSERT INTO diamonds (
          sku, title, slug, description, category, jewelry_type, metal_options_json,
          type, shape, carat, cut, color, clarity, polish, symmetry, fluorescence,
          measurements, table_pct, depth_pct, cert_lab, cert_number, cert_url,
          price, sale_price, stock_qty, status, origin, images_json, video_360_url, featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        `${String(row.sku)}-CPY-${suffix}`,
        `${String(row.title)} (Copy)`,
        `${String(row.slug)}-copy-${suffix.toLowerCase()}`,
        row.description,
        row.category,
        row.jewelry_type,
        row.metal_options_json,
        row.type,
        row.shape,
        row.carat,
        row.cut,
        row.color,
        row.clarity,
        row.polish,
        row.symmetry,
        row.fluorescence,
        row.measurements,
        row.table_pct,
        row.depth_pct,
        row.cert_lab,
        `${String(row.cert_number)}-${suffix}`,
        row.cert_url,
        row.price,
        row.sale_price,
        row.stock_qty,
        'available',
        row.origin,
        row.images_json,
        row.video_360_url,
        0
      );
    const created = sqlite
      .prepare('SELECT * FROM diamonds WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
    res.status(201).json(mapDiamondRow(created));
  });

  router.delete('/admin/diamonds/:id', requireRoles(SUPER_ONLY), (req, res) => {
    sqlite.prepare('DELETE FROM diamonds WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  router.post('/admin/diamonds/bulk-action', requireRoles(MANAGER_PLUS), (req: AuthRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Number.isFinite) : [];
    const action = String(req.body?.action ?? '');
    if (ids.length === 0) {
      res.status(400).json({ error: 'Select at least one item.' });
      return;
    }
    if (action === 'delete' && req.user?.role !== 'super_admin') {
      res.status(403).json({ error: 'Only Super Admin can bulk delete items.' });
      return;
    }

    const tx = sqlite.transaction(() => {
      for (const id of ids) {
        if (action === 'feature') {
          sqlite.prepare('UPDATE diamonds SET featured = 1 WHERE id = ?').run(id);
        } else if (action === 'unfeature') {
          sqlite.prepare('UPDATE diamonds SET featured = 0 WHERE id = ?').run(id);
        } else if (action === 'mark_sold') {
          sqlite.prepare("UPDATE diamonds SET status = 'sold', stock_qty = 0 WHERE id = ?").run(id);
        } else if (action === 'mark_available') {
          sqlite
            .prepare("UPDATE diamonds SET status = 'available', stock_qty = MAX(stock_qty, 1) WHERE id = ?")
            .run(id);
        } else if (action === 'delete') {
          sqlite.prepare('DELETE FROM diamonds WHERE id = ?').run(id);
        }
      }
    });
    tx();
    res.json({ ok: true, count: ids.length });
  });

  router.post('/admin/diamonds/import-csv', requireRoles(MANAGER_PLUS), (req, res) => {
    const csvText = String(req.body?.csv ?? '');
    const { records, errors } = parseDiamondsCsv(csvText);
    if (records.length === 0) {
      res.status(400).json({ error: errors[0] || 'No valid rows found in CSV.', errors });
      return;
    }

    let imported = 0;
    const tx = sqlite.transaction(() => {
      const stmt = sqlite.prepare(`
        INSERT INTO diamonds (
          sku, title, slug, description, category, jewelry_type, metal_options_json,
          type, shape, carat, cut, color, clarity, polish, symmetry, fluorescence,
          measurements, table_pct, depth_pct, cert_lab, cert_number, cert_url,
          price, sale_price, stock_qty, status, origin, images_json, video_360_url, featured
        ) VALUES (?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, NULL, 0)
        ON CONFLICT(sku) DO UPDATE SET
          title = excluded.title,
          price = excluded.price,
          sale_price = excluded.sale_price,
          stock_qty = excluded.stock_qty,
          status = excluded.status,
          updated_at = datetime('now')
      `);

      for (const r of records) {
        const defaultImg =
          r.type === 'lab-grown'
            ? '/src/assets/images/lab_diamond_macro_1796711851962.jpg'
            : '/src/assets/images/natural_diamond_macro_1796711850741.jpg';
        stmt.run(
          r.sku,
          r.title,
          `${slugify(r.title)}-${slugify(r.sku)}`,
          `Certified ${r.carat} ct ${r.shape} ${r.type} diamond (${r.certLab} ${r.certNumber}).`,
          r.category,
          r.jewelryType,
          r.type,
          r.shape,
          r.carat,
          r.cut,
          r.color,
          r.clarity,
          r.polish,
          r.symmetry,
          r.fluorescence,
          r.measurements,
          r.tablePct,
          r.depthPct,
          r.certLab,
          r.certNumber,
          r.price,
          r.salePrice,
          r.stockQty,
          r.status,
          r.origin,
          JSON.stringify([defaultImg])
        );
        imported++;
      }
    });
    tx();
    res.json({ imported, errors });
  });

  // Admin Orders
  router.get('/admin/orders', requireRoles(ANY_ADMIN), (_req, res) => {
    const rows = sqlite
      .prepare('SELECT * FROM orders ORDER BY created_at DESC')
      .all() as Record<string, unknown>[];
    res.json(rows.map(mapOrderRow));
  });

  router.patch('/admin/orders/:id/status', requireRoles(ANY_ADMIN), (req, res) => {
    const status = String(req.body?.status ?? '');
    const allowed = ['pending', 'confirmed', 'insured_transit', 'delivered', 'refunded', 'cancelled'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    sqlite.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, Number(req.params.id));
    const row = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id)) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json(mapOrderRow(row));
  });

  // Admin Attributes
  router.post('/admin/attributes', requireRoles(MANAGER_PLUS), (req, res) => {
    const groupName = String(req.body?.groupName ?? '');
    const value = String(req.body?.value ?? '').trim();
    const allowed = ['shape', 'color', 'clarity', 'cut', 'lab', 'metal'];
    if (!allowed.includes(groupName) || !value) {
      res.status(400).json({ error: 'Valid attribute group and value are required.' });
      return;
    }
    try {
      const info = sqlite
        .prepare('INSERT INTO attributes (group_name, value, sort_order) VALUES (?, ?, 99)')
        .run(groupName, value);
      res.status(201).json({ id: Number(info.lastInsertRowid), groupName, value, sortOrder: 99 });
    } catch {
      res.status(409).json({ error: 'Attribute value already exists in this group.' });
    }
  });

  router.delete('/admin/attributes/:id', requireRoles(MANAGER_PLUS), (req, res) => {
    sqlite.prepare('DELETE FROM attributes WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // Admin Collections
  router.post('/admin/collections', requireRoles(MANAGER_PLUS), (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const typeFilter = String(req.body?.typeFilter ?? 'all').trim();
    if (!name) {
      res.status(400).json({ error: 'Collection name is required.' });
      return;
    }
    try {
      const info = sqlite
        .prepare('INSERT INTO collections (name, slug, description, type_filter, active) VALUES (?, ?, ?, ?, 1)')
        .run(name, slugify(name), description, typeFilter);
      res.status(201).json({ id: Number(info.lastInsertRowid), name, slug: slugify(name), description, typeFilter, active: true });
    } catch {
      res.status(409).json({ error: 'A collection with that name already exists.' });
    }
  });

  router.delete('/admin/collections/:id', requireRoles(MANAGER_PLUS), (req, res) => {
    sqlite.prepare('DELETE FROM collections WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // Admin Coupons
  router.get('/admin/coupons', requireRoles(MANAGER_PLUS), (_req, res) => {
    const rows = sqlite.prepare('SELECT * FROM coupons ORDER BY id DESC').all() as Record<
      string,
      unknown
    >[];
    res.json(
      rows.map((r) => ({
        id: Number(r.id),
        code: String(r.code),
        discountType: r.discount_type,
        discountValue: Number(r.discount_value),
        minOrder: Number(r.min_order),
        active: Boolean(r.active),
        usesCount: Number(r.uses_count),
        maxUses: r.max_uses !== null ? Number(r.max_uses) : null,
      }))
    );
  });

  router.post('/admin/coupons', requireRoles(MANAGER_PLUS), (req, res) => {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percent';
    const discountValue = Number(req.body?.discountValue);
    const minOrder = Math.max(0, Number(req.body?.minOrder ?? 0));
    const maxUses = req.body?.maxUses ? Number(req.body.maxUses) : null;

    if (!code || !Number.isFinite(discountValue) || discountValue <= 0) {
      res.status(400).json({ error: 'Valid code and positive discount value are required.' });
      return;
    }
    try {
      const info = sqlite
        .prepare(
          'INSERT INTO coupons (code, discount_type, discount_value, min_order, active, uses_count, max_uses) VALUES (?, ?, ?, ?, 1, 0, ?)'
        )
        .run(code, discountType, discountValue, minOrder, maxUses);
      res.status(201).json({
        id: Number(info.lastInsertRowid),
        code,
        discountType,
        discountValue,
        minOrder,
        active: true,
        usesCount: 0,
        maxUses,
      });
    } catch {
      res.status(409).json({ error: 'Coupon code already exists.' });
    }
  });

  router.patch('/admin/coupons/:id', requireRoles(MANAGER_PLUS), (req, res) => {
    const active = req.body?.active ? 1 : 0;
    sqlite.prepare('UPDATE coupons SET active = ? WHERE id = ?').run(active, Number(req.params.id));
    res.json({ ok: true });
  });

  router.delete('/admin/coupons/:id', requireRoles(SUPER_ONLY), (req, res) => {
    sqlite.prepare('DELETE FROM coupons WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // Admin Customers & Team Roles
  router.get('/admin/users', requireRoles(MANAGER_PLUS), (_req, res) => {
    const rows = sqlite
      .prepare('SELECT id, email, name, role, phone, created_at FROM users ORDER BY created_at DESC')
      .all() as Record<string, unknown>[];
    res.json(
      rows.map((u) => ({
        id: Number(u.id),
        email: String(u.email),
        name: String(u.name),
        role: u.role as UserRole,
        phone: String(u.phone ?? ''),
        createdAt: String(u.created_at),
      }))
    );
  });

  router.post('/admin/team', requireRoles(SUPER_ONLY), (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const role = String(req.body?.role ?? 'staff');
    if (!['super_admin', 'manager', 'staff'].includes(role)) {
      res.status(400).json({ error: 'Invalid team role.' });
      return;
    }
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      res.status(400).json({ error: 'Valid name, email, and 8+ character password are required.' });
      return;
    }
    try {
      const info = sqlite
        .prepare('INSERT INTO users (email, name, password_hash, role, phone) VALUES (?, ?, ?, ?, \'\')')
        .run(email, name, hashPassword(password), role);
      res.status(201).json({ id: Number(info.lastInsertRowid), email, name, role });
    } catch {
      res.status(409).json({ error: 'Email already registered.' });
    }
  });

  router.patch('/admin/users/:id/role', requireRoles(SUPER_ONLY), (req: AuthRequest, res) => {
    const targetId = Number(req.params.id);
    const role = String(req.body?.role ?? '');
    if (!['super_admin', 'manager', 'staff', 'customer'].includes(role)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    if (targetId === req.user!.id && role !== 'super_admin') {
      res.status(400).json({ error: 'You cannot demote your own active Super Admin account.' });
      return;
    }
    sqlite.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetId);
    res.json({ ok: true });
  });

  // Admin Consultations
  router.get('/admin/consultations', requireRoles(ANY_ADMIN), (_req, res) => {
    const rows = sqlite
      .prepare(
        `SELECT c.*, d.title as diamond_title
         FROM consultations c
         LEFT JOIN diamonds d ON d.id = c.diamond_id
         ORDER BY c.created_at DESC`
      )
      .all() as Record<string, unknown>[];
    res.json(
      rows.map((r) => ({
        id: Number(r.id),
        diamondId: r.diamond_id ? Number(r.diamond_id) : null,
        diamondTitle: r.diamond_title ? String(r.diamond_title) : undefined,
        name: String(r.name),
        email: String(r.email),
        phone: String(r.phone ?? ''),
        preferredDate: String(r.preferred_date ?? ''),
        notes: String(r.notes ?? ''),
        status: r.status,
        createdAt: String(r.created_at),
      }))
    );
  });

  router.patch('/admin/consultations/:id', requireRoles(ANY_ADMIN), (req, res) => {
    const status = String(req.body?.status ?? '');
    if (!['new', 'scheduled', 'completed'].includes(status)) {
      res.status(400).json({ error: 'Invalid consultation status.' });
      return;
    }
    sqlite
      .prepare('UPDATE consultations SET status = ? WHERE id = ?')
      .run(status, Number(req.params.id));
    res.json({ ok: true });
  });

  // Admin Site Settings & Homepage Editor
  router.put('/admin/settings', requireRoles(SUPER_ONLY), (req, res) => {
    const current = getSettingsFromDb();
    const incoming = req.body ?? {};
    const merged: SiteSettings = {
      ...current,
      storeName: String(incoming.storeName ?? current.storeName).trim() || current.storeName,
      tagline: String(incoming.tagline ?? current.tagline).trim(),
      contactEmail: String(incoming.contactEmail ?? current.contactEmail).trim(),
      contactPhone: String(incoming.contactPhone ?? current.contactPhone).trim(),
      whatsappNumber: String(incoming.whatsappNumber ?? current.whatsappNumber).trim(),
      address: String(incoming.address ?? current.address).trim(),
      currency:
        incoming.currency === 'EUR' || incoming.currency === 'GBP' ? incoming.currency : 'USD',
      currencySymbol:
        incoming.currency === 'EUR' ? '€' : incoming.currency === 'GBP' ? '£' : '$',
      taxRate: Math.max(0, Math.min(0.3, Number(incoming.taxRate ?? current.taxRate))),
      freeShippingThreshold: Math.max(
        0,
        Number(incoming.freeShippingThreshold ?? current.freeShippingThreshold)
      ),
      shippingFlatRate: Math.max(0, Number(incoming.shippingFlatRate ?? current.shippingFlatRate)),
      seoTitle: String(incoming.seoTitle ?? current.seoTitle).trim(),
      seoDescription: String(incoming.seoDescription ?? current.seoDescription).trim(),
      heroTitle: String(incoming.heroTitle ?? current.heroTitle).trim(),
      heroSubtitle: String(incoming.heroSubtitle ?? current.heroSubtitle).trim(),
      heroCta: String(incoming.heroCta ?? current.heroCta).trim(),
      heroImage: isSafeUrl(String(incoming.heroImage ?? ''), true)
        ? String(incoming.heroImage || current.heroImage)
        : current.heroImage,
      bannerText: String(incoming.bannerText ?? current.bannerText).trim(),
      bannerActive: Boolean(incoming.bannerActive ?? current.bannerActive),
      testimonials: Array.isArray(incoming.testimonials)
        ? incoming.testimonials
        : current.testimonials,
    };

    sqlite
      .prepare(
        "INSERT INTO site_settings (key, value_json) VALUES ('main', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json"
      )
      .run(JSON.stringify(merged));
    res.json(merged);
  });

  return router;
}
