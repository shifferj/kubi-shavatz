/* הלהקה: תופים וגיטרה שנוצרים כאן בדפדפן, ועוקבים אחרי הזמזום. הקצב נלקח מהרגעים שבהם מתחיל צליל, והאקורדים מהצלילים עצמם.
   אין כאן הקלטות ואין תווים של שיר קיים. */
(function (root) {
  const SR = 16000, FR = 50;
  /* פעימות שמתכופפות יחד עם המזמזם: מוצאים קצב כללי, ואז את שרשרת הפעימות שהכי מתאימה להתחלות הצלילים */
  function pulse(on, n) {
    const e = new Float32Array(n + 1); for (const o of on) for (let k = -4; k <= 4; k++) if (o + k >= 0 && o + k <= n) e[o + k] = Math.max(e[o + k], Math.exp(-k * k / 5));
    let best = { s: -1 };
    for (let T = 20; T <= 43; T += .5) {                              // 70 עד 150 פעימות בדקה
      let top = 0; for (let ph = 0; ph < T; ph += 1) { let s = 0; for (let t = ph; t <= n; t += T) s += e[Math.round(t)] + .45 * (e[Math.round(t + T / 2)] || 0); top = Math.max(top, s); }
      const s = top / Math.sqrt(n / T) * Math.exp(-.5 * (Math.log2(T / 29) / .55) ** 2); if (s > best.s) best = { s, T };
    }
    const T = best.T, D = new Float32Array(n + 1), P = new Int16Array(n + 1).fill(-1);
    for (let t = 0; t <= n; t++) { let m = 0, q = -1; for (let g = Math.round(T * .7); g <= T * 1.4; g++) { if (t - g < 0) break; const v = D[t - g] - 6 * Math.log(g / T) ** 2; if (v > m) { m = v; q = t - g; } } D[t] = e[t] + m; P[t] = q; }
    let z = n; for (let t = Math.max(0, n - Math.round(T)); t <= n; t++) if (D[t] > D[z]) z = t; const b = []; for (let t = z; t >= 0; t = P[t]) b.unshift(t);
    while (b[0] - T >= 0) b.unshift(Math.round(b[0] - T)); while (b[b.length - 1] + T <= n) b.push(Math.round(b[b.length - 1] + T));
    return { T, b };
  }
  /* איפה הפעימה החזקה: צלילים ארוכים נוטים ליפול עליה */
  function strong(b, on, n) { const w = [0, 0]; b.forEach((t, i) => { const k = on.findIndex(o => Math.abs(o - t) <= 4); if (k >= 0) w[i % 2] += (on[k + 1] ?? n) - on[k]; }); return w[1] > w[0] * 1.15 ? 1 : 0; }
  function chords(hum, plan, b, first) {
    const L = [[0, 0, .5], [7, 0, .3], [5, 0, .3], [9, 1, .25], [2, 1, .1], [4, 1, 0]], out = []; let prev = -1;
    for (let i = first; i < b.length; i += 2) {
      const z = b[i + 2] ?? hum.p.length, h = new Float32Array(12); let all = 0; for (let t = b[i]; t < z; t++) if (hum.p[t] != null) { h[((Math.round(hum.p[t] - plan.u) - plan.key) % 12 + 24) % 12]++; all++; }
      let top = { s: -1e9 }; L.forEach(([r, min, bias], k) => { const s = (h[r] * 1.1 + h[(r + (min ? 3 : 4)) % 12] + h[(r + 7) % 12] * .9) / (all || 1) + bias * (i === first ? .5 : .15) - (k === prev ? .3 : 0) + (i + 2 >= b.length && !k ? .2 : 0); if (s > top.s) top = { s, k, r, min }; });
      prev = top.k; out.push({ i, r: (top.r + plan.key + 120) % 12, min: top.min });
    }
    return out;
  }
  const noise = (() => { let x = 12345; return () => (x = (x * 16807) % 2147483647) / 1073741823.5 - 1; })();
  const add = (o, at, n, f) => { at = Math.round(at); for (let i = 0; i < n; i++) if (at + i >= 0 && at + i < o.length) o[at + i] += f(i / SR, i); };
  function kick(o, t, v) { let ph = 0; add(o, t, SR * .28, s => { ph += (52 + 110 * Math.exp(-s * 38)) / SR; return v * Math.sin(2 * Math.PI * ph) * Math.exp(-s * 13) * Math.min(1, s * 900); }); }
  function snare(o, t, v) { let l = 0; add(o, t, SR * .2, s => { const x = noise(), y = x - l * .55; l = x; return v * (.55 * y * Math.exp(-s * 24) + .5 * Math.sin(2 * Math.PI * 185 * s) * Math.exp(-s * 30)) * Math.min(1, s * 1500); }); }
  function hat(o, t, v) { let a = 0, b = 0; add(o, t, SR * .06, s => { const x = noise(), y = x - 1.7 * a + .78 * b; b = a; a = x; return v * .32 * y * Math.exp(-s * 75); }); }
  /* מיתר נפרט: רעש קצר שמסתובב בתוך קו השהיה ונרגע */
  function string(o, t, midi, v, dur) {
    const T = SR / (440 * 2 ** ((midi - 69) / 12)) - .5, N = Math.floor(T), fr = T - N, d = new Float32Array(N + 1); let l = 0; for (let i = 0; i <= N; i++) { l += .55 * (noise() - l); d[i] = l; }
    let k = 0, last = 0; const rel = dur * SR;
    add(o, t, Math.round(rel + SR * .08), (s, i) => { const a = d[k], b = d[(k + 1) % (N + 1)], x = b * (1 - fr) + a * fr, y = .996 * .5 * (x + last); last = x; d[k] = y; k = (k + 1) % (N + 1); return v * y * (i > rel ? Math.max(0, 1 - (i - rel) / (SR * .08)) : 1); });
  }
  const rms = d => { let s = 0, n = 0, m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); for (const x of d) if (Math.abs(x) > m * .05) { s += x * x; n++; } return Math.sqrt(s / (n || 1)); };
  /* rec + hum + התחלות הצלילים ← הקלטה חדשה עם הליווי. הזמזום נשאר חזק ממנו */
  function mix(rec, hum, on, { drums, guitar }) {
    const n = hum.p.length, { T, b } = pulse(on, n), s0 = strong(b, on, n), len = rec.d.length + Math.round(SR * .55), at = t => (rec.lead + t / FR) * SR, D = new Float32Array(len), G = new Float32Array(len);
    const plan = root.Master.plan(hum), end = b[b.length - 1];
    b.forEach((t, i) => { const down = (i - s0) % 2 === 0, bar = Math.floor((i - s0) / 2) % 2, z = b[i + 1], last = i === b.length - 1;
      if (down) kick(D, at(t), .95); else if (!last) snare(D, at(t), .6); hat(D, at(t), .5);
      if (z != null) { const h = (t + z) / 2; hat(D, at(h), .34); if (down && bar) kick(D, at(h), .6); } });
    const cs = chords(hum, plan, b, s0 ? 1 : 0);
    if (s0) cs.unshift({ ...cs[0], i: 0, one: true });
    cs.forEach(c => { let r = c.r + 40 - ((40 % 12)); while (r < 40) r += 12; while (r > 51) r -= 12; const set = [r, r + 7, r + 12, r + (c.min ? 15 : 16), r + 19].map(x => x + plan.u);
      const strum = (t, up, v, dur) => (up ? [...set].reverse().slice(0, 3) : set).forEach((m, j) => string(G, at(t) + j * SR * .011, m, v, dur));
      for (let q = 0; q < (c.one ? 1 : 2); q++) { const t = b[c.i + q], z = b[c.i + q + 1] ?? t + T; if (t == null) break; const beat = (z - t) / FR; if (t === end) { strum(t, false, .8, .5); break; } strum(t, false, q ? .6 : .8, beat * .95); strum((t + z) / 2, true, .4, beat * .45); } });
    const v = rms(rec.d), out = new Float32Array(len), gd = drums ? v * .62 / (rms(D) || 1) : 0, gg = guitar ? v * .5 / (rms(G) || 1) : 0; let mx = 0;
    for (let i = 0; i < len; i++) { out[i] = (rec.d[i] || 0) + gd * D[i] + gg * G[i]; mx = Math.max(mx, Math.abs(out[i])); }
    const g = Math.min(1.6, .2 / (rms(out) || 1)), F = SR * .12; for (let i = 0; i < len; i++) out[i] = .95 * Math.tanh(out[i] * g / .95) * Math.min(1, (len - 1 - i) / F);
    return { d: out, lead: rec.lead };
  }
  /* כמה הקצב יציב: סטייה ממוצעת של הצלילים מהרשת, כחלק מפעימה */
  function steady(hum, on) { const { T, b } = pulse(on, hum.p.length), g = []; b.forEach((t, i) => { g.push(t); if (b[i + 1] != null) g.push((t + b[i + 1]) / 2); }); return on.reduce((s, o) => s + Math.min(...g.map(x => Math.abs(x - o))), 0) / (on.length || 1) / T; }
  root.Band = { pulse, chords, strong, mix, steady };
})(typeof window === 'undefined' ? globalThis : window);
