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
  /* דגימה אחת של המשפט הקבוע: לה נוח, טה, מממ שיורד ברוגע, מממ שעולה ברוגע. null = לא נשמע מספיק טוב */
  const PHRASE = [['la', 2.5], ['ta', 1.5], ['low', 2], ['high', 2]], LONG = 8;
  function sample(x) {
    if (trouble(x, 'melody')) return null; const r = track(x), T = {}, loud = med([...r.e].filter((_, i) => r.p[i] != null)); let at = 0;
    for (const [k, d] of PHRASE) { const a = Math.round((at + .15) * FPS), z = Math.round((at + d) * FPS), p = r.p.slice(a, z), e = r.e.slice(a, z), c = []; for (let i = 0; i < p.length; i++) if (p[i] != null) c.push(r.c[a + i]); T[k] = { p, e, v: p.filter(v => v != null), /* נוח = נשמע בעוצמה רגילה. לחישה בקצה הטווח לא נספרת */ nice: p.filter((v, i) => v != null && e[i] > .3 * loud), sure: c.length ? med(c) : 0, hold: steady(p) }; at += d; }
    const base = [...T.la.nice, ...T.ta.nice]; if (T.la.nice.length < 70 || base.length < 100 || T.low.nice.length < 50 || T.high.nice.length < 50) return null;
    const home = med(base), E = T.ta.e; let hit = 0; for (let i = 3; i < E.length; i++) if (E[i] > .5 * loud && E[i - 3] < .5 * E[i]) { hit++; i += 12; }
    const fit = t => .45 * t.sure + .35 * t.hold + .2 * Math.min(1, 1.3 * t.v.length / t.p.length), mm = { sure: (T.low.sure + T.high.sure) / 2, hold: (T.low.hold + T.high.hold) / 2, v: [...T.low.v, ...T.high.v], p: [...T.low.p, ...T.high.p] };
    return { home, low: clamp(quant(T.low.nice, .2), home - 12, home - 2), high: clamp(quant(T.high.nice, .8), home + 2, home + 14), hold: T.la.hold, crisp: clamp(hit / 3, 0, 1), la: fit(T.la), mm: fit(mm), ta: fit({ ...T.ta, hold: T.la.hold }) };
  }
  /* כמה דגימות, תוצאה אחת: האמצע. null = רחוקות מדי זו מזו, או מעט מדי, ואז מבקשים עוד פעם */
  const FAR = 2.5; function voice(list) {
    const L = list.filter(Boolean).sort((a, b) => a.home - b.home); if (L.length < 3) return null; let best = null;
    for (let i = 0; i + 2 < L.length; i++) { const g = L[i + 2].home - L[i].home; if (!best || g < best.g) best = { g, L: L.slice(i, i + 3) }; } if (best.g > FAR) return null;
    const o = { spread: best.g, all: best.L.length === list.length }; for (const k of Object.keys(best.L[0])) o[k] = med(best.L.map(q => q[k])); return o;
  }
  /* ממדידה לשם. קרוב לגבול בין שני סוגים: אומרים "בין", ולא ממציאים */
  function name(v) {
    const Q = TYPES.map(([n, a, b, c], i) => ({ n, i, s: .5 * Math.abs(v.home - a) + .35 * Math.abs(v.low - b) + .15 * Math.abs(v.high - c) })).sort((x, y) => x.s - y.s), tight = Q[1].s - Q[0].s < 1.1 + .25 * v.spread, two = tight && Math.abs(Q[0].i - Q[1].i) === 1, [p, q] = [Q[0], Q[1]].sort((x, y) => x.i - y.i);
    return two ? { type: p.n, title: 'בין ' + p.n + ' ל' + q.n, sure: 'between' } : { type: Q[0].n, title: Q[0].n + ' ' + MOOD[Q[0].n], sure: v.all && v.spread < 1.5 && !tight ? 'high' : 'mid' };
  }
  function build(v) {
    const t = name(v), type = t.type, deep = clamp((47 - v.low) / 8, 0, 1), width = clamp((v.high - v.low - 8) / 14, 0, 1), fit = { la: +v.la.toFixed(3), mm: +v.mm.toFixed(3), ta: +v.ta.toFixed(3) };
    const S = { melody: .35 + .5 * v.hold + .15 * width, harmony: .25 + .45 * v.hold + (['אלט', 'מצו', 'טנור'].includes(type) ? .2 : 0), bass: .2 + .8 * deep * (type === 'בס' ? 1.1 : .8), beatbox: .12 + .35 * v.crisp + .45 * (1 - v.hold), spice: .3 + .3 * width + .2 * (1 - v.hold) };
    /* כשהציונים צמודים, סוג הקול מכריע ולא רעש קטן במדידה */
    const HOME = { 'בס': 'bass', 'בריטון': 'melody', 'טנור': 'harmony', 'אלט': 'harmony', 'מצו': 'harmony', 'סופרן': 'melody' }; S[HOME[type]] += .25; const roles = Object.keys(S).sort((a, b) => S[b] - S[a]);
    /* שלושת הזמזומים קרובים ברוב הקולות. בלי הפרש ברור נשארים עם "לה" */
    const top = Object.keys(fit).sort((a, b) => fit[b] - fit[a])[0];
    return { v: 2, ...t, low: +v.low.toFixed(1), high: +v.high.toFixed(1), home: +v.home.toFixed(1), fit, roles, role: roles[0], best: fit[top] - fit.la > .06 ? top : 'la' };
  }
  /* הכרטיס לאורך זמן. קול משתנה בבוקר, בערב ובעייפות: המספרים זזים לאט, והכותרת רק אחרי שלוש בדיקות רצופות שאומרות אחרת */
  function settle(old, v) {
    const now = build(v); if (!old || old.v !== 2) return { ...now, log: [v], odd: 0, mood: null };
    const day = v.home - old.home, log = [...old.log, v].slice(-7), m = { spread: med(log.map(q => q.spread)), all: log.filter(q => q.all).length * 2 > log.length }; for (const k of ['home', 'low', 'high', 'hold', 'crisp', 'la', 'mm', 'ta']) { const q = log.map(o => o[k]).sort((a, b) => a - b), h = q.length >> 1; m[k] = q.length % 2 ? q[h] : (q[h - 1] + q[h]) / 2; }
    const next = build(m), odd = now.title === old.title ? 0 : old.odd + 1, keep = { low: next.low, high: next.high, home: next.home, log, mood: Math.abs(day) > 1.5 ? day < 0 ? 'low' : 'high' : null };
    return odd >= 3 && next.title !== old.title ? { ...next, ...keep, odd: 0 } : { ...old, ...keep, odd, sure: old.sure === 'mid' && next.title === old.title && log.length > 2 ? next.sure : old.sure };
  }
  /* רחוק מאוד מהרגיל: אולי אדם אחר מחזיק עכשיו את הטלפון */
  const stranger = (old, v) => !!old && old.v === 2 && Math.abs(v.home - old.home) > 4.5;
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
  /* קו גובה רציף לחיתוך: חור קצר באמצע צליל נסגר, כדי שהקול לא יתחלף לרעש לרגע (זה מה שצורם) */
  function whole(p) { const q = [...p]; for (let i = 1; i < q.length; i++) { if (q[i] != null || q[i - 1] == null) continue; let j = i; while (j < q.length && q[j] == null) j++; if (j < q.length && j - i <= 9 && Math.abs(q[j] - q[i - 1]) < 5) for (let k = i; k < j; k++) q[k] = q[i - 1] + (p[j] - q[i - 1]) * (k - i + 1) / (j - i + 1); i = j; }
    return q.map((v, i) => { if (v == null) return null; const w = []; for (let k = -2; k <= 2; k++) if (q[i + k] != null) w.push(q[i + k]); return med(w); }); }
  function warp(x, tr, len, at, bend) {
    const M = [], n = x.length, tp = whole(tr.p); let i = 0; const P = s => { const q = tp[Math.round(s / SR * FPS)]; return q == null ? 0 : SR / hz(q); };
    const lp = new Float32Array(n); let a = 0, b = 0; for (let k = 0; k < n; k++) { a += (x[k] - a) * .25; b += (a - b) * .25; lp[k] = b; }
    /* הסימן הבא נמצא איפה שהגל הכי דומה למחזור הקודם, ולא לפי פסגה בודדת שקופצת */
    const like = (c, k, T) => { let s = 0, e = 1e-9, f = 1e-9; for (let d = -Math.round(T * .6); d <= T * .6; d += 2) { const u = lp[c + d] || 0, v = lp[k + d] || 0; s += u * v; e += u * u; f += v * v; } return s / Math.sqrt(e * f); };
    while (i < n) { const T = P(i); if (!T) { M.push([i, 128, 0]); i += 128; continue; } const prev = M[M.length - 1], on = prev && prev[2], lo = Math.round(on ? prev[0] + .88 * T : i), hi = Math.round(on ? prev[0] + 1.12 * T : i + T); let v = -1e9, q = lo; for (let k = lo; k <= hi && k < n; k++) { const y = on ? like(prev[0], k, T) - .1 * Math.abs(k - prev[0] - T) / (.12 * T) : lp[k]; if (y > v) { v = y; q = k; } } M.push([q, T, 1, on ? clamp(v, 0, 1) : 0]); i = Math.round(q + .85 * T) + 1; if (!P(i)) i = Math.round(q + T); }
    const out = new Float32Array(Math.round(len * SR)); if (!M.length) return out; let u = 0, j = 0;
    while (u < out.length) { const s = at(u / SR) * SR; if (s < 0 || s >= n) { u += 128; continue; } while (j + 1 < M.length && Math.abs(M[j + 1][0] - s) <= Math.abs(M[j][0] - s)) j++; while (j > 0 && Math.abs(M[j - 1][0] - s) < Math.abs(M[j][0] - s)) j--;
      const [c, T, v] = M[j], H = v ? T / 2 ** (bend(s / SR) / 12) : T, R = Math.ceil(T), g = Math.min(1.15, H / T), o = Math.round(u);
      /* משי: מחזור קול מתמזג עם שכניו. מה שחוזר נשאר, והחספוס שלא חוזר נחלש */
      const near = []; if (v) for (const d of [-2, -1, 1, 2]) { const m = M[j + d], link = d < 0 ? M[j + d + 1] : m; if (m && m[2] && link[3] > .6 && Math.abs(m[0] - c) < 2.5 * T && Math.abs(m[1] / T - 1) < .06) near.push([m[0], Math.abs(d) === 1 ? .7 : .35]); } const W = 1 + near.reduce((q, m) => q + m[1], 0);
      for (let k = -R; k <= R; k++) { const w = .5 + .5 * Math.cos(Math.PI * k / (R + 1)); if (o + k < 0 || o + k >= out.length) continue; let y = x[c + k] || 0; for (const [m, z] of near) y += z * (x[m + k] || 0); out[o + k] += y / W * w * g; } u += H; }
    return out;
  }
  const curve = (X, Y) => t => { if (t <= X[0]) return Y[0] + t - X[0]; for (let i = 1; i < X.length; i++) if (t < X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (t - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1] + t - X[X.length - 1]; };
  /* ---- השיפור השקט ---- */
  /* key = הסולם של השרשרת, אם כבר נקבע. free = שירה חופשית: נוגעים עוד פחות */
  function polish(x, zero, role, song, { key = null, free = false, strong = false } = {}) {
    const line = lineFor(role, song), tr = track(x), tone = pitched(role), A = tone ? align(tr, line, zero) : beats(tr, line, zero), own = tone && A.hit <= .3 ? med(tr.p.filter(v => v != null)) - med(line.flatMap(o => Array(Math.ceil(o.d * 10)).fill(o.m))) : A.off, K = tone ? (key == null ? Math.round(own || 0) : key + 12 * Math.round(((own || 0) - key) / 12)) : 0, N = line.length, known = !tone || A.hit > .3;
    /* הקצב: חצי מהדרך אל המקום הנכון, ולעולם לא יותר מעשירית */
    const V = A.U.map((u, i) => u + clamp((line[i].t - u) * (known ? .55 : 0), -.1, .1)); for (let i = 1; i < N; i++) V[i] = Math.max(V[i], V[i - 1] + .08);
    /* הגובה: מזיזים צליל שלם. סטייה קטנה נשארת, וצליל אחר לגמרי לא נוגעים בו */
    const dev = [], n = tr.p.length, B = new Float32Array(n);
    if (tone) for (let i = 0; i < N; i++) { const a = zero + A.lag + A.U[i], z = zero + A.lag + Math.min(i + 1 < N ? A.U[i + 1] : 1e9, A.U[i] + line[i].d + .25), w = []; for (let k = Math.round((a + .25 * Math.min(.3, z - a)) * FPS); k < Math.round(z * FPS) - 2; k++) if (tr.p[k] != null) w.push(tr.p[k] - line[i].m - K); const d = w.length > 3 ? med(w) : null; dev.push(d);
      const size = Math.abs(d || 0), fix = d == null || !known || size > (free ? 1.8 : 3.2) ? 0 : -Math.sign(d) * Math.max(0, size - .1) * (free ? .5 : size > 1 ? .95 : .85); for (let k = Math.max(0, Math.round((a - .02) * FPS)); k < Math.min(n, Math.round(z * FPS)); k++) B[k] = !strong ? fix : tr.p[k] == null ? 0 : clamp(line[i].m + K + .3 * clamp(tr.p[k] - line[i].m - K - (d || 0), -1, 1) - tr.p[k], -9, 9); }
    const S = B.map((_, i) => { let s = 0, c = 0; const w = strong ? 2 : 4; for (let k = -w; k <= w; k++) if (i + k >= 0 && i + k < n) { s += B[i + k]; c++; } return s / c; });
    const X = [-.3, ...V, V[N - 1] + line[N - 1].d], Y = [-.3, ...A.U, A.U[N - 1] + line[N - 1].d]; for (let i = 1; i < X.length; i++) { X[i] = Math.max(X[i], X[i - 1] + .02); Y[i] = Math.max(Y[i], Y[i - 1]); }
    const f = curve(X, Y), d = warp(x, tr, song.len, u => f(u - song.head) + zero + A.lag, s => S[clamp(Math.round(s * FPS), 0, n - 1)]);
    /* רק מה שבתוך הקטע: סיום נקי */
    const F = Math.round(.06 * SR), Z = Math.round(.25 * SR), L = d.length; for (let i = 0; i < F; i++) d[i] *= i / F; for (let i = 0; i < Z; i++) d[L - 1 - i] *= i / Z;
    return { d: level(d), zero, key: K, k: fold3(K), syl: line.map((o, i) => o.tie ? null : +V[i].toFixed(2)).filter(v => v != null), known, hit: A.hit, lag: A.lag, dev, U: A.U, V, line, off: A.off, tr };
  }
  /* ---- הבחירה השקטה ---- */
  /* קרוב = ליטוש עדין. רחוק = ההברות האמיתיות של אותו אדם, מסודרות על המנגינה הנכונה. הלקוח לא יודע שיש בחירה */
  function near(r) { const D = r.dev, off = D.filter(v => v == null || Math.abs(v) > 1.5).length / D.length, seen = D.filter(v => v != null), tune = seen.reduce((s, v) => s + Math.min(3, Math.abs(v)), 0) / (seen.length || 1); return r.known && off <= .12 && tune <= .8; }
  function auto(x, zero, role, song, { key = null, free = false } = {}) {
    const r = polish(x, zero, role, song, { key, free }); r.way = 'soft'; const m = free || !pitched(role) || near(r) ? r : rebuilt(x, zero, role, song, key, r) || r; if (pitched(role)) m.d = level(clear(m.d, x)); return m;
  }
  /* השיפוץ מעמעם קצת. מחזירים לקול את הבהירות שהייתה לו בהקלטה עצמה, ולא מעבר לזה */
  function clear(d, x) {
    const split = (v, f) => { const a = 1 - Math.exp(-2 * Math.PI * f / SR), o = new Float32Array(v.length); let p = 0, q = 0; for (let i = 0; i < v.length; i++) { p += (v[i] - p) * a; q += (p - q) * a; o[i] = q; } return o; }, pow = v => { let s = 1e-9; for (const q of v) s += q * q; return s; };
    const top = v => { const l = split(v, 1100), h = v.map((q, i) => q - l[i]); return [l, h, Math.sqrt(pow(h) / pow(l))]; }, [l, h, r] = top(d), g = clamp(1.15 * top(x)[2] / r, 1, 2.2); return l.map((v, i) => v + g * h[i]);
  }
  /* ההברות שבאמת נשרו: איפה כל אחת מתחילה ונגמרת, ובאיזה גובה */
  function syllables(x, tr) {
    const p = whole(tr.p), n = p.length, e = Array.from(tr.e, (_, i) => { let s = 0, c = 0; for (let k = -2; k <= 2; k++) if (i + k >= 0 && i + k < n) { s += tr.e[i + k]; c++; } return s / c; }), cut = [], out = [];
    for (let i = 1; i < n; i++) { if (p[i] == null) continue; if (p[i - 1] == null) { cut.push(i); continue; } /* שקע בעוצמה = עיצור */ const L = Math.max(...e.slice(Math.max(0, i - 14), i)), R = Math.max(...e.slice(i, i + 14)); if (e[i] === Math.min(...e.slice(Math.max(0, i - 6), i + 7)) && e[i] < .72 * Math.min(L, R)) cut.push(i); }
    for (let j = 0; j < cut.length; j++) { const a = cut[j]; let z = a; while (z < n && p[z] != null && (j + 1 >= cut.length || z < cut[j + 1])) z++; if (z - a < 14) continue; const body = [], clear = []; for (let i = a + 5; i < z - 2; i++) { body.push(p[i]); clear.push(tr.c[i] || .6); } const m = med(body), drift = med(body.map(v => Math.abs(v - m))); let top = 0; for (let i = a; i < z; i++) top = Math.max(top, e[i]); if (top < tr.top * .15) continue; out.push({ a, z, m, drift, clear: med(clear), top }); }
    return out;
  }
  /* מי שרחוק מהמנגינה: אותן הברות שהוא שר, עם העיצור והנשיפה שלהן, מונחות על המנגינה הנכונה. שום צליל לא מיוצר */
  function rebuilt(x, zero, role, song, key, r = polish(x, zero, role, song, { key })) {
    const Y = syllables(x, r.tr); if (Y.length < 4) return null; const line = r.line, H = song.head, V = r.known ? r.V : line.map(o => o.t), G = [], loud = med(Y.map(y => y.top)), tp = whole(r.tr.p);
    line.forEach((o, i) => { if (o.tie && G.length) { const g = G[G.length - 1]; g.notes.push([V[i] - g.t, o.m]); g.end = V[i] + o.d; } else G.push({ t: V[i], end: V[i] + o.d, notes: [[0, o.m]] }); });
    /* הסולם: איפה שההברות שלו כבר נמצאות, כדי להזיז כמה שפחות */
    let K = r.key; if (key == null) { const me = med(Y.flatMap(y => Array(y.z - y.a).fill(y.m))), line0 = med(line.flatMap(o => Array(Math.ceil(o.d * 10)).fill(o.m))); K = Math.round(me - line0);
      /* הורדת קול מעבה ומחספסת אותו, והרמה קלה נשמעת טבעית. לכן בוחרים סולם שלא יורד מתחת לצליל הכי נמוך שהוא באמת שר */
      const ys = Y.map(y => y.m), lo = Math.min(...ys), hi = Math.max(...ys), ws = line.map(o => o.m), cost = k => line.reduce((s, o) => s + Math.min(...ys.map(m => { const d = o.m + k - m; return d < 0 ? -1.8 * d : d; })), 0) / line.length + 1.2 * Math.max(0, lo - Math.min(...ws) - k) + .8 * Math.max(0, Math.max(...ws) + k - hi) + .1 * Math.abs(fold3(k)); let top = null; for (let k = K - 3; k <= K + 7; k++) if (Math.abs(fold3(k)) <= 3) { const c = cost(k); if (!top || c < top.c) top = { c, k }; } if (top) K = top.k; }
    const out = new Float32Array(Math.round(song.len * SR)), used = new Map(); let last = null;
    G.forEach((g, i) => {
      const end = Math.min(g.end + .03, i + 1 < G.length ? G[i + 1].t + .02 : 1e9), D = Math.max(.14, end - g.t), want = g.notes[0][1] + K, here = (g.t + zero + r.lag) * FPS; let best = null;
      for (const y of Y) { const d = (y.z - y.a) / FPS, cost = (want < y.m ? .5 : .3) * Math.abs(y.m - want) + .9 * Math.abs(Math.log(Math.min(d, 1.2) / Math.min(D, 1.2))) + 3 * (1 - y.clear) + .8 * y.drift + .003 * Math.abs(y.a - here) + .5 * (used.get(y) || 0) + (y === last ? .6 : 0) + .6 * Math.max(0, loud / y.top - 1.6); if (!best || cost < best.cost) best = { y, cost }; }
      const y = best.y; used.set(y, (used.get(y) || 0) + 1); last = y;
      /* חותכים קצת לפני ההברה, כדי שהעיצור ייכנס שלם */
      const pre = Math.min(.05, y.a / FPS), A = y.a / FPS - pre, Z = Math.min(r.tr.p.length, y.z + 6) / FPS, i0 = Math.round(A * SR), seg = x.slice(i0, Math.round(Z * SR)), f0 = Math.round(A * FPS), t2 = { ...r.tr, p: tp.slice(f0, Math.round(Z * FPS)) };
      const on = pre + .09, off = pre + (y.z - y.a) / FPS - .05, body = Math.max(.05, off - on), need = D - .09, rest = i + 1 >= G.length || G[i + 1].t - g.end > .15, tail = rest ? .2 : .07, len = pre + D + tail;
      /* פתיחה בקצב שלה. הגוף נמתח, ואם אין מספיק הולכים וחוזרים לאורכו */
      const src = u => { if (u < on) return u; const v = u - on; if (v > need) return Math.max(on, off - (v - need) * .5); const rate = body / need; if (rate >= .5) return on + v * rate; const q = (v * .5) % (2 * body); return on + (q < body ? q : 2 * body - q); };
      let now = 0; const bend = s => { const p = t2.p[clamp(Math.round(s * FPS), 0, t2.p.length - 1)]; if (p == null) return 0; let m = g.notes[0][1]; for (let k = 1; k < g.notes.length; k++) m += (g.notes[k][1] - g.notes[k - 1][1]) * clamp((now - pre - g.notes[k][0] + .04) / .08, 0, 1); return m + K + .55 * clamp(p - y.m, -1.2, 1.2) - p; };
      const d = warp(seg, t2, len, u => { now = u; return src(u); }, bend), gain = clamp(loud / y.top, .5, 2) ** .7, at = Math.round((H + g.t - pre) * SR), fi = .02 * SR, fo = (tail + .02) * SR, soft = v => .5 - .5 * Math.cos(Math.PI * clamp(v, 0, 1)); for (let k = 0; k < d.length; k++) if (at + k >= 0 && at + k < out.length) out[at + k] += d[k] * gain * soft(k / fi) * soft((d.length - k) / fo); });
    return { ...r, d: level(out), key: K, k: key ?? fold3(K), syl: G.map(g => +g.t.toFixed(2)), V, way: 'rebuilt' };
  }
  /* הקלטה שלא תצא נעימה בשום דרך: מבקשים עוד פעם, ולא משמיעים. null = בסדר */
  function trouble(x, role) {
    let top = 0, clip = 0; for (const v of x) { const a = Math.abs(v); top = Math.max(top, a); if (a > .985) clip++; } if (top < .01) return 'quiet'; if (clip / x.length > .004) return 'loud';
    const t = track(x), E = [...t.e].sort((a, b) => a - b), q = E[Math.floor(E.length * .06)] / (E[Math.floor(E.length * .75)] || 1); if (pitched(role) && t.p.filter(v => v != null).length < t.p.length * .3) return 'quiet'; return q > .3 ? 'noisy' : null;
  }
  const fold3 = k => ((k + 6) % 12 + 12) % 12 - 6;
  function level(d, to = .13) { let m = 0, s = 0, c = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (const v of d) if (Math.abs(v) > m * .06) { s += v * v; c++; } const g = Math.min(to / (Math.sqrt(s / (c || 1)) || 1), .9 / (m || 1)); return d.map(v => v * g); }
  /* ---- כמה השתפר, ומה הדבר האחד לפעם הבאה ---- */
  function measure(r) { const n = r.dev.filter(v => v != null && Math.abs(v) <= 1.8), t = r.U.map((u, i) => Math.abs(u - r.line[i].t)), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; return { tune: avg(n.map(Math.abs)), time: avg(t) }; }
  /* גיא: ציון לכל זמזום, בשלושה מדדים שאפשר להסביר במילים: מנגינה, קצב, צליל. כל מדד בין אפס לאחת. המדד הרביעי, האם החבר זיהה, מגיע רק מהחבר */
  function score(r) { const D = r.dev || [], L = r.line, N = L.length, avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, k = r.known ? 1 : .3, tune = D.length ? k * avg(D.map(v => v == null ? 0 : clamp(1 - (Math.abs(v) - .3) / 1.7, 0, 1))) : null, time = k * avg(r.U.slice(0, N).map((u, i) => clamp(1 - (Math.abs(u - L[i].t) - .05) / .3, 0, 1))), rush = avg(r.U.slice(0, N).map((u, i) => u - L[i].t)); let held = 0, want = 0; const W = []; if (D.length) L.forEach((o, i) => { const a = Math.round((r.zero + r.lag + r.U[i] + .06) * FPS), z = Math.round((r.zero + r.lag + r.U[i] + Math.max(.12, o.d - .04)) * FPS), v = []; for (let f = a; f < z; f++) { want++; if (r.tr.p[f] != null) { held++; v.push(r.tr.p[f]); } } if (v.length > 3) { const m = med(v); W.push(avg(v.map(q => Math.min(2, Math.abs(q - m))))); } }); const tone = D.length ? .5 * (want ? held / want : 0) + .5 * clamp(1 - (avg(W) - .15) / .6, 0, 1) * (W.length ? 1 : 0) : null; return { tune, time, tone, rush }; }
  function review(r, song, role) {
    const a = measure(r), after = polish(r.d, song.head, role, song, { key: pitched(role) ? r.k : null }), b = measure(after), bad = q => q.tune / .5 + q.time / .1, gain = clamp(Math.round(100 * (1 - bad(b) / (bad(a) || 1))), 0, 95);
    const L = r.line, N = L.length, get = (i, j) => { const w = r.dev.slice(i, j).filter(v => v != null && Math.abs(v) <= 1.8); return w.length > 1 ? w.reduce((x, y) => x + y) / w.length : 0; }, T = [];
    if (pitched(role)) { const end = get(N - 4, N), top = r.dev.map((v, i) => [L[i].m, v]).filter(q => q[1] != null).sort((x, y) => y[0] - x[0]).slice(0, 3), hi = top.reduce((s, q) => s + q[1], 0) / (top.length || 1); T.push([Math.abs(hi) * 1.1, hi < 0 ? 'בפעם הבאה: לחייך בצלילים הגבוהים, זה פותח את הקול.' : 'בפעם הבאה: לזמזם את הצלילים הגבוהים ברוך, כמעט בלחישה.'], [Math.abs(end), end < 0 ? 'בפעם הבאה: נשימה גדולה באמצע, והסוף יפרח.' : 'בפעם הבאה: לסיים ברכות, כמו לילה טוב.']);
      let held = 0, want = 0; L.forEach((o, i) => { if (o.d < .5) return; for (let k = 0; k < o.d * FPS; k++) { want++; if (r.tr.p[Math.round((r.U[i] + 0) * FPS + k + (r.lag + r.zero) * FPS)] != null) held++; } }); if (want) T.push([(1 - held / want) * 1.2, 'בפעם הבאה: ליהנות עוד רגע מהצלילים הארוכים.']); }
    const rush = r.U.reduce((s, u, i) => s + u - L[i].t, 0) / N; T.push([Math.abs(rush) * 8, rush < 0 ? 'בפעם הבאה: להתרווח, יש זמן לכל הברה.' : 'בפעם הבאה: להיכנס יחד עם הפתיחה של הפה.']); T.sort((x, y) => y[0] - x[0]);
    return { gain, before: a, after: b, tip: T[0][0] > .25 ? T[0][1] : 'בפעם הבאה: להוסיף עוד רגש, זה כבר שם.' };
  }
  root.Engine = { SR, FPS, NEED, R8, pitch, half, track, PHRASE, LONG, sample, voice, build, settle, stranger, kindFor, keyFor, lineFor, pitched, fold, fold3, noteAt, align, polish, auto, clear, rebuilt, syllables, near, trouble, review, measure, score, warp, level, med, hz, midi };
})(typeof window === 'undefined' ? globalThis : window);
