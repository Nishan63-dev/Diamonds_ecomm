import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import Database from 'better-sqlite3';
import {
  SEED_ATTRIBUTE_GROUPS,
  SEED_COLLECTIONS,
  SEED_CONSULTATIONS,
  SEED_COUPONS,
  SEED_DIAMONDS,
  SEED_ORDERS,
} from '../src/data/seedCatalog.ts';
import worker from './index.ts';
import type { D1Database, D1PreparedStatement, D1Result, WorkerEnv } from './types.ts';

/**
 * In-memory Cloudflare D1 shim backed by real SQLite (better-sqlite3).
 * Verifies exact SQLite syntax, prepared statement bindings, batch transactions,
 * and last_row_id behavior identical to Cloudflare D1.
 */
function createMemoryD1(): { db: D1Database; sqlite: Database.Database } {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');

  function makeStatement(query: string, boundParams: unknown[] = []): D1PreparedStatement {
    const runSingle = <T = Record<string, unknown>>(): D1Result<T> => {
      const stmt = sqlite.prepare(query);
      if (stmt.reader) {
        const rows = stmt.all(...boundParams) as T[];
        return { results: rows, success: true, meta: { changes: 0, last_row_id: 0 } };
      }
      const info = stmt.run(...boundParams);
      return {
        results: [],
        success: true,
        meta: {
          changed_db: info.changes > 0,
          changes: info.changes,
          last_row_id: Number(info.lastInsertRowid),
        },
      };
    };

    const statementObj: D1PreparedStatement & { _exec: typeof runSingle } = {
      _exec: runSingle,
      bind(...values: unknown[]) {
        return makeStatement(query, values);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const stmt = sqlite.prepare(query);
        const row = stmt.get(...boundParams) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as T;
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        return runSingle<T>();
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        return runSingle<T>();
      },
    };
    return statementObj;
  }

  const db: D1Database = {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const tx = sqlite.transaction(() => {
        return statements.map((s) => (s as unknown as { _exec: () => D1Result<T> })._exec());
      });
      return tx();
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
  };

  return { db, sqlite };
}

