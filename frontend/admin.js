import { api, imageUrl } from './api.js';
import { symbols, swatch } from './draw.js';
import { money, num, PATTERNS, STATUSES } from './shared.js';
import { $, $$, html, raw, showErrors } from './ui.js';

const TABS = { orders: 'Захиалга', products: 'Бараа', works: 'Ажлын зураг', settings: 'Тохиргоо' };
const MAX_SIDE = 1600;
const siteHref = window.DEMO ? '#top' : '/';

let app, data, tab = 'orders', filter = 'open', editing = null, timer;

const when = (iso) => new Date(iso).toLocaleString('mn-MN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

export async function openAdmin(root) {
  app = root;
  document.title = 'Админ';
  try {
    data = await api('GET', 'admin/all');
    render();
    watchOrders();
  } catch (error) {
    if (error.status !== 401) throw error;
    login();
  }
}

function login(message = '') {
  clearInterval(timer);
  app.innerHTML = html`<main class="login"><h1>Админ хэсэг</h1>
    <form id="login"><div class="field"><label for="password">Нууц үг</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required></div>
      ${window.DEMO && html`<p>Туршилтын хувилбарын нууц үг: <b>1234</b></p>`}
      <p class="error" role="alert">${message}</p><button class="button">Нэвтрэх</button></form>
    <a href="${siteHref}">Вэбсайт руу буцах</a></main>`;
  $('#login').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await api('POST', 'login', { password: $('#password').value });
      await openAdmin(app);
    } catch (error) {
      $('.error', app).textContent = error.message;
    }
  });
}

/** Админы үйлдэл бүр үүгээр дамжина: нэвтрэлт дууссан бол нэвтрэх хуудас руу буцаана. */
async function act(work, done) {
  try {
    const result = await work();
    if (done) toast(done);
    return result ?? true;
  } catch (error) {
    if (error.status === 401) login(error.message);
    else toast(error.message, true);
    return error.errors ? { errors: error.errors } : null;
  }
}

function toast(message, bad = false) {
  $('.toast')?.remove();
  const box = document.createElement('p');
  box.className = bad ? 'toast bad' : 'toast';
  box.role = bad ? 'alert' : 'status';
  box.textContent = message;
  document.body.append(box);
  setTimeout(() => box.remove(), bad ? 7000 : 3000);
}

function watchOrders() {
  clearInterval(timer);
  timer = setInterval(async () => {
    if (document.hidden || !$('#panel')) return;
    const fresh = await api('GET', 'admin/all').catch(() => null);
    if (!fresh || fresh.orders[0]?.id === data.orders[0]?.id) return;
    data.orders = fresh.orders;
    toast('Шинэ захиалга ирлээ');
    renderTabs();
    if (tab === 'orders') render();
  }, 45_000);
}

const newCount = () => data.orders.filter((o) => o.status === 'new').length;

function renderTabs() {
  $('#tabs').innerHTML = html`${Object.entries(TABS).map(([key, label]) => html`<button type="button" data-tab="${key}" aria-current="${key === tab}">${label}${key === 'orders' && newCount() > 0 && html` <b>${newCount()}</b>`}</button>`)}`;
  document.title = newCount() ? `(${newCount()}) Админ` : 'Админ';
}

function render() {
  app.innerHTML = html`${raw(symbols())}<header class="bar"><div class="wrap">
      <strong>${data.settings.name}</strong><a href="${siteHref}">Вэбсайт үзэх</a><button type="button" class="link" id="logout">Гарах</button>
      <nav id="tabs" aria-label="Админ цэс"></nav></div></header>
    <main class="wrap" id="panel">${{ orders, products, works, settings }[tab]()}</main>`;
  renderTabs();
  $('#tabs').addEventListener('click', ({ target }) => {
    const next = target.closest('[data-tab]')?.dataset.tab;
    if (next) { tab = next; editing = null; render(); }
  });
  $('#logout').addEventListener('click', () => act(() => api('POST', 'logout')).then(() => login()));
  ({ orders: bindOrders, products: bindProducts, works: bindWorks, settings: bindSettings })[tab]();
}

