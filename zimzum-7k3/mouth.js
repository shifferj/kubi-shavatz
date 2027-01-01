/* הפה של הזמזמן: שפתיים עבות ועגולות בצבע אלמוג, עם שיניים ולשון. ציור מקורי בקוד, בסגנון מצויר.
   Mouth.draw(g, W, {open, round, smile, kiss, tongue, sway, tilt, grit}) מצייר במרכז הצירים, W = רוחב הפה.
   open 0..1 כמה פתוח, round 0..1 כמה עגול וצר, smile 1- עד 1, grit = שיניים סגורות */
(root => {
  const N = 56, lerp = (a, b, t) => a + (b - a) * t, clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  /* תלת־ממד אמיתי: שפתיים כמו צינור גומי, שיניים ולשון הם גופים עם נפח, והמצלמה יכולה לזוז סביבם.
     אם הטלפון לא תומך, מצויר הפה השטוח שלמטה */
  const BOX = [-72, -62, 144, 144], CAM = 260, NL = 168, KL = 24, TH = 12, TU = 12, TV = 9, GU = 30, GV = 24, BR = 6, VN = NL * KL + TH * TU * TV + GU * GV + NL * BR, ST = 8;
  const VS = `attribute vec3 v, n; attribute vec2 a; uniform vec2 rot; uniform vec4 X; varying vec3 N, W; varying vec2 T;
vec3 spin(vec3 q){ float c = cos(rot.x), s = sin(rot.x), d = cos(rot.y), e = sin(rot.y); q = vec3(c * q.x + s * q.z, q.y, c * q.z - s * q.x); return vec3(q.x, d * q.y - e * q.z, d * q.z + e * q.y); }
void main(){ vec3 q = spin(v); N = spin(n); W = q; T = a; float w = (${CAM}. - q.z) / ${CAM}.; gl_Position = vec4((q.xy / w - X.xy) / X.zw * vec2(2., -2.) + vec2(-1., 1.), -q.z / 200., 1.); gl_Position *= w; }`;
  const FS = `precision highp float; varying vec3 N, W; varying vec2 T;
float pane(vec3 r, vec3 c, vec2 half_, float soft){ vec3 u = normalize(cross(vec3(0., 1., .2), c)), t = cross(c, u); float z = dot(r, c); vec2 q = abs(vec2(dot(r, u), dot(r, t))) / max(z, .001) - half_; return step(0., z) * (1. - smoothstep(-soft, soft, q.x)) * (1. - smoothstep(-soft, soft, q.y)); }
void main(){
  vec3 n = normalize(N), v = normalize(vec3(0., 0., ${CAM}.) - W), r = reflect(-v, n); if (dot(n, v) < 0.) n = -n;
  float up = -n.y, f = pow(1. - clamp(dot(n, v), 0., 1.), 3.), ao = T.y, key = clamp(dot(n, normalize(vec3(-.25, -.72, .64))), 0., 1.), fill = .5 + .5 * dot(n, normalize(vec3(.5, .35, .7)));
  vec3 c; float m = T.x;
  if (m < .5) {                                                        // שפתיים
    c = mix(vec3(.47, .015, .13), vec3(.93, .075, .135), smoothstep(-.1, .62, key * .8 + fill * .28)); c = mix(c, vec3(.60, .03, .24), smoothstep(.25, 1., -up) * .55);
    float a = pane(r, normalize(vec3(-.12, -.83, .54)), vec2(2.8, .56), .15), b = pane(r, normalize(vec3(.1, .80, .60)), vec2(1.5, .07), .09), d = pane(r, normalize(vec3(-.93, -.12, .36)), vec2(.10, .9), .10) + pane(r, normalize(vec3(.93, -.12, .36)), vec2(.10, .9), .10), s = pane(r, normalize(vec3(-.42, -.70, .58)), vec2(.20, .13), .05);
    c = mix(c, vec3(.965, .56, .55), a * .74); c = mix(c, vec3(.97, .42, .44), b * .5 + d * .55); c = mix(c, vec3(1., .93, .91), s * .62); c = mix(c, vec3(.52, .02, .2), f * .45); c *= mix(.34, 1., ao);
  } else if (m < 1.5) {                                                // שיניים
    c = mix(vec3(.66, .58, .60), vec3(.985, .965, .945), smoothstep(.05, .85, key * .6 + fill * .5)); float a = pane(r, normalize(vec3(.28, -.42, .86)), vec2(.13, .24), .05), b = pane(r, normalize(vec3(-.5, .42, .75)), vec2(.07, .2), .05); c = mix(c, vec3(1.), a * .8 + b * .45); c = mix(c, vec3(.78, .66, .69), f * .5); c *= mix(vec3(.30, .14, .18), vec3(1.), ao);
  } else if (m < 2.5) {                                                // לשון
    c = mix(vec3(.60, .22, .42), vec3(.955, .62, .76), smoothstep(.0, .8, key * .72 + fill * .36)); float a = pane(r, normalize(vec3(-.3, -.62, .72)), vec2(.7, .3), .3), b = pane(r, normalize(vec3(.55, -.1, .8)), vec2(.05, .8), .07); c = mix(c, vec3(1., .84, .90), a * .46 + b * .30); c = mix(c, vec3(.93, .50, .68), f * .4); c *= mix(vec3(.36, .12, .20), vec3(1.), ao);
  } else c = mix(vec3(.045, .0, .015), vec3(.33, .02, .12), ao);       // חלל הפה
  gl_FragColor = vec4(c, 1.);
}`;
  let gl = null, cv, loc, dead = false, fine = 1, seen = 0, lag = 0, last = 0, IX; const buf = new Float32Array(VN * ST);
  const grid = (o, a, b, ca, cb, at) => { for (let i = 0; i < (ca ? a : a - 1); i++) for (let j = 0; j < (cb ? b : b - 1); j++) { const p = at + i * b + j, q = at + ((i + 1) % a) * b + j, r = at + i * b + (j + 1) % b, s = at + ((i + 1) % a) * b + (j + 1) % b; o.push(p, q, r, q, s, r); } };
  function boot() {
    cv = document.createElement('canvas'); gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: true }); if (!gl) { dead = true; return; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
    const bad = m => { root.Mouth.error = m; dead = true; }, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) bad(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (dead || !gl.getProgramParameter(pr, gl.LINK_STATUS)) { bad(root.Mouth.error || gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    [['v', 3, 0], ['n', 3, 12], ['a', 2, 24]].forEach(([k, c, o]) => { const l = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, ST * 4, o); });
    const I = []; grid(I, NL, KL, 1, 1, 0); let at = NL * KL; for (let t = 0; t < TH; t++, at += TU * TV) grid(I, TU, TV, 1, 0, at); grid(I, GU, GV, 0, 1, at); at += GU * GV; grid(I, NL, BR, 1, 0, at);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); IX = I.length;
    loc = {}; for (const n of ['rot', 'X']) loc[n] = gl.getUniformLocation(pr, n); gl.enable(gl.DEPTH_TEST);
  }
  /* טלפון חלש: אם הציור מאט את המסך, מורידים חדות, ואם גם זה לא עוזר עוברים לפה השטוח. אחרת הכפתורים נתקעים */
  function pace() {
    const now = performance.now(), d = now - last; last = now; if (d < 4 || d > 400) return; lag += d; if (++seen < 14) return;
    if (lag / seen > 85) { fine *= .62; if (fine < .3) dead = true; } seen = lag = 0;
  }
  let vi = 0; const put = (x, y, z, m, ao) => { buf[vi] = x; buf[vi + 1] = y; buf[vi + 2] = z; buf[vi + 6] = m; buf[vi + 7] = ao; vi += ST; };
  /* כיוון המשטח בכל נקודה, מתוך השכנות שלה. cx,cy,cz = מרכז הגוף, כדי שהכיוון יהיה תמיד החוצה */
  function normals(at, a, b, ca, cb, flip) {
    const g = (i, j) => (at + i * b + j) * ST; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
      const p = g(ca ? (i + 1) % a : Math.min(a - 1, i + 1), j), q = g(ca ? (i + a - 1) % a : Math.max(0, i - 1), j), r = g(i, cb ? (j + 1) % b : Math.min(b - 1, j + 1)), s = g(i, cb ? (j + b - 1) % b : Math.max(0, j - 1));
      const ux = buf[p] - buf[q], uy = buf[p + 1] - buf[q + 1], uz = buf[p + 2] - buf[q + 2], wx = buf[r] - buf[s], wy = buf[r + 1] - buf[s + 1], wz = buf[r + 2] - buf[s + 2], o = g(i, j); let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = flip / (Math.sqrt(x * x + y * y + z * z) || 1); buf[o + 3] = x * l; buf[o + 4] = y * l; buf[o + 5] = z * l; }
  }
  const step = (a, b, v) => { v = clip((v - a) / (b - a)); return v * v * (3 - 2 * v); }, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  /* צורת שן אחת, מחושבת פעם אחת */
  const PAD = new Float32Array(TU * TV * 3); for (let a = 0; a < TU; a++) for (let b = 0; b < TV; b++) { const A = 2 * Math.PI * a / TU, F = Math.PI * (b / (TV - 1) - .5), c = pw(Math.cos(F), .42); PAD.set([c * pw(Math.cos(A), .42), pw(Math.sin(F), .42), c * pw(Math.sin(A), .62)], (a * TV + b) * 3); }
  function build(o) {
    const kiss = clip(o.kiss || 0), open = clip(o.open || 0), round = clip(Math.max(o.round || 0, kiss)), smile = o.smile || 0, ton = clip(o.tongue || 0), tilt = o.tilt || 0, grit = clip(o.grit || 0), lift = clip(o.lift || 0), lx = o.lx || 0, now = performance.now() / 1000;
    const T = lerp(17, 17.5, round) + 3 * kiss, hw = lerp(52, 31, round) - 2 * kiss - T / 2, gap = Math.max(.6, open * lerp(35, 42, round), grit * 21, ton * 17, kiss * 6), ex = lerp(2.6, 2.05, round), bend = smile * lerp(14, 3, round), near = T * lerp(.44, .56, kiss);
    /* קו האמצע של השפה. d = -1 עליונה, 1 תחתונה */
    const line = (v, d) => { const w = Math.abs(v), s = Math.pow(Math.max(0, 1 - w ** ex), 1 / ex), lobe = bend * (.80 - 2.35 * v * v + 1.25 * v ** 4) , low = bend * (.42 - 1.05 * v * v), c = lerp(low, lobe, d < 0 ? s : 0); return [v * hw, c + tilt * v * 9 + d * (near + gap * (.5 - .06 * d)) * s, -lerp(13, 5, round) * v * v + (d > 0 ? 1.5 * s : 0) + kiss * 7]; };
    const C = []; for (let i = 0; i < NL; i++) { const th = 2 * Math.PI * i / NL, v = -Math.cos(th); C.push(line(v, Math.sin(th) >= 0 ? -1 : 1)); }
    for (let i = 0; i < NL; i++) { const th = 2 * Math.PI * i / NL, v = Math.abs(Math.cos(th)), m = 1 - v * v; C[i].push(T * .5 * lerp(Math.sin(th) >= 0 ? .93 + .07 * v - .05 * Math.exp(-v * v * 30) : .95 + .13 * m, 1, round)); }
    /* נקודות במרחקים שווים לאורך השפה, והחלקה קלה, כדי שלא יהיו קפלים בפינות */
    for (let pass = 0; pass < 2; pass++) {
      const len = [0]; for (let i = 0; i < NL; i++) { const a = C[i], b = C[(i + 1) % NL], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; len.push(len[i] + Math.sqrt(x * x + y * y + z * z)); }
      const Q = []; for (let i = 0, k = 0; i < NL; i++) { const w = len[NL] * i / NL; while (len[k + 1] < w) k++; const f = (w - len[k]) / (len[k + 1] - len[k] || 1), a = C[k], b = C[(k + 1) % NL]; Q.push([0, 1, 2, 3].map(m => lerp(a[m], b[m], f))); }
      for (let i = 0; i < NL; i++) for (let m = 0; m < 4; m++) { let v = 0; for (let j = -4; j <= 4; j++) v += Q[(i + j + NL) % NL][m] * (5 - Math.abs(j)); C[i][m] = v / 25; }
    }
    const R = C.map(c => c[3]);
    const mid = line(0, 1)[1], top = line(0, -1)[1], cy = (mid + top) / 2, room = mid - top - T; vi = 0;
    /* הלשון: קודם המסלול שלה, כי היא מטילה צל על השפה ועל השיניים */
    const sway = o.sway || 0, out = step(.04, .5, ton), rest = clip(room / 24), wv = ton > .05 ? 0 : 1.3 * Math.sin(now * 1.9), bx = lx * hw * .78, lipY = mid - T * .42;
    const P0 = [bx * .15, cy + 7, -34], P1 = [bx * .45 + wv * .4, lerp(mid - T * .5 - 6.5 * rest, lerp(lipY - 8, cy, lift), out), lerp(-17, 2, out)], P2 = [bx * .85 + sway * 4 + wv, lerp(mid - T * .5 - 2.5 * rest, lerp(lipY - 3, top + 4, lift), out), lerp(-11, 15, out)], P3 = [bx + sway * 11 + wv, lerp(mid - T * .2, lerp(mid + 4 + 21 * ton, top - 5, lift), out), lerp(-9, 13 - 4 * (1 - lift), out)];
    const tw = Math.min(hw * .66, lerp(hw * .6, 25, out)) * lerp(1, .66, Math.max(lift, Math.min(1, Math.abs(lx)) * .8)), hide = grit > .4 || room < 3.5 ? 1 : 0, bz = (k, t) => { const u = 1 - t; return u * u * u * P0[k] + 3 * u * u * t * P1[k] + 3 * u * t * t * P2[k] + t * t * t * P3[k]; };
    const path = []; for (let i = 0; i < GU; i++) { const t = 1 - (1 - i / (GU - 1)) ** 1.25; path.push([bz(0, t), bz(1, t), bz(2, t), t]); }
    /* שפתיים */
    for (let i = 0; i < NL; i++) {
      const a = C[(i + NL - 1) % NL], b = C[(i + 1) % NL], c = C[i], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, nx = ty / l, ny = -tx / l, r = R[i], inn = clip(gap / 16);
      for (let j = 0; j < KL; j++) { const f = 2 * Math.PI * j / KL, co = Math.cos(f), si = Math.sin(f), x = c[0] + nx * r * co, y = c[1] + ny * r * co, z = c[2] + r * .92 * si; let ao = 1 - step(.35, 1, -co) * lerp(.72, .5, inn) * step(-.9, .5, 1 - Math.abs(si)); if (out > .1) for (let k = 8; k < GU; k += 3) { const q = path[k], dx = x - q[0], dy = (y - q[1]) * .9, d = Math.sqrt(dx * dx + dy * dy); if (d < tw + 9 && q[2] > z - 9 && !hide) ao = Math.min(ao, lerp(1, lerp(.35, 1, step(tw * .8, tw + 9, d)), out)); } put(x, y, z, 0, ao); }
    }
    normals(0, NL, KL, 1, 1, 1); let at = NL * KL;
    /* שיניים: כריות תפוחות על קשת */
    const teeth = (d, n, len, span, back) => { for (let i = 0; i < 6; i++) {
      const on = i < n && len > 1.2, W = [1, 1.12, .96, .9], wd = [...Array(n)].map((_, q) => W[Math.floor(Math.abs(q - (n - 1) / 2))]), all = wd.reduce((a, b) => a + b, 0); let x0 = -1; for (let q = 0; q < i && q < n; q++) x0 += 2 * wd[q] / all; const w = on ? 2 * wd[i] / all : 0, vm = (x0 + w / 2) * span, hx = w * span * hw / 2 * 1.03, q = line(vm, d), e = line(clip(vm + .05, -1, 1), d), g = line(clip(vm - .05, -1, 1), d), an = on ? clip(Math.atan2(e[1] - g[1], e[0] - g[0]) * .8, -.5, .5) : 0, L = on ? len * (1 - .24 * vm * vm) + T * .5 : 0, hy = L / 2, yc = q[1] - d * (L / 2), zc = back - 15 * vm * vm, ca = Math.cos(an), sa = Math.sin(an), ry = -vm * .55, cr = Math.cos(ry), sr = Math.sin(ry);
      for (let a = 0; a < TU; a++) for (let b = 0; b < TV; b++) { const k = (a * TV + b) * 3, X = hx * PAD[k], Z = 5.2 * PAD[k + 2], Y = hy * PAD[k + 1], xx = X * cr + Z * sr, zz = Z * cr - X * sr, x = vm * hw + xx * ca - Y * sa, y = yc + Y * ca + xx * sa, rim = d < 0 ? y - (q[1] + T * .5) : (q[1] - T * .5) - y; put(x, y, zc + zz, 1, lerp(.25, 1, step(-4, 6, rim)) * (1 - .35 * step(.55, 1, Math.abs(vm)))); }
      normals(at, TU, TV, 1, 0, 1); at += TU * TV; } };
    const nT = round > .55 ? 4 : 6, up = grit > .4 ? room * .53 : Math.min(13.5, room * .56); teeth(-1, room > 2 && kiss < .5 ? nT : 0, up, .86, -6); teeth(1, grit > .4 ? nT : room > 15 && ton < .05 ? 4 : 0, grit > .4 ? room * .49 : Math.min(6.5, (room - 15) * .45), grit > .4 ? .84 : .62, -7);
    /* הלשון: רחבה, שטוחה, עם תלם באמצע וקצה עגול */
    for (let i = 0; i < GU; i++) {
      const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(GU - 1, i + 1)], t = p[3]; let ty = b[1] - a[1], tz = b[2] - a[2], tx = b[0] - a[0]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const sl = Math.hypot(ty, tz, tx) || 1;
      const tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .72) / .28) ** 2.2)), w = tw * lerp(1, .76, step(.25, .95, t) * out) * tip * (1 - hide), h = lerp(7.5, 7, t) * Math.sqrt(tip) * (tip ? 1 : 0) * (1 - hide) * lerp(rest, 1, out);
      let sx = 1, sy = -tx * ty, sz = -tx * tz; const sd = 1 - tx * tx; sx = sd; const s1 = Math.hypot(sx, sy, sz) || 1; sx /= s1; sy /= s1; sz /= s1; let nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx; if (nz - ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      for (let j = 0; j < GV; j++) { const f = 2 * Math.PI * j / GV, c = pw(Math.cos(f), .9), s = Math.sin(f), gr = s > 0 ? 3.2 * Math.exp(-((c * 3.4) ** 2)) * step(0, .25, t) * (1 - step(.82, 1, t)) : 0, e = h * s - gr * (1 - hide), x = p[0] + sx * w * c + nx * e, y = p[1] + sy * w * c + ny * e, z = p[2] + sz * w * c + nz * e, in_ = step(-26, -2, z), un = lerp(.55, 1, step(0, 7, y - (top + T * .5 + up))); put(x, y, z, 2, z > 3 ? 1 : lerp(.25, 1, in_) * lerp(un, 1, step(-4, 4, z)) * lerp(.55, 1, step(0, 6, mid - T * .42 - y + Math.max(0, z + 4) * 2))); }
    }
    normals(at, GU, GV, 0, 1, -1); at += GU * GV;
    for (let i = 0; i < NL; i++) for (let j = 0; j < BR; j++) { const k = j / (BR - 1), c = C[i], s = 1 - k ** 2.2; put(c[0] * s, cy + (c[1] - cy) * s, lerp(c[2] - 2, -46, Math.sqrt(k)), 3, (1 - k) * .5 * clip(.4 + (c[1] - cy) / 30)); }
    normals(at, NL, BR, 1, 0, 1);
  }
  function solid(g, W, o) {
    if (!dead) pace(); if (dead) return false; if (!gl || gl.isContextLost()) boot(); if (dead || !gl) return false;
    build(o); const t = g.getTransform(), q = Math.hypot(t.a, t.b) * W / 100, w = Math.max(96, Math.ceil(fine * Math.min(900, 1.35 * BOX[2] * q))); if (cv.width !== w) cv.width = cv.height = w;
    const s = performance.now() / 1000, live = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, yaw = o.yaw ?? live * (.20 * Math.sin(s * .9) + .06 * Math.sin(s * 2.3)) - (o.lx || 0) * .25, pit = o.pitch ?? live * .07 * Math.sin(s * 1.3 + 1);
    gl.viewport(0, 0, w, w); gl.uniform4f(loc.X, ...BOX); gl.uniform2f(loc.rot, yaw, pit); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, IX, gl.UNSIGNED_SHORT, 0);
    const u = W / 100; g.imageSmoothingQuality = 'high'; g.drawImage(cv, BOX[0] * u, BOX[1] * u, BOX[2] * u, BOX[3] * u); return true;
  }
  function draw(g, W, o) {
    if (solid(g, W, o)) return true;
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
  root.Mouth = { draw, build, get fine() { return dead ? 0 : fine; } };
})(window);
