import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.PGLITE_DIR ??= 'memory://';
process.env.ADMIN_PASSWORD = 'test-password';
const { handle } = await import('../api/index.js');
const { calc, cleanPhone, rowOptions } = await import('../frontend/shared.js');

let cookie = '';
const call = async (method, path, body, headers = {}) => {
  const file = body instanceof Uint8Array;
  const response = await handle(new Request(`https://shop.test/api/${path}`, {
    method, headers: { cookie, ...headers }, body: file ? body : body && JSON.stringify(body),
  }));
  return { status: response.status, response, data: await response.clone().json().catch(() => null) };
};
const order = { productId: 1, length: 24, rows: 4, name: 'Бат', phone: '+976 9900-0000', place: 'Улаанбаатар', delivery: true };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('тооцоо', () => {
  const p = { panelW: 2, panelH: 0.5, pricePanel: 100, pricePost: 10 };
  assert.deepEqual(calc(p, 24, 4), { sections: 12, panels: 48, posts: 13, height: 2, total: 4930 });
  assert.equal(calc(p, 25, 4).sections, 13);
  assert.equal(calc({ ...p, panelW: 0.1 }, 0.3 + 2, 1).sections, 23);
  assert.equal(calc({ ...p, pricePost: null }, 24, 4).total, null);
  assert.deepEqual(rowOptions(p), [2, 3, 4, 5, 6]);
  assert.equal(rowOptions({ panelH: 6 }).length, 1);
  assert.equal(cleanPhone('976 99001122'), '99001122');
  assert.equal(cleanPhone('123'), null);
});

test('захиалга: шалгалт, хадгалалт, үнийг сервер бодно', async () => {
  assert.equal((await call('GET', 'site')).data.products.length, 4);
  const bad = await call('POST', 'orders', { ...order, phone: '12', length: 1e9 });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.data.errors), ['length', 'phone']);
  const good = await call('POST', 'orders', { ...order, total: 1 });
  assert.equal(good.status, 201);
  assert.equal(good.data.order.panels, 48);
  assert.equal(good.data.order.total, null);
});

test('админ хэсэг нэвтрээгүй хүнд хаалттай', async () => {
  for (const [method, path] of [['GET', 'admin/all'], ['DELETE', 'admin/orders/1'], ['POST', 'admin/images'], ['PUT', 'admin/settings']]) {
    assert.equal((await call(method, path)).status, 401, path);
  }
  assert.equal((await call('GET', 'admin/all', null, { cookie: 'admin=99999999999999.abc' })).status, 401);
  assert.equal((await call('POST', 'login', { password: 'wrong' })).status, 401);
  assert.equal((await call('POST', 'login', { password: 'test-password' }, { origin: 'https://evil.test' })).status, 403);
});

test('админ: зураг, бараа, ажил, төлөв, тохиргоо', async () => {
  const login = await call('POST', 'login', { password: 'test-password' });
  assert.match(login.response.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  cookie = login.response.headers.get('set-cookie').split(';')[0];

  assert.equal((await call('POST', 'admin/images', Buffer.from('<svg onload=alert(1)>'))).status, 400);
  const { id } = (await call('POST', 'admin/images', png)).data;
  const image = await call('GET', `images/${id}`);
  assert.equal(image.response.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await image.response.arrayBuffer()), png);

  const all = (await call('GET', 'admin/all')).data;
  assert.equal(all.orders[0].phone, '99000000');
  const saved = await call('PUT', 'admin/products/1', { ...all.products[0], images: [id], pricePanel: '45000', pricePost: 60000 });
  assert.equal(saved.data.pricePanel, 45000);
  assert.deepEqual(saved.data.images, [id]);
  assert.equal((await call('PUT', 'admin/products/1', { ...all.products[0], pricePanel: '45,5' })).status, 400);
  assert.equal((await call('POST', 'orders', order)).data.order.total, 48 * 45000 + 13 * 60000);

  assert.equal((await call('POST', 'admin/works', { imageId: 'nope' })).status, 400);
  assert.equal((await call('POST', 'admin/works', { imageId: id, caption: 'Зуслан' })).status, 201);
  assert.equal((await call('PUT', 'admin/orders/1', { status: 'delivered' })).status, 200);
  assert.equal((await call('PUT', 'admin/orders/1', { status: 'constructor' })).status, 400);
  assert.equal((await call('PUT', 'admin/settings', { name: 'Тест', facebook: 'javascript:alert(1)' })).data.facebook, '');

  const site = (await call('GET', 'site')).data;
  assert.equal(site.works[0].caption, 'Зуслан');
  assert.equal(site.settings.name, 'Тест');
  assert.equal(site.orders, undefined);
});

test('Vercel-ийн rewrite замаар мөн ажиллана', async () => {
  const response = await handle(new Request('https://shop.test/api/index?route=admin/orders/1', { method: 'DELETE', headers: { cookie } }));
  assert.equal(response.status, 200);
});

test('захиалга, нэвтрэлтийн тоог хязгаарлана', async () => {
  let last;
  for (let i = 0; i < 10; i++) last = await call('POST', 'orders', order);
  assert.equal(last.status, 429);
  for (let i = 0; i < 10; i++) last = await call('POST', 'login', { password: 'x' });
  assert.equal(last.status, 429);
});