/** Устгах товчийг хоёр дарж баталгаажуулна. */
function onRemove(selector, remove) {
  $$(selector).forEach((button) => {
    const label = button.textContent;
    button.addEventListener('click', () => {
      if (button.dataset.sure) return remove(Number(button.dataset.id));
      button.dataset.sure = '1';
      button.textContent = 'Дахин дарж устгана';
      setTimeout(() => { delete button.dataset.sure; button.textContent = label; }, 4000);
    });
  });
}

/* Захиалга */
const OPEN = ['new', 'contacted', 'producing'];

function orders() {
  const list = data.orders.filter((o) => (filter === 'open' ? OPEN.includes(o.status) : !OPEN.includes(o.status)));
  return html`<div class="head"><h1>Захиалга</h1><div class="switch">
      <button type="button" data-filter="open" aria-pressed="${filter === 'open'}">Идэвхтэй</button>
      <button type="button" data-filter="closed" aria-pressed="${filter === 'closed'}">Дууссан</button></div></div>
    ${list.length ? '' : html`<p class="empty">${filter === 'open' ? 'Идэвхтэй захиалга алга. Шинэ захиалга ирэхэд энд гарна.' : 'Хүргэсэн, цуцалсан захиалга энд гарна.'}</p>`}
    <ul class="orders">${list.map((o) => html`<li class="${o.status}">
      <div><h2>№ ${o.number}, ${o.name}</h2><p>${when(o.createdAt)}</p>
        <p><a class="phone" href="tel:${o.phone}">${o.phone}</a></p><p>${o.place}</p></div>
      <div><p><b>${o.productName}</b>, ${o.length} м урт, ${o.height} м өндөр</p>
        <p>${num(o.panels)} хавтан, ${num(o.posts)} багана${o.total != null && html`, <b>${money(o.total)}</b>`}</p>
        ${(o.delivery || o.install) && html`<p>${[o.delivery && 'Хүргэлт', o.install && 'Угсралт'].filter(Boolean).join(', ')} хэрэгтэй</p>`}
        ${o.note && html`<p class="note">${o.note}</p>`}</div>
      <div class="actions"><label for="status-${o.id}">Төлөв</label>
        <select id="status-${o.id}" data-status="${o.id}">${Object.entries(STATUSES).map(([key, label]) => html`<option value="${key}" ${key === o.status && raw('selected')}>${label}</option>`)}</select>
        <button type="button" class="link danger" data-remove data-id="${o.id}">Устгах</button></div></li>`)}</ul>`;
}

function bindOrders() {
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.filter; render(); }));
  $$('[data-status]').forEach((select) => select.addEventListener('change', async () => {
    const order = data.orders.find((o) => o.id === Number(select.dataset.status));
    if (await act(() => api('PUT', `admin/orders/${order.id}`, { status: select.value }), 'Төлөв хадгаллаа')) {
      order.status = select.value;
      render();
    } else select.value = order.status;
  }));
  onRemove('[data-remove]', async (id) => {
    if (!(await act(() => api('DELETE', `admin/orders/${id}`), 'Захиалгыг устгалаа'))) return;
    data.orders = data.orders.filter((o) => o.id !== id);
    render();
  });
}

/* Зураг */
/** Утасны том зургийг илгээхээс өмнө багасгана. */
async function shrink(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`"${file.name}" зургийг нээж чадсангүй. JPG эсвэл PNG зураг сонгоно уу.`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), {
    width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale),
  });
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
}

const picker = (label) => html`<label class="button upload">${label}<input type="file" id="files" accept="image/jpeg,image/png,image/webp" multiple></label>`;

/** Сонгосон зургуудыг нэг нэгээр нь илгээж, орсон бүрд each-ийг дуудна. */
async function uploadAll(input, each) {
  const files = [...input.files];
  input.value = '';
  input.disabled = true;
  let done = 0;
  for (const file of files) {
    toast(`Зураг оруулж байна: ${done + 1} / ${files.length}`);
    const image = await act(async () => api('POST', 'admin/images', await shrink(file)));
    if (!image?.id || !(await each(image.id))) break;
    done++;
  }
  input.disabled = false;
  if (files.length && done === files.length) toast(`${done} зураг орлоо`);
}

