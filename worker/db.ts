import {
  DEFAULT_SETTINGS,
  SEED_ATTRIBUTE_GROUPS,
  SEED_COLLECTIONS,
  SEED_CONSULTATIONS,
  SEED_COUPONS,
  SEED_DIAMONDS,
  SEED_ORDERS,
} from '../src/data/seedCatalog.ts';
import type { D1Database, D1PreparedStatement } from './types.ts';

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('super_admin', 'manager', 'staff', 'customer')),
    phone TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS diamonds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'diamond' CHECK(category IN ('diamond', 'jewelry')),
    jewelry_type TEXT DEFAULT NULL,
    metal_options_json TEXT NOT NULL DEFAULT '[]',
    type TEXT NOT NULL CHECK(type IN ('natural', 'lab-grown')),
    shape TEXT NOT NULL,
    carat REAL NOT NULL,
    cut TEXT NOT NULL,
    color TEXT NOT NULL,
    clarity TEXT NOT NULL,
    polish TEXT NOT NULL DEFAULT 'Excellent',
    symmetry TEXT NOT NULL DEFAULT 'Excellent',
    fluorescence TEXT NOT NULL DEFAULT 'None',
    measurements TEXT NOT NULL DEFAULT '',
    table_pct REAL NOT NULL DEFAULT 57.0,
    depth_pct REAL NOT NULL DEFAULT 61.5,
    cert_lab TEXT NOT NULL DEFAULT 'GIA',
    cert_number TEXT NOT NULL DEFAULT '',
    cert_url TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL,
    sale_price REAL DEFAULT NULL,
    stock_qty INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'reserved', 'sold')),
    origin TEXT NOT NULL DEFAULT '',
    images_json TEXT NOT NULL DEFAULT '[]',
    video_360_url TEXT DEFAULT NULL,
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS attributes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_name TEXT NOT NULL CHECK(group_name IN ('shape', 'color', 'clarity', 'cut', 'lab', 'metal')),
    value TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    UNIQUE(group_name, value)
  )`,
  `CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    type_filter TEXT NOT NULL DEFAULT 'all',
    active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    discount_type TEXT NOT NULL CHECK(discount_type IN ('percent', 'fixed')),
    discount_value REAL NOT NULL,
    min_order REAL NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    uses_count INTEGER NOT NULL DEFAULT 0,
    max_uses INTEGER DEFAULT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL DEFAULT '',
    shipping_address TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    subtotal REAL NOT NULL,
    discount REAL NOT NULL DEFAULT 0,
    tax REAL NOT NULL DEFAULT 0,
    shipping_cost REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL,
    coupon_code TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('pending', 'confirmed', 'insured_transit', 'delivered', 'refunded', 'cancelled')),
    payment_method TEXT NOT NULL DEFAULT 'Atelier Insured Card',
    items_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS consultations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    diamond_id INTEGER DEFAULT NULL REFERENCES diamonds(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    preferred_date TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'scheduled', 'completed')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label TEXT NOT NULL DEFAULT 'Primary',
    recipient TEXT NOT NULL,
    line1 TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS wishlist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    diamond_id INTEGER NOT NULL REFERENCES diamonds(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, diamond_id)
  )`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_diamonds_type_shape ON diamonds(type, shape)`,
  `CREATE INDEX IF NOT EXISTS idx_diamonds_category ON diamonds(category)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
];

const initializedDbs = new WeakMap<D1Database, Promise<void>>();

async function initializeAndSeed(db: D1Database): Promise<void> {
  // 1. Ensure schema exists
  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

  // 2. Seed diamonds if empty
  const diamondRow = await db.prepare('SELECT COUNT(*) as c FROM diamonds').first<{ c: number }>();
  if (Number(diamondRow?.c ?? 0) === 0) {
    const insertSql = `
      INSERT OR IGNORE INTO diamonds (
        sku, title, slug, description, category, jewelry_type, metal_options_json,
        type, shape, carat, cut, color, clarity, polish, symmetry, fluorescence,
        measurements, table_pct, depth_pct, cert_lab, cert_number, cert_url,
        price, sale_price, stock_qty, status, origin, images_json, video_360_url, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const diamondStmts: D1PreparedStatement[] = SEED_DIAMONDS.map((d) =>
      db.prepare(insertSql).bind(
        d.sku,
        d.title,
        d.slug,
        d.description,
        d.category,
        d.jewelryType,
        JSON.stringify(d.metalOptions),
        d.type,
        d.shape,
        d.carat,
        d.cut,
        d.color,
        d.clarity,
        d.polish,
        d.symmetry,
        d.fluorescence,
        d.measurements,
        d.tablePct,
        d.depthPct,
        d.certLab,
        d.certNumber,
        d.certUrl,
        d.price,
        d.salePrice,
        d.stockQty,
        d.status,
        d.origin,
        JSON.stringify(d.images),
        d.video360Url,
        d.featured ? 1 : 0
      )
    );
    await db.batch(diamondStmts);
  }

  // 3. Seed attributes if empty
  const attrRow = await db.prepare('SELECT COUNT(*) as c FROM attributes').first<{ c: number }>();
  if (Number(attrRow?.c ?? 0) === 0) {
    const attrStmts: D1PreparedStatement[] = [];
    for (const [group, values] of Object.entries(SEED_ATTRIBUTE_GROUPS)) {
      values.forEach((v, idx) => {
        attrStmts.push(
          db
            .prepare('INSERT OR IGNORE INTO attributes (group_name, value, sort_order) VALUES (?, ?, ?)')
            .bind(group, v, idx)
        );
      });
    }
    if (attrStmts.length > 0) {
      await db.batch(attrStmts);
    }
  }

  // 4. Seed collections if empty
  const colRow = await db.prepare('SELECT COUNT(*) as c FROM collections').first<{ c: number }>();
  if (Number(colRow?.c ?? 0) === 0) {
    await db.batch(
      SEED_COLLECTIONS.map((c) =>
        db
          .prepare(
            'INSERT OR IGNORE INTO collections (name, slug, description, type_filter, active) VALUES (?, ?, ?, ?, 1)'
          )
          .bind(c.name, c.slug, c.description, c.typeFilter)
      )
    );
  }

  // 5. Seed coupons if empty
  const couponRow = await db.prepare('SELECT COUNT(*) as c FROM coupons').first<{ c: number }>();
  if (Number(couponRow?.c ?? 0) === 0) {
    await db.batch(
      SEED_COUPONS.map((cp) =>
        db
          .prepare(
            'INSERT OR IGNORE INTO coupons (code, discount_type, discount_value, min_order, active, uses_count, max_uses) VALUES (?, ?, ?, ?, 1, ?, ?)'
          )
          .bind(cp.code, cp.discountType, cp.discountValue, cp.minOrder, cp.usesCount, cp.maxUses)
      )
    );
  }

  // 6. Seed orders if empty
  const orderRow = await db.prepare('SELECT COUNT(*) as c FROM orders').first<{ c: number }>();
  if (Number(orderRow?.c ?? 0) === 0) {
    await db.batch(
      SEED_ORDERS.map((o) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO orders (
              order_number, user_id, customer_name, customer_email, customer_phone,
              shipping_address, city, country, postal_code, subtotal, discount, tax,
              shipping_cost, total, coupon_code, status, payment_method, items_json, created_at
            ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            o.orderNumber,
            o.customerName,
            o.customerEmail,
            o.customerPhone,
            o.shippingAddress,
            o.city,
            o.country,
            o.postalCode,
            o.subtotal,
            o.discount,
            o.tax,
            o.shippingCost,
            o.total,
            o.couponCode,
            o.status,
            o.paymentMethod,
            JSON.stringify(o.items),
            o.createdAt
          )
      )
    );
  }

  // 7. Seed consultations if empty
  const consultRow = await db
    .prepare('SELECT COUNT(*) as c FROM consultations')
    .first<{ c: number }>();
  if (Number(consultRow?.c ?? 0) === 0) {
    await db.batch(
      SEED_CONSULTATIONS.map((c) =>
        db
          .prepare(
            `INSERT INTO consultations (diamond_id, name, email, phone, preferred_date, notes, status)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(c.diamondId, c.name, c.email, c.phone, c.preferredDate, c.notes, c.status)
      )
    );
  }

  // 8. Seed site settings if missing
  const settingsRow = await db
    .prepare("SELECT key FROM site_settings WHERE key = 'main'")
    .first<{ key: string }>();
  if (!settingsRow) {
    await db
      .prepare("INSERT OR IGNORE INTO site_settings (key, value_json) VALUES ('main', ?)")
      .bind(JSON.stringify(DEFAULT_SETTINGS))
      .run();
  }
}

export async function ensureDatabaseReady(db: D1Database): Promise<void> {
  let promise = initializedDbs.get(db);
  if (!promise) {
    promise = initializeAndSeed(db).catch((err) => {
      initializedDbs.delete(db);
      throw err;
    });
    initializedDbs.set(db, promise);
  }
  return promise;
}
