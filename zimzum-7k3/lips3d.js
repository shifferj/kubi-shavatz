/* שפתיים תלת־ממדיות: צינור מבריק, שיניים ולשון, עם תאורה מחושבת לכל נקודה.
   Lips3D.draw(g, W, {open, round, smile, kiss, tongue, sway}) מצייר במרכז הצירים. מחזיר false אם אין תמיכה, ואז המשחק מצייר בדרך הישנה. */
(root => {
  const N = 80, BOX = [-56, -46, 112, 112];
  const FS = `
precision highp float;
varying vec2 p; uniform vec2 P[${N}]; uniform vec4 U[6]; uniform vec4 V[4]; uniform vec4 M; uniform vec4 Q; uniform float R, px, o, cy;
float box(vec2 q, vec4 b, float r, out vec2 g){ vec2 s = q - b.xy, k = abs(s) - b.zw + r; vec2 m = max(k, 0.); float l = length(m); g = l > 0. ? m / l * sign(s) : (k.x > k.y ? vec2(sign(s.x), 0.) : vec2(0., sign(s.y))); return l + min(max(k.x, k.y), 0.) - r; }
vec3 tooth(vec2 q, vec4 b, float up, inout float hit){
  vec2 g; float d = box(q, b, min(3.4, b.z * .55), g); hit = 1. - smoothstep(-px, px * .5, d);
  float k = clamp(-d / 3.2, 0., 1.), t = 1. - k; t *= t; vec3 n = normalize(vec3(g * t * 1.3, 1.)); vec2 s = (q - b.xy) / b.zw;
  float l = .74 + .2 * dot(n, normalize(vec3(-.25, -.75, .8))); l -= .22 * smoothstep(.2, 1., t); vec3 c = mix(vec3(.70, .63, .64), vec3(.97, .95, .94), smoothstep(.35, .95, l));
  float y = s.y * up; float gl = smoothstep(.16, .28, s.x) * (1. - smoothstep(.5, .62, s.x)) * smoothstep(-.1, .25, y) * (1. - smoothstep(.55, .72, y));
  return c + gl * .16 * vec3(1.);
}
float cap(vec2 q, vec2 a, vec2 b, float ra, float rb){ vec2 s = b - a; float h = clamp(dot(q - a, s) / max(dot(s, s), .001), 0., 1.); return length(q - a - s * h) - mix(ra, rb, h * h * (3. - 2. * h)); }
vec3 flesh(vec2 q, vec2 a, vec2 b, float ra, float rb){
  float e = .6, d = cap(q, a, b, ra, rb); vec2 g = vec2(cap(q + vec2(e, 0.), a, b, ra, rb) - cap(q - vec2(e, 0.), a, b, ra, rb), cap(q + vec2(0., e), a, b, ra, rb) - cap(q - vec2(0., e), a, b, ra, rb)) / (2. * e);
  float k = clamp(-d / 9., 0., 1.), t = pow(1. - k, 1.7); vec3 n = normalize(vec3(g * t * 1.5, 1.)); vec2 s = normalize(b - a + vec2(0., .01)); float across = dot(q - a, vec2(s.y, -s.x));
  float dif = clamp(dot(n, normalize(vec3(-.35, -.55, .8))), 0., 1.); vec3 c = mix(vec3(.55, .24, .45), vec3(.94, .66, .82), smoothstep(.1, .95, dif));
  c *= 1. - .09 * exp(-across * across / 2.4) * smoothstep(0., .5, k); c += .07 * exp(-pow((across - 3.4) / 2.2, 2.)) * smoothstep(.15, .7, k); return c;
}
void main(){
  float dm = 1e9; vec2 dir = vec2(0., -1.); float w = 0.; vec2 a = P[${N - 1}];
  for (int i = 0; i < ${N}; i++) { vec2 b = P[i], e = b - a, v = p - a, q = v - e * clamp(dot(v, e) / max(dot(e, e), 1e-5), 0., 1.); float l = dot(q, q); if (l < dm) { dm = l; dir = q; } if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) w = 1. - w; a = b; }
  dm = sqrt(dm); dir /= max(dm, 1e-4); vec3 c = vec3(0.); float al = 0.;
  float td = cap(p, M.xy, Q.xy, M.z, Q.z), ton = (1. - smoothstep(-px, px, td)) * step(.02, o);
  if (w > .5) {
    al = 1.; float ao = smoothstep(0., 10., dm - R + 2.); c = mix(vec3(.05, .0, .02), vec3(.24, .02, .11), smoothstep(-20., 24., p.y) * .7 + .1);
    float rest = cap(p, M.xy, M.xy + vec2(0., .1), M.w, M.w); if (o < .6) c = mix(c, flesh(p, M.xy - vec2(0., 1.), M.xy, M.w, M.w) * .72, (1. - smoothstep(-px, px, rest)) * (1. - o));
    float h; for (int i = 0; i < 4; i++) if (V[i].z > 0.) { vec3 t = tooth(p, V[i], -1., h); c = mix(c, t, h); }
    c = mix(c, flesh(p, M.xy, Q.xy, M.z, Q.z), ton);
    float under = 1.; for (int i = 0; i < 6; i++) if (U[i].z > 0.) { vec2 g; under = min(under, .55 + .45 * smoothstep(0., 5., box(p, U[i], 2., g))); } c *= under;
    for (int i = 0; i < 6; i++) if (U[i].z > 0.) { vec3 t = tooth(p, U[i], 1., h); c = mix(c, t, h); }
    c *= mix(vec3(.36, .2, .26), vec3(1.), ao);
  }
  float lip = 1. - smoothstep(-px, px * .6, dm - R);
  if (lip > 0.) {
    float s = clamp(dm / R, 0., .999), z = sqrt(1. - s * s); vec3 n = vec3(dir * s, z); float up = -n.y, side = n.x;
    float dif = clamp(dot(n, normalize(vec3(-.18, -.72, .68))), 0., 1.); vec3 k = mix(vec3(.50, .02, .15), vec3(.95, .09, .16), smoothstep(.0, .72, dif));
    k = mix(k, vec3(.62, .04, .24), smoothstep(.35, 1., -up) * .55);
    float soft = smoothstep(.16, .46, up) * (1. - smoothstep(.66, .93, up)); k = mix(k, vec3(.95, .56, .56), soft * .82);
    float thin = smoothstep(-.50, -.44, up) * (1. - smoothstep(-.34, -.26, up)) * w; k = mix(k, vec3(.96, .42, .42), thin * .45);
    float edge = smoothstep(.80, .90, abs(side)) * (1. - smoothstep(.93, .99, abs(side))) * (1. - w); k = mix(k, vec3(.96, .5, .52), edge * .4);
    k *= 1. - .42 * smoothstep(.86, 1., s); k *= 1. - .4 * (1. - smoothstep(0., 7., td)) * step(.02, o) * step(cy, p.y);
    c = mix(c, k, lip); al = max(al, lip);
  }
  if (ton > 0. && p.y > cy && !(w > .5 && dm > R)) { c = mix(c, flesh(p, M.xy, Q.xy, M.z, Q.z), ton); al = max(al, ton); }
  gl_FragColor = vec4(c * al, al);
}`;
  const VS = 'attribute vec2 v; varying vec2 p; uniform vec4 B; void main(){ p = B.xy + (v * vec2(.5, -.5) + .5) * B.zw; gl_Position = vec4(v, 0., 1.); }';
  let gl = null, cv, loc, dead = false;
  function boot() {
    cv = document.createElement('canvas'); gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!gl) { dead = true; return; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; }); cv.addEventListener('webglcontextrestored', () => { gl = null; });
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { Lips3D.error = gl.getShaderInfoLog(x); dead = true; } return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { Lips3D.error = Lips3D.error || gl.getProgramInfoLog(pr); dead = true; return; }
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const v = gl.getAttribLocation(pr, 'v'); gl.enableVertexAttribArray(v); gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
    loc = {}; for (const n of ['P', 'U', 'V', 'M', 'Q', 'R', 'px', 'o', 'cy', 'B']) loc[n] = gl.getUniformLocation(pr, n);
  }
  const mix = (a, b, t) => a + (b - a) * t;
  function shape(W, { open = 0, round = 0, smile = 0, kiss = 0, tongue = 0, sway = 0 }) {
    const o = round * open, R = mix(8.6, 9.6, kiss), a = mix(W * .5 * (1 - .42 * o) - 1, 13.5, kiss), d = mix(W * .24 * open * (.9 + .35 * round), 5.5, kiss), grin = (1 - round) * open, dip = mix(8 * smile + 8.5 * grin, 2.5, kiss), c = -dip * .45, top = -d - 4.5 + dip * .62, bot = d + 4.5 + dip * .3, ht = mix(8 + d * .8, 5, kiss), hump = top - dip * .92 + 3.4 * Math.max(0, 1 - dip / 8);
    const S = [[[a, c], [a, c + ht], [a * .62, bot], [0, bot]], [[0, bot], [-a * .62, bot], [-a, c + ht], [-a, c]], [[-a, c], [-a, c - ht], [-a * .84, hump], [-a * .58, hump]], [[-a * .58, hump], [-a * .36, hump], [-a * .3, top], [0, top]], [[0, top], [a * .3, top], [a * .36, hump], [a * .58, hump]], [[a * .58, hump], [a * .84, hump], [a, c - ht], [a, c]]], cnt = [20, 20, 10, 10, 10, 10], P = [];
    S.forEach((b, i) => { for (let k = 0; k < cnt[i]; k++) { const t = k / cnt[i], u = 1 - t; for (const q of [0, 1]) P.push(u * u * u * b[0][q] + 3 * u * u * t * b[1][q] + 3 * u * t * t * b[2][q] + t * t * t * b[3][q]); } });
    const U = new Float32Array(24), V = new Float32Array(16);
    if (kiss < .5 && d > 1.5) {
      const n = o > .55 ? 4 : 6, half = R + Math.min(8, d * .55 + 1); for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) / (n / 2), x = u * a * .84, f = Math.min(1, Math.abs(x) / (a * .58)), lift = (top - hump) * f * f * (3 - 2 * f), len = half * (1 - .18 * Math.abs(u)); U.set([x, top - lift + len - R * .7, a * .84 / n - .25, len], i * 4); }
      if (open > .42) for (let i = 0; i < 4; i++) { const u = (i - 1.5) / 2, rise = Math.min(1, (open - .42) * 3) * 5.5; V.set([u * a * .7, bot - R - rise - u * u * 3.5 + 9, a * .172, 9], i * 4); }
    }
    const ra = Math.min(a * .56, 20), cy = (top + bot) / 2 + 1, len = 33 * tongue;
    return { P, U, V, R, cy, M: [0, mix(cy + 5, cy + 1, tongue) + (tongue > .02 ? 0 : d * .55), ra, a * .45], Q: [sway * 15 * tongue, cy + 1 + len * .82, ra * mix(1, .7, tongue)], o: tongue };
  }
  function draw(g, W, s) {
    if (dead) return false; if (!gl) boot(); if (dead) return false;
    const m = g.getTransform(), k = Math.hypot(m.a, m.b), w = Math.min(600, Math.max(64, Math.ceil(BOX[2] * k))), h = Math.ceil(w * BOX[3] / BOX[2]); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
    const q = shape(W, s); gl.uniform4f(loc.B, ...BOX); gl.uniform2fv(loc.P, new Float32Array(q.P)); gl.uniform4fv(loc.U, q.U); gl.uniform4fv(loc.V, q.V); gl.uniform4f(loc.M, ...q.M); gl.uniform4f(loc.Q, ...q.Q, 0); gl.uniform1f(loc.R, q.R); gl.uniform1f(loc.px, BOX[2] / w); gl.uniform1f(loc.o, q.o); gl.uniform1f(loc.cy, q.cy);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); g.drawImage(cv, BOX[0], BOX[1], BOX[2], BOX[3]); return true;
  }
  const Lips3D = root.Lips3D = { draw, error: '' };
})(window);
