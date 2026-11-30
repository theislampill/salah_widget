'use strict';
// P1 pixel metrics (issue 140 §G.0). Pure functions over decoded PNGs ({width,height,data}) + geometry (CSS px) + dpr.
const DEC = new Float64Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; DEC[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }
const Yof = (d, i) => .2126 * DEC[d[i]] + .7152 * DEC[d[i + 1]] + .0722 * DEC[d[i + 2]];
const Lstar = Y => Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : (24389 / 27) * Y;
function Yplane(img) { const n = img.width * img.height, out = new Float64Array(n); for (let p = 0; p < n; p++) out[p] = Yof(img.data, 4 * p); return out; }
function median(a) { if (!a.length) return NaN; const s = Float64Array.from(a).sort(); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function pct(a, p) { if (!a.length) return NaN; const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; }
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
// device-pixel geometry
function dev(g, dpr) { return { cx: g.cx * dpr, cy: g.cy * dpr, R: g.R * dpr }; }
function radiusMap(img, G) { const W = img.width, H = img.height, r = new Float64Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) r[y * W + x] = Math.hypot(x + .5 - G.cx, y + .5 - G.cy) / G.R; return r; }
// G0: median Y within r < 0.9R of the f=0.01 calendar capture (same scene, engine, DPR)
function offsetG0(imgNew, G) { const Y = Yplane(imgNew), r = radiusMap(imgNew, G), v = []; for (let p = 0; p < Y.length; p++) if (r[p] < .9) v.push(Y[p]); return median(v); }
// masks from the same-altitude reference capture
function masks(imgRef, G, G0) {
  const Y = Yplane(imgRef), r = radiusMap(imgRef, G), yv = [];
  for (let p = 0; p < Y.length; p++) if (r[p] < .95) yv.push(Y[p] - G0);
  const p95 = pct(yv, .95), lit = [], dark = [];
  for (let p = 0; p < Y.length; p++) { const y = Y[p] - G0; if (r[p] < .95 && y >= .5 * p95) lit.push(p); if (r[p] < .92 && y <= .05 * p95) dark.push(p); }
  return { p95, lit, dark, G0 };
}
// sky region: annulus 1.08–outer R ∩ card inset 8 px (device) ∩ allowed-by-hit-test list (from lib.skyAllowMask) ∖ .h rects grown 2 px
function skyRegion(img, G, dpr, allow, hRects, outer) {
  const W = img.width, H = img.height, inset = 8 * dpr, allowSet = allow ? new Set(allow) : null, out = [];
  const grown = (hRects || []).map(r => [(r.x - 2) * dpr, (r.y - 2) * dpr, (r.x + r.w + 2) * dpr, (r.y + r.h + 2) * dpr]);
  for (let y = Math.ceil(inset); y < H - inset; y++) for (let x = Math.ceil(inset); x < W - inset; x++) {
    const rr = Math.hypot(x + .5 - G.cx, y + .5 - G.cy) / G.R; if (rr < 1.08 || rr > outer) continue;
    if (grown.some(b => x + .5 >= b[0] && x + .5 <= b[2] && y + .5 >= b[1] && y + .5 <= b[3])) continue;
    const p = y * W + x; if (allowSet && !allowSet.has(p)) continue; out.push(p);
  }
  return out;
}
// P1 fallback ladder: outer 1.30 → +0.1R steps to 1.6R; then drop the element exclusion (clipped annulus median).
function sky(img, G, dpr, allow, hRects) {
  const need = dpr === 1 ? 600 : 2400; let region = null, outer = 1.30, fallback = 'none';
  for (const o of [1.30, 1.40, 1.50, 1.60]) { outer = o; region = skyRegion(img, G, dpr, allow, hRects, o); if (region.length >= need) break; }
  if (outer > 1.30) fallback = 'outer-' + outer.toFixed(2);
  if (region.length < need) { region = skyRegion(img, G, dpr, null, [], 1.6); fallback = 'no-element-exclusion'; if (region.length < need) return { inconclusive: true, n: region.length, fallback }; }
  const Y = Yplane(img), W = img.width, vals = region.map(p => Y[p]);
  const left = region.filter(p => (p % W) + .5 < G.cx).map(p => Y[p]), lower = region.filter(p => ((p / W) | 0) + .5 > G.cy).map(p => Y[p]);
  const oct = Array.from({ length: 8 }, () => []); for (const p of region) { const a = Math.atan2(((p / W) | 0) + .5 - G.cy, (p % W) + .5 - G.cx); oct[((Math.floor((a + Math.PI) / (Math.PI / 4))) % 8 + 8) % 8].push(Y[p]); }
  const octMin = dpr === 1 ? 40 : 160, octL = oct.filter(o => o.length >= octMin).map(o => Lstar(median(o)));
  return { n: region.length, outer, fallback, Y: median(vals), L: Lstar(median(vals)), Lleft: left.length ? Lstar(median(left)) : null, Llower: lower.length ? Lstar(median(lower)) : null,
    gradientSpread: octL.length ? Math.max(...octL) - Math.min(...octL) : null, octants: octL.length };
}
function cellMetrics(img, M, G, skyRes) {
  const Y = Yplane(img), r = radiusMap(img, G);
  const litY = M.lit.map(p => Y[p]), darkY = M.dark.map(p => Y[p]), disc = []; for (let p = 0; p < Y.length; p++) if (r[p] < .9) disc.push(p);
  const d8 = disc.map(p => { const i = 4 * p; return (.2126 * img.data[i] + .7152 * img.data[i + 1] + .0722 * img.data[i + 2]); });
  const litL = litY.length ? Lstar(mean(litY)) : null, darkLs = darkY.map(Lstar);
  const net = litY.map(y => y - M.G0);
  return { nLit: litY.length, nDark: darkY.length, litL, darkL: darkY.length ? Lstar(mean(darkY)) : null, darkLsd: darkY.length ? sd(darkLs) : null,
    dLitSky: litL != null && skyRes && !skyRes.inconclusive ? litL - skyRes.L : null,
    litCV: net.length ? sd(net) / mean(net) : null,
    darkMaxOverMedian: darkY.length ? Math.max(...darkY) / median(darkY) : null,
    disc8: { median: median(d8), mean: mean(d8), max: Math.max(...d8) } };
}
// pixel diff with ROI classes; returns every changed outside device pixel for the F-OUT census
function diff(A, B, G, rois = {}) {
  if (A.width !== B.width || A.height !== B.height) return { sizeMismatch: [A.width, A.height, B.width, B.height] };
  const W = A.width, cls = { disc106: 0, outside106: 0 }, list = []; let maxd = 0, n = 0;
  for (const k of Object.keys(rois)) cls[k] = 0;
  for (let p = 0; p < W * A.height; p++) { const i = 4 * p; let d = 0, s = 0;
    for (let k = 0; k < 4; k++) { const e = B.data[i + k] - A.data[i + k]; if (Math.abs(e) > d) { d = Math.abs(e); s = e; } }
    if (!d) continue; n++; maxd = Math.max(maxd, d); const x = p % W, y = (p / W) | 0, rr = Math.hypot(x + .5 - G.cx, y + .5 - G.cy) / G.R;
    if (rr < 1.06) cls.disc106++; else cls.outside106++;
    for (const [k, b] of Object.entries(rois)) if (x >= b[0] && x < b[2] && y >= b[1] && y < b[3]) cls[k]++;
    if (rr >= 1.06) list.push({ x, y, d, s, limbDist: +((rr - 1) * G.R).toFixed(2) });
  }
  const bbox = list.reduce((box, {x, y}) => box
    ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]
    : [x, y, x, y], null);
  return { differing: n, maxDelta: maxd, classes: cls, outsideList: list, outsideBbox: bbox };
}
// F-INV-5: per-row 50 % crossing of (Y - dark median)/(lit median - dark median), rows through the disc
function terminatorCrossings(img, M, G) {
  const Y = Yplane(img), W = img.width, out = [];
  const litRows = new Map(), darkRows = new Map();
  for (const [indices, rows] of [[M.lit, litRows], [M.dark, darkRows]]) {
    for (const p of indices) {
      const y = Math.floor(p / W);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(Y[p]);
    }
  }
  for (const [y, samples] of litRows) {
    if (!darkRows.has(y)) continue;
    const lit = median(samples), dark = median(darkRows.get(y));
    if (!(lit > dark)) continue;
    const half = Math.sqrt(Math.max(0, (.9 * G.R) ** 2 - (y + .5 - G.cy) ** 2));
    const x0 = Math.max(0, Math.ceil(G.cx - half - .5));
    const x1 = Math.min(W - 1, Math.floor(G.cx + half - .5));
    const threshold = (lit + dark) / 2;
    for (let x = x0 + 1; x <= x1; x++) {
      const a = Y[y * W + x - 1], b = Y[y * W + x];
      if ((a < threshold && b >= threshold) || (a > threshold && b <= threshold)) {
        out.push({y, x: x - .5 + (threshold - a) / (b - a)});
        break;
      }
    }
  }
  return out;
}
// CIE L*a*b* under the sRGB D65 white, measured on the registered disc mask.
function deltaE(a, b, mask) {
  const lab = (data, p) => {
    const i = 4 * p, r = DEC[data[i]], g = DEC[data[i + 1]], b = DEC[data[i + 2]];
    const transform = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
    const x = transform((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
    const y = transform(0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
    const z = transform((0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  if (!mask.length) return null;
  const errors = mask.map(p => {
    const x = lab(a.data, p), y = lab(b.data, p);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  });
  return {mean: mean(errors), p95: pct(errors, 0.95), max: Math.max(...errors)};
}
module.exports = { DEC, Lstar, Yplane, median, pct, mean, sd, dev, radiusMap, offsetG0, masks, sky, cellMetrics, diff, terminatorCrossings, deltaE };
