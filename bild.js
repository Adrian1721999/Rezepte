/* Screenshots auswerten: Foto finden, Emojis ausblenden, Textzeilen ordnen, Bild aufhübschen */
(function () {
'use strict';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
function toCanvas(im) { // sehr große Fotos verkleinern, iPhones haben ein Limit
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, 2600 / Math.max(w, h)), c = canvas(w * k, h * k), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c;
}

/* Wo ist im Screenshot ein Foto oder Video, wo nur Text auf glattem Hintergrund? */
function analyse(c) {
  const W = c.width, H = c.height, p = c.getContext('2d').getImageData(0, 0, W, H).data, tall = H / W > 1.9;
  const cnt = new Map(), step = Math.max(1, Math.floor(W / 150));
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) { const i = (y * W + x) * 4, k = (p[i] >> 3) << 10 | (p[i + 1] >> 3) << 5 | p[i + 2] >> 3; cnt.set(k, (cnt.get(k) || 0) + 1); }
  const top = [...cnt].sort((a, b) => b[1] - a[1])[0][0], bg = [(top >> 10) * 8 + 4, (top >> 5 & 31) * 8 + 4, (top & 31) * 8 + 4];
  let best = [0, 0], start = -1, gap = 0;
  const maxGap = H * .02;
  for (let y = 0; y < H; y += 2) {
    let same = 0, n = 0;
    for (let x = 0; x < W; x += step) { const i = (y * W + x) * 4; n++; if (Math.abs(p[i] - bg[0]) < 10 && Math.abs(p[i + 1] - bg[1]) < 10 && Math.abs(p[i + 2] - bg[2]) < 10) same++; }
    if (same / n < .45) { if (start < 0) start = y; gap = 0; if (y - start > best[1] - best[0]) best = [start, y]; }
    else if (start >= 0 && (gap += 2) > maxGap) { start = -1; gap = 0; }
  }
  const share = (best[1] - best[0]) / H, res = { bg, tall, band: null, full: false, crop: null };
  if (!tall || share < .2) return res;
  res.band = best; res.full = share > .55;
  // Reel im Vollbild: Leiste oben, Symbole rechts und Text unten aussparen. Beitrag: nur das Foto selbst.
  const a = res.full ? { x: 0, y: H * .14, w: W * .855, h: H * .62 } : { x: 0, y: best[0], w: W, h: best[1] - best[0] };
  const w = Math.min(a.w, a.h * 4 / 3), h = w * 3 / 4;
  res.crop = { x: a.x + (a.w - w) / 2, y: a.y + (a.h - h) * (res.full ? .28 : .5), w, h };
  return res;
}

/* Bunte Flecken in Emoji-Größe mit Hintergrundfarbe übermalen */
function maskEmoji(c, bg) {
  const W = c.width, H = c.height, x = c.getContext('2d'), p = x.getImageData(0, 0, W, H).data;
  const s = Math.max(2, Math.round(W / 230)), gw = Math.ceil(W / s), gh = Math.ceil(H / s), on = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let n = 0, m = 0;
    for (let yy = gy * s; yy < Math.min(H, gy * s + s); yy++) for (let xx = gx * s; xx < Math.min(W, gx * s + s); xx++) { const i = (yy * W + xx) * 4; m++; if (Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) > 60) n++; }
    if (n / m > .25) on[gy * gw + gx] = 1;
  }
  x.fillStyle = `rgb(${bg})`;
  for (let i = 0; i < on.length; i++) if (on[i] === 1) {
    let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0, n = 0; const st = [i]; on[i] = 2;
    while (st.length) {
      const j = st.pop(), jx = j % gw, jy = (j - jx) / gw; n++;
      x0 = Math.min(x0, jx); x1 = Math.max(x1, jx); y0 = Math.min(y0, jy); y1 = Math.max(y1, jy);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = jx + dx, ny = jy + dy; if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && on[ny * gw + nx] === 1) { on[ny * gw + nx] = 2; st.push(ny * gw + nx); } }
    }
    const w = (x1 - x0 + 1) * s, h = (y1 - y0 + 1) * s, fill = n / ((x1 - x0 + 1) * (y1 - y0 + 1));
    if (h < W * .016 || h > W * .08 || w < W * .012 || !(w < W * .08 && fill > .3 || fill > .7)) continue;
    const bw = Math.max(w + 6, W * .046), bh = Math.max(h + 6, W * .046);
    x.fillRect(x0 * s + w / 2 - bw / 2, y0 * s + h / 2 - bh / 2, bw, bh);
  }
}

/* Bild für die Texterkennung: ohne Foto, Statusleiste und Emojis, schwarz auf weiß, groß genug */
function forOcr(src, info) {
  const c = canvas(src.width, src.height), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0); x.fillStyle = `rgb(${info.bg})`;
  if (info.tall) x.fillRect(0, 0, c.width, c.height * .055);
  if (info.band) x.fillRect(0, info.band[0], c.width, info.band[1] - info.band[0] + 2);
  maskEmoji(c, info.bg);
  const k = Math.min(clamp(1500 / c.width, 1, 2.5), Math.sqrt(12e6 / (c.width * c.height))), o = canvas(c.width * k, c.height * k), g = o.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height);
  const d = g.getImageData(0, 0, o.width, o.height), p = d.data, inv = info.bg[0] * .3 + info.bg[1] * .59 + info.bg[2] * .11 < 110;
  for (let i = 0; i < p.length; i += 4) { const v = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; p[i] = p[i + 1] = p[i + 2] = inv ? 255 - v : v; }
  g.putImageData(d, 0, 0); return o;
}

