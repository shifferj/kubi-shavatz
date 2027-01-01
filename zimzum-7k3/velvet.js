/* הצליל המלודי: לוקחים מההקלטה את המנגינה ואת גוון הקול של מי שזמזם, ובונים אותם מחדש נקיים, רכים ומחוברים.
   הקצב, סדר הצלילים והאורך נשארים. הכול בתוך הטלפון, בלי לשלוח כלום.
   מחזיר null כשאין מספיק צלילים ברורים, ואז נשארת ההקלטה כמו שהיא. */
(function (root) {
  const SR = 16000, FR = 50, H = 14;
  const med = a => { const s = a.filter(v => v === v && v != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* החלקה דו־כיוונית קצרה */
  function smooth(a, s) { const R = Math.ceil(s * 3), w = []; for (let k = -R; k <= R; k++) w.push(Math.exp(-k * k / (2 * s * s))); return Float64Array.from(a, (_, i) => { let x = 0, c = 0; for (let k = -R; k <= R; k++) { const j = clamp(i + k, 0, a.length - 1); x += a[j] * w[k + R]; c += w[k + R]; } return x / c; }); }
  /* צלילים נקיים: בלי רסיסים, בלי קפיצות אוקטבה שגויות, ועם חיבור במקום חורים קטנים */
  function tidy(hum) {
    const q = hum.p.map((v, i) => v == null ? null : med([-3, -2, -1, 0, 1, 2, 3].map(k => hum.p[i + k]))), all = root.Master.plan({ ...hum, p: q }).N.map(o => ({ a: o.a, z: o.z, m: o.m + (o.fix || 0) })), big = all.filter(o => o.z - o.a >= 8), K = [];
    for (const o of all) {
      const L = o.z - o.a, near = big.reduce((b, p) => !b || Math.abs(p.a - o.a) < Math.abs(b.a - o.a) ? p : b, null) || o, oct = 12 * Math.round((near.m - o.m) / 12);
      if (L < 9 && Math.abs(o.m - near.m) > 8 && Math.abs(o.m + oct - near.m) < 2) { const away = p => Math.max(p.a - o.z, o.a - p.z), by = big.reduce((b, p) => !b || away(p) < away(b) ? p : b, null); if (!K.length) continue; o.m = by && away(by) < 10 ? by.m : o.m + oct; }   // קפיצת אוקטבה קצרה היא טעות בקריאה: נצמדים לצליל השכן
      if (L < 4 || (L < 6 && Math.abs(o.m - near.m) > 5)) continue;
      const u = K[K.length - 1]; if (u && Math.abs(o.m - u.m) < .6 && o.a - u.z < 1) { const a = u.z - u.a; u.m = (u.m * a + o.m * L) / (a + L); u.z = o.z; continue; }
      K.push(o);
    }
    for (let i = 1; i < K.length; i++) { const a = K[i - 1], b = K[i], g = b.a - a.z; if (g > 0 && g <= 9) { b.gap = g; a.z = b.a = a.z + (g >> 1); } }
    return { K, q };
  }
  /* ההשמעה במשחק מחממת ומעמעמת את הקול, אז כאן מחזירים מראש את הבהירות שתיעלם */
  const LIFT = [[200, 0], [450, 6], [800, 8.5], [1300, 10], [2000, 13]], lift = z => { for (let i = 1; i < LIFT.length; i++) if (z < LIFT[i][0]) { const [a, u] = LIFT[i - 1], [b, v] = LIFT[i]; return 10 ** ((u + (v - u) * clamp((z - a) / (b - a), 0, 1)) / 20); } return 10 ** (13 / 20); };
  function make(rec, hum) {
    const x = rec.d, n = hum.p.length, { K, q } = tidy(hum), voiced = hum.p.filter(v => v != null).length, held = K.reduce((s, o) => s + o.z - o.a, 0); if (!K.length || held < voiced * .6) return null;
    /* קו הגובה: הצליל עצמו, עם רבע מהתנועה הטבעית */
    const T = new Float64Array(n).fill(NaN); for (const o of K) for (let i = o.a; i < o.z; i++) { const v = q[i] == null ? 0 : q[i] - o.m; T[i] = o.m + (Math.abs(v) < 1 ? .25 * v : 0); }
    const fill = a => { let l = -1; for (let i = 0; i < n; i++) if (a[i] === a[i]) { if (l < 0) for (let j = 0; j < i; j++) a[j] = a[i]; else for (let j = l + 1; j < i; j++) a[j] = a[l] + (a[i] - a[l]) * (j - l) / (i - l); l = i; } for (let j = l + 1; j < n; j++) a[j] = a[l]; return a; };
    fill(T);
    /* גוון הקול של מי שזמזם, נמדד בכל רגע בגובה האמיתי */
    const W = Math.round(.06 * SR), hw = Float64Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W)), A = [], tot = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const v = hum.p[i], s = Math.round((rec.lead + i / FR) * SR) - (W >> 1); if (v == null) { A.push(null); continue; } const f0 = 440 * 2 ** ((v - 69) / 12), r = [];
      for (let h = 1; h <= H; h++) { if (h * f0 > 7000) { r.push(0); continue; } const w = 2 * Math.PI * h * f0 / SR, c = 2 * Math.cos(w); let a = 0, b = 0; for (let k = 0; k < W; k++) { const y = (x[s + k] || 0) * hw[k] + c * a - b; b = a; a = y; } r.push(Math.sqrt(Math.max(0, a * a + b * b - c * a * b)) * 4 / W); }
      A.push(r); tot[i] = Math.sqrt(r.reduce((u, v) => u + v * v, 0));
    }
    const rel = (i, h) => A[i] && tot[i] ? A[i][h] / tot[i] : NaN, every = [...Array(n).keys()], loud = med(every.map(i => tot[i] || NaN)), B = [];
    for (let h = 0; h < H; h++) {
      const avg = med(every.map(i => rel(i, h))) || 0, b = new Float64Array(n).fill(NaN); for (const o of K) { const s = med(every.slice(o.a, o.z).map(i => rel(i, h))); for (let i = o.a; i < o.z; i++) b[i] = .5 * (s === s ? s : avg) + .5 * avg; }
      const r = 10 ** (-Math.max(0, h - 2) * 1.6 / 20); B.push(smooth(fill(b), 3).map(v => v * r));
    }
    /* עוצמה: קרובה בין הצלילים, נכנסת ברכות, ויורדת בכל מקום שבו הקול באמת נעצר, כדי שהקצב יישאר */
    const lv = new Float64Array(n);
    for (const o of K) {
      const own = med(every.slice(o.a, o.z).map(i => tot[i] || NaN)), l = own === own ? clamp(own / loud, .2, 2.5) ** .45 : 1, m = Math.min(4, (o.z - o.a) >> 1), low = o.gap ? .45 : .72;
      for (let i = o.a; i < o.z; i++) { const k = i - o.a, dip = own && k > 3 && o.z - i > 3 && tot[i] < own * .72 ? Math.max(.25, (tot[i] / (own * .72)) ** 1.3) : 1; lv[i] = l * (k < m ? low + (1 - low) * k / m : 1) * dip; }
    }
    const E = smooth(lv, 1.3), L = x.length, y = new Float64Array(L), at = (a, f) => { const k = clamp(f, 0, n - 1), i = Math.floor(k); return i + 1 < n ? a[i] + (a[i + 1] - a[i]) * (k - i) : a[i]; };
    /* רעד איטי ועדין, רק בצלילים ארוכים, וסטייה זעירה כמו של אדם */
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1, wob = smooth(Array.from({ length: n + 1 }, rnd), 12), ws = Math.sqrt(wob.reduce((s, v) => s + v * v, 0) / wob.length) || 1;
    const P = smooth(T, .9), ph = Math.PI * 2 / SR; const gain = new Float64Array(H); let a = 0, e = 0, b1 = 0, b2 = 0, k = 0, top = 0;
    for (let i = 0; i < L; i++) {
      const t = i / SR - rec.lead, f = t * FR; while (k + 1 < K.length && f >= K[k + 1].a) k++;
      const o = K[k], d = (o.z - o.a) / FR, s = t - o.a / FR, vib = d > .45 && s > .25 ? .16 * clamp((s - .25) / .3, 0, 1) * clamp((o.z / FR - t) / .1, 0, 1) * Math.sin(2 * Math.PI * 5.1 * s) : 0, hz = 440 * 2 ** ((at(P, f) + vib + .035 * at(wob, f) / ws - 69) / 12);
      a += hz * ph; const g = f < -1 || f > n ? 0 : at(E, f); e += (g - e) * .006; if (e < 1e-4) continue;
      if (i % 64 === 0 || !gain[0]) for (let h = 0; h < H; h++) gain[h] = lift(hz * (h + 1)); let v = 0; for (let h = 0; h < H; h++) { const z = hz * (h + 1); if (z > 4000) break; v += at(B[h], f) * gain[h] * Math.sin((h + 1) * a + h * h * .7) * (z > 3400 ? (4000 - z) / 600 : 1); }
      const r = rnd(); b1 += (r - b1) * .6; b2 += (b1 - b2) * .18; y[i] = e * (v + .012 * (b1 - b2)); top = Math.max(top, Math.abs(y[i]));
    }
    let s = 0, c = 0; for (const v of y) if (Math.abs(v) > top * .05) { s += v * v; c++; } const G = Math.min(.18 / (Math.sqrt(s / (c || 1)) || 1), .95 / (top || 1)), F = SR * .03, out = new Float32Array(L);
    for (let i = 0; i < L; i++) out[i] = y[i] * G * Math.min(1, i / F, (L - 1 - i) / F);
    const on = new Uint8Array(n); for (const o of K) on.fill(1, o.a, o.z); const mx = Math.max(...E) || 1;
    return { rec: { d: out, lead: rec.lead }, hum: { ...hum, p: Array.from(P, (v, i) => on[i] ? v : null), e: Array.from(E, (v, i) => on[i] ? Math.max(.08, hum.e[i] || v / mx * .5) : 0) }, K };
  }
  root.Velvet = { make, tidy };
})(typeof window === 'undefined' ? globalThis : window);
