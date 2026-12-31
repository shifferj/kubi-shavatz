/* השופט: משווה זמזום למנגינות שהוא מכיר. בלי שרת ובלי בינה מלאכותית בתשלום.
   לא משנה לו באיזה גובה מזמזמים, ובמידה סבירה גם לא באיזו מהירות. */
(function (root) {
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', EVERY = 4;
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  /* זמזום ← קו מנגינה קצר כטקסט: בלי שתיקות, 12 נקודות בשנייה, חצי טון חלקי 2 */
  function sketch(hum) {
    const v = hum.p.filter(x => x != null), o = []; for (let i = 0; i + EVERY <= v.length; i += EVERY) o.push(med(v.slice(i, i + EVERY)));
    const lo = med(o) - 16; return o.map(x => ABC[Math.max(0, Math.min(63, Math.round((x - lo) * 2)))]).join('');
  }
  const open = s => Array.from(s, c => ABC.indexOf(c) / 2);
  const spread = a => { const m = med(a); return a.reduce((s, x) => s + Math.abs(x - m), 0) / a.length; };
  /* מרחק ממוצע בחצאי טונים, כשמותר למתוח עד פי 2 ולהתחיל או לסיים קצת אחרת */
  const W = 128, D = [0, 1, 2].map(() => new Float32Array(W)), L = [0, 1, 2].map(() => new Float32Array(W));
  function dist(q, t, shift) {
    const n = q.length, m = Math.min(t.length, W), free = Math.floor(m * .3), INF = 1e9;
    for (let i = 0; i < n; i++) {
      const d = D[i % 3], l = L[i % 3], d1 = D[(i + 2) % 3], l1 = L[(i + 2) % 3], d2 = D[(i + 1) % 3], l2 = L[(i + 1) % 3], x = q[i] + shift;
      for (let j = 0; j < m; j++) {
        let c = x - t[j], b = INF, k = 1; c = c < 0 ? -c : c; if (c > 4) c = 4;
        if (i === 0) { if (j <= free) b = c; }
        else {
          if (j && d1[j - 1] + c < b) { b = d1[j - 1] + c; k = l1[j - 1] + 1; }
          if (j > 1 && d1[j - 2] + c * 1.15 < b) { b = d1[j - 2] + c * 1.15; k = l1[j - 2] + 1; }
          if (i > 1 && j && d2[j - 1] + 2.1 * c < b) { b = d2[j - 1] + 2.1 * c; k = l2[j - 1] + 2; }
        }
        d[j] = b; l[j] = k;
      }
    }
    const d = D[(n - 1) % 3], l = L[(n - 1) % 3]; let best = 4;
    for (let j = Math.max(0, m - 1 - free); j < m; j++) if (d[j] < 1e8) best = Math.min(best, d[j] / l[j]);
    return best;
  }
  /* קודם חיפוש גס של הגובה המשותף, ואז עדין סביב הטוב ביותר */
  function near(a, b) {
    const base = med(b) - med(a); let best = 5, at = 0;
    const go = k => { const v = dist(a, b, base + k); if (v < best) { best = v; at = k; } };
    for (let k = -4; k <= 4; k++) go(k); const c = at; go(c - .5); go(c + .5); return best;
  }
  /* 1 = אותה מנגינה, 0 = לא יותר טוב מצליל אחד ישר */
  function alike(a, b) { const s = Math.min(spread(a), spread(b)); return Math.max(0, 1 - Math.min(near(a, b), near(b, a)) / Math.max(.8, s)); }

  /* known: [{id, t: ["..."]}] ← {sure: 0 אין מושג, 1 מהסס, 2 בטוח; id, second, score} */
  function listen(hum, known) {
    const q = open(sketch(hum)); if (q.length < 10) return { sure: 0, why: 'short' };
    if (spread(q) < .7) return { sure: 0, why: 'flat' };
    if (!known.length) return { sure: 0, why: 'new' };
    const r = known.map(k => ({ id: k.id, s: Math.max(...k.t.map(t => alike(q, open(t)))) })).sort((x, y) => y.s - x.s), gap = r[0].s - (r[1] ? r[1].s : .25);
    const sure = r[0].s > .7 && gap > .2 ? 2 : r[0].s > .55 && gap > .08 ? 1 : 0;
    return { sure, id: r[0].id, second: r[1] && r[1].id, score: r[0].s, gap, why: sure ? 'match' : 'none' };
  }
  root.Judge = { sketch, listen, alike, open };
})(typeof window === 'undefined' ? globalThis : window);
