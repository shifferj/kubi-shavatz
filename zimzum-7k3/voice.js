/* ההקלטה עצמה: חיתוך השקט, איזון עוצמה, ואריזה קטנה שנפתחת בכל טלפון. הקול לא משתנה.
   STORE = הכתובת של המחסן (hum-storage/Code.gs). ריק = עוד לא חובר, ואי אפשר לשלוח. */
window.STORE = 'https://script.google.com/macros/s/AKfycbxkmsSEkUluwOMq18J0D1JoasONbtU2BvLHpQm0sdy8D523QgDJj1_IgsFayJej_2-H/exec';
(function (root) {
  const SR = 16000;
  function fft(re, im, inv) {
    const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let L = 2; L <= n; L <<= 1) { const w = (inv ? 2 : -2) * Math.PI / L, h = L >> 1; for (let k = 0; k < h; k++) { const c = Math.cos(w * k), q = Math.sin(w * k); for (let i = k; i < n; i += L) { const x = re[i + h] * c - im[i + h] * q, y = re[i + h] * q + im[i + h] * c; re[i + h] = re[i] - x; im[i + h] = im[i] - y; re[i] += x; im[i] += y; } } }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  /* ניקוי רעש: לומדים איך נשמע החדר ברגעים השקטים, ומורידים רק אותו */
  function clean(d) {
    const N = 1024, H = N / 4, K = N / 2 + 1, T = Math.floor((d.length + N) / H), w = Float32Array.from({ length: N }, (_, i) => Math.sin(Math.PI * i / N)), RE = [], IM = [], E = [];
    for (let t = 0; t < T; t++) { const re = new Float32Array(N), im = new Float32Array(N), o = t * H - N / 2; let e = 0; for (let i = 0; i < N; i++) { re[i] = (d[o + i] || 0) * w[i]; e += re[i] * re[i]; } fft(re, im); RE.push(re); IM.push(im); E.push(o < 0 || o + N > d.length ? 1e9 : e); }
    const q = E.map((e, i) => [e, i]).sort((x, y) => x[0] - y[0]).slice(0, Math.max(4, Math.floor(T * .06))).map(x => x[1]), Z = new Float32Array(K), top = [...E].filter(e => e < 1e9).sort((x, y) => y - x)[Math.floor(T * .1)];
    if (E[q[q.length - 1]] > top * .05) return d;                  // אין רגע שקט באמת: לא נוגעים
    for (const t of q) for (let k = 0; k < K; k++) Z[k] += (RE[t][k] ** 2 + IM[t][k] ** 2) / q.length;
    const out = new Float32Array(d.length), g0 = new Float32Array(K).fill(1), g = new Float32Array(K);
    for (let t = 0; t < T; t++) {
      const re = RE[t], im = IM[t];
      for (let k = 0; k < K; k++) { const P = re[k] ** 2 + im[k] ** 2, v = Math.max(.16, 1 - 2.2 * Z[k] / (P + 1e-12)); g0[k] += (v - g0[k]) * (v > g0[k] ? .8 : .3); }
      for (let k = 0; k < K; k++) g[k] = (g0[Math.max(0, k - 1)] + 2 * g0[k] + g0[Math.min(K - 1, k + 1)]) / 4;
      for (let k = 0; k < K; k++) { re[k] *= g[k]; im[k] *= g[k]; if (k && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; } }
      fft(re, im, true); const o = t * H - N / 2; for (let i = 0; i < N; i++) if (o + i >= 0 && o + i < out.length) out[o + i] += re[i] * w[i] / 2;
    }
    return out;
  }
  /* מנקים, מחממים, מאזנים בין חלש לחזק, ומרככים נשימות. הקול והזיופים נשארים של מי שזמזם */
  async function trim(ab, from, to, hum) {
    const o1 = new OfflineAudioContext(1, Math.ceil(ab.duration * SR), SR), s1 = o1.createBufferSource(); s1.buffer = ab; s1.connect(o1.destination); s1.start();
    const all = clean((await o1.startRendering()).getChannelData(0)), a = Math.max(0, from - .12), n = Math.ceil((Math.min(ab.duration, to + .2) - a) * SR), oc = new OfflineAudioContext(1, n, SR), b = oc.createBuffer(1, all.length, SR); b.copyToChannel(all, 0);
    let x = oc.createBufferSource(); x.buffer = b; const src = x;
    const eq = (type, f, gain, Q) => { const q = oc.createBiquadFilter(); q.type = type; q.frequency.value = f; q.gain.value = gain; q.Q.value = Q || .8; x.connect(q); x = q; };
    eq('highpass', 75, 0, .7); eq('lowshelf', 220, 2.5); eq('peaking', 2800, -3, .9); eq('highshelf', 5000, -4);
    const c = oc.createDynamicsCompressor(); c.threshold.value = -28; c.knee.value = 18; c.ratio.value = 3; c.attack.value = .012; c.release.value = .18; x.connect(c); c.connect(oc.destination); src.start(0, a);
    const d = (await oc.startRendering()).getChannelData(0); let g = 0;
    if (hum) for (let i = 0; i < d.length; i++) { const k = Math.round((i / SR + a - from) * 50), v = [-2, -1, 0, 1, 2].some(j => hum.p[k + j] != null) ? 1 : .3; g += (v - g) * .0015; d[i] *= g; }
    let e = 0, m = 0, mx = 0; for (const v of d) mx = Math.max(mx, Math.abs(v)); for (const v of d) if (Math.abs(v) > mx * .05) { e += v * v; m++; }
    const G = Math.min(.18 / (Math.sqrt(e / (m || 1)) || 1), .95 / (mx || 1)), F = SR * .04; for (let i = 0; i < d.length; i++) d[i] *= G * Math.min(1, i / F, (d.length - 1 - i) / F);
    return { d, lead: from - a };
  }
  /* 8 סיביות לדגימה בסולם לוגריתמי, כמו בטלפוניה דיגיטלית */
  const U = 255, LU = Math.log(1 + U);
  function pack(d) { let s = ''; for (const v of d) s += String.fromCharCode(Math.round((Math.sign(v) * Math.log(1 + U * Math.min(1, Math.abs(v))) / LU + 1) * 127.5)); return btoa(s); }
  function unpack(t) { const s = atob(t), d = new Float32Array(s.length); for (let i = 0; i < d.length; i++) { const y = s.charCodeAt(i) / 127.5 - 1; d[i] = Math.abs(y) < .005 ? 0 : Math.sign(y) * (Math.pow(1 + U, Math.abs(y)) - 1) / U; } return d; }
  const ask = async (url, o, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 25000); try { return await (await fetch(url, { ...o, signal: c.signal })).json(); } finally { clearTimeout(t); } };
  async function save(d) { const r = await ask(root.STORE, { method: 'POST', body: pack(d) }); if (!r.id) throw Error(r.error || 'store'); return r.id; }
  /* קול של מישהו אחר. ההקלטה נשלחת לשירות חיצוני דרך המחסן, ולא נשמרת אצלנו. sex = m או f */
  async function change(d, sex, who) { const r = await ask(root.STORE, { method: 'POST', body: `voice:${sex}:${who}:${pack(d)}` }, 55000); if (!r.a) throw Error(r.error || 'store'); return unpack(r.a); }
  /* מי פתח ומי זיהה. אם זה נכשל המשחק ממשיך כרגיל */
  const mark = (id, who, ok) => ask(root.STORE, { method: 'POST', body: JSON.stringify({ id, who, ok: ok ? 1 : 0 }) }).catch(() => null);
  const seen = ids => ask(root.STORE + '?seen=' + ids.join(',')).then(r => r.seen || {}).catch(() => ({}));
  async function load(id) { const r = await ask(root.STORE + '?id=' + id); if (!r.a) throw Error(r.error || 'store'); return unpack(r.a); }
  /* שירה מעל זמזום: שני הקולות בהקלטה אחת. skip = כמה שניות מתחילת השירה שייכות להכנה */
  function mix(base, sing, skip) {
    const o = new Float32Array(base.length), k = Math.round(skip * SR); let mx = 0;
    for (let i = 0; i < o.length; i++) { o[i] = base[i] * .6 + (sing[i + k] || 0) * .95; mx = Math.max(mx, Math.abs(o[i])); }
    const g = Math.min(1.3, .95 / (mx || 1)); for (let i = 0; i < o.length; i++) o[i] *= g; return o;
  }
  /* הד של חדר נעים, רק בהשמעה */
  let room = null;
  function hall(ctx) {
    if (room && room.sampleRate === ctx.sampleRate) return room; const n = Math.floor(ctx.sampleRate * 1.3); room = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const r = room.getChannelData(c); let y = 0; for (let i = Math.floor(ctx.sampleRate * .012); i < n; i++) { y += ((Math.random() * 2 - 1) - y) * (.4 - .3 * i / n); r[i] = y * Math.exp(-6 * i / n); } } return room;
  }
  /* צלילים חלשים וחזקים מתקרבים זה לזה, וכל צליל נכנס ברכות במקום בבום. הגובה והקצב לא משתנים */
  function even(d) {
    const B = 160, n = Math.ceil(d.length / B), E = new Float32Array(n), o = new Float32Array(d.length); for (let k = 0; k < n; k++) { let e = 0; for (let i = k * B; i < Math.min(d.length, k * B + B); i++) e += d[i] * d[i]; E[k] = Math.sqrt(e / B); }
    const S = E.map((_, k) => { let e = 0, c = 0; for (let j = -9; j <= 9; j++) if (k + j >= 0 && k + j < n) { e += E[k + j]; c++; } return e / c; }), top = Math.max(...S), on = [...S].filter(v => v > top * .12).sort((a, b) => a - b), ref = on[Math.floor(on.length * .6)] || 1;
    const G = S.map((v, k) => (v < ref * .15 ? 1 : Math.max(.7, Math.min(1.7, Math.pow(ref / v, .6)))) * Math.min(1, 1.35 * v / (E[k] || 1e-6)));
    let g = G[0] || 1, mx = 0; for (let i = 0; i < d.length; i++) { g += (G[Math.floor(i / B)] - g) * .004; o[i] = d[i] * g; mx = Math.max(mx, Math.abs(o[i])); }
    if (mx > .9) for (let i = 0; i < o.length; i++) o[i] *= .9 / mx; return o;
  }
  /* הצליל הנעים, רק בהשמעה: חם, בלי שריקות, מוכפל בעדינות כמו בהקלטת אולפן, ועם הד של חדר. ההקלטה השמורה לא משתנה */
  function silk(ctx, src, g) {
    let x = src; const eq = (type, f, gain, Q) => { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; q.gain.value = gain; q.Q.value = Q; x.connect(q); x = q; };
    eq('highpass', 85, 0, .7); eq('peaking', 240, 2, .8); eq('peaking', 1500, -2.5, .8); eq('lowpass', 3200, 0, -2);
    const cv = ctx.createConvolver(), wet = ctx.createGain(); cv.buffer = hall(ctx); wet.gain.value = .34; x.connect(g); x.connect(cv); cv.connect(wet); wet.connect(g);
    for (const [at, hz, side] of [[.017, .31, -.8], [.026, .43, .8]]) {
      const l = ctx.createDelay(.1), w = ctx.createOscillator(), a = ctx.createGain(), v = ctx.createGain(); l.delayTime.value = at; w.frequency.value = hz; a.gain.value = .0016; v.gain.value = .26; w.connect(a); a.connect(l.delayTime); w.start(); x.connect(l); l.connect(v); v.connect(cv);
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = side; v.connect(p); p.connect(g); } else v.connect(g); src.addEventListener('ended', () => setTimeout(() => { try { w.stop(); } catch (e) {} }, 1500));
    }
  }
  function play(ctx, dest, d, lead) {
    const b = ctx.createBuffer(1, d.length, SR), s = ctx.createBufferSource(), g = ctx.createGain(); b.copyToChannel(even(d), 0); s.buffer = b; silk(ctx, s, g); g.connect(dest); const t = ctx.currentTime + .06; s.start(t);
    return { t0: t + lead, dur: d.length / SR - lead + .5, stop() { const n = ctx.currentTime; g.gain.setTargetAtTime(0, n, .04); try { s.stop(n + .25); } catch (e) {} setTimeout(() => g.disconnect(), 500); } };
  }
  root.Voice = { SR, clean, mix, trim, pack, unpack, save, load, change, mark, seen, play };
})(window);