/* Бараа */
function products() {
  if (editing) return productForm(editing);
  return html`<div class="head"><h1>Бараа</h1><button type="button" class="button" id="add">Бараа нэмэх</button></div>
    <ul class="rows">${data.products.map((p) => html`<li>
      <div class="thumb">${p.images[0] ? html`<img src="${imageUrl(p.images[0])}" alt="">` : raw(swatch(p))}</div>
      <div><h2>${p.name}</h2><p>${p.pricePanel == null || p.pricePost == null ? 'Үнэ оруулаагүй' : `Хавтан ${money(p.pricePanel)}, багана ${money(p.pricePost)}`}</p>
        <p>${p.images.length} зураг${!p.active && ', сайтад нуусан'}</p></div>
      <button type="button" class="button plain" data-edit="${p.id}">Засах</button></li>`)}</ul>`;
}

function productForm(p) {
  return html`<form id="product" class="edit" novalidate><h1>${p.id ? p.name : 'Шинэ бараа'}</h1>
    <section><h2>Зураг</h2><div id="images"></div>${picker('Зураг оруулах')}
      <p>Эхний зураг нүүрэнд харагдана. Зураггүй бол хээний зураг гарна.</p></section>
    <div class="field wide"><label for="p-name">Нэр</label><input id="p-name" name="name" value="${p.name}" maxlength="80"><p class="error" data-error="name"></p></div>
    <div class="field wide"><label for="p-descr">Тайлбар</label><textarea id="p-descr" name="descr" rows="3" maxlength="500">${p.descr}</textarea></div>
    <div class="field wide"><label for="p-pattern">Хээ (тооцоологчийн зурагт)</label><select id="p-pattern" name="pattern">${Object.entries(PATTERNS).map(([key, label]) => html`<option value="${key}" ${key === p.pattern && raw('selected')}>${label}</option>`)}</select></div>
    ${[['panelW', 'Хавтангийн урт, м', 'decimal'], ['panelH', 'Хавтангийн өндөр, м', 'decimal'], ['pricePanel', 'Нэг хавтангийн үнэ, ₮', 'numeric'], ['pricePost', 'Нэг баганын үнэ, ₮', 'numeric']].map(
      ([key, label, mode]) => html`<div class="field"><label for="p-${key}">${label}</label><input id="p-${key}" name="${key}" inputmode="${mode}" value="${p[key]}"><p class="error" data-error="${key}"></p></div>`)}
    <label class="check wide"><input type="checkbox" name="active" ${p.active && raw('checked')}> Сайтад харуулах</label>
    <div class="buttons wide"><button class="button">Хадгалах</button><button type="button" class="button plain" id="cancel">Болих</button>
      ${p.id && html`<button type="button" class="link danger" data-remove data-id="${p.id}">Барааг устгах</button>`}</div></form>`;
}

