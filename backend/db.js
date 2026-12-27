import { mkdirSync } from 'node:fs';
import { DEFAULT_SETTINGS, SAMPLE_PRODUCTS } from '../frontend/shared.js';

const SCHEMA = `
create table if not exists settings (id int primary key check (id = 1), data jsonb not null);
create table if not exists products (
  id serial primary key,
  name text not null, descr text not null, pattern text not null,
  panel_w float8 not null, panel_h float8 not null,
  price_panel int, price_post int,
  images jsonb not null default '[]', active boolean not null default true
);
create table if not exists works (
  id serial primary key, image_id text not null, caption text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists images (
  id text primary key, mime text not null, data bytea not null,
  created_at timestamptz not null default now()
);
create table if not exists orders (
  id serial primary key, status text not null default 'new', data jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists hits (key text not null, at timestamptz not null default now());
create index if not exists hits_key on hits (key, at);
`;

async function connect() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 3 });
    return {
      query: async (sql, params) => (await pool.query(sql, params)).rows,
      // Зэрэг эхэлсэн хоёр хувилбар хүснэгтээ давхар үүсгэхээс сэргийлнэ.
      setup: async (run) => {
        const client = await pool.connect();
        try {
          await client.query('begin');
          await client.query('select pg_advisory_xact_lock(724190)');
          await run(async (sql, params) => (await client.query(sql, params)).rows);
          await client.query('commit');
        } catch (error) {
          await client.query('rollback').catch(() => {});
          throw error;
        } finally {
          client.release();
        }
      },
    };
  }
  if (process.env.VERCEL) throw new Error('DATABASE_URL тохируулаагүй байна.');
  // Компьютер дээр хөгжүүлэхэд тусдаа өгөгдлийн сан суулгах шаардлагагүй.
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR ?? '.data/db';
  if (!dir.includes('://')) mkdirSync(dir, { recursive: true });
  const lite = await PGlite.create(dir);
  const query = async (sql, params) =>
    params ? (await lite.query(sql, params)).rows : (await lite.exec(sql)).at(-1)?.rows ?? [];
  return { query, setup: (run) => run(query) };
}

async function start() {
  const db = await connect();
  await db.setup(async (query) => {
    await query(SCHEMA);
    const fresh = await query(
      'insert into settings (id, data) values (1, $1) on conflict do nothing returning id',
      [JSON.stringify(DEFAULT_SETTINGS)],
    );
    if (!fresh.length) return;
    for (const p of SAMPLE_PRODUCTS) await query(INSERT_PRODUCT, productValues(p));
  });
  return db;
}

let ready;
export async function sql(text, params = []) {
  ready ??= start().catch((error) => {
    ready = undefined;
    throw error;
  });
  return (await ready).query(text, params);
}

export const INSERT_PRODUCT = `insert into products
  (name, descr, pattern, panel_w, panel_h, price_panel, price_post, images, active)
  values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`;
export const UPDATE_PRODUCT = `update products set
  name=$1, descr=$2, pattern=$3, panel_w=$4, panel_h=$5, price_panel=$6, price_post=$7, images=$8, active=$9
  where id=$10 returning *`;

export const productValues = (p) => [
  p.name, p.descr, p.pattern, p.panelW, p.panelH, p.pricePanel, p.pricePost, JSON.stringify(p.images), p.active,
];
export const toProduct = (r) => ({
  id: r.id, name: r.name, descr: r.descr, pattern: r.pattern, panelW: r.panel_w, panelH: r.panel_h,
  pricePanel: r.price_panel, pricePost: r.price_post, images: r.images, active: r.active,
});
