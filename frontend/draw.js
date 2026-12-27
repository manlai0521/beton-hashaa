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

const GRADIENTS = `<defs>
<linearGradient id="g-felt"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f3f6f6"/><stop offset="1" stop-color="#c4d1d9"/></linearGradient>
<linearGradient id="g-glass" x2=".6" y2="1"><stop offset="0" stop-color="#cfe9f7"/><stop offset="1" stop-color="#5b93b8"/></linearGradient>
<linearGradient id="g-roof" y2="1" x2="0"><stop offset="0" stop-color="#3b8f6c"/><stop offset="1" stop-color="#25674c"/></linearGradient>
<linearGradient id="g-steppe" y2="1" x2="0"><stop offset="0" stop-color="#d5d9a2"/><stop offset="1" stop-color="#b3bd7f"/></linearGradient>
</defs>`;

// Гэр, байшин, модыг метрээр зурж, place() нэг дор томруулна. Гэрэл зүүн дээрээс тусна.
const place = (x, y, scale, drawing) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(2)})">${drawing}</g>`;

const GER = `<ellipse cx=".5" cy=".06" rx="3.1" ry=".2" fill="#8f9a5f" opacity=".6"/>
<path d="M.3 -2.5V-3.2h.14V-2.5z" fill="#4d5960"/><path d="M.25 -3.24h.24v.07h-.24z" fill="#333d43"/>
<path d="M.37 -3.32C.25 -3.42 .55 -3.46 .5 -3.58S.75 -3.68 .85 -3.7" fill="none" stroke="#fff" stroke-width=".13" stroke-linecap="round" opacity=".7"/>
<path d="M-2.7 -1.5V-.1Q0 .2 2.7 -.1V-1.5z" fill="url(#g-felt)"/>
<path d="M-2.7 -1Q0 -.72 2.7 -1M-2.7 -.55Q0 -.26 2.7 -.55" fill="none" stroke="#c9a566" stroke-width=".05"/>
<path d="M-2.86 -1.42Q-1.7 -2.12 -.56 -2.5H.56Q1.7 -2.12 2.86 -1.42Q0 -1.1 -2.86 -1.42z" fill="url(#g-felt)"/>
<path d="M-.5 -2.5Q-1.3 -2.05 -2 -1.34M.5 -2.5Q1.3 -2.05 2 -1.34" fill="none" stroke="#b5c3cc" stroke-width=".03"/>
<path d="M-.56 -2.5Q-1 -2.3 -1.55 -1.86L-.78 -1.98L0 -1.5L.78 -1.98L1.55 -1.86Q1 -2.3 .56 -2.5z" fill="#c8502e" stroke="#f0b64a" stroke-width=".05" stroke-linejoin="round"/>
<path d="M-.34 -2.2L0 -1.86L.34 -2.2" fill="none" stroke="#f0b64a" stroke-width=".05"/>
<path d="M-2.86 -1.42Q0 -1.1 2.86 -1.42" fill="none" stroke="#1c4f9c" stroke-width=".17"/>
<path d="M-2.8 -1.415Q0 -1.1 2.8 -1.415" fill="none" stroke="#fff" stroke-width=".05" stroke-dasharray=".12 .09"/>
<ellipse cy="-2.51" rx=".6" ry=".13" fill="#6f2f19"/><path d="M-.56 -2.52Q0 -2.92 .56 -2.52M-.28 -2.42Q-.12 -2.7 0 -2.72M.28 -2.42Q.12 -2.7 0 -2.72" fill="none" stroke="#d9772f" stroke-width=".05"/>
<ellipse cy="-2.51" rx=".6" ry=".13" fill="none" stroke="#d9772f" stroke-width=".06"/>
<path d="M-.56 -1.32H.56V.06H-.56z" fill="#e8a33c"/><path d="M-.47 -1.23H.47V.05H-.47z" fill="#c8502e"/>
<path d="M-.36 -1.12H-.05V-.62H-.36zM.05 -1.12H.36V-.62H.05zM-.36 -.5H-.05V-.06H-.36zM.05 -.5H.36V-.06H.05z" fill="#1c4f9c" stroke="#f0b64a" stroke-width=".035"/>`;

const win = (x, y, w, h) => `<path d="M${x - 0.09} ${y - 0.09}h${w + 0.18}v${h + 0.18}h${-w - 0.18}z" fill="#fff"/>
<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="url(#g-glass)"/><path d="M${x + w * 0.12} ${y + h}L${x + w * 0.5} ${y}h${w * 0.2}L${x + w * 0.32} ${y + h}z" fill="#fff" opacity=".35"/>
<path d="M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.32}h${w}" stroke="#fff" stroke-width=".06"/>
<path d="M${x - 0.16} ${y + h + 0.07}h${w + 0.32}v.09h${-w - 0.32}z" fill="#c9cfd0"/>`;

