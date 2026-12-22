import { createHash, randomUUID } from 'node:crypto';
import { cleanOrder, cleanProduct, cleanSettings, STATUSES } from '../public/shared.js';
import { INSERT_PRODUCT, UPDATE_PRODUCT, productValues, sql, toProduct } from '../lib/db.js';
import { adminReady, isAdmin, passwordMatches, sessionCookie } from '../lib/auth.js';

const MAX_IMAGE = 4 * 1024 * 1024;

const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });
const fail = (status, message, errors) => json({ message, errors }, status);

const readJson = async (request) => {
  try {
    const body = await request.text();
    return body.length < 50_000 ? JSON.parse(body) : null;
  } catch {
    return null;
  }
};

/** Нэг хаягаас хэт олон хүсэлт ирвэл true. */
async function tooMany(request, action, limit, minutes) {
  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
  const key = `${action}:${createHash('sha256').update(ip).digest('hex').slice(0, 24)}`;
  await sql("delete from hits where at < now() - interval '1 day'");
  await sql('insert into hits (key) values ($1)', [key]);
  const [{ n }] = await sql(
    "select count(*)::int as n from hits where key = $1 and at > now() - $2::int * interval '1 minute'",
    [key, minutes],
  );
  return n > limit;
}

const settings = async () => cleanSettings((await sql('select data from settings where id = 1'))[0]?.data);
const works = () => sql('select id, image_id as "imageId", caption from works order by id desc');
const products = async (all) =>
  (await sql(`select * from products ${all ? '' : 'where active'} order by id`)).map(toProduct);

function imageType(bytes) {
  const hex = bytes.subarray(0, 12).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (hex.startsWith('89504e470d0a1a0a')) return 'image/png';
  if (hex.startsWith('52494646') && hex.endsWith('57454250')) return 'image/webp';
  return null;
}

