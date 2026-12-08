import { sqlite } from './db.ts';
import type { SiteSettings } from '../src/types.ts';
import {
  DEFAULT_SETTINGS,
  SEED_ATTRIBUTE_GROUPS,
  SEED_COLLECTIONS,
  SEED_CONSULTATIONS,
  SEED_COUPONS,
  SEED_DIAMONDS,
  SEED_ORDERS,
} from '../src/data/seedCatalog.ts';

export function seedDatabaseIfEmpty(): void {
  const diamondCount = (
    sqlite.prepare('SELECT COUNT(*) as c FROM diamonds').get() as { c: number }
  ).c;

  if (diamondCount === 0) {
    const insertDiamond = sqlite.prepare(`
      INSERT INTO diamonds (
        sku, title, slug, description, category, jewelry_type, metal_options_json,
        type, shape, carat, cut, color, clarity, polish, symmetry, fluorescence,
        measurements, table_pct, depth_pct, cert_lab, cert_number, cert_url,
        price, sale_price, stock_qty, status, origin, images_json, video_360_url, featured
      ) VALUES (
        @sku, @title, @slug, @description, @category, @jewelryType, @metalOptionsJson,
        @type, @shape, @carat, @cut, @color, @clarity, @polish, @symmetry, @fluorescence,
        @measurements, @tablePct, @depthPct, @certLab, @certNumber, @certUrl,
        @price, @salePrice, @stockQty, @status, @origin, @imagesJson, @video360Url, @featured
      )
    `);

    const tx = sqlite.transaction(() => {
      for (const d of SEED_DIAMONDS) {
        insertDiamond.run({
          ...d,
          metalOptionsJson: JSON.stringify(d.metalOptions),
          imagesJson: JSON.stringify(d.images),
          featured: d.featured ? 1 : 0,
        });
      }
    });
    tx();
  }

  const attrCount = (
    sqlite.prepare('SELECT COUNT(*) as c FROM attributes').get() as { c: number }
  ).c;
  if (attrCount === 0) {
    const ins = sqlite.prepare(
      'INSERT OR IGNORE INTO attributes (group_name, value, sort_order) VALUES (?, ?, ?)'
    );
    const tx = sqlite.transaction(() => {
      for (const [group, values] of Object.entries(SEED_ATTRIBUTE_GROUPS)) {
        values.forEach((v, idx) => ins.run(group, v, idx));
      }
    });
    tx();
  }

  const colCount = (
    sqlite.prepare('SELECT COUNT(*) as c FROM collections').get() as { c: number }
  ).c;
  if (colCount === 0) {
    const ins = sqlite.prepare(
      'INSERT INTO collections (name, slug, description, type_filter, active) VALUES (?, ?, ?, ?, 1)'
    );
    for (const c of SEED_COLLECTIONS) {
      ins.run(c.name, c.slug, c.description, c.typeFilter);
    }
  }

  const couponCount = (
    sqlite.prepare('SELECT COUNT(*) as c FROM coupons').get() as { c: number }
  ).c;
  if (couponCount === 0) {
    const ins = sqlite.prepare(
      'INSERT INTO coupons (code, discount_type, discount_value, min_order, active, uses_count, max_uses) VALUES (?, ?, ?, ?, 1, ?, ?)'
    );
    for (const cp of SEED_COUPONS) {
      ins.run(cp.code, cp.discountType, cp.discountValue, cp.minOrder, cp.usesCount, cp.maxUses);
    }
  }

  const orderCount = (
    sqlite.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }
  ).c;
  if (orderCount === 0) {
    const ins = sqlite.prepare(`
      INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_phone,
        shipping_address, city, country, postal_code, subtotal, discount, tax,
        shipping_cost, total, coupon_code, status, payment_method, items_json, created_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const o of SEED_ORDERS) {
      ins.run(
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
      );
    }
  }

  const consultCount = (
    sqlite.prepare('SELECT COUNT(*) as c FROM consultations').get() as { c: number }
  ).c;
  if (consultCount === 0) {
    const ins = sqlite.prepare(
      `INSERT INTO consultations (diamond_id, name, email, phone, preferred_date, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of SEED_CONSULTATIONS) {
      ins.run(c.diamondId, c.name, c.email, c.phone, c.preferredDate, c.notes, c.status);
    }
  }

  const existingSettings = sqlite
    .prepare("SELECT value_json FROM site_settings WHERE key = 'main'")
    .get();
  if (!existingSettings) {
    sqlite
      .prepare("INSERT INTO site_settings (key, value_json) VALUES ('main', ?)")
      .run(JSON.stringify(DEFAULT_SETTINGS));
  }
}

export function getDefaultSettings(): SiteSettings {
  return DEFAULT_SETTINGS;
}
