/* הפה של הזמזמן: שפתיים עבות ועגולות בצבע אלמוג, עם שיניים ולשון. ציור מקורי בקוד, בסגנון מצויר.
   Mouth.draw(g, W, {open, round, smile, kiss, tongue, sway, tilt, grit}) מצייר במרכז הצירים, W = רוחב הפה.
   open 0..1 כמה פתוח, round 0..1 כמה עגול וצר, smile 1- עד 1, grit = שיניים סגורות */
(root => {
  const N = 56, lerp = (a, b, t) => a + (b - a) * t, clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  function draw(g, W, o) {
    const open = clip(o.open || 0), kiss = clip(o.kiss || 0), round = clip(Math.max(o.round || 0, kiss)), smile = o.smile || 0, tongue = clip(o.tongue || 0), tilt = o.tilt || 0, grit = clip(o.grit || 0);
    const u = W / 100, T = lerp(13, 15, round) * u, hw = lerp(50, 27, round) * u - T / 2, gap = Math.max(1.1, open * lerp(38, 44, round), grit * 19, tongue * 22) * u, p = lerp(2.7, 2, round), bend = smile * lerp(15, 4, round) * u;
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const v = -Math.cos(Math.PI * i / N), s = Math.pow(Math.max(0, 1 - Math.abs(v) ** p), 1 / p), c = bend * (.45 - v * v) + tilt * v * 9 * u, x = v * hw;
      const near = T * .47 * Math.pow(Math.max(0, 1 - v * v), .22);                       // השפתיים נוגעות ולא נבלעות זו בזו
      top.push([x, c - near * s - gap * (.5 - .1 * smile) * s]); bot.push([x, c + near * s + gap * (.5 + .1 * smile) * s]);
    }
    const ring = new Path2D(); top.forEach((q, i) => ring[i ? 'lineTo' : 'moveTo'](q[0], q[1])); for (let i = N - 1; i > 0; i--) ring.lineTo(bot[i][0], bot[i][1]); ring.closePath();
    const at = (L, v) => { const i = clip(Math.acos(clip(-v, -1, 1)) / Math.PI) * N, k = Math.min(N - 1, Math.floor(i)), f = i - k; return [lerp(L[k][0], L[k + 1][0], f), lerp(L[k][1], L[k + 1][1], f)]; };
    g.save(); g.lineJoin = g.lineCap = 'round';
    /* בתוך הפה */
    g.save(); g.clip(ring); g.fillStyle = '#1a0a0d'; g.fillRect(-W, -W, 2 * W, 2 * W);
    const mid = at(bot, 0)[1], up = at(top, 0)[1], room = mid - up - T;
    if (room > 3 * u) {
      const tg = g.createLinearGradient(0, mid - room * .6, 0, mid); tg.addColorStop(0, '#ff9aa2'); tg.addColorStop(1, '#e8606e');
      if (!grit) { g.fillStyle = tg; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * hw * .2, mid - T * .2, hw * .4, Math.min(room * .5, 15 * u), 0, 0, 7); g.fill(); } }
      const teeth = (L, d, n, len) => { const r = d < 0 && !grit ? .5 : .8; for (let i = 0; i < n; i++) { const a = -r + 2 * r * i / n, b = -r + 2 * r * (i + 1) / n, A = at(L, a), B = at(L, b), m = (a + b) / 2, l = T * .5 + len * (1 - .3 * m * m), q = new Path2D(), yy = (A[1] + B[1]) / 2, y = () => yy; const c = Math.min(2.6 * u, (B[0] - A[0]) * .35), e = .35 * u;
        q.moveTo(A[0] + e, y(A)); q.lineTo(A[0] + e, y(A) + d * (l - c)); q.quadraticCurveTo(A[0] + e, y(A) + d * l, A[0] + e + c, y(A) + d * l); q.lineTo(B[0] - e - c, y(B) + d * l); q.quadraticCurveTo(B[0] - e, y(B) + d * l, B[0] - e, y(B) + d * (l - c)); q.lineTo(B[0] - e, y(B)); q.closePath();
        const w = g.createLinearGradient(0, y(A) + d * T * .4, 0, y(A) + d * l); w.addColorStop(0, '#d5cfd2'); w.addColorStop(.45, '#fff'); w.addColorStop(1, '#f3eff0'); g.fillStyle = w; g.fill(q); } };
      const tl = grit ? room * .5 : Math.min(9 * u, room * .36), nT = round > .5 ? 4 : 6;
      teeth(top, 1, nT, tl); if (grit || room > 17 * u) teeth(bot, -1, grit ? nT : 4, grit ? room * .47 : 4.5 * u);
    }
    g.restore();
    /* השפתיים: צינור אחד שמקיף את הפה */
    const path = (w, col, dx = 0, dy = 0) => { g.save(); g.translate(dx, dy); g.lineWidth = w; g.strokeStyle = col; g.stroke(ring); g.restore(); };
    path(T, '#c93a45', 0, .9 * u); path(T, '#e04a52');
    const st = Math.round(clip(T, 8, 30)); for (let i = 1; i <= st; i++) { const k = i / st; path(T * (1 - .78 * k), `rgb(${Math.round(lerp(228, 255, k))},${Math.round(lerp(78, 128, k))},${Math.round(lerp(84, 124, k))})`, -.35 * u * k, -1.1 * u * k); }
    path(T * .1, 'rgba(255,186,178,.75)', -.5 * u, -2.1 * u);
    /* לשון בחוץ, רק בלופ הפתיחה */
    if (tongue > .05) { const sw = (o.sway || 0) * 4 * u, y0 = mid - T * .55, L = (12 + 20 * tongue) * u, w = 15 * u; const q = new Path2D(); q.moveTo(-w, y0); q.bezierCurveTo(-w * 1.15, y0 + L * .9, sw - w * .7, y0 + L * 1.15, sw, y0 + L * 1.15); q.bezierCurveTo(sw + w * .7, y0 + L * 1.15, w * 1.15, y0 + L * .9, w, y0); q.closePath(); const G = g.createLinearGradient(0, y0, 0, y0 + L); G.addColorStop(0, '#d9515f'); G.addColorStop(.35, '#ff8f98'); G.addColorStop(1, '#ffa5ab'); g.fillStyle = G; g.fill(q); g.strokeStyle = '#d9606c'; g.lineWidth = 1.2 * u; g.beginPath(); g.moveTo(0, y0 + 2 * u); g.quadraticCurveTo(sw * .3, y0 + L * .5, sw * .6, y0 + L * .75); g.stroke(); }
    g.restore(); return true;
  }
  root.Mouth = { draw };
})(window);