const routes = {
  'GET site': async () => json({ settings: await settings(), products: await products(false), works: await works() }),

  'GET images/:id': async (request, id) => {
    const [image] = await sql('select mime, data from images where id = $1', [id]);
    if (!image) return fail(404, 'Зураг олдсонгүй.');
    return new Response(image.data, {
      headers: { 'content-type': image.mime, 'cache-control': 'public, max-age=31536000, immutable' },
    });
  },

  'POST orders': async (request) => {
    const { order, errors } = cleanOrder(await readJson(request), await products(false));
    if (errors) return fail(400, 'Талбаруудаа шалгана уу.', errors);
    if (await tooMany(request, 'order', 10, 60)) {
      return fail(429, 'Хэт олон захиалга илгээлээ. Нэг цагийн дараа дахин оролдоно уу.');
    }
    const [{ id }] = await sql('insert into orders (data) values ($1) returning id', [JSON.stringify(order)]);
    return json({ number: 1000 + id, order }, 201);
  },

  'POST login': async (request) => {
    if (!adminReady()) return fail(503, 'ADMIN_PASSWORD тохируулаагүй байна (8-аас дээш тэмдэгт).');
    if (await tooMany(request, 'login', 10, 15)) return fail(429, 'Олон удаа буруу оролдлоо. 15 минутын дараа дахин оролдоно уу.');
    const body = await readJson(request);
    if (!passwordMatches(body?.password)) return fail(401, 'Нууц үг буруу байна.');
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request) });
  },
  'POST logout': async (request) => json({ ok: true }, 200, { 'set-cookie': sessionCookie(request, true) }),

  'GET admin/all': async () =>
    json({
      settings: await settings(),
      products: await products(true),
      works: await works(),
      orders: (await sql('select * from orders order by id desc limit 500')).map((r) => ({
        ...r.data, id: r.id, number: 1000 + r.id, status: r.status, createdAt: r.created_at,
      })),
    }),

  'PUT admin/orders/:id': async (request, id) => {
    const status = (await readJson(request))?.status;
    if (!Object.hasOwn(STATUSES, status ?? '')) return fail(400, 'Төлөв буруу байна.');
    const rows = await sql('update orders set status = $1 where id = $2 returning id', [status, id]);
    return rows.length ? json({ ok: true }) : fail(404, 'Захиалга олдсонгүй.');
  },
  'DELETE admin/orders/:id': async (request, id) => {
    await sql('delete from orders where id = $1', [id]);
    return json({ ok: true });
  },

  'POST admin/products': async (request) => {
    const { product, errors } = cleanProduct(await readJson(request));
    if (errors) return fail(400, 'Талбаруудаа шалгана уу.', errors);
    return json(toProduct((await sql(INSERT_PRODUCT, productValues(product)))[0]), 201);
  },
  'PUT admin/products/:id': async (request, id) => {
    const { product, errors } = cleanProduct(await readJson(request));
    if (errors) return fail(400, 'Талбаруудаа шалгана уу.', errors);
    const [row] = await sql(UPDATE_PRODUCT, [...productValues(product), id]);
    return row ? json(toProduct(row)) : fail(404, 'Бараа олдсонгүй.');
  },
  'DELETE admin/products/:id': async (request, id) => {
    await sql('delete from products where id = $1', [id]);
    return json({ ok: true });
  },

  'POST admin/images': async (request) => {
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length > MAX_IMAGE) return fail(413, 'Зураг 4 МБ-аас том байна.');
    const mime = imageType(bytes);
    if (!mime) return fail(400, 'Зөвхөн JPG, PNG, WebP зураг оруулна.');
    // Хаана ч ашиглаагүй хуучин зургийг цэвэрлэнэ.
    await sql(`delete from images i where created_at < now() - interval '1 day'
      and not exists (select 1 from works w where w.image_id = i.id)
      and not exists (select 1 from products p where jsonb_exists(p.images, i.id))`);
    const id = randomUUID();
    await sql('insert into images (id, mime, data) values ($1, $2, $3)', [id, mime, bytes]);
    return json({ id }, 201);
  },

  'POST admin/works': async (request) => {
    const body = await readJson(request);
    const [row] = await sql(
      `insert into works (image_id, caption) select id, $2 from images where id = $1
       returning id, image_id as "imageId", caption`,
      [String(body?.imageId ?? ''), String(body?.caption ?? '').trim().slice(0, 120)],
    );
    return row ? json(row, 201) : fail(400, 'Зураг олдсонгүй.');
  },
  'DELETE admin/works/:id': async (request, id) => {
    await sql('delete from works where id = $1', [id]);
    return json({ ok: true });
  },

  'PUT admin/settings': async (request) => {
    const data = cleanSettings(await readJson(request));
    await sql('update settings set data = $1 where id = 1', [JSON.stringify(data)]);
    return json(data);
  },
};

export async function handle(request) {
  const url = new URL(request.url);
  // Vercel дээр rewrite нь замыг route параметрээр дамжуулна.
  const path = (url.searchParams.get('route') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+|\/+$/g, '');
  const isImage = path.startsWith('images/');
  const match = path.match(isImage ? /^(images)\/([\w-]{1,64})$/ : /^(.*?)(?:\/(\d{1,9}))?$/);
  const route = match && routes[`${request.method} ${match[1]}${match[2] ? '/:id' : ''}`];
  if (!route) return fail(404, 'Ийм хуудас алга.');

  if (request.method !== 'GET') {
    const origin = request.headers.get('origin');
    if (origin && origin.replace(/^https?:\/\//, '') !== (request.headers.get('host') ?? url.host)) return fail(403, 'Хүсэлтийг зөвшөөрөхгүй.');
  }
  if (path.startsWith('admin/') && !isAdmin(request)) return fail(401, 'Дахин нэвтэрнэ үү.');

  try {
    return await route(request, isImage ? match[2] : match[2] && Number(match[2]));
  } catch (error) {
    console.error(error);
    return fail(500, 'Серверт алдаа гарлаа. Түр хүлээгээд дахин оролдоно уу.');
  }
}

export default { fetch: handle };
