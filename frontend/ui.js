// Аюулгүй HTML бичих туслах: оруулсан утга бүрийг автоматаар цэвэрлэнэ.
class Safe extends String {}
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const put = (v) => (Array.isArray(v) ? v.map(put).join('') : v instanceof Safe ? String(v) : v === false ? '' : esc(v));

export const raw = (s) => new Safe(s);
export const html = (parts, ...values) => raw(parts.reduce((out, part, i) => out + put(values[i - 1]) + part));
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Формын алдааг талбар бүрийн доор харуулж, эхнийх рүү нь очно. */
export function showErrors(form, errors = {}) {
  let first;
  for (const slot of $$('[data-error]', form)) {
    const message = errors[slot.dataset.error] ?? '';
    const field = form.elements[slot.dataset.error];
    slot.textContent = message;
    field?.setAttribute?.('aria-invalid', String(Boolean(message)));
    if (message) first ??= field;
  }
  first?.focus?.();
}
