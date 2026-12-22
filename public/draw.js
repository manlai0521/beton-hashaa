// Хашааны зураг: хавтангийн хээ болон нүүрний үзэгдэл.

const LIGHT = '#dfe1de', BASE = '#c3c7c4', MID = '#adb2b0', DARK = '#8d9493';

function stones() {
  const jitter = [5, -7, 8, -4, 6, -8, 3, 7, -5, 4, -6, 8, -3, 5, -7, 6, -4, 3];
  const cols = [0, 38, 76, 118, 158, 200], lines = [0, 26, 50];
  const at = (c, r) => [
    cols[c] + (c && c < 5 ? jitter[(c * 3 + r * 7) % 18] : 0),
    lines[r] + (r === 1 ? jitter[(c * 5 + 2) % 18] * 0.7 : 0),
  ];
  const tones = [LIGHT, '#cfd2cf', '#d8dad7', '#c9cdca'];
  let out = '';
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
    const p = [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)];
    const mx = p.reduce((s, q) => s + q[0], 0) / 4, my = p.reduce((s, q) => s + q[1], 0) / 4;
    const pts = p.map(([x, y]) => `${(mx + (x - mx) * 0.86).toFixed(1)},${(my + (y - my) * 0.8).toFixed(1)}`).join(' ');
    out += `<polygon points="${pts}" fill="${tones[(c * 3 + r) % 4]}" stroke="${tones[(c * 3 + r) % 4]}" stroke-width="4" stroke-linejoin="round"/>`;
  }
  return out;
}

function bricks() {
  let out = '';
  for (let r = 0; r < 4; r++) for (let c = -1; c < 6; c++) {
    const x = Math.max(1, c * 36 + (r % 2 ? 18 : 0) + 1), end = Math.min(199, c * 36 + (r % 2 ? 18 : 0) + 35);
    if (end - x < 3) continue;
    out += `<rect x="${x}" y="${r * 12 + 2}" width="${end - x}" height="10" fill="${(r * 5 + c * 3) % 4 ? '#d3d6d3' : '#c8ccc9'}"/>`;
  }
  return out;
}

const ribs = () => Array.from({ length: 20 }, (_, i) =>
  `<path d="M${i * 10 + 2} 3h5v44h-5z" fill="#d3d6d3"/><path d="M${i * 10 + 7} 3h1.6v44h-1.6z" fill="${DARK}"/>`).join('');

const FACES = {
  flat: () => `<rect width="200" height="50" fill="#cdd0cd"/><path d="M0 0h200v2H0z" fill="${LIGHT}"/>`,
  brick: () => `<rect width="200" height="50" fill="${MID}"/>${bricks()}`,
  stone: () => `<rect width="200" height="50" fill="${DARK}"/>${stones()}`,
  rib: () => `<rect width="200" height="50" fill="${BASE}"/>${ribs()}`,
};

export const symbols = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(FACES)
  .map(([key, face]) => `<symbol id="face-${key}" viewBox="0 0 200 50" preserveAspectRatio="none">${face()}<path d="M0 48.6h200V50H0z" fill="#7d8584"/></symbol>`)
  .join('')}</svg>`;

const panel = (pattern, x, y, w, h) =>
  `<use href="#face-${pattern}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/>`;

const post = (x, top, bottom, w) => `<path d="M${x} ${top}h${w}V${bottom}h${-w}z" fill="#b7bcb9"/>
<path d="M${x} ${top}h${w * 0.35}V${bottom}h${-w * 0.35}z" fill="#d9dcd9"/>
<path d="M${x - 2} ${top - 4}h${w + 4}v5h${-w - 4}z" fill="#e6e8e5"/>`;

/** Барааны зураг ороогүй үед харуулах хавтан. */
export function swatch(product) {
  const w = 200 * (product.panelW / 2), h = 100 * product.panelH;
  let out = '';
  for (let r = 0; r < 3; r++) out += panel(product.pattern, 14, 16 + r * h, w, h);
  return `<svg viewBox="0 0 ${w + 28} ${h * 3 + 16}" preserveAspectRatio="xMidYMax slice" role="img" aria-hidden="true">${out}
${post(0, 10, h * 3 + 16, 14)}${post(w + 14, 10, h * 3 + 16, 14)}</svg>`;
}

