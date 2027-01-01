/* משפט אחר משפט: כל משפט מוקלט לבד, מנוקה לבד, ומונח במקום המדויק שלו בשיר.
   כך שומעים ומזמזמים רק כמה שניות, והקטע יוצא נקי ובקצב הנכון. */
(root => {
  const SR = 16000, FR = 50, med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  /* משפט קצרצר מצטרף לשכן, כדי שיהיה מה לזמזם */
  function chunks(p) {
    const o = []; for (const [a, z] of p) { const l = o[o.length - 1]; if (l && (z - a < 1.5 || l[1] - l[0] < 1.5) && z - l[0] <= 4.8) l[1] = z; else o.push([a, z]); } return o;
  }
  /* הקלטה של משפט אחד ← קול נקי. השקט של הספירה לאחור מלמד איך נשמע החדר */
  async function prep(ab) {
    const oc = new OfflineAudioContext(1, Math.ceil(ab.duration * SR), SR), s = oc.createBufferSource(); s.buffer = ab; s.connect(oc.destination); s.start();
    const raw = (await oc.startRendering()).getChannelData(0), h = root.Hum.analyze(raw, SR, .4); if (!h) return null;
    const d = root.Voice.clean(raw), f = Math.round(h.from * FR), on = i => h.p[i - f] != null; let e = 0, c = 0, g = 0;
    for (let i = 0; i < d.length; i++) if (on(Math.floor(i / SR * FR))) { e += raw[i] ** 2; c++; }
    const level = Math.sqrt(e / (c || 1)); e = 0; for (let i = 0; i < d.length; i++) if (on(Math.floor(i / SR * FR))) e += d[i] ** 2;
    const G = Math.min(12, .12 / (Math.sqrt(e / (c || 1)) || 1)), n = Math.ceil(d.length / SR * FR), open = Array.from({ length: n }, (_, i) => { for (let k = -5; k <= 5; k++) if (on(i + k)) return 1; return 0; });
    for (let i = 0; i < d.length; i++) { g += ((open[Math.floor(i / SR * FR)] || 0) - g) * .003; d[i] *= g * G; }   // נשימות ורחשים בין הצלילים
    return { d, p: h.p, from: h.from, to: h.to, level };
  }
  /* כמה המשפט דומה למנגינה שנמדדה, ובאיזה גובה הוא נאמר ביחס אליה. null = אין מדידה לשיר הזה */
  function fit(id, part, [a, z]) {
    const T = (root.TUNE || {})[id]; if (!T) return null; const i = Math.max(0, Math.round((a - .2 - T.t0) * 10)), m = T.m.slice(i, Math.max(i, Math.round((z + .2 - T.t0) * 10))), R = root.Tune.open(m).filter(x => x != null); if (R.length < 9 || R.length < m.length * .55) return null;   // מדידה דלילה: לא שופטים לפיה
   
    const r = root.Tune.near(m, part.p, a - (T.t0 + i / 10), .5), raw = med(part.p.filter(x => x != null)) - med(R); return { s: r.s, off: -r.t + 12 * Math.round((raw + r.t) / 12) };
  }
  function tune(part, by) {
    const at = t => { const k = Math.round((t / SR - part.from) * FR); return part.p[k] ?? part.p[k - 1] ?? part.p[k + 1] ?? null; }, r = 2 ** (by / 12);
    return root.Master.shift(part.d, t => { const v = at(t); return v == null ? 0 : SR / (440 * 2 ** ((v - 69) / 12)); }, () => r);
  }
  /* מחברים: כל משפט נכנס בדיוק בזמן שלו בשיר, ובאותו סולם כמו המשפט הכי טוב */
  function join(id, parts, C) {
    const F = parts.map((p, i) => fit(id, p, C[i])), best = F.reduce((b, f, i) => f && f.s >= .75 && (b < 0 || f.s > F[b].s) ? i : b, -1), t0 = Math.max(0, C[0][0] - .3), out = new Float32Array(Math.ceil((C[C.length - 1][1] + .5 - t0) * SR)), moved = [];
    parts.forEach((p, i) => {
      const by = best >= 0 && F[i] && F[i].s >= .75 ? F[best].off - F[i].off : 0, d = Math.abs(by) >= .3 && Math.abs(by) <= 5 ? tune(p, by) : p.d; moved.push(d === p.d ? 0 : by);
      const skip = Math.round(Math.max(0, p.from - .1) * SR), to = Math.round((C[i][0] - t0 - Math.min(.1, p.from)) * SR), stop = Math.min(out.length, C[i + 1] ? Math.round((C[i + 1][0] - t0 - .1) * SR) : out.length, to + Math.round((p.to + .12) * SR) - skip), f = SR * .05;
      for (let k = to; k < stop; k++) if (k >= 0) out[k] += (d[skip + k - to] || 0) * Math.min(1, (k - to) / (SR * .02), (stop - k) / f);
    });
    return { d: out, from: t0, moved };
  }
  root.Steps = { SR, chunks, prep, fit, join };
})(window);