const HOUSE = `<ellipse cx="3.4" cy=".05" rx="3.7" ry=".18" fill="#8f9a5f" opacity=".6"/>
<path d="M4.1 -3.75h.5v1h-.5z" fill="#a4482f"/><path d="M4.38 -3.75h.22v1h-.22z" fill="#83351f"/><path d="M4.03 -3.84h.64v.13h-.64z" fill="#d8dcda"/>
<path d="M2.8 0V-2.3H6V0z" fill="#d6b277"/><path d="M0 0V-2.3L1.4 -3.4L2.8 -2.3V0z" fill="#f3dcab"/>
<path d="M0 -.6H2.8M0 -1H2.8M0 -1.4H2.8M0 -1.8H2.8M0 -2.2H2.8M.65 -2.6H2.15" stroke="#e2c68d" stroke-width=".03"/>
<path d="M2.8 -.6H6M2.8 -1H6M2.8 -1.4H6M2.8 -1.8H6" stroke="#c29d61" stroke-width=".03"/>
<path d="M2.8 -2.3H6v.24H2.8z" fill="#8c6a36" opacity=".45"/>
<path d="M-.05 -.24H2.8V.03H-.05z" fill="#b3b8b7"/><path d="M2.8 -.24H6.05V.03H2.8z" fill="#959c9b"/>
<path d="M1.4 -3.52H4.85L6.35 -2.14H3z" fill="url(#g-roof)"/>
<path d="M1.95 -3.52L3.53 -2.14M2.5 -3.52L4.06 -2.14M3.05 -3.52L4.6 -2.14M3.6 -3.52L5.13 -2.14M4.15 -3.52L5.67 -2.14" stroke="#1f5a42" stroke-width=".035"/>
<path d="M3 -2.14H6.35v.1H3z" fill="#eef1ef"/>
<path d="M-.28 -2.08L1.4 -3.44L3.08 -2.08" fill="none" stroke="#fff" stroke-width=".17"/><path d="M-.32 -2.17L1.4 -3.56L3.1 -2.17" fill="none" stroke="#2f7a5b" stroke-width=".09"/>
<circle cx="1.4" cy="-2.74" r=".25" fill="#fff"/><circle cx="1.4" cy="-2.74" r=".18" fill="url(#g-glass)"/>
${win(0.7, -1.95, 1.4, 1.05)}${win(3.25, -1.85, 0.95, 0.95)}${win(4.75, -1.85, 0.95, 0.95)}`;

const TREE = `<path d="M-.09 0V-.6H.09V0z" fill="#6d4d33"/><path d="M0 -3.3L.55 -2.2H.3L.8 -1.3H.5L1.05 -.4Q0 -.2 -1.05 -.4L-.5 -1.3H-.8L-.3 -2.2H-.55z" fill="#2c6b50"/>
<path d="M0 -3.3L.55 -2.2H.3L.8 -1.3H.5L1.05 -.4Q.5 -.28 .1 -.29z" fill="#1f5340"/>`;

const cloud = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0a16 16 0 0 1 4-31a26 26 0 0 1 48-8a20 20 0 0 1 33 12a14 14 0 0 1 3 27z" fill="#fff" opacity=".75"/>`;

const person = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#14222e">
<circle cx="0" cy="-1.58" r=".12"/><path d="M-.2 -1.3Q-.2 -1.42 0 -1.42T.2 -1.3L.24 -.72H.15L.13 -1.1V0H.02V-.68H-.02V0H-.13V-1.1L-.15 -.72H-.24z"/></g>`;

/** Нүүрний үзэгдэл. Хүн 1.7 м тул өндрийг нүдээр жишиж болно. */
export function scene(svg, product, length, sum, rows) {
  const W = svg.clientWidth || 360, H = svg.clientHeight || 280;
  const ground = H - 46, s = (ground - 26) / 4.1;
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
  // Өргөн дэлгэцэнд айл ойр, утсан дээр хоёулаа багтахаар арай хол, өндөрлөг дээр байна.
  const wide = W > 700, k = s * (wide ? 0.88 : 0.56), rise = (wide ? 0.8 : 1.45) * s;
  const yard = ground - rise, gerX = wide ? Math.max(left + 3.2 * s, W * 0.36) : W * 0.4, houseX = Math.max(gerX + 3.1 * k, W - 6.7 * k);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `
<path d="M0 ${ground - 1.7 * s}Q${W * 0.14} ${ground - 3 * s} ${W * 0.3} ${ground - 2.1 * s}T${W * 0.62} ${ground - 2.5 * s}T${W} ${ground - 1.9 * s}V${ground}H0z" fill="#93bfdc"/>
<path d="M0 ${ground - 0.9 * s}Q${W * 0.25} ${ground - 1.9 * s} ${W * 0.5} ${ground - 1.2 * s}T${W} ${ground - 1.3 * s}V${ground}H0z" fill="#79abcc"/>
${GRADIENTS}${cloud(W * 0.08, ground - 3.1 * s, wide ? 1 : 0.6)}${wide ? cloud(W * 0.5, ground - 3.5 * s, 0.75) : ''}
<path d="M0 ${yard + 6}Q${W * 0.22} ${yard - 14} ${W * 0.45} ${yard - 5}T${W} ${yard - 4}V${ground}H0z" fill="url(#g-steppe)"/>
${place(houseX - 0.5 * k, yard, k * 0.95, TREE)}${place(houseX + 6.9 * k, yard + 2, k * 0.8, TREE)}${place(gerX - 3.7 * k, yard + 4, k * 0.7, TREE)}
${place(houseX, yard + 5, k, HOUSE)}${place(gerX, yard + 8, k, GER)}
<path d="M0 ${ground}H${W}V${H}H0z" fill="#fff"/>
${fence}${person(left + pw * 0.62, ground + 7, s)}
<path d="M${left - 20} ${top}V${ground}M${left - 26} ${top}h12M${left - 26} ${ground}h12" stroke="#14222e" stroke-width="2" fill="none"/>
<text x="${left - 28}" y="${(top + ground) / 2}" transform="rotate(-90 ${left - 28} ${(top + ground) / 2})" text-anchor="middle">${sum.height} м</text>
<path d="M${left} ${ground + 20}H${visibleEnd}${tick(left)}${end <= W ? tick(end) : ''}" stroke="#14222e" stroke-width="2" fill="none"/>
<rect x="${label - 40}" y="${ground + 8}" width="80" height="26" fill="#fff"/>
<text x="${label}" y="${ground + 26}" text-anchor="middle">${length} м</text>`;
  svg.setAttribute('aria-label', `${product.name}, урт ${length} м, өндөр ${sum.height} м хашааны зураг`);
}
