import { DEFAULT_SETTINGS } from '../src/data/seedCatalog.ts';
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
import {
  createSessionToken,
  hashPassword,
  timingSafeStringEqual,
  verifyPassword,
} from './crypto.ts';
import { ensureDatabaseReady } from './db.ts';
import type { D1Database, D1PreparedStatement, WorkerEnv } from './types.ts';

const ANY_ADMIN: UserRole[] = ['super_admin', 'manager', 'staff'];
const MANAGER_PLUS: UserRole[] = ['super_admin', 'manager'];
const SUPER_ONLY: UserRole[] = ['super_admin'];

const DEFAULT_NATURAL_IMG = '/src/assets/images/natural_diamond_macro_1796711850741.jpg';
const DEFAULT_LAB_IMG = '/src/assets/images/lab_diamond_macro_1796711851962.jpg';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > 5_242_880) {
    return null;
  }
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return null;
  }
}

function isSafeUrl(url: string, allowDataImage = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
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
    salePrice:
      row.sale_price !== null && row.sale_price !== undefined ? Number(row.sale_price) : null,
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

async function getSettingsFromDb(db: D1Database): Promise<SiteSettings> {
  const row = await db
    .prepare("SELECT value_json FROM site_settings WHERE key = 'main'")
    .first<{ value_json: string }>();
  if (!row) return DEFAULT_SETTINGS;
  return { ...DEFAULT_SETTINGS, ...safeParseJson<Partial<SiteSettings>>(row.value_json, {}) };
}

async function createUserSession(db: D1Database, userId: number): Promise<string> {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await db
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(token, userId, expiresAt)
    .run();
  return token;
}

interface AuthContext {
  user: UserProfile | null;
  sessionToken: string | null;
}

async function resolveAuth(db: D1Database, request: Request): Promise<AuthContext> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { user: null, sessionToken: null };
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return { user: null, sessionToken: null };
  }
  const row = await db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, u.phone, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .bind(token)
    .first<Record<string, unknown>>();

  if (!row || new Date(String(row.expires_at)).getTime() <= Date.now()) {
    return { user: null, sessionToken: null };
  }

  return {
    user: {
      id: Number(row.id),
      email: String(row.email),
      name: String(row.name),
      role: row.role as UserRole,
      phone: String(row.phone ?? ''),
      createdAt: String(row.created_at),
    },
    sessionToken: token,
  };
}

function requireAuth(auth: AuthContext): Response | null {
  if (!auth.user) {
    return json({ error: 'Authentication required.' }, 401);
  }
  return null;
}

function requireRoles(auth: AuthContext, roles: UserRole[]): Response | null {
  if (!auth.user) {
    return json({ error: 'Authentication required.' }, 401);
  }
  if (!roles.includes(auth.user.role)) {
    return json({ error: 'Insufficient role permissions for this action.' }, 403);
  }
  return null;
}

