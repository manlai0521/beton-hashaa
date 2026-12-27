// Сервергүй туршилтын хувилбар. Өгөгдөл зөвхөн нээлттэй хуудсанд хадгалагдана.
import { ApiError } from './api.js';
import { cleanOrder, cleanProduct, cleanSettings, DEFAULT_SETTINGS, SAMPLE_PRODUCTS } from './shared.js';

window.DEMO_IMAGES = {};
let next = 100, signedIn = false;
const fail = (status, message, errors) => { throw new ApiError(status, { message, errors }); };
const products = SAMPLE_PRODUCTS.map((p, i) => ({ id: i + 1, ...p }));
const works = [], orders = [];
let settings = { ...DEFAULT_SETTINGS };

const sample = (input, status, hours) => {
  const id = orders.length + 1;
  orders.unshift({
    ...cleanOrder(input, products).order, id, number: 1000 + id, status,
    createdAt: new Date(Date.now() - hours * 36e5).toISOString(),
  });
};
sample({ productId: 4, length: 120, rows: 5, name: 'Жишээ захиалагч Б', phone: '99000002', place: 'Жишээ хаяг, агуулахын хашаа', install: true }, 'producing', 50);
sample({ productId: 2, length: 48, rows: 4, name: 'Жишээ захиалагч А', phone: '99000001', place: 'Жишээ хаяг, зуслан', delivery: true, note: 'Нэг том хаалгатай' }, 'new', 2);

export async function handle(method, path, body) {
  const id = Number(path.split('/')[2]);
  const drop = (list) => { list.splice(list.findIndex((x) => x.id === id), 1); return { ok: true }; };
  const route = `${method} ${path.replace(/\/\d+$/, '')}`;
  if (path.startsWith('admin/') && !signedIn) fail(401, 'Нэвтэрнэ үү.');
  const result = {
    'GET site': () => ({ settings, products: products.filter((p) => p.active), works }),
    'POST orders': () => {
      const { order, errors } = cleanOrder(body, products);
      if (errors) fail(400, 'Талбаруудаа шалгана уу.', errors);
      const row = { ...order, id: ++next, number: 1000 + next, status: 'new', createdAt: new Date().toISOString() };
      orders.unshift(row);
      return { number: row.number, order };
    },
    'POST login': () => (body.password === '1234' ? { ok: (signedIn = true) } : fail(401, 'Нууц үг буруу байна.')),
    'POST logout': () => ({ ok: !(signedIn = false) }),
    'GET admin/all': () => ({ settings, products, works, orders }),
    'PUT admin/orders': () => Object.assign(orders.find((o) => o.id === id), { status: body.status }),
    'DELETE admin/orders': () => drop(orders),
    'POST admin/images': () => {
      const image = `demo-${++next}`;
      window.DEMO_IMAGES[image] = URL.createObjectURL(body);
      return { id: image };
    },
    'POST admin/products': () => {
      const { product, errors } = cleanProduct(body);
      if (errors) fail(400, 'Талбаруудаа шалгана уу.', errors);
      products.push({ id: ++next, ...product });
      return products.at(-1);
    },
    'PUT admin/products': () => {
      const { product, errors } = cleanProduct(body);
      if (errors) fail(400, 'Талбаруудаа шалгана уу.', errors);
      return Object.assign(products.find((p) => p.id === id), product);
    },
    'DELETE admin/products': () => drop(products),
    'POST admin/works': () => { works.unshift({ id: ++next, ...body }); return works[0]; },
    'DELETE admin/works': () => drop(works),
    'PUT admin/settings': () => (settings = cleanSettings(body)),
  }[route]?.();
  return structuredClone(result);
}
