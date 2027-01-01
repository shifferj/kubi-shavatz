/* המנוע: שומע גובה, בונה כרטיס קול, מצמיד זמזום למנגינה ומשפר אותו בעדינות.
   ההקלטה עצמה נשארת: מזיזים מחזורי קול שלמים, ולא בונים קול חדש. מה שקורה בתוך כל צליל נשמר. */
(root => {
  const SR = 16000, FPS = 100, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
  const hz = m => 440 * 2 ** ((m - 69) / 12), midi = f => 69 + 12 * Math.log2(f / 440);
  /* ---- גובה הקול ---- */
  const LO = 60, HI = 900, R8 = 8000, WIN = 300, LAG = Math.ceil(R8 / LO), NEED = WIN + LAG + 2, D = new Float32Array(LAG + 2);
  /* x = דגימות ב־8000 לשנייה, לפחות NEED. מחזיר {m, clear} או null */
  function pitch(x, at = 0) {
    let e = 0; for (let i = 0; i < NEED; i++) e += x[at + i] ** 2; e = Math.sqrt(e / NEED); if (e < 1.5e-3) return null;
    let sum = 0, best = -1; D[0] = 1; const a = Math.floor(R8 / HI);
    for (let k = 1; k <= LAG; k++) { let d = 0; for (let i = 0; i < WIN; i++) { const q = x[at + i] - x[at + i + k]; d += q * q; } sum += d; D[k] = sum ? d * k / sum : 1; }
    for (let k = a; k < LAG; k++) if (D[k] < .16) { while (k + 1 < LAG && D[k + 1] < D[k]) k++; best = k; break; }
    if (best < 0) { let v = .32; for (let k = a; k < LAG; k++) if (D[k] < v) { v = D[k]; best = k; } } if (best < 1) return null;
    const p = D[best - 1], q = D[best], r = D[best + 1], sh = p + r - 2 * q ? (p - r) / (2 * (p + r - 2 * q)) : 0; return { m: midi(R8 / (best + clamp(sh, -1, 1))), clear: 1 - q, e };
  }
  const half = x => { const o = new Float32Array(x.length >> 1); for (let i = 0; i < o.length; i++) o[i] = ((x[2 * i - 1] || 0) + 2 * x[2 * i] + (x[2 * i + 1] || 0)) / 4; return o; };
  /* קו הגובה של הקלטה שלמה ב־16000, מאה נקודות בשנייה */
  function track(x) {
    const y = half(x), n = Math.floor(x.length / SR * FPS), p = new Array(n).fill(null), e = new Float32Array(n), c = new Float32Array(n), z = new Float32Array(y.length + 2 * NEED); z.set(y, NEED);
    let top = 0; for (let i = 0; i < n; i++) { let s = 0; const a = Math.round(i / FPS * SR); for (let k = -120; k < 120; k++) s += (x[a + k] || 0) ** 2; e[i] = Math.sqrt(s / 240); top = Math.max(top, e[i]); }
    for (let i = 0; i < n; i++) { if (e[i] < top * .03) continue; const r = pitch(z, NEED + Math.round(i / FPS * R8) - (NEED >> 1)); if (r) { p[i] = r.m; c[i] = r.clear; } }
    /* קפיצת אוקטבה רגעית היא טעות שמיעה, לא שירה */
    const q = p.map((v, i) => { if (v == null) return null; const w = []; for (let k = -12; k <= 12; k++) if (p[i + k] != null) w.push(p[i + k]); const m = med(w), o = Math.round((v - m) / 12) * 12; return v - o; });
    for (let i = 0; i < n;) { if (q[i] == null) { i++; continue; } let j = i; while (j < n && q[j] != null) j++; if (j - i < 4) for (let k = i; k < j; k++) q[k] = null; i = j; }
    return { p: q, e, c, top };
  }
  /* ---- כרטיס הקול ---- */
  /* [שם, נוח, נמוך, גבוה] בחצאי טון. הערכה לפי זמזום של עשרים שניות, לא אבחנה של מורה לשירה */
  const TYPES = [['בס', 42, 38, 55], ['בריטון', 47, 42, 60], ['טנור', 52, 46, 65], ['אלט', 56, 51, 69], ['מצו', 60, 54, 73], ['סופרן', 64, 57, 78]];
  const MOOD = { 'בס': 'עמוק', 'בריטון': 'חם', 'טנור': 'בהיר', 'אלט': 'קטיפתי', 'מצו': 'עגול', 'סופרן': 'זוהר' };
  const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[clamp(Math.floor(q * s.length), 0, s.length - 1)]; };
  /* כמה הצליל עומד במקום: סטייה קצרה סביב ממוצע נע */
  function steady(p) { const d = []; for (let i = 10; i < p.length - 10; i++) { const w = p.slice(i - 10, i + 11); if (w.some(v => v == null)) continue; const m = w.reduce((a, b) => a + b) / 21; if (Math.abs(w[20] - w[0]) < .8) d.push(Math.abs(p[i] - m)); } return d.length < 20 ? 0 : clamp(1 - d.reduce((a, b) => a + b) / d.length / .35, 0, 1); }
  /* takes = {la, mm, ta, low, high}: הקלטות ב־16000 */
  function card(takes) {
    const T = {}; for (const k in takes) { const r = track(takes[k]), v = r.p.filter(x => x != null); T[k] = { ...r, v, share: v.length / (r.p.length || 1), sure: v.length ? med(r.p.flatMap((x, i) => x == null ? [] : [r.c[i]])) : 0, hold: steady(r.p) }; }
    const mid = ['la', 'mm', 'ta'].flatMap(k => T[k].v); if (mid.length < 150) return null;
    const home = med(mid), all = [...mid, ...T.low.v, ...T.high.v], low = Math.min(home - 3, T.low.v.length > 30 ? quant(T.low.v, .15) : quant(all, .03)), high = Math.max(home + 4, T.high.v.length > 30 ? quant(T.high.v, .85) : quant(all, .97));
    const type = TYPES.map(([n, a, b, c]) => [n, .5 * Math.abs(home - a) + .35 * Math.abs(low - b) + .15 * Math.abs(high - c)]).sort((x, y) => x[1] - y[1])[0][0];
    const fit = Object.fromEntries(['la', 'mm', 'ta'].map(k => [k, +(.45 * T[k].sure + .35 * T[k].hold + .2 * Math.min(1, T[k].share * 1.3)).toFixed(3)]));
    /* כמה ה"טה" חד: עלייה מהירה של העוצמה */
    const E = T.ta.e; let hit = 0; for (let i = 3; i < E.length; i++) if (E[i] > .35 * T.ta.top && E[i - 3] < .4 * E[i]) { hit++; i += 12; }
    const hold = (T.la.hold + T.mm.hold) / 2, deep = clamp((47 - low) / 8, 0, 1), width = clamp((high - low - 8) / 14, 0, 1), crisp = clamp(hit / 6, 0, 1);
    const S = { melody: .35 + .5 * hold + .15 * width, harmony: .25 + .45 * hold + (['אלט', 'מצו', 'טנור'].includes(type) ? .2 : 0), bass: .2 + .8 * deep * (type === 'בס' ? 1.1 : .8), beatbox: .12 + .35 * crisp + .45 * (1 - hold), spice: .3 + .3 * width + .2 * (1 - hold) };
    /* כשהציונים צמודים, סוג הקול מכריע ולא רעש קטן במדידה. סוג הקול יציב, והציונים פחות */
    const HOME = { 'בס': 'bass', 'בריטון': 'melody', 'טנור': 'harmony', 'אלט': 'harmony', 'מצו': 'harmony', 'סופרן': 'melody' }; S[HOME[type]] += .25;
    const roles = Object.keys(S).sort((a, b) => S[b] - S[a]);
    return { v: 1, type, title: type + ' ' + MOOD[type], low: +low.toFixed(1), high: +high.toFixed(1), home: +home.toFixed(1), fit, roles, role: roles[0], best: Object.keys(fit).sort((a, b) => fit[b] - fit[a])[0] };
  }
  /* סוג הזמזום לשיר הזה ולקול הזה */
  const kindFor = (c, song) => Object.keys(song.love).sort((a, b) => song.love[b] * (.6 + .4 * c.fit[b]) - song.love[a] * (.6 + .4 * c.fit[a]))[0];
  /* כמה להזיז את השיר כדי שיהיה נוח. הסולם זז לכל היותר שלושה חצאי טון, והשאר אוקטבות שלמות */
  function keyFor(c, line, only = null) {
    const ms = line.flatMap(n => Array(Math.max(1, Math.round(n.d * 10))).fill(n.m)), lo = Math.min(...ms), hi = Math.max(...ms), me = med(ms), a = c.low + 1, b = c.high - 1; let best = null;
    for (let o = -36; o <= 36; o += 12) for (let k = -3; k <= 3; k++) { if (only != null && k !== only) continue; const s = o + k, cost = 2 * Math.max(0, a - lo - s) + 2 * Math.max(0, hi + s - b) + .5 * Math.abs(me + s - c.home - 2) + .25 * Math.abs(k); if (!best || cost < best.cost) best = { cost, all: s, k }; } return best;
  }
  /* ---- התפקידים: לכל אחד קו משלו על אותו קטע. בסולם המקורי ---- */
  function lineFor(role, song) {
    if (role === 'harmony') return song.notes.map(n => { const pc = song.chordAt(n.t).pc; let m = n.m + 3; while (!pc.includes(((m % 12) + 12) % 12)) m++; return { ...n, m }; });
    if (role === 'bass') { const o = []; for (let k = 0; k < 7; k++) { const t = song.up + k * song.beat * 2, r = song.chordAt(t + .3).root; o.push({ m: r, t, d: 1.3 }); } return o; }
    if (role === 'beatbox') return Array.from({ length: 13 }, (_, k) => ({ m: k % 2 ? 62 : 50, t: song.up + k * song.beat, d: .22, hit: k % 2 ? "צ'ה" : 'בום' }));
    if (role === 'spice') return [{ m: 57, t: 3.95, d: .5, hit: 'אה' }, { m: 60, t: 4.65, d: .3, hit: 'יה' }, { m: 60, t: 10.0, d: .8, hit: 'וואו' }];
    return song.notes;
  }
  const pitched = role => role !== 'beatbox' && role !== 'spice', fold = d => d - 12 * Math.round(d / 12);
  const noteAt = (line, t) => { for (const n of line) if (t >= n.t - .02 && t < n.t + n.d + .03) return n; return null; };
  /* ---- הצמדה: איפה כל הברה באמת התחילה, ובאיזה סולם בחרו לשיר ---- */
  /* zero = השנייה בהקלטה שבה ההברה הראשונה הייתה אמורה להתחיל */
  function align(tr, line, zero) {
    const n = tr.p.length, N = line.length; let best = { s: -1, lag: 0, off: 0 };
    for (let lag = -.3; lag <= .5; lag += .02) { const h = new Map(); let c = 0; for (let i = 0; i < n; i += 2) { const t = i / FPS - zero - lag, o = noteAt(line, t); if (!o) continue; c++; if (tr.p[i] == null) continue; const q = Math.round((tr.p[i] - o.m) * 2); h.set(q, (h.get(q) || 0) + 1); } let top = 0, at = 0; for (const q of h.keys()) { const v = (h.get(q - 1) || 0) * .6 + h.get(q) + (h.get(q + 1) || 0) * .6; if (v > top) { top = v; at = q / 2; } } const s = top / (c || 1) - .1 * Math.abs(lag - .06); if (s > best.s) best = { s, lag, off: at }; }
    const dv = []; for (let i = 0; i < n; i++) { const o = noteAt(line, i / FPS - zero - best.lag); if (o && tr.p[i] != null && Math.abs(tr.p[i] - o.m - best.off) < 1.2) dv.push(tr.p[i] - o.m); } const off = dv.length ? med(dv) : best.off, key = Math.round(off), lag = best.lag;
    /* חידוש: שינוי גובה או קפיצת עוצמה מסמנים התחלה של הברה */
    const nov = new Float32Array(n); for (let i = 3; i < n - 3; i++) { const a = tr.p[i - 3], b = tr.p[i + 3], up = clamp((tr.e[i + 3] - tr.e[i - 2]) / (tr.top || 1) * 3, 0, 1); nov[i] = up + (a != null && b != null ? clamp(Math.abs(b - a) / 2, 0, 1) : a == null && b != null ? .8 : 0); }
    const INF = 1e9, a0 = Math.max(0, Math.round((zero + lag - .3) * FPS)), z0 = Math.min(n, Math.round((zero + lag + line[N - 1].t + line[N - 1].d + .2) * FPS)), L = Math.max(1, z0 - a0); let C = new Float64Array(N).fill(INF); const from = Array.from({ length: L }, () => new Uint8Array(N));
    for (let f = 0; f < L; f++) { const i = a0 + f, t = i / FPS - zero - lag, W = new Float64Array(N).fill(INF);
      for (let k = 0; k < N; k++) { const late = line[k].t - .28 - t, over = k + 1 < N ? t - line[k + 1].t - .28 : 0; if (late > 0 && k > 0 || over > 0) continue; const c = (tr.p[i] == null ? .5 : Math.min(3, Math.abs(tr.p[i] - line[k].m - off))) * .1, stay = f ? C[k] : k ? INF : 0, step = k && f ? C[k - 1] - 1.4 * nov[i] + 2.5 * Math.abs(t - line[k].t) : INF; from[f][k] = step < stay ? 1 : 0; W[k] = Math.min(stay, step) + c; } C = W; }
    const U = new Array(N).fill(0); let k = N - 1; if (C[k] >= INF) return { lag, off, key, hit: best.s, U: line.map(o => o.t) }; for (let f = L - 1; f >= 0; f--) if (from[f][k]) { U[k] = (a0 + f) / FPS - zero - lag; k--; }
    /* ההתחלה הראשונה: הרגע שבו הקול נכנס */
    for (let i = Math.round((zero + lag - .28) * FPS); i < (zero + lag + .25) * FPS; i++) if (tr.p[i] != null && tr.p[i + 3] != null) { U[0] = i / FPS - zero - lag; break; }
    return { lag, off, key, hit: best.s, U };
  }
  /* לתפקידים בלי גובה: כל מכה נצמדת לקפיצת העוצמה הקרובה */
  function beats(tr, line, zero) {
    const near = (t, w) => { let b = null, s = .12; for (let i = Math.round((t - w) * FPS); i <= (t + w) * FPS; i++) { const u = ((tr.e[i + 2] || 0) - (tr.e[i - 3] || 0)) / (tr.top || 1); if (u > s) { s = u; b = i / FPS; } } return b; };
    const d = line.map(o => near(zero + o.t + .05, .3)).map((v, i) => v == null ? null : v - zero - line[i].t).filter(v => v != null), lag = d.length ? clamp(med(d), -.3, .5) : 0; return { lag, off: 0, key: 0, hit: d.length / line.length, U: line.map(o => { const v = near(zero + lag + o.t, .16); return v == null ? o.t : v - zero - lag; }) };
  }
  /* ---- הזזת גובה וזמן על ההקלטה עצמה ---- */
  /* at(u) = מאיזו שנייה בהקלטה לקחת, bend(s) = כמה חצאי טון להזיז בשנייה s של ההקלטה */
  function warp(x, tr, len, at, bend) {
    const M = [], n = x.length; let i = 0; const P = s => { const q = tr.p[Math.round(s / SR * FPS)]; return q == null ? 0 : SR / hz(q); };
    const lp = new Float32Array(n); let a = 0, b = 0; for (let k = 0; k < n; k++) { a += (x[k] - a) * .25; b += (a - b) * .25; lp[k] = b; }
    while (i < n) { const T = P(i); if (!T) { M.push([i, 128, 0]); i += 128; continue; } const prev = M[M.length - 1], lo = Math.round(prev && prev[2] ? prev[0] + .8 * T : i), hi = Math.round(prev && prev[2] ? prev[0] + 1.2 * T : i + T); let v = -1e9, q = lo; for (let k = lo; k <= hi && k < n; k++) { const w = prev && prev[2] ? 1 - .25 * Math.abs(k - prev[0] - T) / (.2 * T) : 1, y = lp[k] > 0 ? lp[k] * w : lp[k]; if (y > v) { v = y; q = k; } } M.push([q, T, 1]); i = Math.round(q + .8 * T) + 1; if (!P(i)) i = Math.round(q + T); }
    const out = new Float32Array(Math.round(len * SR)); if (!M.length) return out; let u = 0, j = 0;
    while (u < out.length) { const s = at(u / SR) * SR; if (s < 0 || s >= n) { u += 128; continue; } while (j + 1 < M.length && Math.abs(M[j + 1][0] - s) <= Math.abs(M[j][0] - s)) j++; while (j > 0 && Math.abs(M[j - 1][0] - s) < Math.abs(M[j][0] - s)) j--;
      const [c, T, v] = M[j], H = v ? T / 2 ** (bend(s / SR) / 12) : T, R = Math.ceil(T), g = Math.min(1.15, H / T), o = Math.round(u); for (let k = -R; k <= R; k++) { const w = .5 + .5 * Math.cos(Math.PI * k / (R + 1)); if (o + k >= 0 && o + k < out.length) out[o + k] += (x[c + k] || 0) * w * g; } u += H; }
    return out;
  }
  const curve = (X, Y) => t => { if (t <= X[0]) return Y[0] + t - X[0]; for (let i = 1; i < X.length; i++) if (t < X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (t - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1] + t - X[X.length - 1]; };
  /* ---- השיפור השקט ---- */
  /* key = הסולם של השרשרת, אם כבר נקבע. free = שירה חופשית: נוגעים עוד פחות */
  function polish(x, zero, role, song, { key = null, free = false } = {}) {
    const line = lineFor(role, song), tr = track(x), tone = pitched(role), A = tone ? align(tr, line, zero) : beats(tr, line, zero), K = tone ? (key == null ? A.key : key + 12 * Math.round((A.off - key) / 12)) : 0, N = line.length, known = !tone || A.hit > .3;
    /* הקצב: חצי מהדרך אל המקום הנכון, ולעולם לא יותר מעשירית */
    const V = A.U.map((u, i) => u + clamp((line[i].t - u) * (known ? .55 : 0), -.1, .1)); for (let i = 1; i < N; i++) V[i] = Math.max(V[i], V[i - 1] + .08);
    /* הגובה: מזיזים צליל שלם. סטייה קטנה נשארת, וצליל אחר לגמרי לא נוגעים בו */
    const dev = [], n = tr.p.length, B = new Float32Array(n);
    if (tone) for (let i = 0; i < N; i++) { const a = zero + A.lag + A.U[i], z = zero + A.lag + Math.min(i + 1 < N ? A.U[i + 1] : 1e9, A.U[i] + line[i].d + .25), w = []; for (let k = Math.round((a + .25 * Math.min(.3, z - a)) * FPS); k < Math.round(z * FPS) - 2; k++) if (tr.p[k] != null) w.push(tr.p[k] - line[i].m - K); const d = w.length > 3 ? med(w) : null; dev.push(d);
      const size = Math.abs(d || 0), fix = d == null || !known || size > 1.8 ? 0 : -Math.sign(d) * Math.min(1.5, Math.max(0, size - .1) * (free ? .5 : .85)); for (let k = Math.max(0, Math.round((a - .02) * FPS)); k < Math.min(n, Math.round(z * FPS)); k++) B[k] = fix; }
    const S = B.map((_, i) => { let s = 0, c = 0; for (let k = -4; k <= 4; k++) if (i + k >= 0 && i + k < n) { s += B[i + k]; c++; } return s / c; });
    const X = [-.3, ...V, V[N - 1] + line[N - 1].d], Y = [-.3, ...A.U, A.U[N - 1] + line[N - 1].d]; for (let i = 1; i < X.length; i++) { X[i] = Math.max(X[i], X[i - 1] + .02); Y[i] = Math.max(Y[i], Y[i - 1]); }
    const f = curve(X, Y), d = warp(x, tr, song.len, u => f(u - song.head) + zero + A.lag, s => S[clamp(Math.round(s * FPS), 0, n - 1)]);
    /* רק מה שבתוך הקטע: סיום נקי */
    const F = Math.round(.06 * SR), Z = Math.round(.25 * SR), L = d.length; for (let i = 0; i < F; i++) d[i] *= i / F; for (let i = 0; i < Z; i++) d[L - 1 - i] *= i / Z;
    return { d: level(d), zero, key: K, k: fold3(K), syl: line.map((o, i) => o.tie ? null : +V[i].toFixed(2)).filter(v => v != null), known, hit: A.hit, lag: A.lag, dev, U: A.U, V, line, off: A.off, tr };
  }
  const fold3 = k => ((k + 6) % 12 + 12) % 12 - 6;
  function level(d, to = .13) { let m = 0, s = 0, c = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (const v of d) if (Math.abs(v) > m * .06) { s += v * v; c++; } const g = Math.min(to / (Math.sqrt(s / (c || 1)) || 1), .9 / (m || 1)); return d.map(v => v * g); }
  /* ---- כמה השתפר, ומה הדבר האחד לפעם הבאה ---- */
  function measure(r) { const n = r.dev.filter(v => v != null && Math.abs(v) <= 1.8), t = r.U.map((u, i) => Math.abs(u - r.line[i].t)), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; return { tune: avg(n.map(Math.abs)), time: avg(t) }; }
  function review(r, song, role) {
    const a = measure(r), after = polish(r.d, song.head, role, song, { key: pitched(role) ? r.k : null }), b = measure(after), bad = q => q.tune / .5 + q.time / .1, gain = clamp(Math.round(100 * (1 - bad(b) / (bad(a) || 1))), 0, 95);
    const L = r.line, N = L.length, get = (i, j) => { const w = r.dev.slice(i, j).filter(v => v != null && Math.abs(v) <= 1.8); return w.length > 1 ? w.reduce((x, y) => x + y) / w.length : 0; }, T = [];
    if (pitched(role)) { const end = get(N - 4, N), top = r.dev.map((v, i) => [L[i].m, v]).filter(q => q[1] != null).sort((x, y) => y[0] - x[0]).slice(0, 3), hi = top.reduce((s, q) => s + q[1], 0) / (top.length || 1); T.push([Math.abs(hi) * 1.1, hi < 0 ? 'בצלילים הגבוהים כדאי לחשוב טיפה יותר למעלה.' : 'בצלילים הגבוהים אפשר להירגע, הם קצת ברחו למעלה.'], [Math.abs(end), end < 0 ? 'לקראת הסוף הקול קצת ירד. לשמור אוויר לסיום.' : 'לקראת הסוף הקול קצת עלה. לסיים ברכות.']);
      let held = 0, want = 0; L.forEach((o, i) => { if (o.d < .5) return; for (let k = 0; k < o.d * FPS; k++) { want++; if (r.tr.p[Math.round((r.U[i] + 0) * FPS + k + (r.lag + r.zero) * FPS)] != null) held++; } }); if (want) T.push([(1 - held / want) * 1.2, 'את הצלילים הארוכים אפשר להחזיק עוד רגע.']); }
    const rush = r.U.reduce((s, u, i) => s + u - L[i].t, 0) / N; T.push([Math.abs(rush) * 8, rush < 0 ? 'אין לאן למהר, לחכות לנקודה.' : 'להיכנס טיפה מוקדם יותר, יחד עם הנקודה.']); T.sort((x, y) => y[0] - x[0]);
    return { gain, before: a, after: b, tip: T[0][0] > .25 ? T[0][1] : 'יצא נקי. בפעם הבאה אפשר להוסיף עוד רגש.' };
  }
  root.Engine = { SR, FPS, NEED, R8, pitch, half, track, card, kindFor, keyFor, lineFor, pitched, fold, fold3, noteAt, align, polish, review, measure, warp, level, med, hz, midi };
})(typeof window === 'undefined' ? globalThis : window);
