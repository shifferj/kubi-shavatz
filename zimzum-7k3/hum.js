/* הלב של המשחק: זמזום ← קו מנגינה ← קישור ← דמות שמזמזמת.
   הקול עצמו לא נשמר ולא נשלח. בקישור יש רק את קו המנגינה. */
(function (root) {
  const RATE = 20, MAX = 8 * RATE;              // 20 דגימות בשנייה, עד 8 שניות
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

  /* גובה הצליל במקטע קצר. אפס כשאין קול ברור */
  function pitch(b, sr) {
    const lo = Math.floor(sr / 900), hi = Math.min(Math.floor(sr / 70), b.length >> 1), n = b.length - hi, d = new Float32Array(hi + 2);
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

  /* מקטין את קצב הדגימה, כדי שהניתוח יהיה מהיר גם בטלפון */
  function shrink(pcm, sr) {
    const k = Math.max(1, Math.floor(sr / 11025)), n = Math.floor(pcm.length / k), o = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j++) s += pcm[i * k + j]; o[i] = s / k; }
    return { pcm: o, sr: sr / k };
  }

  /* הקלטה ← {p: גובה בחצאי טונים או null, e: עוצמה 0..1}. מחזיר null אם אין זמזום */
  function analyze(raw, rawSr) {
    const { pcm, sr } = shrink(raw, rawSr), W = Math.round(sr * .046), hop = sr / RATE, F = [];
    for (let t = 0; t + W < pcm.length; t += hop) {
      const b = pcm.subarray(Math.floor(t), Math.floor(t) + W); let s = 0;
      for (let i = 0; i < W; i++) s += b[i] * b[i];
      F.push({ b, r: Math.sqrt(s / W) });
    }
    if (!F.length) return null;
    const sorted = F.map(f => f.r).sort((a, b) => a - b), top = sorted[Math.floor(sorted.length * .95)] || 0;
    if (top < .002) return null;
    let p = F.map(f => { if (f.r < top * .09) return null; const h = pitch(f.b, sr); return h ? 69 + 12 * Math.log2(h / 440) : null; });
    /* קפיצות אוקטבה שגויות: מיישרים לפי הסביבה */
    p = p.map((v, i) => { if (v == null) return v; const m = med(p.slice(Math.max(0, i - 7), i + 8).filter(x => x != null)); return v - m > 9 ? v - 12 : m - v > 9 ? v + 12 : v; });
    p = p.map((v, i) => v == null ? v : med([p[i - 1], v, p[i + 1]].filter(x => x != null)));
    /* צלילים בודדים של פחות מ־100 אלפיות הם רעש */
    p = p.map((v, i) => v != null && p[i - 1] == null && p[i + 1] == null ? null : v);
    const first = p.findIndex(x => x != null); if (first < 0) return null;
    let last = p.length - 1; while (p[last] == null) last--;
    const a = Math.max(0, first - 1), z = Math.min(last + 2, a + MAX);
    p = p.slice(a, z); const e = F.slice(a, z).map(f => Math.min(1, f.r / top));
    return p.filter(x => x != null).length < RATE ? null : { p, e };
  }

  /* ---------- קישור ---------- */
  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  /* ערבוב קל, רק כדי שלא יהיה אפשר לראות את התשובה בקישור. זו לא הצפנה */
  const mask = (u, k) => u.map((x, i) => i ? x ^ ((k * 31 + i * 73 + (i * i) % 251) & 255) : x);
  function encode({ song, char, name, hum }) {
    const nm = new TextEncoder().encode((name || '').slice(0, 14)), n = hum.p.length, key = 1 + Math.floor(Math.random() * 254);
    const o = [key, 1, song, char, nm.length, ...nm, n];
    hum.p.forEach(v => o.push(v == null ? 0 : Math.max(1, Math.min(255, Math.round((v - 33) * 4) + 1))));
    for (let i = 0; i < n; i += 2) o.push(Math.round(hum.e[i] * 15) << 4 | Math.round((hum.e[i + 1] || 0) * 15));
    return b64(mask(Uint8Array.from(o), key));
  }
  function decode(s) {
    try {
      const raw = unb64(s), u = mask(raw, raw[0]); let i = 1;
      if (u[i++] !== 1) return null;
      const song = u[i++], char = u[i++], ln = u[i++]; if (ln > 60) return null;
      const name = new TextDecoder().decode(u.slice(i, i + ln)); i += ln;
      const n = u[i++], p = [], e = [];
      if (n < 5 || n > MAX || u.length !== i + n + Math.ceil(n / 2)) return null;
      for (let k = 0; k < n; k++) { const v = u[i + k]; p.push(v ? (v - 1) / 4 + 33 : null); const x = u[i + n + (k >> 1)]; e.push((k & 1 ? x & 15 : x >> 4) / 15); }
      return { song, char, name, hum: { p, e }, seed: raw[0] };
    } catch (err) { return null; }
  }

  /* ---------- קול של דמות ----------
     מקור צליל דמוי מיתרי קול, ועליו תהודות של פה סגור ("מממ") ופה פתוח ("נה").
     הגובה הולך בדיוק אחרי הזמזום האמיתי, כולל הגלישות והרעד, ולכן זה נשמע חי. */
  const VOICES = [
    { at: 62, open: .75, form: [[700, 1], [1250, .5], [2700, .22]], air: .03, tilt: 1.25 },  // נאווה
    { at: 45, open: .3,  form: [[430, 1], [900, .4], [2300, .12]], air: .02, tilt: 1.1 },    // ברוך
    { at: 74, open: 1,   form: [[950, 1], [1700, .6], [3400, .3]], air: .04, tilt: 1.35 },   // פיצקי
    { at: 55, open: .8,  form: [[600, 1], [1700, .7], [2500, .4]], air: 0, tilt: .7, robot: 1 } // רובוט
  ];
  function perform(ctx, dest, hum, vi) {
    const V = VOICES[vi] || VOICES[0], n = hum.p.length, dur = n / RATE, t0 = ctx.currentTime + .08;
    const shift = Math.round(V.at - med(hum.p.filter(x => x != null)));
    const S = 4, N = n * S, f = new Float32Array(N), g = new Float32Array(N), o = new Float32Array(N);
    let last = hum.p.find(x => x != null) || 60, since = 99;
    for (let i = 0; i < N; i++) {
      const x = i / S, k = Math.floor(x), w = x - k, a = hum.p[k], b = hum.p[Math.min(n - 1, k + 1)];
      let v = a != null && b != null ? a + (b - a) * w : a != null ? a : last;
      if (V.robot) v = Math.round(v);
      last = v; f[i] = 440 * 2 ** ((v + shift - 69) / 12);
      const ea = hum.e[k], eb = hum.e[Math.min(n - 1, k + 1)], en = ea + (eb - ea) * w, on = a != null;
      const prev = hum.p[k - 1], dip = k > 1 && hum.e[k] > hum.e[k - 1] * 1.35, jump = prev != null && a != null && Math.abs(a - prev) > 1.4;
      if (w === 0 && on && (prev == null || dip || jump)) since = 0;
      g[i] = on ? .25 + .75 * Math.sqrt(en) : 0;
      if (on && since < 2) g[i] *= .55 + .2 * since;
      o[i] = on ? V.open * Math.min(1, since / 5) : 0; since++;
    }
    const osc = ctx.createOscillator(), H = 40, re = new Float32Array(H), im = new Float32Array(H);
    for (let h = 1; h < H; h++) im[h] = 1 / h ** V.tilt;
    osc.setPeriodicWave(ctx.createPeriodicWave(re, im));
    osc.frequency.setValueCurveAtTime(f, t0, dur);
    const src = ctx.createGain(); src.gain.value = 1; osc.connect(src);
    const amp = ctx.createGain(); amp.gain.setValueAtTime(0, ctx.currentTime); amp.gain.setValueCurveAtTime(g, t0, dur);
    const smooth = ctx.createBiquadFilter(); smooth.type = 'lowpass'; smooth.frequency.value = 5500; amp.connect(smooth); smooth.connect(dest);
    /* פה סגור */
    const nose = ctx.createBiquadFilter(); nose.type = 'lowpass'; nose.frequency.value = Math.max(420, 440 * 2 ** ((V.at - 69) / 12) * 1.7); nose.Q.value = .8;
    const ng = ctx.createGain(); ng.gain.value = .5; src.connect(nose); nose.connect(ng); ng.connect(amp);
    /* פה פתוח */
    const mouth = ctx.createGain(); mouth.gain.setValueAtTime(0, ctx.currentTime); mouth.gain.setValueCurveAtTime(o, t0, dur); mouth.connect(amp);
    V.form.forEach(([fr, lv]) => { const q = ctx.createBiquadFilter(), l = ctx.createGain(); q.type = 'bandpass'; q.frequency.value = fr; q.Q.value = 5; l.gain.value = lv * 1.6; src.connect(q); q.connect(l); l.connect(mouth); });
    const stops = [osc];
    if (V.air) {
      const nb = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ns = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), nl = ctx.createGain(); ns.buffer = nb; nf.type = 'bandpass'; nf.frequency.value = 2200; nf.Q.value = .6; nl.gain.value = V.air; ns.connect(nf); nf.connect(nl); nl.connect(amp); ns.start(t0); stops.push(ns);
    }
    osc.start(t0); osc.stop(t0 + dur + .05);
    return { t0, dur, stop() { stops.forEach(s => { try { s.stop(); } catch (e) {} }); try { smooth.disconnect(); } catch (e) {} } };
  }

  root.Hum = { RATE, MAX, pitch, analyze, encode, decode, perform, VOICES };
})(typeof window === 'undefined' ? globalThis : window);
