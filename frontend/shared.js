// Хөтөч болон сервер хоёулаа ашигладаг дүрэм: хээ, тооцоо, захиалгын шалгалт.

export const PATTERNS = { flat: 'Гөлгөр', brick: 'Тоосгон хээ', stone: 'Чулуун хээ', rib: 'Босоо судал' };

export const STATUSES = {
  new: 'Шинэ',
  contacted: 'Холбогдсон',
  producing: 'Үйлдвэрлэж буй',
  delivered: 'Хүргэсэн',
  cancelled: 'Цуцалсан',
};

export const MIN_LENGTH = 2;
export const MAX_LENGTH = 2000;
const MAX_HEIGHT = 3;

/** Сонгож болох давхрын тоо: 1 м орчмоос 3 м хүртэл. */
export function rowOptions(product) {
  const max = Math.max(1, Math.floor(MAX_HEIGHT / product.panelH + 1e-9));
  const min = Math.min(max, Math.max(1, Math.round(1 / product.panelH)));
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

/** Шулуун шугамаар хэдэн хавтан, багана орохыг тооцно. Үнэ бүрэн ороогүй бол total нь null. */
export function calc(product, length, rows) {
  const sections = Math.ceil(length / product.panelW - 1e-9);
  const panels = sections * rows;
  const posts = sections + 1;
  const priced = product.pricePanel != null && product.pricePost != null;
  return {
    sections,
    panels,
    posts,
    height: Math.round(rows * product.panelH * 100) / 100,
    total: priced ? panels * product.pricePanel + posts * product.pricePost : null,
  };
}

export const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const money = (n) => `${num(Math.round(n))} ₮`;

export function cleanPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^976(?=\d{8}$)/, '');
  return /^\d{8}$/.test(digits) ? digits : null;
}

const text = (value, max) => String(value ?? '').trim().slice(0, max);

/** Захиалгыг шалгаж цэвэрлэнэ. Буцаах нь { errors } эсвэл { order }. */
export function cleanOrder(input, products) {
  const errors = {};
  const product = products.find((p) => p.id === Number(input?.productId));
  if (!product) errors.productId = 'Хавтангийн хээг сонгоно уу.';

  const length = Number(input?.length);
  if (!(length >= MIN_LENGTH && length <= MAX_LENGTH)) {
    errors.length = `Уртыг ${MIN_LENGTH}–${MAX_LENGTH} метрийн хооронд оруулна уу.`;
  }
  const rows = Number(input?.rows);
  if (product && !rowOptions(product).includes(rows)) errors.rows = 'Өндрийг сонгоно уу.';

  const name = text(input?.name, 80);
  if (!name) errors.name = 'Нэрээ бичнэ үү.';
  const phone = cleanPhone(input?.phone);
  if (!phone) errors.phone = 'Утасны 8 оронтой дугаараа бичнэ үү.';
  const place = text(input?.place, 300);
  if (!place) errors.place = 'Хашаа барих газрын хаягийг бичнэ үү.';

  if (Object.keys(errors).length) return { errors };
  const sum = calc(product, length, rows);
  return {
    order: {
      productId: product.id,
      productName: product.name,
      length,
      rows,
      height: sum.height,
      panels: sum.panels,
      posts: sum.posts,
      total: sum.total,
      name,
      phone,
      place,
      delivery: input.delivery === true,
      install: input.install === true,
      note: text(input.note, 1000),
    },
  };
}

/** Админы оруулсан барааг шалгана. Буцаах нь { errors } эсвэл { product }. */
export function cleanProduct(input) {
  const errors = {};
  const name = text(input?.name, 80);
  if (!name) errors.name = 'Барааны нэрийг бичнэ үү.';
  const size = (value, key, label) => {
    const n = Number(value);
    if (!(n >= 0.1 && n <= 6)) errors[key] = `${label} 0.1–6 метр байна.`;
    return n;
  };
  const price = (value, key) => {
    if (value == null || value === '') return null;
    const n = Number(value);
    if (!(Number.isInteger(n) && n >= 0 && n <= 100_000_000)) errors[key] = 'Үнийг бүхэл тоогоор бичнэ үү.';
    return n;
  };
  const product = {
    name,
    descr: text(input?.descr, 500),
    pattern: Object.hasOwn(PATTERNS, input?.pattern) ? input.pattern : 'flat',
    panelW: size(input?.panelW, 'panelW', 'Хавтангийн урт'),
    panelH: size(input?.panelH, 'panelH', 'Хавтангийн өндөр'),
    pricePanel: price(input?.pricePanel, 'pricePanel'),
    pricePost: price(input?.pricePost, 'pricePost'),
    images: (Array.isArray(input?.images) ? input.images : [])
      .filter((id) => typeof id === 'string' && /^[\w-]{1,64}$/.test(id))
      .slice(0, 10),
    active: input?.active !== false,
  };
  return Object.keys(errors).length ? { errors } : { product };
}

export function cleanSettings(input) {
  return {
    name: text(input?.name, 60) || 'SilverBacket',
    phone: text(input?.phone, 40),
    address: text(input?.address, 200),
    hours: text(input?.hours, 100),
    facebook: /^https:\/\//.test(input?.facebook ?? '') ? text(input.facebook, 200) : '',
  };
}

export const DEFAULT_SETTINGS = { name: 'SilverBacket', phone: '', address: '', hours: '', facebook: '' };

/** Анхны жишээ бараа. Үнийг админ өөрөө оруулна. */
export const SAMPLE_PRODUCTS = [
  { name: 'Гөлгөр хавтан', pattern: 'flat', descr: 'Тэгш гадаргуутай. Будаж, самбар байрлуулахад тохиромжтой.' },
  { name: 'Тоосгон хээтэй', pattern: 'brick', descr: 'Өрсөн тоосго шиг харагдана. Айл өрх, зуслангийн хашаанд.' },
  { name: 'Чулуун хээтэй', pattern: 'stone', descr: 'Байгалийн чулуун өрлөгийн хээтэй, гүн товойлготой.' },
  { name: 'Босоо судалтай', pattern: 'rib', descr: 'Нарийн босоо судалтай. Үйлдвэр, агуулах, байгууллагын хашаанд.' },
].map((p) => ({ panelW: 2, panelH: 0.5, pricePanel: null, pricePost: null, images: [], active: true, ...p }));