async function callApi(
  env: WorkerEnv,
  method: string,
  urlPath: string,
  options: { body?: unknown; token?: string } = {}
): Promise<{ status: number; data: any; text: string }> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const req = new Request(`https://diamonds-ecomm.workers.dev${urlPath}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const res = await worker.fetch(req, env);
  const text = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, text };
}

test('SQL migrations 0001_init.sql and 0002_seed.sql execute cleanly and are idempotent', () => {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');

  const initSql = fs.readFileSync(path.resolve('migrations/0001_init.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.resolve('migrations/0002_seed.sql'), 'utf8');

  sqlite.exec(initSql);
  sqlite.exec(seedSql);
  // Re-run seed to confirm idempotency
  sqlite.exec(seedSql);

  const count = (table: string) =>
    (sqlite.prepare(`SELECT COUNT(*) as c FROM ${table}`).get() as { c: number }).c;

  const expectedAttrs = Object.values(SEED_ATTRIBUTE_GROUPS).reduce((s, arr) => s + arr.length, 0);

  assert.equal(count('diamonds'), SEED_DIAMONDS.length);
  assert.equal(count('attributes'), expectedAttrs);
  assert.equal(count('collections'), SEED_COLLECTIONS.length);
  assert.equal(count('coupons'), SEED_COUPONS.length);
  assert.equal(count('orders'), SEED_ORDERS.length);
  assert.equal(count('consultations'), SEED_CONSULTATIONS.length);
  assert.equal(count('site_settings'), 1);

  sqlite.close();
});

test('Worker auto-initializes D1, enforces RBAC, handles orders, and supports Admin CRUD', async () => {
  const { db, sqlite } = createMemoryD1();
  const env: WorkerEnv = { DB: db };

  try {
    // 1. Health & auto-seed on empty DB
    const health = await callApi(env, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.database, 'd1');

    const diamondsRes = await callApi(env, 'GET', '/api/diamonds');
    assert.equal(diamondsRes.status, 200);
    assert.equal(diamondsRes.data.length, SEED_DIAMONDS.length);

    const settingsRes = await callApi(env, 'GET', '/api/settings');
    assert.equal(settingsRes.status, 200);
    assert.equal(settingsRes.data.storeName, 'Maison Valen');

    const sitemap = await callApi(env, 'GET', '/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.ok(sitemap.text.includes('1-52-ct-round-brilliant-natural-gia'));

    // 2. Auth & RBAC
    const unauthDash = await callApi(env, 'GET', '/api/admin/dashboard');
    assert.equal(unauthDash.status, 401);

    const bootBefore = await callApi(env, 'GET', '/api/admin/bootstrap-status');
    assert.equal(bootBefore.data.claimed, false);

    const claimRes = await callApi(env, 'POST', '/api/admin/claim', {
      body: { name: 'Atelier Owner', email: 'owner@maisonvalen.com', password: 'StrongPassword123!' },
    });
    assert.equal(claimRes.status, 201);
    const adminToken = claimRes.data.token as string;
    assert.ok(adminToken.length >= 64);

    // Repeat claim must be blocked
    const claimAgain = await callApi(env, 'POST', '/api/admin/claim', {
      body: { name: 'Attacker', email: 'evil@example.com', password: 'StrongPassword123!' },
    });
    assert.equal(claimAgain.status, 409);

    // Customer cannot access admin dashboard
    const regRes = await callApi(env, 'POST', '/api/auth/register', {
      body: { name: 'Client A', email: 'client@example.com', password: 'ClientPassword99!' },
    });
    assert.equal(regRes.status, 201);
    const customerToken = regRes.data.token as string;

    const forbiddenDash = await callApi(env, 'GET', '/api/admin/dashboard', { token: customerToken });
    assert.equal(forbiddenDash.status, 403);

    // Customer login & wrong password check
    const badLogin = await callApi(env, 'POST', '/api/auth/login', {
      body: { email: 'client@example.com', password: 'WrongPassword!' },
    });
    assert.equal(badLogin.status, 401);

    const okLogin = await callApi(env, 'POST', '/api/auth/login', {
      body: { email: 'client@example.com', password: 'ClientPassword99!' },
    });
    assert.equal(okLogin.status, 200);

    // Admin dashboard works for Super Admin
    const adminDash = await callApi(env, 'GET', '/api/admin/dashboard', { token: adminToken });
    assert.equal(adminDash.status, 200);
    assert.equal(adminDash.data.counts.totalDiamonds, SEED_DIAMONDS.length);

    // 3. Coupon + Order Placement + Stock Decrement + Tracking
    const couponVal = await callApi(env, 'POST', '/api/coupons/validate', {
      body: { code: 'ATELIER500', subtotal: 15000 },
    });
    assert.equal(couponVal.status, 200);
    assert.equal(couponVal.data.discountValue, 500);

    const firstDiamond = diamondsRes.data.find((d: { sku: string }) => d.sku === 'MV-NAT-101');
    assert.ok(firstDiamond);

    const orderRes = await callApi(env, 'POST', '/api/orders', {
      token: customerToken,
      body: {
        customerName: 'Client A',
        customerEmail: 'client@example.com',
        shippingAddress: '10 Rue de la Paix',
        city: 'Paris',
        country: 'France',
        postalCode: '75002',
        couponCode: 'ATELIER500',
        items: [{ diamondId: firstDiamond.id, quantity: 1 }],
      },
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.discount, 500);

    // Track order
    const tracked = await callApi(
      env,
      'GET',
      `/api/orders/track?orderNumber=${encodeURIComponent(orderRes.data.orderNumber)}&email=client%40example.com`
    );
    assert.equal(tracked.status, 200);
    assert.equal(tracked.data.orderNumber, orderRes.data.orderNumber);

    // Stock decremented to 0 / sold
    const soldDiamond = await callApi(env, 'GET', `/api/diamonds/${firstDiamond.id}`);
    assert.equal(soldDiamond.data.stockQty, 0);
    assert.equal(soldDiamond.data.status, 'sold');

    // 4. Customer wishlist & addresses
    const wish1 = await callApi(env, 'POST', '/api/account/wishlist/2', { token: customerToken });
    assert.equal(wish1.data.saved, true);
    const wish2 = await callApi(env, 'POST', '/api/account/wishlist/2', { token: customerToken });
    assert.equal(wish2.data.saved, false);

    // 5. Admin Diamond CRUD & Settings safe URL enforcement
    const createdD = await callApi(env, 'POST', '/api/admin/diamonds', {
      token: adminToken,
      body: {
        sku: 'MV-TEST-999',
        title: '2.00 ct Test Cushion Natural Diamond',
        carat: 2.0,
        price: 19500,
        shape: 'Cushion',
        type: 'natural',
      },
    });
    assert.equal(createdD.status, 201);
    assert.equal(createdD.data.sku, 'MV-TEST-999');

    const delD = await callApi(env, 'DELETE', `/api/admin/diamonds/${createdD.data.id}`, {
      token: adminToken,
    });
    assert.equal(delD.status, 200);

    const updatedSettings = await callApi(env, 'PUT', '/api/admin/settings', {
      token: adminToken,
      body: {
        storeName: 'Maison Valen',
        heroImage: 'javascript:alert(1)',
      },
    });
    assert.equal(updatedSettings.status, 200);
    assert.ok(!String(updatedSettings.data.heroImage).startsWith('javascript:'));
  } finally {
    sqlite.close();
  }
});

test('Worker ADMIN_PASSCODE secret override verifies with constant-time comparison', async () => {
  const { db, sqlite } = createMemoryD1();
  const env: WorkerEnv = { DB: db, ADMIN_PASSCODE: 'vault-secret-2026' };

  try {
    const wrong = await callApi(env, 'POST', '/api/auth/admin-passcode', {
      body: { passcode: 'wrong-passcode' },
    });
    assert.equal(wrong.status, 401);

    const right = await callApi(env, 'POST', '/api/auth/admin-passcode', {
      body: { passcode: 'vault-secret-2026' },
    });
    assert.equal(right.status, 200);
    assert.equal(right.data.user.role, 'super_admin');
  } finally {
    sqlite.close();
  }
});
