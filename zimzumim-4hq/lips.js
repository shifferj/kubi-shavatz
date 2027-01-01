/* השרירים של הפה. Lips.track(rec) = תנועת הפה לאורך הקלטה, Lips.live() = תנועת הפה בזמן אמת מהמיקרופון.
   בזמזום השפתיים סגורות ורגועות, והן נפתחות רק כשהקול באמת נפתח. בלי רעד מהיר */
(root => {
  const KEYS = ['jaw', 'part', 'press', 'round', 'spread', 'tip', 'tuck', 'vib'], SPEED = { jaw: 24, part: 36, press: 40, round: 21, spread: 20, tip: 38, tuck: 36, vib: 30 }, HZ = 120, LEAD = .07, FPS = 30, N = 512;
  const clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), REST = { press: .1, spread: .2 }, BREATH = { jaw: .2, part: .35, round: .12 }, lg = (a, b) => Math.log10((a + 1e-12) / (b + 1e-12));
  /* לסת כבדה ואיטית, שפתיים מהירות */
  function muscles(from = REST) { const p = {}, v = {}; KEYS.forEach(k => { p[k] = from[k] || 0; v[k] = 0; }); return { p, step(to, dt) { const n = Math.max(1, Math.ceil(dt * HZ)), d = dt / n; for (let q = 0; q < n; q++) for (const k of KEYS) { const w = SPEED[k]; v[k] += (w * w * ((to[k] || 0) - p[k]) - 2 * w * v[k]) * d; p[k] += v[k] * d; } return { ...p }; } }; }
  const HAN = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
  function power(x, sr, lo, hi, n) { let s = 0; for (let q = 0; q < n; q++) { const c = 2 * Math.cos(2 * Math.PI * (lo + (hi - lo) * (q + .5) / n) / sr); let a = 0, b = 0; for (let i = 0; i < N; i++) { const y = x[i] * HAN[i] + c * a - b; b = a; a = y; } s += a * a + b * b - c * a * b; } return s / n * (hi - lo); }
  const hear = (x, sr) => { let e = 0; for (let i = 0; i < N; i++) e += x[i] * x[i]; const md = power(x, sr, 560, 1150, 18); return [e / N, lg(md, power(x, sr, 90, 480, 14)), lg(power(x, sr, 1500, 2900, 22), md)]; };
  /* כל סלולר דוגם אחרת. מורידים לכ־8000 דגימות בשנייה */
  const thin = (d, k, at, out) => { for (let i = 0; i < N; i++) { let v = 0; for (let j = 0; j < k; j++) v += d[at + i * k + j] || 0; out[i] = v / k; } return out; };
  const shape = (isOpen, o, loud, wide) => isOpen ? { jaw: o * .8 * (.4 + .6 * loud), part: .15 + .3 * o, spread: .1 + .25 * (wide - .4), round: clip(.35 - o * .5) } : { press: .15 + .5 * loud, vib: loud, spread: -.12 + .62 * loud, round: .22 * (1 - loud), jaw: .05 * loud };
  const openness = (e, r, top) => e < top * .03 ? 0 : clip((r + 1.05) / .95) * clip(Math.sqrt(e / top) * 1.5), wideness = r => clip((r + 1.3) / 1.2);
  const made = new WeakMap();
  function track(d, sr) {
    if (made.has(d)) return made.get(d); const k = Math.max(1, Math.round(sr / 8000)), x = new Float32Array(N), len = d.length / sr, F = []; for (let i = 0; i < len * FPS; i++) F.push(hear(thin(d, k, Math.max(0, Math.round(i / FPS * sr - N * k / 2)), x), sr / k));
    const top = F.map(f => f[0]).sort((a, b) => a - b)[Math.floor(F.length * .95)] || 1e-9, soft = (A, w) => A.map((_, i) => { let v = 0, n = 0; for (let j = Math.max(0, i - w); j <= Math.min(A.length - 1, i + w); j++) { const q = w + 1 - Math.abs(i - j); v += A[j] * q; n += q; } return v / n; });
    const loud = soft(F.map(f => clip(Math.sqrt(f[0] / top))), 4), open = soft(F.map(f => openness(f[0], f[1], top)), 4), wide = soft(F.map(f => wideness(f[2])), 5), quiet = F.map(f => f[0] < top * .03); let on = false;
    const T = F.map((f, i) => { if (!on && open[i] > .42) on = true; else if (on && open[i] < .2) on = false; return shape(on, open[i], loud[i], wide[i]); });
    for (let i = 0; i < T.length;) { if (!quiet[i]) { i++; continue; } let j = i; while (j < T.length && quiet[j]) j++; if (j - i > 10) for (let q = i; q < j; q++) T[q] = j < T.length && j - q <= 9 ? BREATH : REST; i = j; }
    const m = muscles(), P = [], dt = 1 / 60; for (let i = 0; i < len * 60; i++) P.push(m.step(T[Math.min(T.length - 1, Math.round((i * dt + LEAD) * FPS))] || REST, dt));
    const r = { P, at(t) { const q = clip(t * 60, 0, P.length - 1.001), i = Math.floor(q), f = q - i, a = P[Math.max(0, i)], b = P[Math.min(P.length - 1, i + 1)], o = {}; if (!a) return { ...REST, jaw: 0 }; for (const n of KEYS) o[n] = a[n] + (b[n] - a[n]) * f; return o; } }; made.set(d, r); return r;
  }
  function live() {
    const m = muscles(), x = new Float32Array(N); let top = 4e-4, o = 0, l = 0, w = .4, on = false, still = 0;
    return (buf, sr, dt, rel = 0) => { const k = Math.max(1, Math.min(Math.floor(buf.length / N), Math.round(sr / 8000))), f = hear(thin(buf, k, buf.length - N * k, x), sr / k), q = 1 - Math.exp(-dt * 14), hush = f[0] < top * .03 || f[0] < 3e-6; top = Math.max(4e-4, top * (1 - .05 * dt), f[0]);
      o += (openness(f[0], f[1], top) - o) * q; l += (clip(Math.sqrt(f[0] / top)) - l) * q; w += (wideness(f[2]) - w) * q * .7; if (!on && o > .42) on = true; else if (on && o < .2) on = false; still = hush ? still + dt : 0;
      const to = still > .3 ? REST : shape(on, o, l, w); return m.step(still > .3 ? to : { ...to, spread: (to.spread || 0) + clip(rel * .03, -.2, .25) }, dt); };
  }
  root.Lips = { track, live, KEYS };
})(window);
