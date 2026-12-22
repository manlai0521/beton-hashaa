import { api, ApiError, imageUrl } from './api.js';
import { symbols, scene, swatch } from './draw.js';
import { calc, cleanOrder, MAX_LENGTH, MIN_LENGTH, money, num, rowOptions } from './shared.js';
import { $, $$, html, raw, showErrors } from './ui.js';

const app = $('#app');
const DRAFT = 'order-draft';
const tel = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;
const adminHref = window.DEMO ? '#admin' : '/admin';
const wantsAdmin = () => location.pathname.replace(/\/$/, '') === '/admin' || location.hash === '#admin';

const readDraft = () => {
  try { return JSON.parse(sessionStorage.getItem(DRAFT)) ?? {}; } catch { return {}; }
};
const saveDraft = (draft) => {
  try { sessionStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* хадгалах боломжгүй хөтөч */ }
};

const photos = (product) => (product.images.length
  ? html`<div class="photos" tabindex="0" role="group" aria-label="${product.name} зургууд">${product.images.map(
      (id, i) => html`<img src="${imageUrl(id)}" alt="${product.name}, зураг ${i + 1}" loading="lazy">`)}</div>`
  : html`<div class="photos">${raw(swatch(product))}</div>`);

const contact = ({ phone, address, hours, facebook }) => html`
  ${phone && html`<p><a class="phone" href="${tel(phone)}">${phone}</a></p>`}
  ${address && html`<p>${address}</p>`}
  ${hours && html`<p>${hours}</p>`}
  ${facebook && html`<p><a href="${facebook}">Facebook хуудас</a></p>`}`;

function page({ settings, products, works }) {
  return html`${raw(symbols())}
<header class="top wrap">
  <a class="brand" href="#top">${settings.name}</a>
  <nav aria-label="Үндсэн цэс">
    <a href="#products">Хавтан</a>
    ${works.length > 0 && html`<a href="#works">Хийсэн ажил</a>`}
    <a href="#order">Захиалга</a>
    ${settings.phone && html`<a class="call" href="${tel(settings.phone)}">${settings.phone}</a>`}
  </nav>
</header>
<main>
<section class="hero" id="top">
  <div class="wrap intro">
    <h1>Бетон хашаагаа хэмжээгээр нь захиал</h1>
    <p>Хээ, урт, өндрөө сонго. Хэдэн хавтан, багана орохыг шууд харуулна.</p>
  </div>
  <svg id="scene" role="img"></svg>
  <form class="wrap builder" id="builder">
    <fieldset class="faces"><legend>Хээ</legend>
      ${products.map((p) => html`<label class="face"><input type="radio" name="productId" value="${p.id}">
        <svg viewBox="0 0 200 50" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#face-${p.pattern}" width="200" height="50"/></svg>
        <span>${p.name}</span></label>`)}
    </fieldset>
    <div class="field"><label for="length">Урт, метр</label>
      <div class="stepper">
        <button type="button" data-step="-1" aria-label="Уртыг багасгах">−</button>
        <input id="length" name="length" type="number" inputmode="decimal" min="${MIN_LENGTH}" max="${MAX_LENGTH}" step="any">
        <button type="button" data-step="1" aria-label="Уртыг нэмэх">+</button>
      </div>
    </div>
    <fieldset class="heights"><legend>Өндөр, метр</legend><div id="heights"></div></fieldset>
    <div class="result"><div id="sum" aria-live="polite"></div>
      <a class="button" href="#order">Энэ хашааг захиалах</a></div>
  </form>
</section>

<section class="wrap" id="products">
  <h2>Хавтангийн төрөл</h2>
  <ul class="catalog">${products.map((p) => html`<li>
    ${photos(p)}
    <h3>${p.name}</h3>
    <p>${p.descr}</p>
    <p class="spec">Нэг хавтан ${p.panelW} × ${p.panelH} м${p.pricePanel != null && html`, <b>${money(p.pricePanel)}</b>`}</p>
    <button type="button" class="button plain" data-pick="${p.id}">Энэ хээгээр тооцоолох</button>
  </li>`)}</ul>
</section>

${works.length > 0 && html`<section class="wrap" id="works">
  <h2>Хийсэн ажил</h2>
  <ul class="works">${works.map((w) => html`<li><figure>
    <img src="${imageUrl(w.imageId)}" alt="${w.caption || 'Барьсан бетон хашаа'}" loading="lazy">
    ${w.caption && html`<figcaption>${w.caption}</figcaption>`}</figure></li>`)}</ul>
</section>`}

<section class="steps"><div class="wrap">
  <h2>Захиалга ингэж явна</h2>
  <ol>
    <li><h3>Захиалгаа илгээнэ</h3><p>Хэмжээ, утас, хаягаа үлдээнэ.</p></li>
    <li><h3>Бид залгаж тохирно</h3><p>Булан, хаалга, газрын налууг тодруулж, эцсийн үнийг хэлнэ.</p></li>
    <li><h3>Үйлдвэрлээд хүргэнэ</h3><p>Хүргэлт, угсралт хэрэгтэй бол захиалгадаа тэмдэглээрэй.</p></li>
  </ol>
</div></section>

<section class="ordering" id="order"><div class="wrap">
  <div class="summary"><h2>Таны хашаа</h2><div id="summary"></div><a href="#top">Хэмжээгээ өөрчлөх</a></div>
  <form id="orderForm" novalidate>
    <div class="field"><label for="name">Нэр</label><input id="name" name="name" autocomplete="name" maxlength="80"><p class="error" data-error="name"></p></div>
    <div class="field"><label for="phone">Утас</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20"><p class="error" data-error="phone"></p></div>
    <div class="field wide"><label for="place">Хашаа барих газрын хаяг</label><input id="place" name="place" autocomplete="street-address" maxlength="300"><p class="error" data-error="place"></p></div>
    <label class="check"><input type="checkbox" name="delivery"> Хүргэлт хэрэгтэй</label>
    <label class="check"><input type="checkbox" name="install"> Угсралт хэрэгтэй</label>
    <div class="field wide"><label for="note">Нэмэлт тайлбар (заавал биш)</label><textarea id="note" name="note" rows="3" maxlength="1000" placeholder="Хаалганы тоо, булан, хэзээ хэрэгтэй"></textarea></div>
    <p class="error wide" id="formError" role="alert"></p>
    <button class="button">Захиалга илгээх</button>
  </form>
</div></section>
</main>
<footer><div class="wrap">
  <p class="brand">${settings.name}</p>
  <div>${contact(settings)}</div>
  <a href="${adminHref}">Админ</a>
</div></footer>`;
}

