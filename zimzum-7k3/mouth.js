/* הפה של הזמזמן: שפתיים עבות ועגולות בצבע אלמוג, עם שיניים ולשון. ציור מקורי בקוד, בסגנון מצויר.
   Mouth.draw(g, W, {open, round, smile, kiss, tongue, sway, tilt, grit}) מצייר במרכז הצירים, W = רוחב הפה.
   open 0..1 כמה פתוח, round 0..1 כמה עגול וצר, smile 1- עד 1, grit = שיניים סגורות */
(root => {
  const N = 56, lerp = (a, b, t) => a + (b - a) * t, clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  /* תלת־ממד אמיתי: לכל נקודה מחושבים גובה, אור וצל. אם הטלפון לא תומך, מצויר הפה השטוח שלמטה */
  const M2 = 36, NP = 2 * M2, BOX = [-64, -54, 128, 128];
  const FS = `precision highp float;
varying vec2 p; uniform vec3 P[${NP}]; uniform vec4 U[6], V[6], A, B, D; uniform float Ua[6], Va[6]; uniform vec2 C; uniform float px, out1;
float box(vec2 q, vec4 b, float r, out vec2 g){ vec2 s = q - b.xy, k = abs(s) - b.zw + r, m = max(k, 0.); float l = length(m); g = l > 0. ? m / l * sign(s) : (k.x > k.y ? vec2(sign(s.x), 0.) : vec2(0., sign(s.y))); return l + min(max(k.x, k.y), 0.) - r; }
vec2 turn(vec2 q, vec4 b, float a){ float c = cos(a), d = sin(a); vec2 v = q - b.xy; return b.xy + vec2(c * v.x + d * v.y, c * v.y - d * v.x); }
/* שן: כרית תפוחה ומעוגלת, נוטה לפי הקשת של השפה */
vec3 tooth(vec2 p0, vec4 b, float a, out float hit){ vec2 q = turn(p0, b, a), g; float d = box(q, b, min(b.z, b.w) * .86, g); hit = 1. - smoothstep(-px, px * .5, d); vec2 s = (q - b.xy) / b.zw; float t = pow(1. - clamp(-d / (min(b.z, b.w) * .95), 0., 1.), 1.6);
  vec3 n = normalize(vec3(g * t * 1.35 + s * .38, 1.)), l = normalize(vec3(-.38, -.62, .72)); float f = clamp(dot(n, l), 0., 1.); vec3 c = mix(vec3(.78, .69, .70), vec3(1., .99, .965), smoothstep(.15, .74, f)); c += .16 * pow(clamp(dot(n, normalize(l + vec3(0., 0., 1.))), 0., 1.), 22.); return c * (1. - .16 * smoothstep(12., 36., abs(b.x))); }
float cap(vec2 q, vec2 a, vec2 b, float ra, float rb){ vec2 s = b - a; float h = clamp(dot(q - a, s) / max(dot(s, s), .001), 0., 1.); return length(q - a - s * h) - mix(ra, rb, h * h * (3. - 2. * h)); }
vec3 tongue(vec2 q, vec2 a, vec2 b, float ra, float rb){ float e = .6, d = cap(q, a, b, ra, rb); vec2 g = vec2(cap(q + vec2(e, 0.), a, b, ra, rb) - cap(q - vec2(e, 0.), a, b, ra, rb), cap(q + vec2(0., e), a, b, ra, rb) - cap(q - vec2(0., e), a, b, ra, rb)) / (2. * e);
  float k = clamp(-d / 10., 0., 1.), t = pow(1. - k, 1.5); vec2 s = normalize(b - a + vec2(0., .01)), r = vec2(s.y, -s.x); float x = dot(q - a, r), y = dot(q - a, s), len = length(b - a); float gr = .6 * exp(-x * x / 9.) * smoothstep(0., .6, k) * (1. - smoothstep(len - 2., len + 6., y));
  vec3 n = normalize(vec3(g * t * 1.7 - r * sign(x) * gr * .35 * smoothstep(0., 1.5, abs(x)), 1.)); 
  n = normalize(n); vec3 l = normalize(vec3(-.35, -.55, .75)); float f = clamp(dot(n, l), 0., 1.); vec3 c = mix(vec3(.60, .13, .22), vec3(1., .56, .60), smoothstep(.1, .95, f)); c *= 1. - .22 * gr; float h = pow(clamp(dot(n, normalize(l + vec3(0., 0., 1.))), 0., 1.), 26.); return c + .22 * h; }
void main(){
  float best = 1e9, R = 7., w = 0., l0 = 1e9; vec2 dir = vec2(0., -1.); vec3 a = P[${NP - 1}];
  for (int i = 0; i < ${NP}; i++) { vec3 b = P[i]; vec2 e = b.xy - a.xy, v = p - a.xy; float h = clamp(dot(v, e) / max(dot(e, e), 1e-5), 0., 1.); vec2 q = v - e * h; float l = dot(q, q); if (l < l0) { l0 = l; dir = q; R = mix(a.z, b.z, h); } if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) w = 1. - w; a = b; }
  float dm = sqrt(l0); dir /= max(dm, 1e-4); vec3 c = vec3(0.); float al = 0., td = cap(p, A.xy, B.xy, A.z, B.z), ton = (1. - smoothstep(-px, px, td)) * step(.02, out1), h;
  if (w > .5) {
    al = 1.; c = mix(vec3(.05, .01, .02), vec3(.30, .05, .09), smoothstep(-24., 26., p.y - C.y));
    for (int i = 0; i < 6; i++) if (V[i].z > 0.) { vec3 t = tooth(p, V[i], Va[i], h); c = mix(c, t, h); }
    if (D.z > 0. && out1 < .5) { vec2 q = (p - D.xy) / D.zw; float e = pow(pow(abs(q.x), 2.5) + pow(abs(q.y), 2.2), .42), k = clamp(1. - e, 0., 1.), gr = exp(-q.x * q.x * 90.) * smoothstep(-.95, -.35, q.y); vec3 n = normalize(vec3(q * vec2(.75, 1.15) * pow(min(e, 1.), 1.3) * 1.3 - vec2(sign(q.x) * .22 * gr * smoothstep(0., .08, abs(q.x)), 0.), 1.));  vec3 l = normalize(vec3(-.3, -.62, .72)); float f = clamp(dot(n, l), 0., 1.); vec3 t = mix(vec3(.58, .10, .19), vec3(1., .50, .54), smoothstep(.2, .96, f)) * (1. - .13 * gr); t += .20 * pow(clamp(dot(n, normalize(l + vec3(0., 0., 1.))), 0., 1.), 24.); c = mix(c, t, 1. - smoothstep(1. - px / D.w * 1.5, 1. + px / D.w, e)); }
    c = mix(c, tongue(p, A.xy, B.xy, A.z, B.z), ton);
    float un = 1.; for (int i = 0; i < 6; i++) if (U[i].z > 0.) { vec2 g; un = min(un, .6 + .4 * smoothstep(0., 5., box(turn(p, U[i], Ua[i]), U[i], 2., g))); } c *= un;
    c *= mix(vec3(.30, .15, .18), vec3(1.), max(ton * .9, smoothstep(0., 9., dm - R + 1.5)));
    for (int i = 0; i < 6; i++) if (U[i].z > 0.) { vec3 t = tooth(p, U[i], Ua[i], h); c = mix(c, t * mix(vec3(.66, .52, .54), vec3(1.), smoothstep(-1., 5.5, dm - R)), h); }
    if (B.y < A.y) c = mix(c, tongue(p, A.xy, B.xy, A.z, B.z), ton);
  } else { float sh = (1. - smoothstep(0., 13., dm - R)) * smoothstep(-.5, .8, dir.y); al = .30 * sh * sh; c = vec3(.45, .16, .05); }
  float lip = 1. - smoothstep(-px, px * .6, dm - R);
  if (lip > 0.) {
    vec2 nl = p - dir * dm - C; float s = clamp(dm / R, 0., .999), z = sqrt(1. - s * s); vec3 n = normalize(vec3(dir * s, z * .92)), l = normalize(vec3(-.38, -.68, .66)), v = vec3(0., 0., 1.);
    float f = dot(n, l), wrap = clamp((f + .35) / 1.35, 0., 1.); vec3 k = mix(vec3(.50, .07, .13), vec3(.86, .23, .26), smoothstep(.05, .5, wrap)); k = mix(k, vec3(1., .47, .44), smoothstep(.45, 1., wrap));
    float fr = pow(1. - z, 2.5); k += vec3(.34, .17, .06) * fr * clamp(n.y * .8 + .25, 0., 1.);
    float sp = pow(clamp(dot(n, normalize(l + v)), 0., 1.), 20.); float gl2 = smoothstep(.55, .9, pow(clamp(dot(n, normalize(l + v)), 0., 1.), 60.)) * step(0., nl.y) * exp(-pow((p.x + 13.) / 13., 2.)); k = mix(k, vec3(1., .96, .94), gl2 * .75); k = mix(k, vec3(1., .86, .82), sp * .62); k *= 1. - .30 * w * smoothstep(.55, 1., s);
    k *= 1. - .4 * (1. - smoothstep(0., 7., td)) * step(.02, out1) * smoothstep(-2., 6., dot(p - A.xy, normalize(B.xy - A.xy + .001)));
    c = mix(al > .9 ? c : k, k, lip); al = max(al, lip);
  }
  vec2 nr = p - dir * dm; float over = B.y < A.y ? 1. - smoothstep(C.y - 1., C.y + 1., nr.y) : smoothstep(C.y - 1., C.y + 1., nr.y); if (ton > 0. && over > 0. && !(w > .5 && dm > R)) { ton *= over; c = mix(al > .5 ? c : vec3(.6, .13, .22), tongue(p, A.xy, B.xy, A.z, B.z), ton); al = max(al, ton); }
  gl_FragColor = vec4(c * al, al);
}`;
  const VS = 'attribute vec2 v; varying vec2 p; uniform vec4 X; void main(){ p = X.xy + (v * vec2(.5, -.5) + .5) * X.zw; gl_Position = vec4(v, 0., 1.); }';
  let gl = null, cv, loc, dead = false, fine = 1, seen = 0, lag = 0, last = 0;
  function boot() {
    cv = document.createElement('canvas'); gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: true }); if (!gl) { dead = true; return; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
    const bad = m => { root.Mouth.error = m; dead = true; }, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) bad(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (dead || !gl.getProgramParameter(pr, gl.LINK_STATUS)) { bad(root.Mouth.error || gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const v = gl.getAttribLocation(pr, 'v'); gl.enableVertexAttribArray(v); gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
    loc = {}; for (const n of ['P', 'U', 'V', 'A', 'B', 'C', 'D', 'Ua', 'Va', 'px', 'out1', 'X']) loc[n] = gl.getUniformLocation(pr, n);
  }
  /* טלפון חלש: אם הציור מאט את המסך, מורידים חדות, ואם גם זה לא עוזר עוברים לפה השטוח. אחרת הכפתורים נתקעים */
  function pace() {
    const now = performance.now(), d = now - last; last = now; if (d < 4 || d > 400) return; lag += d; if (++seen < 14) return;
    if (lag / seen > 85) { fine *= .62; if (fine < .3) dead = true; } seen = lag = 0;
  }
  function solid(g, W, o) {
    if (!dead) pace(); if (dead) return false; if (!gl || gl.isContextLost()) boot(); if (dead || !gl) return false;
    const kiss = clip(o.kiss || 0), open = clip(o.open || 0), round = clip(Math.max(o.round || 0, kiss)), smile = o.smile || 0, ton = clip(o.tongue || 0), tilt = o.tilt || 0, grit = clip(o.grit || 0), lift = clip(o.lift || 0), lx = o.lx || 0;
    const T = lerp(14.5, 17, round), hw = lerp(50, 27, round) - T / 2, gap = Math.max(1.1, open * lerp(38, 44, round), grit * 19, ton * 20), e = lerp(2.7, 2, round), bend = smile * lerp(15, 4, round), near = T * .47;
    const pt = (v, d) => { const s = Math.pow(Math.max(0, 1 - Math.abs(v) ** e), 1 / e), c = bend * (.45 - v * v) + tilt * v * 9, k = near * Math.pow(Math.max(0, 1 - v * v), .22); return [v * hw, c + d * (k * s + gap * (.5 + d * .1 * smile) * s)]; };
    const P = []; for (let i = 0; i < NP; i++) { const th = Math.PI * i / M2, v = -Math.cos(th), d = i < M2 ? -1 : 1, q = pt(v, d), m = Math.sqrt(Math.max(0, 1 - v * v)); P.push(q[0], q[1], T * lerp(d < 0 ? .30 + .20 * m ** 1.4 + .045 * Math.exp(-((Math.abs(v) - .24) ** 2) * 26) - .05 * Math.exp(-v * v * 70) : .30 + .33 * m ** 1.5, d < 0 ? .46 + .03 * m : .46 + .12 * m, round)); }
    const up = pt(0, -1)[1], mid = pt(0, 1)[1], room = mid - up - T, U = new Float32Array(24), V = new Float32Array(24), Ua = new Float32Array(6), Va = new Float32Array(6), c = (up + mid) / 2;
    const teeth = (L, A, d, n, len, r) => { const q0 = (6 - n) / 2, arc = t => r * Math.sin(1.1 * t) / Math.sin(1.1); for (let i = 0; i < n; i++) { const a = arc(-1 + 2 * i / n), b = arc(-1 + 2 * (i + 1) / n), m = (a + b) / 2, y = pt(m, d)[1], l = T * .44 + len * (1 - .22 * m * m), e1 = pt(m - .06, d), e2 = pt(m + .06, d); A[i + q0] = clip(Math.atan2(e2[1] - e1[1], e2[0] - e1[0]) * .85, -.55, .55); L.set([(a + b) / 2 * hw, y - d * (l - T * .25) / 2, (b - a) * hw / 2 + .1, (l + T * .25) / 2], (i + q0) * 4); } };
    if (room > 2.5) { const n = round > .5 ? 4 : 6; teeth(U, Ua, -1, n, grit > .5 ? room * .52 : Math.min(12.5, room * .46), .82); if (grit > .5) teeth(V, Va, 1, n, room * .5, .82); }
    const by = mid - T * .5 - 3, tip = [(o.sway || 0) * 4 + lx * hw * .9, lerp(by + 6 + 22 * ton, up - 2 - 3 * ton, lift)], tr = lerp(18.5, 12.5, Math.max(lift, Math.min(1, Math.abs(lx)))) * lerp(.6, 1, Math.min(1, ton * 2));
    const t = g.getTransform(), q = Math.hypot(t.a, t.b) * W / 100, w = Math.max(64, Math.ceil(fine * Math.min(600, BOX[2] * q))); if (cv.width !== w) cv.width = cv.height = w;
    gl.viewport(0, 0, w, w); gl.uniform4f(loc.X, ...BOX); gl.uniform1f(loc.px, BOX[2] / w); gl.uniform3fv(loc.P, new Float32Array(P)); gl.uniform4fv(loc.U, U); gl.uniform4fv(loc.V, V); gl.uniform1fv(loc.Ua, Ua); gl.uniform1fv(loc.Va, Va); gl.uniform2f(loc.C, 0, c); gl.uniform1f(loc.out1, ton > .05 ? 1 : 0);
    gl.uniform4f(loc.A, tip[0] * .8, lerp(by, c + 2, lift), lerp(17, 15, lift) * lerp(.6, 1, Math.min(1, ton * 2)), mid - T * .35 + 4); gl.uniform4f(loc.B, tip[0], tip[1], tr, grit > .5 || room < 4 ? 0 : Math.min(hw * .55, 8 + room * .32));
    /* הלשון בפנים: רחבה ושטוחה, שוכבת על רצפת הפה ונעה קצת כל הזמן */
    const s1 = performance.now() / 1000, ry = Math.min(24, 5 + room * .52), rx = (hw - T * .4) * lerp(.80, .86, round); gl.uniform4f(loc.D, 2.4 * Math.sin(s1 * 1.9) + tilt * 3, mid - T * .5 + ry * .30 + 1.1 * Math.sin(s1 * 2.7), grit > .3 || room < 6 ? 0 : rx, ry);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); const u = W / 100; g.drawImage(cv, BOX[0] * u, BOX[1] * u, BOX[2] * u, BOX[3] * u); return true;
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
  root.Mouth = { draw, get fine() { return dead ? 0 : fine; } };
})(window);