async function handleSitemap(request: Request, env: WorkerEnv): Promise<Response> {
  await ensureDatabaseReady(env.DB);
  const origin = new URL(request.url).origin;
  const baseUrl = (env.APP_URL || origin).replace(/\/+$/, '');
  const { results } = await env.DB.prepare(
    'SELECT slug, updated_at FROM diamonds ORDER BY id DESC'
  ).all<{ slug: string; updated_at: string }>();

  const staticPaths = ['', '/natural', '/lab-grown', '/jewelry', '/education', '/faq', '/contact'];
  const urls = [
    ...staticPaths.map(
      (p) => `<url><loc>${escapeXml(`${baseUrl}${p}`)}</loc><changefreq>weekly</changefreq></url>`
    ),
    ...results.map(
      (s) =>
        `<url><loc>${escapeXml(`${baseUrl}/diamond/${s.slug}`)}</loc><lastmod>${escapeXml(
          String(s.updated_at).slice(0, 10)
        )}</lastmod></url>`
    ),
  ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
      '\n'
    )}\n</urlset>`,
    {
      status: 200,
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    }
  );
}

async function handleApi(request: Request, env: WorkerEnv, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const path = url.pathname.replace(/^\/api/, '') || '/';
  const db = env.DB;

  if (method === 'GET' && path === '/health') {
    await ensureDatabaseReady(db);
    return json({ status: 'ok', database: 'd1' });
  }

  await ensureDatabaseReady(db);
  const auth = await resolveAuth(db, request);

  // --- PUBLIC STOREFRONT ENDPOINTS ---

  if (method === 'GET' && path === '/settings') {
    return json(await getSettingsFromDb(db));
  }

  if (method === 'GET' && path === '/attributes') {
    const { results } = await db
      .prepare(
        'SELECT id, group_name, value, sort_order FROM attributes ORDER BY group_name, sort_order, value'
      )
      .all<Record<string, unknown>>();
    return json(
      results.map((r) => ({
        id: Number(r.id),
        groupName: String(r.group_name),
        value: String(r.value),
        sortOrder: Number(r.sort_order),
      }))
    );
  }

  if (method === 'GET' && path === '/collections') {
    const { results } = await db
      .prepare('SELECT id, name, slug, description, type_filter, active FROM collections ORDER BY id')
      .all<Record<string, unknown>>();
    return json(
      results.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        slug: String(r.slug),
        description: String(r.description),
        typeFilter: String(r.type_filter),
        active: Boolean(r.active),
      }))
    );
  }

  if (method === 'GET' && path === '/diamonds') {
    const type = url.searchParams.get('type');
    const category = url.searchParams.get('category');
    const shape = url.searchParams.get('shape');
    const search = url.searchParams.get('search');
    const featured = url.searchParams.get('featured');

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
    if (shape && shape.trim()) {
      clauses.push('shape = ?');
      params.push(shape.trim());
    }
    if (featured === '1' || featured === 'true') {
      clauses.push('featured = 1');
    }
    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      clauses.push(
        '(LOWER(title) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(shape) LIKE ? OR LOWER(cert_number) LIKE ?)'
      );
      params.push(q, q, q, q);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const { results } = await db
      .prepare(`SELECT * FROM diamonds ${whereSql} ORDER BY featured DESC, id DESC`)
      .bind(...params)
      .all<Record<string, unknown>>();

    return json(results.map(mapDiamondRow));
  }

  const diamondDetailMatch = path.match(/^\/diamonds\/([^/]+)$/);
  if (method === 'GET' && diamondDetailMatch) {
    const param = decodeURIComponent(diamondDetailMatch[1]);
    const isNumeric = /^\d+$/.test(param);
    const row = await db
      .prepare(isNumeric ? 'SELECT * FROM diamonds WHERE id = ?' : 'SELECT * FROM diamonds WHERE slug = ?')
      .bind(isNumeric ? Number(param) : param)
      .first<Record<string, unknown>>();
    if (!row) return json({ error: 'Diamond not found.' }, 404);
    return json(mapDiamondRow(row));
  }

  if (method === 'POST' && path === '/coupons/validate') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const code = String(body.code ?? '').trim().toUpperCase();
    const subtotal = Number(body.subtotal ?? 0);
    if (!code) return json({ error: 'Please enter a coupon code.' }, 400);

    const row = await db
      .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1')
      .bind(code)
      .first<Record<string, unknown>>();
    if (!row) return json({ error: 'Coupon code is invalid or expired.' }, 404);

    const maxUses = row.max_uses !== null && row.max_uses !== undefined ? Number(row.max_uses) : null;
    if (maxUses !== null && Number(row.uses_count) >= maxUses) {
      return json({ error: 'This coupon has reached its redemption limit.' }, 400);
    }
    const minOrder = Number(row.min_order ?? 0);
    if (subtotal > 0 && subtotal < minOrder) {
      return json(
        { error: `Minimum order of $${minOrder.toLocaleString('en-US')} required for ${code}.` },
        400
      );
    }

    return json({
      id: Number(row.id),
      code: String(row.code),
      discountType: row.discount_type as 'percent' | 'fixed',
      discountValue: Number(row.discount_value),
      minOrder,
      active: Boolean(row.active),
      usesCount: Number(row.uses_count),
      maxUses,
    });
  }

  if (method === 'POST' && path === '/orders') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);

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
      return json({ error: 'All shipping and contact fields are required.' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return json({ error: 'Please provide a valid email address.' }, 400);
    }
    if (rawItems.length === 0) {
      return json({ error: 'Your shopping bag is empty.' }, 400);
    }

    const cartEntries: {
      diamond: DiamondItem;
      quantity: number;
      selectedMetal?: string;
      bespokeSettingId?: string;
      bespokeSettingName?: string;
      bespokeSettingPrice?: number;
    }[] = [];

    for (const rawEntry of rawItems) {
      const entry = (rawEntry ?? {}) as Record<string, unknown>;
      const diamondId = Number(entry.diamondId);
      const qty = Math.max(1, Math.min(10, Math.round(Number(entry.quantity ?? 1))));
      const row = await db
        .prepare('SELECT * FROM diamonds WHERE id = ?')
        .bind(diamondId)
        .first<Record<string, unknown>>();
      if (!row) {
        return json({ error: `Item #${diamondId} is no longer available.` }, 400);
      }
      const diamond = mapDiamondRow(row);
      if (diamond.status !== 'available' || diamond.stockQty < qty) {
        return json({ error: `${diamond.title} has insufficient stock.` }, 400);
      }
      const selectedMetal = entry.selectedMetal ? String(entry.selectedMetal).slice(0, 140) : undefined;
      const rawSettingId = entry.bespokeSettingId ? String(entry.bespokeSettingId).trim() : '';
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
      const cRow = await db
        .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1')
        .bind(couponCode)
        .first<Record<string, unknown>>();
      if (cRow) {
        const maxUses =
          cRow.max_uses !== null && cRow.max_uses !== undefined ? Number(cRow.max_uses) : null;
        if (maxUses === null || Number(cRow.uses_count) < maxUses) {
          validCoupon = {
            id: Number(cRow.id),
            code: String(cRow.code),
            discountType: cRow.discount_type as 'percent' | 'fixed',
            discountValue: Number(cRow.discount_value),
            minOrder: Number(cRow.min_order),
            active: true,
            usesCount: Number(cRow.uses_count),
            maxUses,
          };
        }
      }
    }

    const settings = await getSettingsFromDb(db);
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

    const randBytes = new Uint8Array(2);
    crypto.getRandomValues(randBytes);
    const numSuffix = 1000 + ((randBytes[0] << 8) | randBytes[1]) % 9000;
    const orderNumber = `MV-2026-${numSuffix}-${Date.now().toString(36).slice(-2).toUpperCase()}`;

    const stmts: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, customer_name, customer_email, customer_phone,
            shipping_address, city, country, postal_code, subtotal, discount, tax,
            shipping_cost, total, coupon_code, status, payment_method, items_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`
        )
        .bind(
          orderNumber,
          auth.user?.id ?? null,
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
        ),
    ];

    for (const c of cartEntries) {
      const newQty = Math.max(0, c.diamond.stockQty - c.quantity);
      const newStatus = newQty === 0 ? 'sold' : 'available';
      stmts.push(
        db
          .prepare(
            "UPDATE diamonds SET stock_qty = ?, status = ?, updated_at = datetime('now') WHERE id = ?"
          )
          .bind(newQty, newStatus, c.diamond.id)
      );
    }

    if (validCoupon) {
      stmts.push(
        db
          .prepare('UPDATE coupons SET uses_count = uses_count + 1 WHERE id = ?')
          .bind(validCoupon.id)
      );
    }

    await db.batch(stmts);
    const created = await db
      .prepare('SELECT * FROM orders WHERE order_number = ?')
      .bind(orderNumber)
      .first<Record<string, unknown>>();
    if (!created) return json({ error: 'Order creation failed.' }, 500);
    return json(mapOrderRow(created), 201);
  }

  if (method === 'GET' && path === '/orders/track') {
    const orderNumber = (url.searchParams.get('orderNumber') ?? '').trim().toUpperCase();
    const email = (url.searchParams.get('email') ?? '').trim().toLowerCase();
    if (!orderNumber || !email) {
      return json({ error: 'Order number and email address are required.' }, 400);
    }
    const row = await db
      .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ? AND LOWER(customer_email) = ?')
      .bind(orderNumber, email)
      .first<Record<string, unknown>>();
    if (!row) {
      return json({ error: 'No matching order found for that order number and email.' }, 404);
    }
    return json(mapOrderRow(row));
  }

  if (method === 'POST' && path === '/consultations') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!name || !email) {
      return json({ error: 'Name and email are required to book a consultation.' }, 400);
    }
    const info = await db
      .prepare(
        `INSERT INTO consultations (diamond_id, name, email, phone, preferred_date, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, 'new')`
      )
      .bind(
        body.diamondId ? Number(body.diamondId) : null,
        name,
        email,
        String(body.phone ?? '').trim(),
        String(body.preferredDate ?? '').trim(),
        String(body.notes ?? '').trim()
      )
      .run();
    return json({ id: Number(info.meta.last_row_id ?? 0), status: 'new' }, 201);
  }

  if (method === 'POST' && path === '/newsletter') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'Please enter a valid email address.' }, 400);
    }
    await db
      .prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)')
      .bind(email)
      .run();
    return json({ subscribed: true }, 201);
  }

  // --- AUTHENTICATION & ADMIN FIRST-RUN CLAIM ---

  if (method === 'GET' && path === '/auth/me') {
    return json({ user: auth.user ?? null });
  }

  if (method === 'GET' && path === '/admin/bootstrap-status') {
    const adminRow = await db
      .prepare("SELECT id FROM users WHERE role = 'super_admin' LIMIT 1")
      .first();
    const hasEnvPasscode = Boolean(env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim());
    return json({ claimed: Boolean(adminRow), hasEnvPasscode });
  }

  if (method === 'POST' && path === '/admin/claim') {
    const existing = await db
      .prepare("SELECT id FROM users WHERE role = 'super_admin' LIMIT 1")
      .first();
    const hasEnvPasscode = Boolean(env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim());
    if (existing || hasEnvPasscode) {
      return json({ error: 'Super Admin credentials are already configured. Please sign in.' }, 409);
    }

    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return json(
        { error: 'Provide a name, valid email, and password of at least 8 characters.' },
        400
      );
    }

    const hash = await hashPassword(password);
    try {
      const info = await db
        .prepare(
          "INSERT INTO users (email, name, password_hash, role, phone) VALUES (?, ?, ?, 'super_admin', '')"
        )
        .bind(email, name, hash)
        .run();
      const userId = Number(info.meta.last_row_id);
      const token = await createUserSession(db, userId);
      const user = await db
        .prepare('SELECT id, email, name, role, phone, created_at FROM users WHERE id = ?')
        .bind(userId)
        .first<Record<string, unknown>>();
      return json(
        {
          token,
          user: {
            id: Number(user?.id ?? userId),
            email: String(user?.email ?? email),
            name: String(user?.name ?? name),
            role: (user?.role ?? 'super_admin') as UserRole,
            phone: String(user?.phone ?? ''),
            createdAt: String(user?.created_at ?? new Date().toISOString()),
          },
        },
        201
      );
    } catch {
      return json({ error: 'That email address is already registered.' }, 409);
    }
  }

  if (method === 'POST' && path === '/auth/admin-passcode') {
    const envPasscode = env.ADMIN_PASSCODE?.trim();
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const supplied = String(body.passcode ?? '');

    if (!envPasscode) {
      return json({ error: 'Environment admin passcode is not configured.' }, 400);
    }
    if (!timingSafeStringEqual(supplied, envPasscode)) {
      return json({ error: 'Invalid admin passcode.' }, 401);
    }

    let admin = await db
      .prepare("SELECT id, email, name, role, phone, created_at FROM users WHERE role = 'super_admin' LIMIT 1")
      .first<Record<string, unknown>>();
    if (!admin) {
      const randomSecret = createSessionToken();
      const hash = await hashPassword(randomSecret);
      const info = await db
        .prepare(
          "INSERT INTO users (email, name, password_hash, role, phone) VALUES ('director@maisonvalen.com', 'Atelier Director', ?, 'super_admin', '')"
        )
        .bind(hash)
        .run();
      admin = await db
        .prepare('SELECT id, email, name, role, phone, created_at FROM users WHERE id = ?')
        .bind(Number(info.meta.last_row_id))
        .first<Record<string, unknown>>();
    }
    if (!admin) return json({ error: 'Unable to initialize admin session.' }, 500);
    const token = await createUserSession(db, Number(admin.id));
    return json({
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
  }

  if (method === 'POST' && path === '/auth/register') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const phone = String(body.phone ?? '').trim();
    const password = String(body.password ?? '');

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return json(
        { error: 'Please enter your name, a valid email, and a password of at least 8 characters.' },
        400
      );
    }

    const hash = await hashPassword(password);
    try {
      const info = await db
        .prepare("INSERT INTO users (email, name, password_hash, role, phone) VALUES (?, ?, ?, 'customer', ?)")
        .bind(email, name, hash, phone)
        .run();
      const userId = Number(info.meta.last_row_id);
      const token = await createUserSession(db, userId);
      const user = await db
        .prepare('SELECT id, email, name, role, phone, created_at FROM users WHERE id = ?')
        .bind(userId)
        .first<Record<string, unknown>>();
      return json(
        {
          token,
          user: {
            id: Number(user?.id ?? userId),
            email: String(user?.email ?? email),
            name: String(user?.name ?? name),
            role: (user?.role ?? 'customer') as UserRole,
            phone: String(user?.phone ?? phone),
            createdAt: String(user?.created_at ?? new Date().toISOString()),
          },
        },
        201
      );
    } catch {
      return json({ error: 'An account with this email already exists.' }, 409);
    }
  }

  if (method === 'POST' && path === '/auth/login') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    if (!email || !password) {
      return json({ error: 'Email and password are required.' }, 400);
    }
    const row = await db
      .prepare('SELECT * FROM users WHERE email = ?')
      .bind(email)
      .first<Record<string, unknown>>();
    if (!row || !(await verifyPassword(password, String(row.password_hash)))) {
      return json({ error: 'Invalid email or password.' }, 401);
    }
    const token = await createUserSession(db, Number(row.id));
    return json({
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
  }

  if (method === 'POST' && path === '/auth/logout') {
    if (auth.sessionToken) {
      await db.prepare('DELETE FROM sessions WHERE token = ?').bind(auth.sessionToken).run();
    }
    return json({ ok: true });
  }

  // --- CUSTOMER ACCOUNT ROUTES ---

  if (method === 'GET' && path === '/account/orders') {
    const denied = requireAuth(auth);
    if (denied) return denied;
    const { results } = await db
      .prepare(
        'SELECT * FROM orders WHERE user_id = ? OR LOWER(customer_email) = ? ORDER BY created_at DESC'
      )
      .bind(auth.user!.id, auth.user!.email.toLowerCase())
      .all<Record<string, unknown>>();
    return json(results.map(mapOrderRow));
  }

  if (method === 'GET' && path === '/account/addresses') {
    const denied = requireAuth(auth);
    if (denied) return denied;
    const { results } = await db
      .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
      .bind(auth.user!.id)
      .all<Record<string, unknown>>();
    return json(
      results.map((r) => ({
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
  }

  if (method === 'POST' && path === '/account/addresses') {
    const denied = requireAuth(auth);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const recipient = String(body.recipient ?? '').trim();
    const line1 = String(body.line1 ?? '').trim();
    const city = String(body.city ?? '').trim();
    const country = String(body.country ?? '').trim();
    const postalCode = String(body.postalCode ?? '').trim();
    if (!recipient || !line1 || !city || !country || !postalCode) {
      return json({ error: 'All address fields are required.' }, 400);
    }
    if (body.isDefault) {
      await db
        .prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?')
        .bind(auth.user!.id)
        .run();
    }
    const info = await db
      .prepare(
        'INSERT INTO addresses (user_id, label, recipient, line1, city, country, postal_code, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        auth.user!.id,
        String(body.label || 'Primary').trim(),
        recipient,
        line1,
        city,
        country,
        postalCode,
        body.isDefault ? 1 : 0
      )
      .run();
    return json({ id: Number(info.meta.last_row_id ?? 0) }, 201);
  }

  const deleteAddressMatch = path.match(/^\/account\/addresses\/(\d+)$/);
  if (method === 'DELETE' && deleteAddressMatch) {
    const denied = requireAuth(auth);
    if (denied) return denied;
    await db
      .prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')
      .bind(Number(deleteAddressMatch[1]), auth.user!.id)
      .run();
    return json({ ok: true });
  }

  if (method === 'GET' && path === '/account/wishlist') {
    const denied = requireAuth(auth);
    if (denied) return denied;
    const { results } = await db
      .prepare('SELECT diamond_id FROM wishlist_items WHERE user_id = ?')
      .bind(auth.user!.id)
      .all<{ diamond_id: number }>();
    return json(results.map((r) => Number(r.diamond_id)));
  }

  const toggleWishlistMatch = path.match(/^\/account\/wishlist\/(\d+)$/);
  if (method === 'POST' && toggleWishlistMatch) {
    const denied = requireAuth(auth);
    if (denied) return denied;
    const diamondId = Number(toggleWishlistMatch[1]);
    const exists = await db
      .prepare('SELECT id FROM wishlist_items WHERE user_id = ? AND diamond_id = ?')
      .bind(auth.user!.id, diamondId)
      .first();
    if (exists) {
      await db
        .prepare('DELETE FROM wishlist_items WHERE user_id = ? AND diamond_id = ?')
        .bind(auth.user!.id, diamondId)
        .run();
      return json({ saved: false });
    }
    await db
      .prepare('INSERT OR IGNORE INTO wishlist_items (user_id, diamond_id) VALUES (?, ?)')
      .bind(auth.user!.id, diamondId)
      .run();
    return json({ saved: true });
  }

  // --- SECURE ROLE-BASED ADMIN ROUTES ---

  if (method === 'GET' && path === '/admin/dashboard') {
    const denied = requireRoles(auth, ANY_ADMIN);
    if (denied) return denied;

    const [ordersRes, lowStockRes, topProductsRes, countsBatch] = await Promise.all([
      db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all<Record<string, unknown>>(),
      db
        .prepare(
          "SELECT * FROM diamonds WHERE stock_qty <= 1 AND status = 'available' ORDER BY price DESC LIMIT 8"
        )
        .all<Record<string, unknown>>(),
      db
        .prepare('SELECT * FROM diamonds ORDER BY featured DESC, price DESC LIMIT 5')
        .all<Record<string, unknown>>(),
      db.batch<{ c: number }>([
        db.prepare('SELECT COUNT(*) as c FROM diamonds'),
        db.prepare("SELECT COUNT(*) as c FROM diamonds WHERE type = 'natural'"),
        db.prepare("SELECT COUNT(*) as c FROM diamonds WHERE type = 'lab-grown'"),
        db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'customer'"),
        db.prepare("SELECT COUNT(*) as c FROM consultations WHERE status = 'new'"),
      ]),
    ]);

    const mappedOrders = ordersRes.results.map(mapOrderRow);
    const activeOrders = mappedOrders.filter(
      (o) => o.status !== 'cancelled' && o.status !== 'refunded'
    );
    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const avgOrderValue =
      activeOrders.length > 0 ? Math.round(totalRevenue / activeOrders.length) : 0;

    const monthBuckets = new Map<string, number>();
    ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].forEach((m) => monthBuckets.set(m, 0));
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

    return json({
      totalRevenue,
      orderCount: mappedOrders.length,
      avgOrderValue,
      revenueChart,
      recentOrders: mappedOrders.slice(0, 8),
      lowStock: lowStockRes.results.map(mapDiamondRow),
      topProducts: topProductsRes.results.map(mapDiamondRow),
      counts: {
        totalDiamonds: Number(countsBatch[0]?.results?.[0]?.c ?? 0),
        naturalCount: Number(countsBatch[1]?.results?.[0]?.c ?? 0),
        labGrownCount: Number(countsBatch[2]?.results?.[0]?.c ?? 0),
        customerCount: Number(countsBatch[3]?.results?.[0]?.c ?? 0),
        pendingConsultations: Number(countsBatch[4]?.results?.[0]?.c ?? 0),
      },
    });
  }

  if (method === 'POST' && path === '/admin/diamonds') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const b = await readJsonBody(request);
    if (!b) return json({ error: 'Invalid request payload.' }, 400);

    const sku = String(b.sku ?? '').trim();
    const title = String(b.title ?? '').trim();
    const price = Number(b.price);
    const carat = Number(b.carat);
    if (!sku || !title || !Number.isFinite(price) || price <= 0 || !Number.isFinite(carat) || carat <= 0) {
      return json({ error: 'Valid SKU, title, positive carat, and positive price are required.' }, 400);
    }

    const images = Array.isArray(b.images)
      ? b.images.map(String).filter((u: string) => isSafeUrl(u, true))
      : [DEFAULT_NATURAL_IMG];
    const certUrl = isSafeUrl(String(b.certUrl ?? '')) ? String(b.certUrl ?? '') : '';
    const videoUrl =
      b.video360Url && isSafeUrl(String(b.video360Url)) ? String(b.video360Url) : null;
    const slug = `${slugify(String(b.slug || title))}-${Date.now().toString(36).slice(-4)}`;

    try {
      const info = await db
        .prepare(
          `INSERT INTO diamonds (
            sku, title, slug, description, category, jewelry_type, metal_options_json,
            type, shape, carat, cut, color, clarity, polish, symmetry, fluorescence,
            measurements, table_pct, depth_pct, cert_lab, cert_number, cert_url,
            price, sale_price, stock_qty, status, origin, images_json, video_360_url, featured
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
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
          JSON.stringify(images.length > 0 ? images : [DEFAULT_NATURAL_IMG]),
          videoUrl,
          b.featured ? 1 : 0
        )
        .run();
      const row = await db
        .prepare('SELECT * FROM diamonds WHERE id = ?')
        .bind(Number(info.meta.last_row_id))
        .first<Record<string, unknown>>();
      if (!row) return json({ error: 'Unable to load created diamond.' }, 500);
      return json(mapDiamondRow(row), 201);
    } catch {
      return json({ error: 'SKU or slug already exists.' }, 409);
    }
  }

  const adminDiamondIdMatch = path.match(/^\/admin\/diamonds\/(\d+)$/);
  if (method === 'PUT' && adminDiamondIdMatch) {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const id = Number(adminDiamondIdMatch[1]);
    const existing = await db.prepare('SELECT id FROM diamonds WHERE id = ?').bind(id).first();
    if (!existing) return json({ error: 'Diamond not found.' }, 404);

    const b = await readJsonBody(request);
    if (!b) return json({ error: 'Invalid request payload.' }, 400);
    const sku = String(b.sku ?? '').trim();
    const title = String(b.title ?? '').trim();
    const price = Number(b.price);
    const carat = Number(b.carat);
    if (!sku || !title || !Number.isFinite(price) || price <= 0 || !Number.isFinite(carat) || carat <= 0) {
      return json({ error: 'Valid SKU, title, positive carat, and positive price are required.' }, 400);
    }

    const images = Array.isArray(b.images)
      ? b.images.map(String).filter((u: string) => isSafeUrl(u, true))
      : [];
    const certUrl = isSafeUrl(String(b.certUrl ?? '')) ? String(b.certUrl ?? '') : '';
    const videoUrl =
      b.video360Url && isSafeUrl(String(b.video360Url)) ? String(b.video360Url) : null;

    try {
      await db
        .prepare(
          `UPDATE diamonds SET
            sku = ?, title = ?, description = ?, category = ?, jewelry_type = ?, metal_options_json = ?,
            type = ?, shape = ?, carat = ?, cut = ?, color = ?, clarity = ?, polish = ?, symmetry = ?,
            fluorescence = ?, measurements = ?, table_pct = ?, depth_pct = ?, cert_lab = ?, cert_number = ?,
            cert_url = ?, price = ?, sale_price = ?, stock_qty = ?, status = ?, origin = ?,
            images_json = ?, video_360_url = ?, featured = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .bind(
          sku,
          title,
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
          JSON.stringify(images.length > 0 ? images : [DEFAULT_NATURAL_IMG]),
          videoUrl,
          b.featured ? 1 : 0,
          id
        )
        .run();
      const updated = await db
        .prepare('SELECT * FROM diamonds WHERE id = ?')
        .bind(id)
        .first<Record<string, unknown>>();
      if (!updated) return json({ error: 'Diamond not found.' }, 404);
      return json(mapDiamondRow(updated));
    } catch {
      return json({ error: 'Unable to update diamond (SKU may already exist).' }, 409);
    }
  }

  if (method === 'DELETE' && adminDiamondIdMatch) {
    const denied = requireRoles(auth, SUPER_ONLY);
    if (denied) return denied;
    await db.prepare('DELETE FROM diamonds WHERE id = ?').bind(Number(adminDiamondIdMatch[1])).run();
    return json({ ok: true });
  }

  const duplicateDiamondMatch = path.match(/^\/admin\/diamonds\/(\d+)\/duplicate$/);
  if (method === 'POST' && duplicateDiamondMatch) {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const row = await db
      .prepare('SELECT * FROM diamonds WHERE id = ?')
      .bind(Number(duplicateDiamondMatch[1]))
      .first<Record<string, unknown>>();
    if (!row) return json({ error: 'Diamond not found.' }, 404);

    const suffix = Date.now().toString(36).slice(-4).toUpperCase();
    const info = await db
      .prepare(
        `INSERT INTO diamonds (
          sku, title, slug, description, category, jewelry_type, metal_options_json,
          type, shape, carat, cut, color, clarity, polish, symmetry, fluorescence,
          measurements, table_pct, depth_pct, cert_lab, cert_number, cert_url,
          price, sale_price, stock_qty, status, origin, images_json, video_360_url, featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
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
      )
      .run();
    const created = await db
      .prepare('SELECT * FROM diamonds WHERE id = ?')
      .bind(Number(info.meta.last_row_id))
      .first<Record<string, unknown>>();
    if (!created) return json({ error: 'Unable to duplicate diamond.' }, 500);
    return json(mapDiamondRow(created), 201);
  }

  if (method === 'POST' && path === '/admin/diamonds/bulk-action') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);

    const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isFinite) : [];
    const action = String(body.action ?? '');
    if (ids.length === 0) return json({ error: 'Select at least one item.' }, 400);
    if (action === 'delete' && auth.user?.role !== 'super_admin') {
      return json({ error: 'Only Super Admin can bulk delete items.' }, 403);
    }

    const stmts: D1PreparedStatement[] = [];
    for (const id of ids) {
      if (action === 'feature') {
        stmts.push(db.prepare('UPDATE diamonds SET featured = 1 WHERE id = ?').bind(id));
      } else if (action === 'unfeature') {
        stmts.push(db.prepare('UPDATE diamonds SET featured = 0 WHERE id = ?').bind(id));
      } else if (action === 'mark_sold') {
        stmts.push(
          db.prepare("UPDATE diamonds SET status = 'sold', stock_qty = 0 WHERE id = ?").bind(id)
        );
      } else if (action === 'mark_available') {
        stmts.push(
          db
            .prepare("UPDATE diamonds SET status = 'available', stock_qty = MAX(stock_qty, 1) WHERE id = ?")
            .bind(id)
        );
      } else if (action === 'delete') {
        stmts.push(db.prepare('DELETE FROM diamonds WHERE id = ?').bind(id));
      }
    }
    if (stmts.length > 0) {
      await db.batch(stmts);
    }
    return json({ ok: true, count: ids.length });
  }

  if (method === 'POST' && path === '/admin/diamonds/import-csv') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const csvText = String(body.csv ?? '');
    const { records, errors } = parseDiamondsCsv(csvText);
    if (records.length === 0) {
      return json({ error: errors[0] || 'No valid rows found in CSV.', errors }, 400);
    }

    const sql = `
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
    `;
    const stmts = records.map((r) => {
      const defaultImg = r.type === 'lab-grown' ? DEFAULT_LAB_IMG : DEFAULT_NATURAL_IMG;
      return db.prepare(sql).bind(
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
    });
    await db.batch(stmts);
    return json({ imported: records.length, errors });
  }

  // Admin Orders
  if (method === 'GET' && path === '/admin/orders') {
    const denied = requireRoles(auth, ANY_ADMIN);
    if (denied) return denied;
    const { results } = await db
      .prepare('SELECT * FROM orders ORDER BY created_at DESC')
      .all<Record<string, unknown>>();
    return json(results.map(mapOrderRow));
  }

  const orderStatusMatch = path.match(/^\/admin\/orders\/(\d+)\/status$/);
  if (method === 'PATCH' && orderStatusMatch) {
    const denied = requireRoles(auth, ANY_ADMIN);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const status = String(body.status ?? '');
    const allowed = ['pending', 'confirmed', 'insured_transit', 'delivered', 'refunded', 'cancelled'];
    if (!allowed.includes(status)) return json({ error: 'Invalid order status.' }, 400);
    const orderId = Number(orderStatusMatch[1]);
    await db.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(status, orderId).run();
    const row = await db
      .prepare('SELECT * FROM orders WHERE id = ?')
      .bind(orderId)
      .first<Record<string, unknown>>();
    if (!row) return json({ error: 'Order not found.' }, 404);
    return json(mapOrderRow(row));
  }

  // Admin Attributes
  if (method === 'POST' && path === '/admin/attributes') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const groupName = String(body.groupName ?? '');
    const value = String(body.value ?? '').trim();
    const allowed = ['shape', 'color', 'clarity', 'cut', 'lab', 'metal'];
    if (!allowed.includes(groupName) || !value) {
      return json({ error: 'Valid attribute group and value are required.' }, 400);
    }
    try {
      const info = await db
        .prepare('INSERT INTO attributes (group_name, value, sort_order) VALUES (?, ?, 99)')
        .bind(groupName, value)
        .run();
      return json({ id: Number(info.meta.last_row_id ?? 0), groupName, value, sortOrder: 99 }, 201);
    } catch {
      return json({ error: 'Attribute value already exists in this group.' }, 409);
    }
  }

  const deleteAttrMatch = path.match(/^\/admin\/attributes\/(\d+)$/);
  if (method === 'DELETE' && deleteAttrMatch) {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    await db.prepare('DELETE FROM attributes WHERE id = ?').bind(Number(deleteAttrMatch[1])).run();
    return json({ ok: true });
  }

  // Admin Collections
  if (method === 'POST' && path === '/admin/collections') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const name = String(body.name ?? '').trim();
    const description = String(body.description ?? '').trim();
    const typeFilter = String(body.typeFilter ?? 'all').trim();
    if (!name) return json({ error: 'Collection name is required.' }, 400);
    try {
      const slug = slugify(name);
      const info = await db
        .prepare(
          'INSERT INTO collections (name, slug, description, type_filter, active) VALUES (?, ?, ?, ?, 1)'
        )
        .bind(name, slug, description, typeFilter)
        .run();
      return json(
        { id: Number(info.meta.last_row_id ?? 0), name, slug, description, typeFilter, active: true },
        201
      );
    } catch {
      return json({ error: 'A collection with that name already exists.' }, 409);
    }
  }

  const deleteCollectionMatch = path.match(/^\/admin\/collections\/(\d+)$/);
  if (method === 'DELETE' && deleteCollectionMatch) {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    await db
      .prepare('DELETE FROM collections WHERE id = ?')
      .bind(Number(deleteCollectionMatch[1]))
      .run();
    return json({ ok: true });
  }

  // Admin Coupons
  if (method === 'GET' && path === '/admin/coupons') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const { results } = await db
      .prepare('SELECT * FROM coupons ORDER BY id DESC')
      .all<Record<string, unknown>>();
    return json(
      results.map((r) => ({
        id: Number(r.id),
        code: String(r.code),
        discountType: r.discount_type,
        discountValue: Number(r.discount_value),
        minOrder: Number(r.min_order),
        active: Boolean(r.active),
        usesCount: Number(r.uses_count),
        maxUses: r.max_uses !== null && r.max_uses !== undefined ? Number(r.max_uses) : null,
      }))
    );
  }

  if (method === 'POST' && path === '/admin/coupons') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const code = String(body.code ?? '').trim().toUpperCase();
    const discountType = body.discountType === 'fixed' ? 'fixed' : 'percent';
    const discountValue = Number(body.discountValue);
    const minOrder = Math.max(0, Number(body.minOrder ?? 0));
    const maxUses = body.maxUses ? Number(body.maxUses) : null;
    if (!code || !Number.isFinite(discountValue) || discountValue <= 0) {
      return json({ error: 'Valid code and positive discount value are required.' }, 400);
    }
    try {
      const info = await db
        .prepare(
          'INSERT INTO coupons (code, discount_type, discount_value, min_order, active, uses_count, max_uses) VALUES (?, ?, ?, ?, 1, 0, ?)'
        )
        .bind(code, discountType, discountValue, minOrder, maxUses)
        .run();
      return json(
        {
          id: Number(info.meta.last_row_id ?? 0),
          code,
          discountType,
          discountValue,
          minOrder,
          active: true,
          usesCount: 0,
          maxUses,
        },
        201
      );
    } catch {
      return json({ error: 'Coupon code already exists.' }, 409);
    }
  }

  const couponIdMatch = path.match(/^\/admin\/coupons\/(\d+)$/);
  if (method === 'PATCH' && couponIdMatch) {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    await db
      .prepare('UPDATE coupons SET active = ? WHERE id = ?')
      .bind(body.active ? 1 : 0, Number(couponIdMatch[1]))
      .run();
    return json({ ok: true });
  }

  if (method === 'DELETE' && couponIdMatch) {
    const denied = requireRoles(auth, SUPER_ONLY);
    if (denied) return denied;
    await db.prepare('DELETE FROM coupons WHERE id = ?').bind(Number(couponIdMatch[1])).run();
    return json({ ok: true });
  }

  // Admin Users & Team Roles
  if (method === 'GET' && path === '/admin/users') {
    const denied = requireRoles(auth, MANAGER_PLUS);
    if (denied) return denied;
    const { results } = await db
      .prepare('SELECT id, email, name, role, phone, created_at FROM users ORDER BY created_at DESC')
      .all<Record<string, unknown>>();
    return json(
      results.map((u) => ({
        id: Number(u.id),
        email: String(u.email),
        name: String(u.name),
        role: u.role as UserRole,
        phone: String(u.phone ?? ''),
        createdAt: String(u.created_at),
      }))
    );
  }

  if (method === 'POST' && path === '/admin/team') {
    const denied = requireRoles(auth, SUPER_ONLY);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const role = String(body.role ?? 'staff');
    if (!['super_admin', 'manager', 'staff'].includes(role)) {
      return json({ error: 'Invalid team role.' }, 400);
    }
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return json({ error: 'Valid name, email, and 8+ character password are required.' }, 400);
    }
    try {
      const hash = await hashPassword(password);
      const info = await db
        .prepare("INSERT INTO users (email, name, password_hash, role, phone) VALUES (?, ?, ?, ?, '')")
        .bind(email, name, hash, role)
        .run();
      return json({ id: Number(info.meta.last_row_id ?? 0), email, name, role }, 201);
    } catch {
      return json({ error: 'Email already registered.' }, 409);
    }
  }

  const userRoleMatch = path.match(/^\/admin\/users\/(\d+)\/role$/);
  if (method === 'PATCH' && userRoleMatch) {
    const denied = requireRoles(auth, SUPER_ONLY);
    if (denied) return denied;
    const targetId = Number(userRoleMatch[1]);
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const role = String(body.role ?? '');
    if (!['super_admin', 'manager', 'staff', 'customer'].includes(role)) {
      return json({ error: 'Invalid role.' }, 400);
    }
    if (targetId === auth.user!.id && role !== 'super_admin') {
      return json({ error: 'You cannot demote your own active Super Admin account.' }, 400);
    }
    await db.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, targetId).run();
    return json({ ok: true });
  }

  // Admin Consultations
  if (method === 'GET' && path === '/admin/consultations') {
    const denied = requireRoles(auth, ANY_ADMIN);
    if (denied) return denied;
    const { results } = await db
      .prepare(
        `SELECT c.*, d.title as diamond_title
         FROM consultations c
         LEFT JOIN diamonds d ON d.id = c.diamond_id
         ORDER BY c.created_at DESC`
      )
      .all<Record<string, unknown>>();
    return json(
      results.map((r) => ({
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
  }

  const consultIdMatch = path.match(/^\/admin\/consultations\/(\d+)$/);
  if (method === 'PATCH' && consultIdMatch) {
    const denied = requireRoles(auth, ANY_ADMIN);
    if (denied) return denied;
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid request payload.' }, 400);
    const status = String(body.status ?? '');
    if (!['new', 'scheduled', 'completed'].includes(status)) {
      return json({ error: 'Invalid consultation status.' }, 400);
    }
    await db
      .prepare('UPDATE consultations SET status = ? WHERE id = ?')
      .bind(status, Number(consultIdMatch[1]))
      .run();
    return json({ ok: true });
  }

  // Admin Site Settings
  if (method === 'PUT' && path === '/admin/settings') {
    const denied = requireRoles(auth, SUPER_ONLY);
    if (denied) return denied;
    const current = await getSettingsFromDb(db);
    const incoming = await readJsonBody(request);
    if (!incoming) return json({ error: 'Invalid request payload.' }, 400);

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
        ? (incoming.testimonials as SiteSettings['testimonials'])
        : current.testimonials,
    };

    await db
      .prepare(
        "INSERT INTO site_settings (key, value_json) VALUES ('main', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json"
      )
      .bind(JSON.stringify(merged))
      .run();
    return json(merged);
  }

  return json({ error: 'Not found.' }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/sitemap.xml' && request.method === 'GET') {
      return handleSitemap(request, env);
    }

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (err) {
        console.error('Worker API error:', err);
        return json({ error: 'Internal server error.' }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