function ger(x, ground, s) {
  const w = 5.4 * s, wall = 1.45 * s, top = 2.45 * s, y = ground;
  return `<g transform="translate(${x} ${y})">
<path d="M${w * 0.62} ${-top * 0.9}v${-0.75 * s}h${0.13 * s}v${0.8 * s}z" fill="#5d6a72"/>
<path d="M0 0V${-wall}H${w}V0z" fill="#fbfcfb"/><path d="M${-0.08 * s} ${-wall}L${w * 0.4} ${-top}h${w * 0.2}L${w + 0.08 * s} ${-wall}z" fill="#eef1f0"/>
<path d="M${w * 0.4} ${-top}h${w * 0.2}l${0.18 * s} ${0.13 * s}H${w * 0.4 - 0.18 * s}z" fill="#c8502e"/>
<path d="M0 ${-wall}H${w}v${0.12 * s}H0z" fill="#1c4f9c"/></g>`;
}

const house = (x, y, s) => `<g transform="translate(${x} ${y})"><path d="M0 0V${-2.5 * s}H${4.6 * s}V0z" fill="#e9c98c"/>
<path d="M${-0.3 * s} ${-2.45 * s}L${2.3 * s} ${-3.75 * s}L${4.9 * s} ${-2.45 * s}z" fill="#2f7a5b"/>
<path d="M${0.7 * s} ${-2.1 * s}h${1.1 * s}v${1 * s}h${-1.1 * s}z M${2.8 * s} ${-2.1 * s}h${1.1 * s}v${1 * s}h${-1.1 * s}z" fill="#4f86ad"/></g>`;

const person = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#14222e">
<circle cx="0" cy="-1.58" r=".12"/><path d="M-.2 -1.3Q-.2 -1.42 0 -1.42T.2 -1.3L.24 -.72H.15L.13 -1.1V0H.02V-.68H-.02V0H-.13V-1.1L-.15 -.72H-.24z"/></g>`;

/** Нүүрний үзэгдэл. Хүн 1.7 м тул өндрийг нүдээр жишиж болно. */
export function scene(svg, product, length, sum, rows) {
  const W = svg.clientWidth || 360, H = svg.clientHeight || 280;
  const ground = H - 46, s = (ground - 34) / 3.35;
  const left = Math.max(16, (W - 1240) / 2) + 46;
  const pw = product.panelW * s, ph = product.panelH * s, postW = 0.15 * s;
  const top = ground - rows * ph;
  const shown = Math.min(sum.sections, Math.ceil((W - left) / pw) + 1);

  let fence = `<path d="M${left} ${top}h${shown * pw}V${ground}H${left}z" fill="${DARK}"/>`;
  for (let c = 0; c < shown; c++) for (let r = 0; r < rows; r++) fence += panel(product.pattern, left + c * pw, top + r * ph, pw, ph);
  for (let c = 0; c <= shown; c++) fence += post(left + c * pw - postW / 2, top - 5, ground + 3, postW);

  const end = left + sum.sections * pw, visibleEnd = Math.min(end, W);
  const tick = (x) => `M${x} ${ground + 14}v12`;
  const label = Math.min((left + visibleEnd) / 2, W - 50);
  const gerX = Math.min(left + 3.1 * s, W * 0.36);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `
<path d="M0 ${ground - 1.7 * s}Q${W * 0.14} ${ground - 3 * s} ${W * 0.3} ${ground - 2.1 * s}T${W * 0.62} ${ground - 2.5 * s}T${W} ${ground - 1.9 * s}V${ground}H0z" fill="#93bfdc"/>
<path d="M0 ${ground - 0.9 * s}Q${W * 0.25} ${ground - 1.9 * s} ${W * 0.5} ${ground - 1.2 * s}T${W} ${ground - 1.3 * s}V${ground}H0z" fill="#79abcc"/>
${ger(gerX, ground, s)}${W > 700 ? house(W * 0.66, ground, s) : ''}
<path d="M0 ${ground}H${W}V${H}H0z" fill="#fff"/>
${fence}${person(left + pw * 0.62, ground + 7, s)}
<path d="M${left - 20} ${top}V${ground}M${left - 26} ${top}h12M${left - 26} ${ground}h12" stroke="#14222e" stroke-width="2" fill="none"/>
<text x="${left - 28}" y="${(top + ground) / 2}" transform="rotate(-90 ${left - 28} ${(top + ground) / 2})" text-anchor="middle">${sum.height} м</text>
<path d="M${left} ${ground + 20}H${visibleEnd}${tick(left)}${end <= W ? tick(end) : ''}" stroke="#14222e" stroke-width="2" fill="none"/>
<rect x="${label - 40}" y="${ground + 8}" width="80" height="26" fill="#fff"/>
<text x="${label}" y="${ground + 26}" text-anchor="middle">${length} м</text>`;
  svg.setAttribute('aria-label', `${product.name}, урт ${length} м, өндөр ${sum.height} м хашааны зураг`);
}
