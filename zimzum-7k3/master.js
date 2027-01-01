/* המומחה המוזיקלי: מקשיב לזמזום, אומר מה אפשר לשפר, ומשפץ את ההקלטה עצמה.
   הוא לא יודע איך השיר אמור להישמע. הוא מיישר כל צליל לתו הקרוב אליו, ושומר על הקול ועל הרעד הטבעי. */
(function (root) {
  const SR = 16000, FR = 50, med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  /* קו הגובה ← צלילים נפרדים: {a, z, m} בנקודות של חמישים בשנייה */
  function notes(p) {
    const o = []; let i = 0;
    while (i < p.length) {
      if (p[i] == null) { i++; continue; }
      let j = i + 1, cur = [p[i]];
      while (j < p.length && p[j] != null) { const m = med(cur.slice(-14)); if (Math.abs(p[j] - m) > .7 && [1, 2, 3].every(k => p[j + k] == null || Math.abs(p[j + k] - m) > .6)) break; cur.push(p[j]); j++; }
      o.push({ a: i, z: j, m: med(cur.length > 8 ? cur.slice(2, -2) : cur) }); i = j;
    }
    return o;
  }
  /* כמה כל צליל צריך לזוז, ביחס לכיוון הכללי של הזמזום עצמו */
  function plan(hum) {
    const N = notes(hum.p), long = N.filter(n => n.z - n.a >= 6); if (!long.length) return { N, off: 0, worst: 0, u: 0, key: 0 };
    /* מחפשים את הסולם שבו הזמזום הכי הגיוני, ומעדיפים צלילים ששייכים אליו */
    const MAJ = [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1], cost = (m, tune, key) => { const x = m - tune, lo = Math.floor(x); return [lo, lo + 1].map(t => ({ t, c: (x - t) ** 2 + (MAJ[(((t - key) % 12) + 12) % 12] ? 0 : .14) })).sort((a, b) => a.c - b.c); };
    let best = { c: 1e9 }; for (let u = 0; u < 20; u++) for (let key = 0; key < 12; key++) { let c = 0; for (const n of long) c += Math.min(30, n.z - n.a) * cost(n.m, u / 20, key)[0].c; if (c < best.c) best = { c, u: u / 20, key }; }
    let sum = 0, W = 0, worst = 0;
    for (const n of N) {
      if (n.z - n.a < 6) { n.fix = 0; continue; }
      const [f, g] = cost(n.m, best.u, best.key), e = n.m - best.u - f.t, w = n.z - n.a; sum += Math.abs(e) * w; W += w; worst = Math.max(worst, Math.abs(e));
      n.fix = -e * Math.min(1, (g.c - f.c) / .08);                // לא בטוחים לאיזה תו התכוונו? כמעט לא נוגעים
    }
    return { N, off: sum / W, worst, u: best.u, key: best.key };
  }
  /* מה המומחה שם לב אליו. הכול נמדד מההקלטה */
  function listen(hum, raw) {
    const v = hum.p.filter(x => x != null), P = plan(hum), sec = hum.p.length / FR, m = med(v), spread = v.reduce((s, x) => s + Math.abs(x - m), 0) / v.length;
    let gaps = 0; for (let i = 1; i < hum.p.length; i++) if (hum.p[i] == null && hum.p[i - 1] != null) gaps++;
    const say = raw < .012 ? 'quiet' : spread < .6 ? 'flat' : sec < 2.5 ? 'short' : gaps > sec * 1.6 ? 'broken' : P.off > .17 || P.worst > .38 ? 'tune' : 'good';
    return { say, off: P.off, worst: P.worst, gaps, sec, fixable: P.off > .05 };
  }
  /* שינוי גובה עדין על ההקלטה עצמה: מזיזים מחזורי קול שלמים, בלי ליצור קול חדש */
  function shift(d, period, ratio, body = 1) {
    const marks = []; let t = 0;
    while (t < d.length) {
      const T = period(t), R = Math.round(T * (marks.length ? .22 : .5)); let b = Math.round(t), bv = -1e9;
      if (T) for (let i = Math.max(0, Math.round(t) - R); i <= Math.min(d.length - 1, Math.round(t) + R); i++) if (d[i] > bv) { bv = d[i]; b = i; }
      const last = marks[marks.length - 1]; if (last && b <= last.t) b = last.t + 40; marks.push({ t: b, T: T || 100, v: !!T }); t = b + (T || 100);
    }
    const out = new Float32Array(d.length), nor = new Float32Array(d.length); let s = marks.length ? marks[0].t : 0, k = 0;
    while (s < d.length) {
      while (k + 1 < marks.length && Math.abs(marks[k + 1].t - s) <= Math.abs(marks[k].t - s)) k++;
      const g = marks[k], L = Math.round(g.T), c = Math.round(s), r = g.v ? ratio(s) : 1;
      const H = Math.round(L / body); for (let i = -H; i <= H; i++) { const w = .5 + .5 * Math.cos(Math.PI * i / H), q = c + i, x = g.t + i * body, u = Math.floor(x), m = x - u; if (q >= 0 && q < d.length) { out[q] += ((d[u] || 0) * (1 - m) + (m ? (d[u + 1] || 0) * m : 0)) * w; nor[q] += w; } }
      s += (k + 1 < marks.length ? marks[k + 1].t - g.t : g.T) / r;
    }
    for (let i = 0; i < d.length; i++) out[i] /= Math.max(.5, nor[i]); return out;
  }
  function polish(rec, hum) {
    const { N } = plan(hum), n = hum.p.length, fx = new Float32Array(n); for (const o of N) for (let i = o.a; i < o.z; i++) fx[i] = o.fix * .9;
    const sm = Array.from(fx, (_, i) => { let s = 0, c = 0; for (let k = -2; k <= 2; k++) if (hum.p[i + k] != null) { s += fx[i + k]; c++; } return c ? s / c : 0; });
    /* עוצמה אחידה יותר בין צלילים */
    const lv = N.map(o => { let s = 0, c = 0; for (let i = Math.round((rec.lead + o.a / FR) * SR); i < (rec.lead + o.z / FR) * SR && i < rec.d.length; i++) { s += rec.d[i] ** 2; c++; } return Math.sqrt(s / (c || 1)); }), ref = med(lv);
    const gn = new Float32Array(n).fill(1); N.forEach((o, k) => { const g = Math.max(.7, Math.min(1.6, Math.sqrt(ref / (lv[k] || ref)))); for (let i = o.a; i < o.z; i++) gn[i] = g; });
    const at = t => { const k = Math.round((t / SR - rec.lead) * FR); return hum.p[k] ?? hum.p[k - 1] ?? hum.p[k + 1] ?? null; };
    const d = shift(rec.d, t => { const p = at(t); return p == null ? 0 : SR / (440 * 2 ** ((p - 69) / 12)); }, t => { const k = Math.max(0, Math.min(n - 1, Math.round((t / SR - rec.lead) * FR))); return 2 ** (sm[k] / 12); });
    let g = 1, mx = 0; for (let i = 0; i < d.length; i++) { const k = Math.max(0, Math.min(n - 1, Math.round((i / SR - rec.lead) * FR))); g += (gn[k] - g) * .0012; d[i] *= g; mx = Math.max(mx, Math.abs(d[i])); }
    if (mx > .95) for (let i = 0; i < d.length; i++) d[i] *= .95 / mx;
    return { rec: { d, lead: rec.lead }, hum: { ...hum, p: hum.p.map((v, i) => v == null ? v : v + sm[i]) } };
  }
  /* החלפת קול בתוך הטלפון, בחינם ובלי לשלוח כלום: מזיזים את הגובה ואת גודל הגרון יחד. המנגינה לא משתנה.
     to = הגובה האמצעי של הקול החדש, body = גודל הגרון (קטן מ־1 = גרון גדול) */
  const CAST = { man: { to: 51, body: .84 }, woman: { to: 60, body: 1.17 }, kid: { to: 68, body: 1.32 }, giant: { to: 42, body: .74 }, deep: { by: -3, body: .87 }, light: { by: 3, body: 1.13 } };
  function morph(rec, hum, who) {
    const { to, body, by = Math.round(to - med(hum.p.filter(v => v != null))) } = CAST[who], n = hum.p.length, r = 2 ** (by / 12), at = t => { const k = Math.round((t / SR - rec.lead) * FR); return hum.p[k] ?? hum.p[k - 1] ?? hum.p[k + 1] ?? null; };
    const d = shift(rec.d, t => { const p = at(t); return p == null ? 0 : SR / (440 * 2 ** ((p - 69) / 12)); }, () => r, body), pw = a => { let m = 0, e = 0, c = 0; for (const v of a) m = Math.max(m, Math.abs(v)); for (const v of a) if (Math.abs(v) > m * .05) { e += v * v; c++; } return [Math.sqrt(e / (c || 1)), m]; }, [e, m] = pw(d), g = Math.min(.18 / (e || 1), .95 / (m || 1));
    for (let i = 0; i < d.length; i++) d[i] *= g; return { rec: { d, lead: rec.lead }, hum: { ...hum, p: hum.p.map(v => v == null ? v : v + by) }, by };
  }
  /* קול חדש על המנגינה של המזמזם. שירות ההמרה מזיז את המרחקים בין הצלילים, אז מחזירים כל רגע לגובה המקורי,
     חוץ מהזזה אחת קבועה שמתאימה לקול החדש. d = ההקלטה המומרת, want = הזמזום המקורי, lead = איפה הוא מתחיל */
  function dub(d, want, lead) {
    const h = root.Hum.analyze(d, SR); if (!h) return null; const n = Math.ceil(d.length / SR * FR), B = new Array(n).fill(null), A = new Array(n).fill(null), o = Math.round(lead * FR), f = Math.round(h.from * FR);
    h.p.forEach((v, i) => { if (f + i < n) B[f + i] = v; }); want.p.forEach((v, i) => { if (o + i < n) A[o + i] = v; }); let best = null;
    for (let s = -15; s <= 15; s++) {
      const x = [], y = []; A.forEach((v, i) => { const w = B[i + s]; if (v != null && w != null) { x.push(v); y.push(w); } }); if (x.length < 25) continue;
      const mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length; let a = 0, b = 1e-9, c = 1e-9; x.forEach((v, i) => { a += (v - mx) * (y[i] - my); b += (v - mx) ** 2; c += (y[i] - my) ** 2; });
      const r = a / Math.sqrt(b * c); if (!best || r > best.r) best = { s, r, c: med(y.map((v, i) => v - x[i])) };
    }
    if (!best || best.r < .5) return null; let last = 0;
    const fx = B.map((v, i) => { const w = A[i - best.s]; return v == null || w == null ? last : (last = Math.max(-9, Math.min(9, w + best.c - v))); }), sm = fx.map((_, i) => { let s = 0, c = 0; for (let k = -2; k <= 2; k++) if (fx[i + k] != null) { s += fx[i + k]; c++; } return s / c; }), K = t => Math.max(0, Math.min(n - 1, Math.round(t / SR * FR)));
    const q = shift(d, t => { const v = B[K(t)]; return v == null ? 0 : SR / (440 * 2 ** ((v - 69) / 12)); }, t => 2 ** (sm[K(t)] / 12));
    let e = 0, m = 0, mx = 0; for (const v of q) mx = Math.max(mx, Math.abs(v)); for (const v of q) if (Math.abs(v) > mx * .05) { e += v * v; m++; } const g = Math.min(.18 / (Math.sqrt(e / (m || 1)) || 1), .95 / (mx || 1)); for (let i = 0; i < q.length; i++) q[i] *= g;
    return { rec: { d: q, lead: Math.max(0, lead + best.s / FR) }, hum: { p: want.p.map(v => v == null ? v : v + best.c), e: [...want.e] }, r: best.r };
  }
  root.Master = { dub, morph, CAST, mid: med, notes, plan, listen, polish, shift };
})(typeof window === 'undefined' ? globalThis : window);
