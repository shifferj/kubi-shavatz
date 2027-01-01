/* הלב של המשחק: הקלטה ← טביעה של הזמזום ← קישור ← דמות שמזמזמת.
   ההקלטה עצמה לא נשמרת ולא נשלחת. בקישור יש רק את גובה הצליל ואת גוון הקול לאורך הזמן,
   ומהם בונים את הקול מחדש. לכן הדמות נשמעת כמו אדם, ושיר שנשמע ברקע לא עובר לקישור. */
(function (root) {
  const RATE = 50, MAX = 9.4 * RATE, OLD = 8 * RATE;                    // 50 נקודות גובה בשנייה; גוון קול בכל נקודה שנייה
  const BANDS = [120, 220, 350, 520, 750, 1050, 1500, 2200, 3200, 4500], B = BANDS.length, STEP = 3, LOGB = BANDS.map(Math.log);
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

  function pitch(b, sr) {
    const lo = Math.floor(sr / 1000), hi = Math.min(Math.floor(sr / 70), b.length >> 1), n = b.length - hi, d = new Float32Array(hi + 2);
    let mx = 0;
    for (let lag = lo - 1; lag <= hi + 1; lag++) {
      let ac = 0, m = 0;
      for (let i = 0; i < n; i++) { const x = b[i], y = b[i + lag] || 0; ac += x * y; m += x * x + y * y; }
      d[lag] = m ? 2 * ac / m : 0;
      if (lag >= lo && lag <= hi && d[lag] > mx) mx = d[lag];
    }
    if (mx < .55) return 0;
    for (let lag = lo; lag <= hi; lag++) if (d[lag] > .88 * mx && d[lag] >= d[lag - 1] && d[lag] >= d[lag + 1]) {
      const a = d[lag - 1], c = d[lag + 1], den = a - 2 * d[lag] + c;
      return sr / (lag + (den ? (a - c) / (2 * den) : 0));
    }
    return 0;
  }
  /* הקטנת קצב הדגימה עם סינון, כדי שהניתוח יהיה מהיר גם בטלפון */
  function shrink(pcm, sr) {
    const k = Math.max(1, Math.floor(sr / 11025)); if (k === 1) return { pcm, sr };
    const R = k * 6, w = new Float32Array(2 * R + 1); let sum = 0;
    for (let i = -R; i <= R; i++) { const x = i / k * .95; w[i + R] = (x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1) * (.5 + .5 * Math.cos(Math.PI * i / R)); sum += w[i + R]; }
    const n = Math.floor(pcm.length / k), o = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; const c = i * k; for (let j = Math.max(-R, -c), e = Math.min(R, pcm.length - 1 - c); j <= e; j++) s += pcm[c + j] * w[j + R]; o[i] = s / sum; }
    return { pcm: o, sr: sr / k };
  }
  /* גוון הקול ברגע אחד: עוצמת הצלילים העיליים, בדציבלים, מסוכמת לעשר נקודות */
  function colour(x, at, sr, f0) {
    const W = Math.round(sr * .05), s = Math.round(at - W / 2), pts = [];
    for (let h = 1; h * f0 < Math.min(5000, sr * .46) && h <= 45; h++) {
      const c = 2 * Math.cos(2 * Math.PI * h * f0 / sr); let a = 0, b = 0;
      for (let i = 0; i < W; i++) { const v = (x[s + i] || 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / W)) + c * a - b; b = a; a = v; }
      pts.push([Math.log(h * f0), 10 * Math.log10((a * a + b * b - c * a * b) * 16 / (W * W) + 1e-12)]);
    }
    return LOGB.map(l => { if (l <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (l <= pts[i][0]) { const [p, u] = pts[i - 1], [q, v] = pts[i]; return u + (v - u) * (l - p) / (q - p); } return pts[pts.length - 1][1] - 6; });
  }

  /* הקלטה ← {p: גובה בחצאי טונים או null, c: גוון לכל שתי נקודות, e: עוצמה 0..1 לתצוגה} */
  function analyze(raw, rawSr, least = .8) {
    const { pcm, sr } = shrink(raw, rawSr), W = Math.round(sr * .044), hop = sr / RATE, F = [];
    for (let t = 0; t + W < pcm.length; t += hop) { const b = pcm.subarray(Math.floor(t), Math.floor(t) + W); let s = 0; for (const v of b) s += v * v; F.push({ b, r: Math.sqrt(s / W), at: t + W / 2 }); }
    if (!F.length) return null;
    const sorted = F.map(f => f.r).sort((a, b) => a - b), top = sorted[Math.floor(sorted.length * .95)]; if (top < .002) return null;
    let p = F.map(f => { if (f.r < top * .07) return null; const h = pitch(f.b, sr); return h ? 69 + 12 * Math.log2(h / 440) : null; });
    /* אוקטבות שגויות, קפיצות, חורים קטנים ורסיסים: אלה הדברים שעושים קול מקוטע */
    p = p.map((v, i) => { if (v == null) return v; const m = med(p.slice(Math.max(0, i - 20), i + 21).filter(x => x != null)); return v - m > 9 ? v - 12 : m - v > 9 ? v + 12 : v; });
    p = p.map((v, i) => v == null ? v : med(p.slice(Math.max(0, i - 2), i + 3).filter(x => x != null)));
    const runs = want => { const o = []; for (let i = 0; i < p.length; i++) if ((p[i] != null) === want) { let j = i; while (j < p.length && (p[j] != null) === want) j++; o.push([i, j]); i = j; } return o; };
    runs(false).forEach(([a, z]) => { if (a && z < p.length && z - a <= 4) for (let i = a; i < z; i++) p[i] = p[a - 1] + (p[z] - p[a - 1]) * (i - a + 1) / (z - a + 1); });
    runs(true).forEach(([a, z]) => { if (z - a < 5) for (let i = a; i < z; i++) p[i] = null; });
    const first = p.findIndex(x => x != null); if (first < 0) return null;
    let last = p.length - 1; while (p[last] == null) last--;
    const a = Math.max(0, first - 2); let z = Math.min(last + 3, a + MAX, p.length);
    if (z < last) for (let i = z; i > a + 6 * RATE; i--) if ([0, 1, 2, 3, 4].every(k => p[i - k] == null)) { z = i - 1; break; }   // זמזום ארוך נגמר בנשימה, לא באמצע צליל
    p = p.slice(a, z); if (p.length & 1) p.push(null);
    if (p.filter(x => x != null).length < RATE * least) return null;
    const c = []; let peak = -200;
    for (let i = 0; i < p.length; i += 2) { const v = p[i] ?? p[i + 1]; if (v == null) { c.push(null); continue; } const f = F[a + (p[i] != null ? i : i + 1)]; const k = colour(pcm, f.at, sr, 440 * 2 ** ((v - 69) / 12)); peak = Math.max(peak, ...k); c.push(k); }
    const q = c.map(k => k ? k.map(d => Math.max(0, Math.min(15, Math.round(15 + (d - peak) / STEP)))) : new Array(B).fill(0));
    return { ...finish(p, q), from: a / RATE, to: (a + p.length) / RATE };
  }
  function finish(p, c) { const l = c.map(k => Math.max(...k)); return { p, c, e: p.map((v, i) => v == null ? 0 : Math.max(.08, 10 ** ((l[i >> 1] - 15) * STEP / 30))) }; }

  /* ---------- קישור ---------- */
  const b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  /* ערבוב קל, רק כדי שלא יהיה אפשר לראות את התשובה בקישור. זו לא הצפנה */
  const mask = (u, k) => u.map((x, i) => i ? x ^ ((k * 31 + i * 73 + (i * i) % 251) & 255) : x);
  /* גרסה 6: קישור קצר. רק מספר ההקלטה, השיר והשם. את קו המנגינה מחשבים מההקלטה אצל מי שפותח (sketch).
     גרסאות 4 ו־5, עם המנגינה בתוך הקישור, ממשיכות להיפתח */
  function encode({ song, char, name, id, streak = 0, verdict = 0, at = null }) {   // verdict: 0 לא נשאל, 1 השופט נכשל, 2 השופט זיהה, 3 שירה מעל זמזום
    const nm = new TextEncoder().encode((name || '').slice(0, 14)), key = 1 + Math.floor(Math.random() * 254);
    return b64(mask(Uint8Array.from([key, 6, song, char, nm.length, ...nm, Math.min(255, streak), verdict, ...id.match(/../g).map(h => parseInt(h, 16)), ...(at == null ? [] : [at >> 8, at & 255])]), key));
  }
  /* הזמזום מתוך ההקלטה עצמה. אם אין בה גובה ברור, השפתיים זזות לפי העוצמה */
  function sketch(d, sr) {
    const h = analyze(d, sr); if (h) return { hum: h, lead: h.from };
    const k = sr / RATE, n = Math.min(MAX, Math.floor(d.length / k)), e = Array.from({ length: n }, (_, i) => { let s = 0; for (let j = Math.floor(i * k); j < (i + 1) * k; j++) s += d[j] * d[j]; return Math.sqrt(s / k); }), mx = Math.max(...e, 1e-6);
    return { hum: { p: e.map(v => v > mx * .12 ? 60 : null), e: e.map(v => v / mx) }, lead: 0 };
  }
  function decode(s) {
    try {
      const raw = unb64(s), u = mask(raw, raw[0]), ver = u[1]; let i = 2;
      if (!(ver >= 1 && ver <= 6)) return null;
      const song = u[i++], char = u[i++], ln = u[i++]; if (ln > 60) return null;
      const name = new TextDecoder().decode(u.slice(i, i + ln)); i += ln;
      const streak = ver >= 3 ? u[i++] : 0, verdict = ver >= 3 ? u[i++] : 0;
      if (ver >= 4) {
        const id = Array.from(u.slice(i, i + 16), x => x.toString(16).padStart(2, '0')).join(''); i += 16;
        if (ver === 6) return (u.length === i || u.length === i + 2) && id.length === 32 ? { song, char, name, id, hum: { p: [], e: [] }, seed: raw[0], streak, verdict, at: u.length > i ? u[i] * 256 + u[i + 1] : null } : null;   // at = השנייה בשיר שהמזמזם בחר
        const n = u[i++], p = [], e = []; const end = i + 2 * n; if (!(n >= 5) || (ver === 4 ? u.length !== end : u.length <= end)) return null;
        for (; i < end; i += 2) for (let k = 0; k < 4; k++) { p.push(u[i] ? (u[i] - 1) / 5 + 36 : null); e.push(u[i + 1] / 255); }
        const hum = { p, e }; if (ver === 5) hum.b = Array.from(u.slice(end), x => x * 2);
        return { song, char, name, id, hum, seed: raw[0], streak, verdict };
      }
      const n = u[i++], p = [], c = []; if (n < 5) return null;
      if (ver === 1) {                               // קישורים מהגרסה הראשונה
        if (u.length !== i + n + Math.ceil(n / 2)) return null;
        const old = Array.from(u.slice(i, i + n), v => v ? (v - 1) / 4 + 33 : null), N = Math.floor(n * 2.5) & ~1;
        for (let k = 0; k < N; k++) p.push(old[Math.floor(k / 2.5)] ?? null);
        for (let k = 0; k < N; k += 2) c.push([14, 14, 12, 9, 7, 6, 5, 4, 2, 0]);
        return { song, char, name, hum: finish(p, c), seed: raw[0], streak, verdict };
      }
      if (n > OLD / 2) return null;
      for (let k = 0; k < n; k++) {
        const a = u[i++], b = u[i++]; if (b === undefined) return null;
        p.push(a ? (a - 1) / 5 + 36 : null, b ? (b - 1) / 5 + 36 : null);
        if (a || b) { const f = []; for (let j = 0; j < B / 2; j++) { if (i >= u.length) return null; const x = u[i++]; f.push(x >> 4, x & 15); } c.push(f); } else c.push(new Array(B).fill(0));
      }
      return i === u.length ? { song, char, name, hum: finish(p, c), seed: raw[0], streak, verdict } : null;
    } catch (err) { return null; }
  }

  /* ---------- קול של דמות ----------
     at = הגובה הטבעי של הדמות, body = גודל הגוף: מעל 1 קטן וילדי, מתחת ל־1 גדול ועמוק */
  const VOICES = [
    { at: 60, body: 1.06, air: .02 },    // נאווה
    { at: 45, body: .86, air: .012 },    // ברוך
    { at: 70, body: 1.24, air: .02 },    // פיצקי
    { at: 53, body: 1, air: 0, robot: 1 },
    { body: 1, air: .012 }               // הקול שלי, בלי שינוי
  ];
  function render(hum, vi, SR = 24000) {
    const V = VOICES[vi] || VOICES[0], p = hum.p, n = p.length, src = med(p.filter(x => x != null)), shift = V.at ? Math.round(V.at - src) : 0;
    const form = V.body * 2 ** (Math.max(-14, Math.min(14, shift)) * .012), hop = SR / RATE, N = Math.floor((n + 6) * hop), out = new Float32Array(N);
    /* גובה רציף: ממלאים שתיקות מהצליל הסמוך ומחליקים את המדרגות */
    let f = p.slice(), last = null; for (let i = 0; i < n; i++) { if (f[i] == null) f[i] = last; else last = f[i]; }
    for (let i = n - 1, nx = null; i >= 0; i--) { if (f[i] == null) f[i] = nx; else nx = f[i]; }
    f = f.map((v, i) => { const l = p[i - 1] != null && p[i] != null ? f[i - 1] : v, r = p[i + 1] != null && p[i] != null ? f[i + 1] : v; return (l + 2 * v + r) / 4; });
    if (V.robot) f = f.map(Math.round);
    const on = p.map(v => v == null ? 0 : 1), C = hum.c, H = 48, amp = new Float32Array(H), prev = new Float32Array(H), ph = new Float32Array(H);
    for (let h = 1; h < H; h++) ph[h] = -Math.PI * h * h / 26;   // פיזור פאזות, כדי שלא יישמע זמזום חשמלי
    /* דציבלים בתדר מסוים, במיצוע חלק בין הנקודות ובין הרגעים */
    const level = (i, lf) => { const x = Math.max(0, Math.min(C.length - 1, (i - .5) / 2)), a = Math.floor(x), w = x - a, u = C[a], z = C[Math.min(C.length - 1, a + 1)]; const g = k => { const A = on[2 * a] || on[2 * a + 1], Z = on[2 * a + 2] || on[2 * a + 3]; return A && Z ? u[k] + (z[k] - u[k]) * w : A ? u[k] : z[k]; };
      if (lf <= LOGB[0]) return g(0); for (let k = 1; k < B; k++) if (lf <= LOGB[k]) { const t = (lf - LOGB[k - 1]) / (LOGB[k] - LOGB[k - 1]); return g(k - 1) + (g(k) - g(k - 1)) * t; } return g(B - 1) - (lf - LOGB[B - 1]) * 12; };
    let nz = 0, nz2 = 0;
    for (let i = 0; i < n + 5; i++) {
      const k = Math.min(i, n - 1), k2 = Math.min(i + 1, n - 1), f1 = 440 * 2 ** ((f[k] + shift - 69) / 12), f2 = V.robot ? f1 : 440 * 2 ** ((f[k2] + shift - 69) / 12), live = i + 1 < n && on[k2], base = Math.round(i * hop), L = Math.round((i + 1) * hop) - base;
      let sum = 0;
      for (let h = 1; h < H; h++) {
        const fr = h * f2; let a = 0;
        if (live && fr < 5200) { const lv = level(k2, Math.log(fr / form)); a = lv <= .3 ? 0 : 10 ** ((lv - 15) * STEP / 20); if (V.robot) a = 10 ** ((level(k2, LOGB[1]) - 15) * STEP / 20) * (h & 1 ? .5 / h : .04); }
        /* כניסה מהירה, יציאה רכה */
        amp[h] = a > prev[h] ? prev[h] + (a - prev[h]) * .75 : prev[h] + (a - prev[h]) * .5; if (amp[h] < 1e-5) amp[h] = 0; sum += amp[h];
        if (!amp[h] && !prev[h]) { ph[h] += Math.PI * h * (f1 + f2) / SR * L; continue; }
        let q = ph[h]; const d = 2 * Math.PI * h / SR, da = (amp[h] - prev[h]) / L, df = (f2 - f1) / L;
        for (let j = 0, A = prev[h], fq = f1; j < L; j++) { out[base + j] += A * Math.sin(q); q += d * fq; fq += df; A += da; }
        ph[h] = q % (2 * Math.PI); prev[h] = amp[h];
      }
      if (V.air) for (let j = 0; j < L; j++) { const w = Math.random() * 2 - 1; nz += (w - nz) * .5; nz2 += (nz - nz2) * .12; out[base + j] += (nz - nz2) * V.air * sum; }
    }
    /* עוצמה אחידה לכל הדמויות */
    let s = 0, c = 0, mx = 0; for (const v of out) { mx = Math.max(mx, Math.abs(v)); if (Math.abs(v) > 1e-4) { s += v * v; c++; } }
    const g = Math.min(.2 / (Math.sqrt(s / (c || 1)) || 1), .92 / (mx || 1)); for (let i = 0; i < N; i++) out[i] *= g;
    return { data: out, sr: SR };
  }
  let room = null;
  function perform(ctx, dest, hum, vi) {
    const r = render(hum, vi), buf = ctx.createBuffer(1, r.data.length, r.sr); buf.copyToChannel(r.data, 0);
    if (!room || room.sampleRate !== ctx.sampleRate) { const n = Math.floor(ctx.sampleRate * .45); room = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .35; d[i] = y * Math.exp(-i / n * 6.5); } } }
    const src = ctx.createBufferSource(), wet = ctx.createGain(), cv = ctx.createConvolver(), bus = ctx.createGain(); src.buffer = buf; cv.buffer = room; wet.gain.value = .22;
    src.connect(bus); src.connect(cv); cv.connect(wet); wet.connect(bus); bus.connect(dest);
    const t0 = ctx.currentTime + .06; src.start(t0);
    return { t0, dur: hum.p.length / RATE, stop() { const t = ctx.currentTime; bus.gain.setTargetAtTime(0, t, .015); try { src.stop(t + .1); } catch (e) {} setTimeout(() => bus.disconnect(), 200); } };
  }
  root.Hum = { RATE, MAX, pitch, analyze, sketch, encode, decode, render, perform, VOICES };
})(typeof window === 'undefined' ? globalThis : window);
