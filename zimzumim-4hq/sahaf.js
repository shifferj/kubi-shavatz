/* הצליל שגיא בחר: הקול האמיתי של המזמזם, ליטוש עדין, ופסנתר וקשתות שגדלים איתו.
   הליטוש הוא האצה או האטה זעירה של ההקלטה עצמה. אין כאן קול מלאכותי, ולכן אין צליל מתכתי. */
(root => {
  const E = root.Engine, SR = 16000, FPS = 100, OUT = 44100, MAJ = [0, 2, 4, 5, 7, 9, 11];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; }, mod = (a, n) => ((a % n) + n) % n;
  const lerp = (X, Y, t) => { if (t <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (t < X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (t - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1]; };
  function gauss(a, s) { const r = Math.ceil(3 * s), k = []; let q = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); q += v; } return a.map((_, i) => { let v = 0; for (let j = -r; j <= r; j++) v += k[j + r] * a[clamp(i + j, 0, a.length - 1)]; return v / q; }); }
  /* לאיזה צליל התכוונו בכל רגע: המסלול הזול ביותר על מדרגות הסולם */
  function path(m, w, st, jump) {
    const n = m.length, q = st.length, B = new Uint8Array(n * q); let D = new Float64Array(q);
    for (let i = 0; i < n; i++) { let k = 0; for (let s = 1; s < q; s++) if (D[s] < D[k]) k = s; const sw = D[k] + jump, N = new Float64Array(q); for (let s = 0; s < q; s++) { const stay = D[s] <= sw; B[i * q + s] = stay ? s : k; N[s] = (stay ? D[s] : sw) + (m[i] == null ? 0 : Math.min(3, Math.abs(m[i] - st[s])) * w[i]); } D = N; }
    let s = 0; for (let k = 1; k < q; k++) if (D[k] < D[s]) s = k; const cost = D[s], P = new Array(n); for (let i = n - 1; i >= 0; i--) { P[i] = st[s]; s = B[i * q + s]; } return { cost, P };
  }
  /* הסולם והכיוון מתוך הזמזום עצמו. עובד על כל שיר */
  function hear(tr) {
    const m = tr.p, es = [...tr.e].sort((a, b) => a - b), e8 = es[Math.floor(es.length * .8)] || 1, w = m.map((v, i) => v == null ? 0 : Math.min(1, tr.e[i] / e8)), V = m.filter(v => v != null); if (V.length < 60) return null;
    const lo = Math.floor(V.reduce((a, b) => Math.min(a, b))) - 2, hi = Math.ceil(V.reduce((a, b) => Math.max(a, b))) + 3, d = 2, pick = a => a.filter((_, i) => i % d === 0), ms = pick(m), ws = pick(w); let best = null;
    for (let key = 0; key < 12; key++) for (let th = 0; th < 1; th += .0625) { const st = []; for (let k = lo; k < hi; k++) if (MAJ.includes(mod(k - key, 12))) st.push(k + th); const c = path(ms, ws, st, 3.5 / d).cost; if (!best || c < best.c) best = { c, key, th, st }; }
    return { key: best.key, th: best.th, T: path(m, w, best.st, 3.5).P };
  }
  /* השיר ידוע, כי בחרו אותו. מוצאים איפה כל צליל שלו בתוך הזמזום, גם אם זמזמו לאט, מהר או בכיוון אחר */
  function follow(x, head, line) {
    const tr = E.track(x), F = 4, I = []; for (let i = 0; i < tr.p.length; i += F) I.push(i); const on = tr.p.findIndex((v, i) => v != null && tr.p[i + 4] != null), last = tr.p.findLastIndex((v, i) => v != null && tr.p[i - 4] != null); if (on < 0 || last - on < 150) return null;
    const N = line.length, V = tr.p.filter(v => v != null), t0 = on / FPS, span = (last - on) / FPS, l0 = line[0].t, full = line[N - 1].t + line[N - 1].d - l0, top = tr.top || Math.max(...tr.e), nov = i => { const a = tr.p[i - 4], b = tr.p[i + 4]; return clamp(((tr.e[i + 4] || 0) - (tr.e[i - 3] || 0)) / top * 3, 0, 1) + (a != null && b != null ? clamp(Math.abs(b - a) / 2, 0, 1) : a == null && b != null ? .8 : 0); }, W = I.map(nov);
    const wm = med(line.flatMap(o => Array(Math.ceil(o.d * 10)).fill(o.m))), mid = med(V), run = (off, sc) => {
      const B = [], X = line.map(o => t0 + (o.t - l0) * sc); let D = new Float64Array(N).fill(1e9); D[0] = 0;
      I.forEach((i, f) => { const t = i / FPS, p = tr.p[i], C = new Float64Array(N), b = new Uint8Array(N); for (let k = 0; k < N; k++) { const step = k ? D[k - 1] + .5 - 1.1 * W[f] + .9 * Math.abs(t - X[k]) : 1e9, skip = k > 1 ? D[k - 2] + 2.2 + .9 * Math.abs(t - X[k]) : 1e9, m = Math.min(D[k], step, skip); b[k] = m === D[k] ? 0 : m === step ? 1 : 2; C[k] = m + (p == null ? .05 : .16 * Math.min(3, Math.abs(p - off - line[k].m))); } D = C; B.push(b); });
      return { c: D[N - 1], B, off, sc }; };
    let best = null; const full1 = clamp(span / full, .7, 1.45); for (const sc of [...new Set([full1, 1])]) for (let off = mid - wm - 4; off <= mid - wm + 4; off += .5) { const q = run(off, sc); if (!best || q.c < best.c) best = q; } for (const d of [-.25, .25]) { const q = run(best.off + d, best.sc); if (q.c < best.c) best = q; }
    const at = new Array(N).fill(null), G = line.map(() => []); let k = N - 1; for (let f = I.length - 1; f >= 0; f--) { const p = tr.p[I[f]]; if (p != null) G[k].push(p); const b = best.B[f][k]; if (b) { at[k] = I[f] / FPS; if (b === 2) at[k - 1] = I[f] / FPS - .06; k -= b; } } at[0] = t0;
    const res = line.map((o, i) => G[i].length > 1 ? med(G[i]) - o.m - best.off : null), R0 = res.filter(v => v != null && Math.abs(v) < 1), off = best.off + (R0.length ? med(R0) : 0), good = res.filter(v => v != null && Math.abs(v) < .9).length / N, U = at.map((v, i) => (v ?? t0 + (line[i].t - l0) * best.sc) - head); for (let i = 1; i < N; i++) U[i] = Math.max(U[i], U[i - 1] + .05);
    return { U, off, good, line, sc: best.sc, part: span / full };
  }
  /* ציון לזמזום, לפי אותו ליווי שהליטוש משתמש בו. כל אחד שר בגובה ובמהירות שלו, ולכן הקצב נמדד מול המהירות של הזמזום עצמו ולא מול השעון */
  function grade(x, head, r) {
    const tr = E.track(x), L = r.line, U = r.U, N = L.length, avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0, D = [], W = []; let held = 0, want = 0;
    L.forEach((o, i) => { const a = Math.round((head + U[i] + .05) * FPS), z = Math.round((head + Math.min(U[i] + o.d, U[i + 1] ?? 1e9)) * FPS), v = []; for (let f = Math.max(0, a); f < z; f++) { want++; if (tr.p[f] != null) { held++; v.push(tr.p[f]); } } if (v.length < 3) return; const m = med(v); D.push(clamp(1 - (Math.abs(m - o.m - r.off) - .4) / 1.6, 0, 1)); if (v.length > 5) W.push(avg(v.map(q => Math.min(2, Math.abs(q - m))))); });
    const mt = avg(L.map(o => o.t)), mu = avg(U), k = L.reduce((s, o, i) => s + (o.t - mt) * (U[i] - mu), 0) / (L.reduce((s, o) => s + (o.t - mt) ** 2, 0) || 1);
    return { tune: avg(D) * Math.min(1, D.length / N / .6), time: avg(L.map((o, i) => clamp(1 - (Math.abs(U[i] - mu - k * (o.t - mt)) - .08) / .5, 0, 1))), tone: .5 * Math.min(1, (want ? held / want : 0) / .8) + .5 * (W.length ? clamp(1 - (avg(W) - .15) / .7, 0, 1) : 0) };
  }
  /* הציון הסופי. מודדים גם לפי הליווי החופשי וגם לפי היישור הקיים, ולוקחים את הטוב. מתחת לסף: לא זוהה, אין ציון.
     הסף נקבע בניסוי (test/protocol.js) ונבדק על זמזומים חדשים. אם משנים משהו כאן, מריצים את הניסוי שוב */
  const PASS = 1.3;
  function mark(x, head, line, fit) {
    const free = follow(x, head, line), all = [free, fit].filter(Boolean).map(r => grade(x, head, r)).sort((a, b) => b.tune + b.time - a.tune - a.time), g = all[0]; if (!g || g.tune + g.time < PASS) return null;
    return { ...g, all: Math.round(100 * (.45 * g.tune + .3 * g.time + .25 * g.tone)) };
  }
  /* A = היישור לשיר אם הוא ידוע: {line, U, off, home}. tune = כיוון שכבר נקבע בטייק קודם */
  function tidy(x, head, A, tune) {
    const tr = E.track(x), h = hear(tr), n = tr.p.length, m = tr.p; if (!h) return null; let { key, th, T } = h; const on = m.findIndex(v => v != null), last = m.findLastIndex(v => v != null), sure = new Array(n).fill(false), B = new Float32Array(n), notes = [];
    if (A) { th = tune ?? mod(A.off, 1); const up = Math.round(A.off - th); key = mod(A.home + up, 12); A.line.forEach((o, i) => { const a = head + A.U[i], z = Math.min(i + 1 < A.line.length ? head + A.U[i + 1] : 1e9, a + o.d + .3); for (let k = Math.max(0, Math.round(a * FPS)); k < Math.min(n, Math.round(z * FPS)); k++) { T[k] = o.m + up + th; sure[k] = i + 1; } }); }
    for (let i = 0; i < n;) { let j = i; while (j < n && T[j] === T[i] && sure[j] === sure[i]) j++; const v = []; for (let k = i; k < j; k++) if (m[k] != null) v.push(k);
      /* הפסנתר מנגן את הצליל הנכון של השיר גם כשהקול החמיץ אותו */ if (sure[i] && v.length <= 5) { if (i > on && i < last) notes.push([i / FPS, (j - i) / FPS, T[i], true, T[i]]); } else if (v.length > 5) { const c = med(v.map(k => m[k])), gap = T[i] - c, ok = sure[i] ? Math.abs(gap) < 2.2 : Math.abs(gap) < .58, a = ok ? clamp(.9 * gap, -1.9, 1.9) : 0; for (let k = i; k < j; k++) B[k] = a;
        v.forEach((k, q) => { const s = med(v.slice(Math.max(0, q - 7), q + 8).map(u => m[u])) - c; B[k] = a - .35 * clamp(s, -.8, .8); }); notes.push([v[0] / FPS, v.length / FPS, T[i], ok || !!sure[i], c]); }
      i = j; }
    const sh = gauss(Array.from(B), 3.5), d = new Float32Array(x.length), map = new Float32Array(n + 1); let p = 0; const at = s => x[s] || 0;
    for (let i = 0; i < x.length; i++) { const f = i / SR * FPS, k = Math.min(n - 1, Math.floor(f)), g = f - k, s = sh[k] + ((sh[k + 1] ?? sh[k]) - sh[k]) * g, j = Math.floor(p), u = p - j; if (j < x.length - 2) { const a = at(j - 1), b = at(j), c = at(j + 1), e = at(j + 2); d[i] = b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a))); } p += 2 ** (s / 12); while (map.q === undefined || map.q * SR / FPS < p && map.q <= n) { map.q ??= 0; map[map.q] = i / SR; map.q++; } }
    const when = t => map[clamp(Math.round(t * FPS), 0, n)]; notes.forEach(o => { o[0] = when(o[0]); }); return { d: even(d), notes, key, th, when, gap: notes.reduce((s, o) => s + Math.min(2, Math.abs(o[2] - o[4])) * o[1], 0) / (notes.reduce((s, o) => s + o[1], 0) || 1) };
  }
  /* חלש וחזק מתקרבים קצת, ורעש בין הצלילים יורד */
  function even(x) { const n = x.length, B = 160, N = Math.ceil(n / B), e = new Array(N); let hp = 0, l = 0; const r = Math.exp(-2 * Math.PI * 70 / SR), y = new Float32Array(n); for (let i = 0; i < n; i++) { hp = r * (hp + x[i] - l); l = x[i]; y[i] = hp; } for (let k = 0; k < N; k++) { let s = 0; for (let i = Math.max(0, k * B - 1200); i < Math.min(n, k * B + 1200); i++) s += y[i] * y[i]; e[k] = Math.sqrt(s / 2400); }
    const q = [...e].sort((a, b) => a - b)[Math.floor(N * .75)] || 1e-3, c = .3 * q, g = gauss(e.map(v => v > c ? Math.min(1.6, (q / v) ** .4) : 1.6 * Math.max(.02, (v / c) ** 1.6)), 2.7); for (let i = 0; i < n; i++) { const f = i / B, k = Math.floor(f); y[i] *= g[k] + ((g[k + 1] ?? g[k]) - g[k]) * (f - k); } return E.level(y, .14); }
  /* ---- הליווי: ההרמוניה נבחרת מהצלילים של הזמזום ---- */
  const CH = { I: [0, 4, 7], IV: [5, 9, 0], V: [7, 11, 2], vi: [9, 0, 4] };
  function chords(N, key, th) {
    const end = N[N.length - 1][0] + N[N.length - 1][1], cut = [Math.max(0, N[0][0] - .3)]; for (let i = 1; i < N.length; i++) if (N[i][0] - N[i - 1][0] - N[i - 1][1] > .55) cut.push(N[i][0]); if (N.length > 2 && N[N.length - 2][0] > cut[cut.length - 1] + .4) cut.push(N[N.length - 2][0]); cut.push(end);
    const half = (a, b) => { const c = N.filter(n => a + .7 < n[0] && n[0] < b - .7 && n[1] > .15).map(n => n[0]); if (b - a < 2.3 || !c.length) return [[a, b]]; const m = c.reduce((p, t) => Math.abs(t - (a + b) / 2) < Math.abs(p - (a + b) / 2) ? t : p); return [...half(a, m), ...half(m, b)]; };
    const W = cut.slice(1).flatMap((b, i) => half(cut[i], b)); let prev = null; return W.map(([a, b], i) => { const last = i === W.length - 1; let best = null; for (const c in CH) { let s = (c === prev ? -.15 : 0) - (c === 'vi' ? .15 : 0) + (last && c === 'I' ? 3 : 0); for (const n of N) if (n[3] && a <= n[0] && n[0] < b) s += Math.min(n[1], .6) * (CH[c].includes(mod(Math.round(n[2] - th - key), 12)) ? 1 : -.6); if (!best || s > best.s) best = { c, s }; } prev = best.c; return { a, b: last ? end + 2.2 : b, c: prev }; });
  }
  const WAVE = (() => { const t = new Float32Array(2049); for (let i = 0; i < 2049; i++) for (let h = 1; h < 9; h++) t[i] += Math.sin(2 * Math.PI * h * i / 2048) / h ** 1.5; return t; })();
  function backing(N, key, th, known) {
    const Q = known || chords(N, key, th), end = N[N.length - 1][0] + N[N.length - 1][1], L = Math.round((end + 3.2) * OUT), st = new Float32Array(L), o = new Float32Array(L); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const { a, b, c } of Q) { const P = CH[c] || c, tones = [mod(key + P[0], 12) + 36 + th, ...P.map(p => { let m = mod(p + key, 12) + 48; if (m < 55) m += 12; return m + th; })], i0 = Math.max(0, Math.round((a - .15) * OUT)), i1 = Math.min(L, Math.round((b + .45) * OUT)), env = new Float32Array(Math.max(0, i1 - i0)); /* זמזמו רק חצי: אקורד שמתחיל אחרי הסוף */ if (i1 <= i0) continue; for (let i = 0; i < env.length; i++) { const t = (i0 + i) / OUT, e = clamp((t - a + .15) / .7, 0, 1) * clamp((b + .45 - t) / .8, 0, 1); env[i] = e * e * (3 - 2 * e); }
      tones.forEach((m, k) => { for (let v = 0; v < 4; v++) { const f = 440 * 2 ** ((m - 69 + .1 * (rnd() - .5)) / 12) / OUT * 2048, w = 2 * Math.PI * (4.4 + .8 * rnd()) / OUT, p0 = 6 * rnd(), g = k ? .5 : .8; let ph = 2048 * rnd(); for (let i = 0; i < env.length; i++) { ph += f * (1 + .0035 * Math.sin(w * (i0 + i) + p0)); if (ph >= 2048) ph -= 2048; const j = ph | 0; st[i0 + i] += g * env[i] * (WAVE[j] + (WAVE[j + 1] - WAVE[j]) * (ph - j)); } } }); }
    let y1 = 0, y2 = 0; const al = 1 - Math.exp(-2 * Math.PI * 3600 / OUT); let s = 0, c = 0; for (let i = 0; i < L; i++) { y1 += (st[i] - y1) * al; y2 += (y1 - y2) * al; st[i] = y2; if (i > L * .2 && i < L * .7) { s += y2 * y2; c++; } } const g0 = .05 / (Math.sqrt(s / (c || 1)) || 1);
    const X = [0, .1, .37, .75, .875, 1, 1.2].map(v => v * end), Y = [.25, .5, .7, 1, 1.25, 1, .5]; let a = 0; for (let i = 0; i < L; i++) { if (!(i & 255)) a = lerp(X, Y, i / OUT); o[i] = st[i] * g0 * a; }
    for (const [t, dur, m, ok] of N) { if (dur < .14 || !ok) continue; const d = Math.max(dur, .35), v = .15 * (.75 + .25 * Math.min(1, dur / .5)) * lerp([0, .75 * end, .875 * end], [.8, 1, 1.2], t), f = 440 * 2 ** ((m + 12 - 69) / 12), i0 = Math.round(t * OUT), n = Math.min(L - i0, Math.round((d + 1.6) * OUT)); [1, .32, .11, .04].forEach((amp, q) => { const k = q + 1, w = 2 * Math.PI * f * k * Math.sqrt(1 + 2e-4 * k * k) / OUT, c2 = 2 * Math.cos(w), dec = Math.exp(-(1.6 + .9 * k) / OUT); let p1 = Math.sin(-w), p2 = Math.sin(-2 * w), e = amp * v; for (let i = 0; i < n; i++) { const y = c2 * p1 - p2; p2 = p1; p1 = y; e *= dec; const u = i / OUT; o[i0 + i] += y * e * Math.min(1, u / .012) * (u > d ? Math.exp(-(u - d) * 5) : 1); } }); }
    const F = Math.round(1.6 * OUT); for (let i = 0; i < F; i++) o[L - 1 - i] *= (i / F) ** 1.5; return o;
  }
  /* שני טייקים: מכל אחד השורה הטובה יותר, עם מעבר קצר בנשימה */
  function best(a, b, cut) { const score = (t, lo, hi) => { let s = 0, c = 0; for (const n of t.notes) if (n[0] >= lo && n[0] < hi) { s += (n[3] ? Math.min(2, Math.abs(n[2] - n[4])) : 1.5) * n[1]; c += n[1]; } return c < .8 ? 9 : s / c + .15 / c; }, pick = [score(a, 0, cut) <= score(b, 0, cut) ? a : b, score(a, cut, 99) <= score(b, cut, 99) ? a : b], [p, q] = pick, d = new Float32Array(p.d.length), C = cut * SR, F = .04 * SR; for (let i = 0; i < d.length; i++) { const f = clamp((i - C) / F + .5, 0, 1); d[i] = p.d[i] * (1 - f) + (q.d[i] || 0) * f; } return { ...p, d, notes: [...p.notes.filter(n => n[0] < cut), ...q.notes.filter(n => n[0] >= cut)], from: pick.map(t => t === a ? 1 : 2) }; }
  root.Sahaf = { follow, grade, mark, tidy, backing, chords, best, hear };
})(typeof window === 'undefined' ? globalThis : window);