function start(data) {
  const { settings, products } = data;
  document.title = `${settings.name} – Бетон хашаа захиалга`;
  if (!products.length) {
    app.innerHTML = html`<main class="wrap closed"><h1>${settings.name}</h1><p>Одоогоор захиалгын бараа алга.</p>${contact(settings)}<a href="${adminHref}">Админ</a></main>`;
    return;
  }
  app.innerHTML = page(data);

  const builder = $('#builder'), form = $('#orderForm'), svg = $('#scene');
  const draft = readDraft();
  const state = {
    product: products.find((p) => p.id === draft.productId) ?? products[1] ?? products[0],
    length: draft.length ?? 24,
    rows: draft.rows ?? 4,
  };
  for (const [key, value] of Object.entries(draft.form ?? {})) {
    const field = form.elements[key];
    if (field?.type === 'checkbox') field.checked = value;
    else if (field) field.value = value;
  }

  const formValues = () => ({
    name: form.elements.name.value,
    phone: form.elements.phone.value,
    place: form.elements.place.value,
    note: form.elements.note.value,
    delivery: form.elements.delivery.checked,
    install: form.elements.install.checked,
  });
  const remember = () => saveDraft({ productId: state.product.id, length: state.length, rows: state.rows, form: formValues() });

  function drawHeights() {
    const options = rowOptions(state.product);
    if (!options.includes(state.rows)) state.rows = options.reduce((a, b) => (Math.abs(b - state.rows) < Math.abs(a - state.rows) ? b : a));
    $('#heights').innerHTML = html`${options.map((rows) => html`<label><input type="radio" name="rows" value="${rows}" ${rows === state.rows && raw('checked')}><span>${calc(state.product, 1, rows).height}</span></label>`)}`;
  }

  function update() {
    const { product, length, rows } = state;
    const sum = calc(product, length, rows);
    scene(svg, product, length, sum, rows);
    const total = sum.total == null
      ? html`<p>Үнийг холбогдоод хэлнэ.</p>`
      : html`<p>Ойролцоо үнэ <b>${money(sum.total)}</b></p>`;
    $('#sum').innerHTML = html`<p class="count"><b>${num(sum.panels)}</b> хавтан, <b>${num(sum.posts)}</b> багана</p>${total}`;
    $('#summary').innerHTML = html`<dl>
      <dt>Хээ</dt><dd>${product.name}</dd>
      <dt>Урт</dt><dd>${length} м</dd>
      <dt>Өндөр</dt><dd>${sum.height} м</dd>
      <dt>Хавтан</dt><dd>${num(sum.panels)} ш</dd>
      <dt>Багана</dt><dd>${num(sum.posts)} ш</dd>
      ${sum.total != null && html`<dt>Ойролцоо үнэ</dt><dd>${money(sum.total)}</dd>`}
    </dl><p>Шулуун шугамаар тооцсон. Булан, хаалга нэмэгдвэл баганын тоо өөрчлөгдөнө.</p>`;
    remember();
  }

  function pick(id) {
    state.product = products.find((p) => p.id === Number(id));
    builder.elements.productId.value = id;
    if (products.length === 1) $('[name=productId]', builder).checked = true;
    drawHeights();
    update();
  }

  const setLength = (value, rewrite) => {
    const n = Math.round(Number(value) * 10) / 10;
    const valid = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, n || MIN_LENGTH));
    if (rewrite) $('#length').value = valid;
    if (rewrite || n === valid) {
      state.length = valid;
      update();
    }
  };

  builder.addEventListener('input', ({ target }) => {
    if (target.name === 'productId') pick(target.value);
    if (target.name === 'rows') { state.rows = Number(target.value); update(); }
    if (target.name === 'length') setLength(target.value);
  });
  builder.addEventListener('change', ({ target }) => target.name === 'length' && setLength(target.value, true));
  builder.addEventListener('submit', (event) => event.preventDefault());
  builder.addEventListener('click', ({ target }) => {
    const step = Number(target.dataset.step);
    if (step) setLength(state.length + step * state.product.panelW, true);
  });
  $$('[data-pick]').forEach((button) => button.addEventListener('click', () => {
    pick(button.dataset.pick);
    $('#top').scrollIntoView();
  }));

  form.addEventListener('input', remember);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = { ...formValues(), productId: state.product.id, length: state.length, rows: state.rows };
    const { errors } = cleanOrder(input, products);
    showErrors(form, errors);
    $('#formError').textContent = '';
    if (errors) return;
    const button = $('.button', form);
    button.disabled = true;
    button.textContent = 'Илгээж байна…';
    try {
      const { number } = await api('POST', 'orders', input);
      form.reset();
      remember();
      form.outerHTML = html`<div class="done" id="done" tabindex="-1"><h2>Захиалга № ${number} хүлээн авлаа</h2>
        <p>Бид ${input.phone} дугаар руу залгаж, үнэ болон хугацааг тохирно.</p>
        ${settings.phone && html`<p>Яаралтай бол <a href="${tel(settings.phone)}">${settings.phone}</a> руу залгаарай.</p>`}</div>`;
      $('#done').focus();
    } catch (error) {
      showErrors(form, error.errors);
      $('#formError').textContent = error.message;
      button.disabled = false;
      button.textContent = 'Захиалга илгээх';
    }
  });

  $('#length').value = state.length;
  pick(state.product.id);
  let width = svg.clientWidth;
  new ResizeObserver(() => {
    if (svg.isConnected && svg.clientWidth !== width) { width = svg.clientWidth; update(); }
  }).observe(svg);
}

let shown;
async function route() {
  const view = wantsAdmin() ? 'admin' : 'site';
  if (view === shown) return;
  shown = view;
  document.body.className = view;
  try {
    if (view === 'admin') {
      await (await import('./admin.js')).openAdmin(app);
    } else {
      start(await api('GET', 'site'));
      const id = location.hash.slice(1);
      if (id) document.getElementById(id)?.scrollIntoView();
    }
  } catch (error) {
    shown = null;
    if (!(error instanceof ApiError)) console.error(error);
    const message = error instanceof ApiError ? error.message : 'Хуудсыг нээж чадсангүй.';
    app.innerHTML = html`<div class="loading"><p>${message}</p><button class="button" id="retry">Дахин оролдох</button></div>`;
    $('#retry').addEventListener('click', route);
  }
}
addEventListener('hashchange', route);
route();