function bindProducts() {
  if (!editing) {
    $('#add').addEventListener('click', () => {
      editing = { name: '', descr: '', pattern: 'flat', panelW: 2, panelH: 0.5, pricePanel: null, pricePost: null, images: [], active: true };
      render();
    });
    $$('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      editing = structuredClone(data.products.find((p) => p.id === Number(b.dataset.edit)));
      render();
      scrollTo(0, 0);
    }));
    return;
  }

  const form = $('#product'), current = editing;
  const drawImages = () => {
    $('#images').innerHTML = html`${current.images.map((id, i) => html`<figure><img src="${imageUrl(id)}" alt="Зураг ${i + 1}">
      ${i > 0 && html`<button type="button" class="link" data-first="${i}">Эхэнд тавих</button>`}
      <button type="button" class="link danger" data-drop="${i}">Хасах</button></figure>`)}`;
  };
  drawImages();
  $('#images').addEventListener('click', ({ target }) => {
    const { first, drop } = target.dataset;
    if (first) current.images.unshift(...current.images.splice(first, 1));
    if (drop) current.images.splice(drop, 1);
    if (first || drop) drawImages();
  });
  $('#files').addEventListener('change', ({ target }) => uploadAll(target, (id) => {
    if (current.images.length >= 10) { toast('Нэг бараанд 10 хүртэл зураг оруулна.', true); return false; }
    current.images.push(id);
    if (editing === current) drawImages();
    return true;
  }));
  $('#cancel').addEventListener('click', () => { editing = null; render(); });
  onRemove('[data-remove]', async (id) => {
    if (!(await act(() => api('DELETE', `admin/products/${id}`), 'Барааг устгалаа'))) return;
    data.products = data.products.filter((p) => p.id !== id);
    editing = null;
    render();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const f = form.elements;
    const digits = (value) => value.replace(/[\s₮,']/g, '');
    const body = {
      name: f.name.value, descr: f.descr.value, pattern: f.pattern.value, images: current.images, active: f.active.checked,
      panelW: f.panelW.value.replace(',', '.'), panelH: f.panelH.value.replace(',', '.'),
      pricePanel: digits(f.pricePanel.value), pricePost: digits(f.pricePost.value),
    };
    const saved = await act(() => (current.id ? api('PUT', `admin/products/${current.id}`, body) : api('POST', 'admin/products', body)));
    showErrors(form, saved?.errors);
    if (!saved?.id) return;
    data.products = current.id ? data.products.map((p) => (p.id === saved.id ? saved : p)) : [...data.products, saved];
    editing = null;
    render();
    toast('Барааг хадгаллаа');
  });
}

/* Хийсэн ажлын зураг */
function works() {
  return html`<div class="head"><h1>Ажлын зураг</h1>${picker('Зураг оруулах')}</div>
    <div class="field"><label for="caption">Тайлбар (заавал биш, оруулах зургуудад хамт бичигдэнэ)</label><input id="caption" maxlength="120" placeholder="Жишээ нь: Зуслангийн хашаа, 80 м"></div>
    ${data.works.length ? '' : html`<p class="empty">Барьсан хашааныхаа зургийг оруулаарай. Нүүр хуудсанд «Хийсэн ажил» хэсэг гарч ирнэ.</p>`}
    <ul class="works">${data.works.map((w) => html`<li><figure><img src="${imageUrl(w.imageId)}" alt="${w.caption || 'Хийсэн ажил'}" loading="lazy">
      <figcaption>${w.caption} <button type="button" class="link danger" data-remove data-id="${w.id}">Устгах</button></figcaption></figure></li>`)}</ul>`;
}

function bindWorks() {
  $('#files').addEventListener('change', async ({ target }) => {
    const caption = $('#caption').value;
    await uploadAll(target, async (imageId) => {
      const work = await act(() => api('POST', 'admin/works', { imageId, caption }));
      if (work?.id) data.works.unshift(work);
      return Boolean(work?.id);
    });
    if (tab === 'works' && $('#panel')) render();
  });
  onRemove('[data-remove]', async (id) => {
    if (!(await act(() => api('DELETE', `admin/works/${id}`), 'Зургийг устгалаа'))) return;
    data.works = data.works.filter((w) => w.id !== id);
    render();
  });
}

/* Тохиргоо */
const FIELDS = [
  ['name', 'Үйлдвэрийн нэр', ''], ['phone', 'Утас', ''], ['address', 'Хаяг', ''],
  ['hours', 'Ажлын цаг', 'Жишээ нь: Даваа–Бямба 09:00–18:00'], ['facebook', 'Facebook хуудасны холбоос', 'https://facebook.com/…'],
];

const settings = () => html`<form id="settings" class="edit"><h1>Тохиргоо</h1>
  ${FIELDS.map(([key, label, hint]) => html`<div class="field wide"><label for="s-${key}">${label}</label><input id="s-${key}" name="${key}" value="${data.settings[key]}" placeholder="${hint}"></div>`)}
  <div class="buttons wide"><button class="button">Хадгалах</button></div></form>`;

function bindSettings() {
  $('#settings').addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target));
    const saved = await act(() => api('PUT', 'admin/settings', body), 'Тохиргоог хадгаллаа');
    if (saved?.name) { data.settings = saved; render(); }
  });
}
