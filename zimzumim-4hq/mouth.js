/* הפה של הזמזמן: פה שעובד כמו פה אנושי. שרירים: jaw לסת, part שפתיים מתרחקות, press שפתיים לחוצות, round כיווץ קדימה,
   spread פינות לצדדים ולמעלה, tip קצה הלשון למעלה, tuck שפה תחתונה מתחת לשיניים, vib רטט.
   השיניים העליונות לא זזות לעולם. התחתונות והלשון זזות רק עם הלסת.
   Mouth.draw(g, W, {open, round, smile, kiss, tongue, sway, tilt, grit}) מצייר במרכז הצירים, W = רוחב הפה.
   open 0..1 כמה פתוח, round 0..1 כמה עגול וצר, smile 1- עד 1, grit = שיניים סגורות */
/* עותק מקומי של המבחן. נוסף: שפתיים סגורות מצטמצמות לפינות כמו פה אמיתי ולא כמו צינור, hum = פה קטן של זמזום, buzz = נשימה קטנה ואיטית בשפתיים. רטט מהיר נפסל */
(root => {
  const N = 56, lerp = (a, b, t) => a + (b - a) * t, clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  /* תלת־ממד אמיתי: שפתיים כמו צינור גומי, שיניים ולשון הם גופים עם נפח, והמצלמה יכולה לזוז סביבם.
     אם הטלפון לא תומך, מצויר הפה השטוח שלמטה */
  const BOX = [-82, -66, 164, 164], CAM = 260, NL = 168, KL = 24, TH = 16, TU = 12, TV = 9, GU = 30, GV = 24, BR = 6, VN = NL * KL + TH * TU * TV + GU * GV + NL * BR, ST = 8;
  const VS = `attribute vec3 v, n; attribute vec2 a; uniform vec2 rot; uniform vec4 X; varying vec3 N, W; varying vec2 T;
vec3 spin(vec3 q){ float c = cos(rot.x), s = sin(rot.x), d = cos(rot.y), e = sin(rot.y); q = vec3(c * q.x + s * q.z, q.y, c * q.z - s * q.x); return vec3(q.x, d * q.y - e * q.z, d * q.z + e * q.y); }
void main(){ vec3 q = spin(v); N = spin(n); W = q; T = a; float w = (${CAM}. - q.z) / ${CAM}.; gl_Position = vec4((q.xy / w - X.xy) / X.zw * vec2(2., -2.) + vec2(-1., 1.), -q.z / 200., 1.); gl_Position *= w; }`;
  const FS = `precision highp float; varying vec3 N, W; varying vec2 T; uniform float K;
float pane(vec3 r, vec3 c, vec2 half_, float soft){ vec3 u = normalize(cross(vec3(0., 1., .2), c)), t = cross(c, u); float z = dot(r, c); vec2 q = abs(vec2(dot(r, u), dot(r, t))) / max(z, .001) - half_; return step(0., z) * (1. - smoothstep(-soft, soft, q.x)) * (1. - smoothstep(-soft, soft, q.y)); }
void main(){
  vec3 n = normalize(N), v = normalize(vec3(0., 0., ${CAM}.) - W), r = reflect(-v, n); if (dot(n, v) < 0.) n = -n;
  float up = -n.y, f = pow(1. - clamp(dot(n, v), 0., 1.), 3.), ao = T.y, key = clamp(dot(n, normalize(vec3(-.25, -.72, .64))), 0., 1.), fill = .5 + .5 * dot(n, normalize(vec3(.5, .35, .7)));
  float m = T.x; if (m < .5) { float g = W.x * 1.15 + 1.4 * sin(W.y * .21 + W.x * .13); n = normalize(n + vec3((sin(g) * .6 + sin(g * 2.3 + 1.7) * .4) * .15 * (1. - K), 0., 0.)); r = reflect(-v, n); key = clamp(dot(n, normalize(vec3(-.25, -.72, .64))), 0., 1.); }   // קמטוטים עדינים לאורך השפה, כמו עור
  vec3 c;
  if (m < .5) {                                                        // שפתיים
    c = mix(vec3(.47, .10, .13), vec3(.83, .235, .24), smoothstep(-.3, 1., key * .75 + fill * .3)); c = mix(c, vec3(.56, .09, .17), smoothstep(.25, 1., -up) * .5);
    float a = pane(r, normalize(vec3(-.12, -.83, .54)), vec2(2.2, .40), .42), b = pane(r, normalize(vec3(.1, .80, .60)), vec2(1.1, .07), .24), d = pane(r, normalize(vec3(-.93, -.12, .36)), vec2(.10, .9), .10) + pane(r, normalize(vec3(.93, -.12, .36)), vec2(.10, .9), .10), s = pane(r, normalize(vec3(-.42, -.70, .58)), vec2(.20, .13), .05);
    c = mix(c, vec3(.93, .47, .45), a * .26); c = mix(c, vec3(.88, .42, .41), b * .2 + d * .07); c = mix(c, vec3(.96, .74, .70), s * .07); c = mix(c, vec3(.52, .09, .15), f * .4); c *= mix(.34, 1., ao);
    if (K > .5) {   /* מראה מבריק: אדום עז, ברק רך רחב, ואור סגלגל בצד אחד, לפי התמונה שגיא שלח */
      key = clamp(dot(n, normalize(vec3(0., -.75, .66))), 0., 1.); fill = .5 + .5 * dot(n, normalize(vec3(0., .35, .94))); vec3 e = mix(vec3(.50, .0, .025), vec3(.93, .055, .065), smoothstep(-.25, .85, key * .7 + fill * .38)); e = mix(e, vec3(.62, .0, .05), smoothstep(.2, 1., -up) * .45);
      float wide = pane(r, normalize(vec3(0., -.80, .60)), vec2(.75, .17), .30), low = pane(r, normalize(vec3(0., -.45, .89)), vec2(.55, .07), .16), rim = .5 * smoothstep(.15, .95, abs(n.x)) * pow(1. - clamp(dot(n, v), 0., 1.), 1.4);
      vec3 hv = normalize(normalize(vec3(0., -.77, .64)) + v); float sp = max(dot(n, hv), 0.); e += vec3(1., .55, .50) * (wide * .45 + low * .2) + vec3(1., .86, .82) * (pow(sp, 60.) * .5 + pow(sp, 10.) * .2); e = mix(e, vec3(.80, .22, .62), rim * .55); c = e * mix(.30, 1., ao);
    }
  } else if (m < 1.5) {                                                // שיניים
    c = mix(vec3(.46, .37, .33), vec3(.86, .80, .72), smoothstep(.05, .85, key * .6 + fill * .5)); float a = pane(r, normalize(vec3(.28, -.42, .86)), vec2(.13, .24), .05), b = pane(r, normalize(vec3(-.5, .42, .75)), vec2(.07, .2), .05); c = mix(c, vec3(.88, .84, .78), a * .22 + b * .1); c = mix(c, vec3(.68, .55, .54), f * .5); if (K > .5) c = mix(vec3(.74, .62, .58), vec3(1., .975, .945), smoothstep(.0, .75, key * .6 + fill * .5)) + a * .10; c *= mix(K > .5 ? vec3(.62, .38, .38) : vec3(.30, .14, .18), vec3(1.), ao);
  } else if (m < 2.5) {                                                // לשון
    c = mix(vec3(.38, .12, .15), vec3(.80, .41, .42), smoothstep(.0, .8, key * .72 + fill * .36)); float a = pane(r, normalize(vec3(-.3, -.62, .72)), vec2(.7, .3), .3), b = pane(r, normalize(vec3(.55, -.1, .8)), vec2(.05, .8), .07); c = mix(c, vec3(.82, .50, .50), a * .16 + b * .04); c = mix(c, vec3(.70, .30, .34), f * .4); if (K > .5) c = mix(vec3(.55, .05, .12), vec3(.93, .25, .33), smoothstep(.0, .8, key * .72 + fill * .36)) + vec3(1., .6, .6) * (a * .20 + b * .1); c *= mix(K > .5 ? vec3(.50, .10, .16) : vec3(.36, .12, .20), vec3(1.), ao);
  } else c = K > .5 ? mix(vec3(.17, .0, .015), vec3(.62, .03, .05), ao) : mix(vec3(.10, .018, .03), vec3(.34, .05, .11), ao);       // חלל הפה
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
    loc = {}; for (const n of ['rot', 'X', 'K']) loc[n] = gl.getUniformLocation(pr, n); gl.enable(gl.DEPTH_TEST);
  }
  /* טלפון חלש: אם הציור מאט את המסך, מורידים חדות, ואם גם זה לא עוזר עוברים לפה השטוח. אחרת הכפתורים נתקעים */
  let slow = 0; function pace() {
    const now = performance.now(), d = now - last; last = now; if (d < 4 || d > 400) return; lag += d; if (++seen < 14) return;
    if (lag / seen > 85) { fine = Math.max(.4, fine * .62); if (++slow > 8) dead = true; } else slow = 0; seen = lag = 0;   /* רק איטיות מתמשכת, לא חישוב רגעי */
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
    const P = k => clip(o[k] || 0), jaw = P('jaw'), part = P('part'), press = P('press'), round = P('round'), spread = clip(o.spread || 0, -1, 1), tipUp = P('tip'), tuck = P('tuck'), vib = P('vib'), tilt = o.tilt || 0, tt = o.time ?? performance.now() / 1000;
    const wide = Math.max(0, spread), fat = o.look ? 1 : 0, T = lerp(17, 15.5, round) - 2.6 * press - 1.6 * wide - fat * (1 + 2.5 * jaw), hw = 51 - T / 2 + 5 * spread - 5 * jaw - 23 * round, bend = (2 + 10 * spread) * (1 - .8 * round), near = T * lerp(.445, .37, press), thin = 1 - fat * (.04 + .2 * jaw);
    const up = part * (6 + 4 * wide) + jaw * 4, dn = jaw * 33 + part * 4, gap = Math.max(.6, up + dn), ex = lerp(2.5, 2.05, round), drop = 9 * jaw * (1 - .4 * round), buzz2 = P('buzz');
    const shut = (.62 + .38 * (1 - step(3, 17, gap))) * (1 - .8 * round), slim = (v, d) => { const m = Math.max(0, 1 - v * v); return lerp(1, d < 0 ? .24 + .04 * fat + (.64 + .02 * fat) * m ** lerp(.75, .5, fat) - .17 * Math.exp(-v * v * 60) + .05 * Math.exp(-((Math.abs(v) - .24) ** 2) * 60) : .24 + .86 * m ** .8, shut); };
    const line = (v, d) => { const w = Math.abs(v), s = Math.pow(Math.max(0, 1 - w ** ex), 1 / ex), lobe = bend * (.10 - 1.25 * v * v + .5 * v ** 4), low = bend * (.16 - 1.05 * v * v), c = lerp(low, lobe, d < 0 ? s : 0) + drop * (1 - s), bow = d < 0 ? (1 + 1.2 * fat) * (1.5 * Math.exp(-v * v * (45 + 50 * fat)) - (1.1 + .3 * fat) * Math.exp(-((w - .27 + .03 * fat) ** 2) * (40 + 30 * fat))) * (1 - round) * s : 0;   /* גיא: שפתיים מעט יותר נשיות וחדות. הקשת צרה וגבוהה יותר */
      const buzz = vib * s * .22 * Math.sin(tt * 5.2 + v * 2) * d;
      return [v * hw, c + bow + buzz + tilt * v * 9 + (d < 0 ? -(near * thin * slim(v, d) + up) : lerp(near, T * (.5 * lerp(.93 + .29 * (1 - v * v), 1, round) - .045 - .05 * press), fat) * slim(v, d) + dn - tuck * 7) * s + buzz2 * s * d * (.1 * Math.sin(tt * 8 + v * 1.5)), -lerp(13, 6, round) * v * v + 9 * round * round + (d > 0 ? (1.5 - 3 * fat - 4 * jaw - 7 * tuck) * s : fat * 2.4 * (1 - .6 * jaw) * s /* השפה העליונה מונחת מעט לפני התחתונה, כמו בפה אמיתי, ולא נבלעת מאחוריה */) + vib * s * .5 * Math.sin(tt * 3.1) + buzz2 * s * .9 * Math.sin(tt * 8 + 1)]; };
    const C = []; for (let i = 0; i < NL; i++) { const th = 2 * Math.PI * i / NL, v = -Math.cos(th); C.push(line(v, Math.sin(th) >= 0 ? -1 : 1)); }
    for (let i = 0; i < NL; i++) { const th = 2 * Math.PI * i / NL, v = Math.abs(Math.cos(th)), m = 1 - v * v; C[i].push(T * .5 * lerp(Math.sin(th) >= 0 ? (.88 + .06 * m - .05 * Math.exp(-v * v * 30)) * thin : .93 + (.17 + .12 * fat) * m, 1, round) * slim(Math.cos(th), Math.sin(th) >= 0 ? -1 : 1)); }
    /* נקודות במרחקים שווים לאורך השפה, והחלקה קלה, כדי שלא יהיו קפלים בפינות */
    for (let pass = 0; pass < 2; pass++) {
      const len = [0]; for (let i = 0; i < NL; i++) { const a = C[i], b = C[(i + 1) % NL], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; len.push(len[i] + Math.sqrt(x * x + y * y + z * z)); }
      const Q = []; for (let i = 0, k = 0; i < NL; i++) { const w = len[NL] * i / NL; while (len[k + 1] < w) k++; const f = (w - len[k]) / (len[k + 1] - len[k] || 1), a = C[k], b = C[(k + 1) % NL]; Q.push([0, 1, 2, 3].map(m => lerp(a[m], b[m], f))); }
      for (let i = 0; i < NL; i++) for (let m = 0; m < 4; m++) { let v = 0; const K = fat ? 2 : 4; /* החלקה עדינה יותר במראה החדש, כדי שהקשת תישאר חדה */ for (let j = -K; j <= K; j++) v += Q[(i + j + NL) % NL][m] * (K + 1 - Math.abs(j)); C[i][m] = v / ((K + 1) * (K + 1)); }
    }
    const R = C.map(c => c[3]);
    const mid = line(0, 1)[1], top = line(0, -1)[1], cy = (mid + top) / 2, room = mid - top - T; vi = 0;
    /* הלשון: קודם המסלול שלה, כי היא מטילה צל על השפה ועל השיניים */
    const out = 0, fl = 30 * jaw, rest = 1, skull = 37, dim = 1 - .55 * step(.5, .9, round)   /* השיניים בגודל קבוע. שפתיים עגולות רק מסתירות אותן */, idleT = .5 * Math.sin(tt * 1.7);
    /* כשקצה הלשון עולה ל"ל", היא נשארת מחוברת לרצפת הפה ורואים אותה עומדת, ולא כדור שמרחף */
    const P0 = [0, lerp(fl * .45 + 6, fl + 9, tipUp), lerp(-36, -24, tipUp)], P1 = [0, lerp(fl * .68 + 3, fl * .8 + 6, tipUp), lerp(-27, -23, tipUp)], P2 = [0, lerp(fl * .82 + 4 + idleT, fl * .45 + 3, tipUp), lerp(-21, -20, tipUp)], P3 = [0, lerp(fl + 6, -1, tipUp), lerp(-16.5, -15, tipUp)];
    const tw = Math.min(hw * .66 - 3 * round, lerp(22 + 4 * fat, 17, tipUp)), hide = room < 1.5 ? 1 : 0, bz = (k, t) => { const u = 1 - t; return u * u * u * P0[k] + 3 * u * u * t * P1[k] + 3 * u * t * t * P2[k] + t * t * t * P3[k]; };
    const path = []; for (let i = 0; i < GU; i++) { const t = 1 - (1 - i / (GU - 1)) ** 1.25; path.push([bz(0, t), bz(1, t), bz(2, t), t]); }
    /* שפתיים */
    for (let i = 0; i < NL; i++) {
      const a = C[(i + NL - 1) % NL], b = C[(i + 1) % NL], c = C[i], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, nx = ty / l, ny = -tx / l, r = R[i], inn = clip(gap / 16);
      for (let j = 0; j < KL; j++) { const f = 2 * Math.PI * j / KL, co = Math.cos(f), si = Math.sin(f), x = c[0] + nx * r * co, y = c[1] + ny * r * co, z = c[2] + r * .92 * si; let ao = 1 - step(.35, 1, -co) * lerp(.72, .5, inn) * step(-.9, .5, 1 - Math.abs(si)); if (out > .1) for (let k = 8; k < GU; k += 3) { const q = path[k], dx = x - q[0], dy = (y - q[1]) * .9, d = Math.sqrt(dx * dx + dy * dy); if (d < tw + 9 && q[2] > z - 9 && !hide) ao = Math.min(ao, lerp(1, lerp(.35, 1, step(tw * .8, tw + 9, d)), out)); } put(x, y, z, 0, ao); }
    }
    normals(0, NL, KL, 1, 1, 1); let at = NL * KL;
    /* שיניים: כריות תפוחות על קשת */
    const teeth = (d, n, len, edge, back, span) => { for (let i = 0; i < 8; i++) {
      const W = d < 0 ? [1.18, .94, .98, .85] : [.84, .9, .98, .95], wd = [...Array(n)].map((_, q) => W[Math.floor(Math.abs(q - (n - 1) / 2))]), all = wd.reduce((a, b) => a + b, 0); let x0 = -1; for (let q = 0; q < i; q++) x0 += 2 * wd[q] / all; const w = 2 * wd[i] / all, vm = x0 + w / 2, hx = w * span / 2 * 1.0, L = len * (1 - .16 * vm * vm - (d < 0 && (i === 2 || i === 5) ? .07 : 0)), hy = L / 2, e = edge - (d < 0 ? 2.6 * vm * vm : -1.5 * vm * vm) + fat * (d < 0 ? .7 : .5) * (line(clip(vm * span / hw, -1, 1), d)[1] - line(0, d)[1]), yc = e + d * hy, zc = back - 17 * vm * vm, ry = -vm * .62, cr = Math.cos(ry), sr = Math.sin(ry), lipE = d < 0 ? line(clip(vm * span / hw, -1, 1), -1)[1] + T * .5 : line(clip(vm * span / hw, -1, 1), 1)[1] - T * .5, gp = d < 0 ? fat * 0 * i : 0;
      for (let a = 0; a < TU; a++) for (let b = 0; b < TV; b++) { const k = (a * TV + b) * 3, X = hx * PAD[k], Z = 4.6 * PAD[k + 2], y0 = yc + hy * PAD[k + 1], x = clip(vm * span + gp + X * cr + Z * sr, 1 - hw, hw - 1), e0 = line(x / hw, -1)[1], e1 = line(x / hw, 1)[1], y = clip(y0, Math.min(e0, e1), Math.max(e0, e1)); put(x, y, zc + Z * cr - X * sr, 1, lerp(.3, 1, step(-3, 6, d < 0 ? y - lipE : lipE - y)) * (1 - .45 * step(.5, 1, Math.abs(vm))) * (d > 0 ? .86 : 1) * dim); }
      normals(at, TU, TV, 1, 0, 1); at += TU * TV; } };
    teeth(-1, 8, 15 + 1.5 * fat, .4 + 7 * fat * jaw, -9.5 + 2.5 * fat, skull * (1 + .06 * fat)); teeth(1, 8, 12 + 2 * fat, 2.5 + (32 - 10 * fat) * jaw, -14 - 2 * jaw + 5 * fat, skull * (.9 + .02 * fat));   /* רק קצה השיניים העליונות נראה, והתחתונות כמעט נחבאות מאחורי השפה */
    /* הלשון: רחבה, שטוחה, עם תלם באמצע וקצה עגול */
    for (let i = 0; i < GU; i++) {
      const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(GU - 1, i + 1)], t = p[3]; let ty = b[1] - a[1], tz = b[2] - a[2], tx = b[0] - a[0]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const sl = Math.hypot(ty, tz, tx) || 1;
      const tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - lerp(.72, .3, tipUp)) / lerp(.28, .7, tipUp)) ** lerp(2.2, 2.5, tipUp))), back = Math.sqrt(1 - (1 - clip(t / .6)) ** 2), w = tw * lerp(lerp(.3, .8, tipUp), 1, back) * tip   /* מאחור היא מתעגלת פנימה ונעלמת בחושך, בלי קו חתוך */ * (1 - hide), h = lerp(6 + 2.5 * fat, 5.2 + 2 * fat, t) * Math.sqrt(tip) * (tip ? 1 : 0) * (1 - hide) * lerp(rest, 1, out);
      let sx = 1, sy = -tx * ty, sz = -tx * tz; const sd = 1 - tx * tx; sx = sd; const s1 = Math.hypot(sx, sy, sz) || 1; sx /= s1; sy /= s1; sz /= s1; let nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx; if (nz - ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      for (let j = 0; j < GV; j++) { const f = 2 * Math.PI * j / GV, c = pw(Math.cos(f), .9), s = Math.sin(f), gr = s > 0 ? 3.2 * (1 - .85 * tipUp) * Math.exp(-((c * 3.4) ** 2)) * step(0, .25, t) * (1 - step(.82, 1, t)) : 0, e = h * s - gr * (1 - hide), x = p[0] + sx * w * c + nx * e, y = p[1] + sy * w * c + ny * e, z = p[2] + sz * w * c + nz * e, in_ = step(-26, -2, z), un = lerp(.45, 1, step(0, 9, y - 2)); put(x, y, z, 2, z > 3 ? 1 : lerp(lerp(-.5, .55, tipUp), 1, step(.05, .6, t)) * lerp(.25, 1, in_) * lerp(un, 1, step(-4, 4, z)) * lerp(.55, 1, step(0, 6, mid - T * .42 - y + Math.max(0, z + 4) * 2))); }
    }
    normals(at, GU, GV, 0, 1, -1); at += GU * GV;
    for (let i = 0; i < NL; i++) for (let j = 0; j < BR; j++) { const k = j / (BR - 1), c = C[i], s = 1 - k ** 2.2; put(c[0] * s, cy + (c[1] - cy) * s, lerp(c[2] - 2, lerp(-46, -14, round), Math.sqrt(k)), 3, (1 - k) * .5 * clip(.4 + (c[1] - cy) / 30)); }
    normals(at, NL, BR, 1, 0, 1);
  }
  function solid(g, W, o) {
    if (!dead) pace(); if (dead) return false; if (!gl || gl.isContextLost()) boot(); if (dead || !gl) return false;
    build(o); const t = g.getTransform(), q = Math.hypot(t.a, t.b) * W / 100, w = Math.max(96, Math.ceil(fine * Math.min(900, 1.35 * BOX[2] * q))); if (cv.width !== w) cv.width = cv.height = w;
    /* צל רך על הרקע, כדי שהפה ירחף ולא יהיה מדבקה */
    if (o.look && !o.spin /* בזמן סיבוב הצל לא מסתובב עם הפה */) { const k = W / 100, m = g.getTransform(), y = Math.min((44 + 14 * (o.jaw || 0)) * k, (g.canvas.height - m.f) / Math.hypot(m.c, m.d) - 7 * k), G = g.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, 'rgba(150,85,10,.34)'); G.addColorStop(1, 'rgba(150,85,10,0)'); g.save(); g.translate(0, y); g.scale(40 * k, 6.5 * k); g.fillStyle = G; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
    const s = performance.now() / 1000, live = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, yaw = o.yaw ?? live * (o.look ? .05 : .12) * Math.sin(s * .9), pit = o.pitch ?? live * (o.look ? .03 : .07) * Math.sin(s * 1.3 + 1);
    gl.viewport(0, 0, w, w); gl.uniform4f(loc.X, ...BOX); gl.uniform2f(loc.rot, yaw, pit); gl.uniform1f(loc.K, o.look ? 1 : 0); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, IX, gl.UNSIGNED_SHORT, 0);
    const u = W / 100; g.imageSmoothingQuality = 'high'; g.drawImage(cv, BOX[0] * u, BOX[1] * u, BOX[2] * u, BOX[3] * u); return true;
  }
  /* המסכים מבקשים פרצוף במילים פשוטות (open, smile, round, kiss, grit, tongue), וכאן זה הופך לשרירים. tongue = הלשון עולה אל השיניים, היא לא יוצאת החוצה */
  function human(o) {
    if (o.jaw != null) return o; const op = clip(o.open || 0), ki = clip(o.kiss || 0), ro = clip(Math.max(o.round || 0, ki)), sm = o.smile || 0, gr = clip(o.grit || 0), to = clip(o.tongue || 0), a = step(.03, .3, op);
    return { ...o, jaw: Math.max(op * .82, to * .42) * (1 - gr), part: clip(.35 * a + .8 * gr + .12 * ki + .15 * to), press: clip(.12 * (1 - a) + .5 * Math.max(0, -sm) * (1 - a)), round: ro * .88, spread: clip(sm * .62 * (1 - ro * .8) + .25 * gr, -1, 1), tip: to, tilt: (o.tilt || 0) + (o.lx || 0) * .4 };
  }
  /* הלסת יורדת רק למטה, אז הפה יושב קצת מעל האמצע */
  function draw(g, W, o) {
    W *= 1 - .24 * clip(o.hum || 0); const p = { look: root.Mouth.look, ...human(o) }; g.save(); g.translate(0, -.075 * W); const ok = solid(g, W, p); g.restore(); if (ok) return true;
    return flat(g, W, o.jaw == null ? { ...o, tongue: 0 } : { open: clip(o.jaw + .25 * (o.part || 0)), round: o.round, smile: (o.spread || 0) * 1.3, tilt: o.tilt });
  }
  function flat(g, W, o) {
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
  /* look: 1 = המראה המבריק לפי התמונה של גיא, 0 = הקודם */
  root.Mouth = { look: 1, draw, build, get fine() { return dead ? 0 : fine; } };
})(window);