/* Ergebnis der Texterkennung -> Zeilen {t, wrap}; wrap = Fortsetzung der Zeile davor */
const HEADER = /^[^\p{L}]*(?:gespeichert|beitr[aä]ge?|reels?|kommentare|entdecken|für dich|posts?|saved|explore)[^\p{L}]*$/iu;
const UI = /^[^\p{L}]*(?:kommentar hinzufügen.*|gefällt .{1,40}|.{0,30}antworten|übersetzung anzeigen|(?:alle )?[\d.]+ kommentare ansehen|vor \d+ (?:minuten?|stunden?|tag(?:en)?|wochen?)|weniger|mehr)[^\p{L}]*$/iu;
function lines(data, W, H, info) {
  let ls = [];
  (data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => {
    const ws = l.words.filter(w => w.text.trim()); if (!ws.length) return;
    const t = ws.map(w => w.text).join(' ');
    if (/[\p{L}\p{N}]/u.test(t)) ls.push({ t, ws, conf: l.confidence, x0: ws[0].bbox.x0, x1: ws[ws.length - 1].bbox.x1, y0: l.bbox.y0, y1: l.bbox.y1, h: l.bbox.y1 - l.bbox.y0 });
  })));
  ls.sort((a, b) => a.y0 - b.y0);
  let head = -1;
  if (info.tall) { ls.forEach((l, i) => { if (l.y1 < H * .16 && HEADER.test(l.t)) head = i; }); ls = ls.slice(head + 1); }
  ls = ls.filter(l => !UI.test(l.t));
  if (info.tall && ls.length > 3) { // am Rand angeschnittene Zeilen sind nicht lesbar
    const med = ls.map(l => l.h).sort((a, b) => a - b)[ls.length >> 1], cut = l => l.h < med * .68 || l.conf < 55;
    if (cut(ls[0])) ls.shift();
    if (cut(ls[ls.length - 1])) ls.pop();
  }
  if (!ls.length) return [];
  // Nutzername vor der Beschreibung
  if (head >= 0) ls[0].t = ls[0].t.replace(/^[a-z0-9._]{4,30}\s+(?:[^\p{L}\p{N}\s]+\s+)?(?=\p{Lu})/u, '');
  const right = W - Math.min(W * .08, Math.min(...ls.map(l => l.x0)));
  return ls.map((l, i) => {
    const a = ls[i - 1], first = l.ws[0].bbox;
    const near = a && l.y0 - a.y1 < a.h * 1.1, wrap = !!near && a.x1 + a.h * .22 + (first.x1 - first.x0) > right && !/^(?:[•\-–*]|\d+[.)])/.test(l.t);
    return { t: l.t, wrap };
  });
}

/* Foto dezent verbessern: Kontrast, Helligkeit, Farbe, Schärfe */
function enhance(src, area) {
  const W = src.width, H = src.height, c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
  const a = area || { x: 0, y: 0, w: W, h: H }, q = x.getImageData(Math.round(a.x), Math.round(a.y), Math.max(1, Math.round(a.w)), Math.max(1, Math.round(a.h))).data, hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < q.length; i += 16) { hist[Math.round(q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11)]++; n++; }
  const pct = f => { let s = 0, i = 0; while (i < 255 && (s += hist[i]) < n * f) i++; return i; };
  const lo = Math.min(pct(.005), 14), hi = Math.max(pct(.995), 228), mid = clamp((pct(.5) - lo) / (hi - lo), .05, .95), gam = clamp(Math.log(.44) / Math.log(mid), .8, 1);
  const lut = new Float32Array(256); for (let i = 0; i < 256; i++) lut[i] = 255 * Math.pow(clamp((i - lo) / (hi - lo), 0, 1), gam);
  // Weichzeichnen durch Verkleinern, die Differenz schärft
  const s = canvas(W / 3, H / 3), b = canvas(W, H), sx = s.getContext('2d'), bx = b.getContext('2d', { willReadFrequently: true });
  sx.imageSmoothingQuality = bx.imageSmoothingQuality = 'high'; sx.drawImage(src, 0, 0, s.width, s.height); bx.drawImage(s, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H), p = d.data, m = bx.getImageData(0, 0, W, H).data;
  for (let i = 0; i < p.length; i += 4) {
    const l = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11, lb = m[i] * .3 + m[i + 1] * .59 + m[i + 2] * .11, sharp = clamp((l - lb) * .3, -10, 10);
    const r = lut[p[i]], g = lut[p[i + 1]], u = lut[p[i + 2]], y = r * .3 + g * .59 + u * .11;
    p[i] = y + (r - y) * 1.05 + sharp; p[i + 1] = y + (g - y) * 1.05 + sharp; p[i + 2] = y + (u - y) * 1.05 + sharp;
  }
  x.putImageData(d, 0, 0); return c;
}
function cut(c, r) {
  const o = canvas(1000, 750), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 750); g.imageSmoothingQuality = 'high';
  g.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, 1000, 750); return o.toDataURL('image/jpeg', .85);
}
window.Bild = { toCanvas, analyse, forOcr, lines, enhance, cut };
})();
