/* המסכים של זמזומים, שלב ראשון: שיר אחד, כרטיס קול אחד, שרשרת אחת. */
(() => {
  const S = SONG, E = Engine, $ = s => document.querySelector(s), main = $('#main'), SR = 16000;
  const KIND = { la: 'לה', mm: 'מממ', ta: 'טה' }, ROLE = { melody: 'מנגינה', harmony: 'הרמוניה', bass: 'בס', beatbox: 'ביטבוקס', spice: 'תיבול', free: 'שירה חופשית' };
  const HOW = { melody: 'לזמזם את השורה עצמה.', harmony: 'אותו קצב, קצת מעל המנגינה.', bass: 'צליל נמוך וארוך, אחד לכל נקודה.', beatbox: "בום וצ'ה, לפי הנקודות.", spice: 'שלוש קריאות קטנות בין השורות.', free: 'לשיר איך שבא, עם המילים.' };
  const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('zz-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('zz-' + k, JSON.stringify(v)); } catch (e) {} } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sleep = ms => new Promise(f => setTimeout(f, ms));
  /* ---- מצב ---- */
  let card = mem.get('card', null), coins = mem.get('coins', 100), heard = 0, chain = [], chainKey = null, role = 'melody', kind = null, demo = false, take = null, solved = false, phones = false, extra = {}, mySync = mem.get('sync', 0);
  const purse = () => { $('#purse').textContent = card ? coins + ' מטבעות' : ''; }, spend = n => { if (coins < n) return false; coins -= n; mem.set('coins', coins); purse(); return true; };
  /* ---- בניית מסך ---- */
  function h(tag, a = {}, ...kids) { const e = document.createElement(tag); for (const k in a) { if (k === 'on') e.onclick = a[k]; else if (k in e && k !== 'list') e[k] = a[k]; else e.setAttribute(k, a[k]); } e.append(...kids.flat().filter(x => x != null && x !== false)); return e; }
  let draw = null, bye = []; const leave = f => bye.push(f);
  function screen(...kids) { bye.forEach(f => f()); bye = []; hush(); draw = null; main.replaceChildren(...kids.flat().filter(Boolean)); scrollTo(0, 0); const t = main.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); t.style.outline = 'none'; } }
  const oops = t => { $('.err')?.remove(); main.append(h('p', { className: 'err', role: 'alert' }, t)); };
  /* ---- צליל ---- */
  let ac = null, playing = null; const ctx = () => { ac ||= new (window.AudioContext || webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); return ac; };
  function hush() { if (!playing) return; const p = playing; playing = null; try { p.s.onended = null; p.s.stop(); } catch (e) {} p.done?.(); }
  function play(buf, done, when = 0) { hush(); const c = ctx(), s = c.createBufferSource(); s.buffer = buf; s.connect(c.destination); const t0 = when || c.currentTime + .05; s.start(t0); const me = playing = { s, done, at: () => c.currentTime - t0 - (c.outputLatency || 0) }; s.onended = () => { if (playing === me) { playing = null; done?.(); } }; return me; }
  const wrap = d => { const b = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: SR }); b.copyToChannel(d, 0); return b; };
  async function file(u) { const r = await fetch(u); if (!r.ok) throw Error(u); return (await new OfflineAudioContext(1, 1, SR).decodeAudioData(await r.arrayBuffer())).getChannelData(0); }
  const files = {}; const get = u => files[u] ||= file(u).catch(e => { delete files[u]; throw e; });
  let exTrack = null; const exDone = {};
  /* הדוגמה: קול אחד ששר שורה שלמה. זזה לכל היותר שלושה חצאי טון */
  async function example(k) { const x = await get('sounds/example.wav'); exTrack ||= E.track(x); return exDone[k] ||= await Mix.render([{ d: E.level(E.warp(x, exTrack, S.len, u => u - S.head + .55, () => k)), role: 'melody' }], S, { band: false }); }
  /* ---- מיקרופון ---- */
  const WORK = `registerProcessor('grab',class extends AudioWorkletProcessor{process(i){const x=i[0][0];if(x)this.port.postMessage([currentFrame,x.slice()]);return true}})`;
  async function listen(demoFile) {
    const c = ctx(); let node, stop; if (demoFile) { const d = await get(demoFile); node = c.createGain(); stop = () => node.disconnect(); node.start = at => { const s = c.createBufferSource(); s.buffer = wrap(d); s.connect(node); s.start(at); }; }
    else { if (!navigator.mediaDevices?.getUserMedia) throw Error('mic'); const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); node = c.createMediaStreamSource(st); stop = () => { node.disconnect(); st.getTracks().forEach(t => t.stop()); }; }
    const an = c.createAnalyser(); an.fftSize = 4096; node.connect(an); const nil = c.createGain(); nil.gain.value = 0; nil.connect(c.destination); let parts = [], first = null, w;
    if (c.audioWorklet) { const u = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' })); try { if (!c.grab) { await c.audioWorklet.addModule(u); c.grab = true; } } finally { URL.revokeObjectURL(u); } w = new AudioWorkletNode(c, 'grab'); w.port.onmessage = e => { if (first == null) first = e.data[0] / c.sampleRate; parts.push(e.data[1]); }; }
    else { w = c.createScriptProcessor(2048, 1, 1); w.onaudioprocess = e => { if (first == null) first = e.playbackTime - 2048 / c.sampleRate; parts.push(new Float32Array(e.inputBuffer.getChannelData(0))); }; }
    node.connect(w); w.connect(nil); let jaw = 0, loud = .02; const buf = new Float32Array(4096), x8 = new Float32Array(E.NEED), lips = Lips.live(); let last = c.currentTime;
    return { an, start: node.start,
      /* הגובה ותנועת הפה ברגע זה */
      now(sound = 'la') { an.getFloatTimeDomainData(buf); const q = c.sampleRate / 8000, n = E.NEED; for (let i = 0; i < n; i++) { const a = 4096 - (n - i) * q, j = Math.floor(a), m = Math.max(1, Math.floor(q)); let s = 0; for (let k = 0; k < m; k++) s += buf[j + k] || 0; x8[i] = s / m; } const t = c.currentTime, dt = clamp(t - last, .001, .1); last = t; const r = E.pitch(x8) || { m: null, e: 0 }, L = lips(buf, c.sampleRate, dt), open = sound === 'la' || sound === 'ta'; loud = Math.max(.02, loud * (1 - .06 * dt), r.e);
        /* יודעים איזה צליל ביקשנו, אז הפה נפתח איתו ברגע שיש קול, ונסגר ביניהם */
        jaw += ((r.m != null && open ? .35 + .5 * Math.min(1, r.e / loud * 1.3) : 0) - jaw) * (1 - Math.exp(-dt * 22)); return { ...r, lips: open ? { ...L, jaw, part: .14 * jaw, press: .2 * (1 - jaw), spread: .2, round: sound === 'ta' ? .15 : .05, vib: 0 } : { ...L, jaw: Math.min(.05, L.jaw), part: 0 } }; },
      async cut(a, b) { const n = parts.reduce((s, p) => s + p.length, 0), all = new Float32Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } const i = Math.max(0, Math.round((a - first) * c.sampleRate)), j = Math.min(n, Math.round((b - first) * c.sampleRate)), d = all.slice(i, Math.max(i + 1, j)), oc = new OfflineAudioContext(1, Math.max(1, Math.ceil(d.length / c.sampleRate * SR)), SR), s = oc.createBufferSource(), B = oc.createBuffer(1, d.length, c.sampleRate); B.copyToChannel(d, 0); s.buffer = B; s.connect(oc.destination); s.start(); return new Float32Array((await oc.startRendering()).getChannelData(0)); },
      stop() { try { w.disconnect(); if (w.port) w.port.onmessage = null; stop(); } catch (e) {} parts = []; } };
  }
  const micHelp = e => e.name === 'NotAllowedError' ? 'המיקרופון חסום. צריך לאשר אותו בהגדרות הדפדפן, או לנסות עם קול לדוגמה.' : 'לא נמצא מיקרופון. אפשר לנסות עם קול לדוגמה.';
  /* ---- הפה ---- */
  const REST = { jaw: 0, press: .15, spread: .18, part: 0, round: 0, tip: 0 }, ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  /* לפי טבלת ההברות בלבד: כל הברה נפתחת עד הסוף, ובין ההברות הפה נסגר */
  function shape(k, T, t, role) {
    let i = -1; while (i + 1 < T.length && T[i + 1] <= t + .05) i++; if (i < 0) { const d = T[0] - t; return d < .5 && d > .12 ? { ...REST, jaw: .22, part: .3, press: 0 } : REST; }
    const age = t - T[i] + .05, next = (i + 1 < T.length ? T[i + 1] : T[i] + 1.2) - t - .05, max = role === 'beatbox' ? .2 : role === 'spice' ? .5 : 1.15, o = ease(age / .09) * ease(next / .11) * ease((max - age) / .2);
    if (role === 'beatbox') return i % 2 ? { jaw: .25 * o, part: .8 * o, spread: .5 * o, press: 0, round: 0, tip: .6 * o } : { jaw: .15 * o, part: .1, press: .8 * (1 - o), round: .8 * o, spread: 0, tip: 0 };
    if (k === 'mm' && role !== 'spice') return { jaw: .03, part: 0, press: .25 + .3 * o, spread: .1 + .3 * o, round: 0, tip: 0, vib: .45 * o, hum: 1 - .35 * o };
    if (k === 'whistle') return { jaw: .12, part: .12, press: 0, spread: -.3, round: 1, tip: 0 };
    return { jaw: (k === 'ta' ? .78 : .96) * o, part: .14 * o, press: .25 * (1 - o), spread: (k === 'ta' ? .1 : .26) * o, round: k === 'ta' ? .2 * o : .04, tip: (1 - ease((age - .05) / (k === 'ta' ? .07 : .13))) * (k === 'ta' ? 1 : .85) * Math.min(1, o * 2), vib: 0 };
  }
  const canvas = (id, cls = '') => h('canvas', { id, className: cls, ariaHidden: 'true' });
  function fit(c) { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), q = Math.round(c.clientHeight * r); if (c.width !== w || c.height !== q) { c.width = w; c.height = q; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, q); g.setTransform(r, 0, 0, r, 0, 0); return [g, c.clientWidth, c.clientHeight]; }
  function mouths(c, M) { const [g, W, H] = fit(c), n = M.length, [a, ...b] = M; const one = (m, x, y, w) => { g.save(); g.translate(x, y); Mouth.draw(g, w, m); g.restore(); }; if (!a) return; const big = Math.min(H * (n > 1 ? .78 : .98), W * (n > 1 ? .55 : .8)); one(a, W / 2, H * (n > 1 ? .4 : .5), big); b.forEach((m, i) => one(m, W * (b.length === 1 ? .84 : (i + .5) / b.length), H * .84, Math.min(H * .32, W / 5))); }
  (function loop() { requestAnimationFrame(loop); try { draw?.(); } catch (e) { console.error(e); draw = null; } })();
  /* הפה של מה שמתנגן עכשיו */
  const singing = (L, sync = 0) => { const t = playing ? playing.at() - S.head - sync : -9; return L.map(l => playing ? shape(l.kind, l.syl, t, l.role) : REST); };
  function sync(change) { const o = h('output'), show = () => { o.textContent = mySync ? (mySync > 0 ? 'מאחר ' : 'מקדים ') + Math.abs(mySync).toFixed(1) + ' שניות' : 'היסט 0.0'; }, go = d => { mySync = +clamp(mySync + d, -.5, .5).toFixed(1); mem.set('sync', mySync); show(); change?.(); }; show(); return h('div', { className: 'sync', role: 'group', ariaLabel: 'כיוון השפתיים' }, h('button', { on: () => go(-.1) }, 'שפתיים מוקדם'), o, h('button', { on: () => go(.1) }, 'שפתיים מאוחר')); }
  /* ---- מבחן הקול ---- */
  const STEPS = [['la', 5, 'לה לה לה', 'בגובה הכי נוח'], ['mm', 5, 'מממ', 'פה סגור, רגוע'], ['ta', 4, 'טה טה טה', 'קליל, על הקצב'], ['low', 3, 'נמוך', 'הכי נמוך שנעים'], ['high', 3, 'גבוה', 'הכי גבוה שנעים']];
  function home() {
    screen(h('h1', {}, 'רוצה לדעת איזה קול יש לך, ומה הכי מתאים לך לשיר ואיך?'), canvas('mouth', 'big'), h('p', {}, 'עשרים שניות של זמזום, ומקבלים כרטיס עם הקול שלך. ההקלטה הזאת לא נשמרת ולא נשלחת.'),
      h('button', { className: 'go', on: () => test(false) }, 'בואו נבדוק'), h('button', { className: 'no', on: () => test(true) }, 'אין מיקרופון? לנסות עם קול לדוגמה'));
    const c = $('#mouth'); draw = () => { const t = performance.now() / 1000 % 6; mouths(c, [shape(t < 3 ? 'la' : 'mm', [0, .6, 1.2, 1.8, 3.2], t, 'melody')]); };
  }
  async function test(isDemo) {
    demo = isDemo; let mic; ctx(); try { mic = await listen(demo ? 'sounds/demo-test.wav' : null); } catch (e) { return oops(micHelp(e)); }
    const say = h('h1', { className: 'say' }, 'מוכנים?'), sub = h('p', { style: 'text-align:center', role: 'status' }, 'מתחילים עוד רגע'), i = h('i'); screen(canvas('mouth', 'big'), say, sub, h('div', { className: 'bar' }, i)); let on = true; leave(() => { on = false; mic.stop(); });
    const c = ctx(), t0 = c.currentTime + 2, marks = []; let a = 0; for (const s of STEPS) { marks.push(a); a += s[1]; } mic.start?.(t0); const cv = $('#mouth'); let was = -1;
    draw = () => { const t = c.currentTime - t0, k = STEPS.findLastIndex((_, j) => t >= marks[j]), n = mic.now(k === 1 ? 'mm' : k === 2 ? 'ta' : 'la'); mouths(cv, [n.lips]); i.style.width = clamp(t / 20, 0, 1) * 100 + '%'; if (k >= 0 && k !== was) { was = k; say.textContent = STEPS[k][2]; sub.textContent = STEPS[k][3]; } };
    await sleep((t0 + 20.1 - c.currentTime) * 1000); while (on && c.currentTime < t0 + 20.05) await sleep(50); if (!on) return; draw = null; say.textContent = 'רגע...'; sub.textContent = 'מכינים את הכרטיס';
    const T = {}; for (let j = 0; j < STEPS.length; j++) T[STEPS[j][0]] = await mic.cut(t0 + marks[j] + .15, t0 + marks[j] + STEPS[j][1]); if (!on) return; const r = E.card(T);
    if (!r) { home(); return oops('כמעט לא נשמע קול. כדאי להתקרב לטלפון ולנסות שוב.'); } card = r; mem.set('card', card); mem.set('demo', demo); purse(); showCard(true);
  }
  const face = (c, name) => h('section', { className: 'card' }, h('small', {}, name || 'כרטיס הקול שלי'), h('h2', {}, c.title), h('dl', {}, [['הקול שלך', c.type], ['הכי מתאים לך לשיר', ROLE[c.role]], ['ואיך', { la: 'לה לה לה', mm: 'מממ, בפה סגור', ta: 'טה טה טה' }[c.best]], ['הטווח שלך', c.high - c.low > 17 ? 'רחב' : c.high - c.low > 10 ? 'טוב' : 'קטן ונעים']].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))));
  function showCard(fresh) {
    const name = h('input', { type: 'text', maxLength: 14, placeholder: 'השם שלי', value: mem.get('name', ''), ariaLabel: 'השם שלי', oninput: () => mem.set('name', name.value.trim()) });
    screen(h('h1', {}, fresh ? 'זה הקול שלך' : 'הכרטיס שלי'), face(card, mem.get('name', '')), name, h('button', { className: 'go', on: next }, chain.length ? 'להמשיך לשרשרת' : 'לשיר הראשון'), h('p', { className: 's' }, 'הכותרת על הכרטיס נראית לכל מי שמקבל את הזמזום. זו הערכה לפי עשרים שניות.'), h('button', { className: 'no', on: () => { card = null; home(); } }, 'לבדוק שוב את הקול שלי'));
  }
  const next = () => chain.length ? received() : song();
  /* ---- השיר ---- */
  let yt = null; const ytApi = () => yt ||= new Promise((ok, no) => { if (window.YT?.Player) return ok(); window.onYouTubeIframeAPIReady = ok; const s = h('script', { src: 'https://www.youtube.com/iframe_api' }); s.onerror = () => { yt = null; no(Error('yt')); }; document.head.append(s); setTimeout(() => { if (!window.YT?.Player) { yt = null; no(Error('yt')); } }, 12000); });
  function song() {
    role = role || 'melody'; const box = h('div'), b = h('button', { className: 'go', disabled: true }, 'טוען את הקטע...'), left = h('p', { className: 's', role: 'status' }), T = S.notes.filter(n => !n.tie).map(n => n.t); let P = null, live = true, run = false;
    screen(h('h1', {}, S.title), h('div', { className: 'yt' }, box), canvas('mouth', 'small'), b, left, h('button', { on: prep }, 'מוכנים לזמזם'), h('button', { className: 'no', on: () => showCard() }, 'הכרטיס שלי')); leave(() => { live = false; try { P?.destroy(); } catch (e) {} });
    const upd = () => { const n = 5 - heard; left.textContent = n ? 'נשארו ' + n + ' שמיעות' : 'זהו, חמש שמיעות. עכשיו מהזיכרון.'; b.disabled = !P || !n || run; b.textContent = run ? 'מקשיבים...' : heard ? 'לשמוע שוב' : 'לשמוע את הקטע'; }; const c = $('#mouth');
    draw = () => { const t = run ? P.getCurrentTime() : 0; mouths(c, [run ? shape('la', T, t - 69.8 - mySync, 'melody') : REST]); if (run && t >= S.to) { run = false; P.pauseVideo(); upd(); } };
    ytApi().then(() => { if (!live) return; const p = new YT.Player(box, { host: 'https://www.youtube.com', videoId: S.yt, playerVars: { start: 69, controls: 0, playsinline: 1, rel: 0, disablekb: 1 }, events: { onReady: () => { if (!live) return; P = p; upd(); }, onError: () => { left.textContent = 'הסרטון לא נטען. אפשר להמשיך עם הדוגמה במסך הבא.'; b.textContent = 'לא זמין'; }, onStateChange: e => { if (e.data === 1 && !run) { if (heard >= 5) { p.pauseVideo(); return; } heard++; run = true; p.seekTo(S.from, true); upd(); } if (e.data === 2 || e.data === 0) { run = false; upd(); } } } }); }).catch(() => { if (live) { left.textContent = 'אין חיבור ליוטיוב. אפשר להמשיך עם הדוגמה במסך הבא.'; b.textContent = 'לא זמין'; } });
    b.onclick = () => { if (!P || heard >= 5) return; ctx(); P.seekTo(S.from, true); P.playVideo(); };
  }
  /* ---- הכנה ---- */
  /* קולות לדוגמה למי שאין לו מיקרופון. יש רק למנגינה ולהרמוניה */
  const SAMPLE = { melody: 'sounds/demo-rough.wav', free: 'sounds/demo-rough.wav', harmony: 'sounds/demo-harmony.wav' };
  const myKey = () => E.keyFor(card, E.lineFor(role, S), chainKey);
  function prep() {
    if (!SAMPLE[role]) demo = false;
    const best = E.kindFor(card, S); kind = role === 'bass' ? 'mm' : kind && KIND[kind] ? kind : best; const K = myKey(), L = E.lineFor(role, S), syl = L.filter(n => !n.tie).map(n => n.t), ex = h('button', {}, 'לשמוע דוגמה טובה'), only = role === 'beatbox' || role === 'spice' || role === 'free';
    const pick = h('div', { className: 'row', role: 'group', ariaLabel: 'סוג זמזום' }, Object.keys(KIND).map(k => h('button', { ariaPressed: String(k === kind), on: () => { kind = k; [...pick.children].forEach((b, i) => b.setAttribute('aria-pressed', Object.keys(KIND)[i] === k)); } }, KIND[k])));
    const ck = h('input', { type: 'checkbox', checked: phones, onchange: () => { phones = ck.checked; } });
    screen(h('h1', {}, role === 'melody' ? 'מומלץ לך: ' + KIND[kind] : 'התפקיד שלך: ' + ROLE[role]), canvas('mouth'), h('p', {}, role === 'melody' ? 'בחרנו צליל וגובה שמתאימים לשיר ולקול שלך.' : HOW[role]), only ? null : pick, role === 'melody' || role === 'free' ? ex : h('button', { on: async e => { const b = e.currentTarget; if (playing) return hush(); play(await mixed(chain), () => { b.textContent = 'לשמוע את השרשרת'; }); b.textContent = 'לעצור'; } }, 'לשמוע את השרשרת'),
      chain.length ? h('label', { className: 'ck' }, ck, 'יש לי אוזניות, להשמיע את השרשרת בזמן ההקלטה') : null, h('button', { className: 'go', on: () => record() }, 'להקליט'), h('p', { className: 's' }, 'שורה וחצי, אחת עשרה שניות. אפשר לחזור בלי הגבלה.'), SAMPLE[role] && h('button', { className: 'no', on: () => { demo = !demo; prep(); } }, demo ? 'עכשיו: קול לדוגמה. לעבור למיקרופון' : 'בלי מיקרופון: לנסות עם קול לדוגמה'));
    const c = $('#mouth'); draw = () => mouths(c, singing([{ kind: role === 'melody' ? 'la' : kind, syl, role }], mySync));
    ex.onclick = async () => { if (playing) return hush(); ctx(); ex.disabled = true; try { const b = await example(K.k); ex.disabled = false; if (!ex.isConnected) return; ex.textContent = 'לעצור'; play(b, () => { ex.textContent = 'לשמוע דוגמה טובה'; }); } catch (e) { ex.disabled = false; oops('הדוגמה לא נטענה. אפשר ללחוץ שוב.'); } };
  }
  /* ---- הקלטה ---- */
  const COL = { on: '#1f8a5b', low: '#2f6fd0', high: '#e5413a' };
  async function record() {
    let mic, cue, bg; ctx(); hush(); const tuned = E.pitched(role) && role !== 'free', line = E.lineFor(role, S), K = role === 'free' ? E.keyFor(card, line, chainKey) : myKey();
    try { [cue, bg] = await Promise.all([tuned && role === 'melody' ? example(K.k) : null, phones && chain.length ? mixed(chain) : null]); mic = await listen(demo ? SAMPLE[role] : null); } catch (e) { return oops(e.message === 'mic' || e.name?.startsWith('Not') ? micHelp(e) : 'משהו לא נטען. אפשר ללחוץ שוב.'); }
    const say = h('h1', { className: 'say', role: 'status' }, 'להקשיב לצליל הראשון'); screen(canvas('mouth'), say, canvas('line'), h('button', { className: 'no', on: prep }, 'לעצור ולחזור')); let on = true; leave(() => { on = false; mic.stop(); });
    const c = ctx(), BEAT = S.beat, t0 = c.currentTime + (cue ? 1.5 : .4) + 4 * BEAT; if (cue) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = cue; s.connect(g); g.connect(c.destination); g.gain.setValueAtTime(1, c.currentTime + 1.05); g.gain.linearRampToValueAtTime(0, c.currentTime + 1.25); s.start(c.currentTime + .1, S.head, 1.25); leave(() => { try { s.stop(); } catch (e) {} }); }
    if (bg) play(bg, null, t0 - S.head); mic.start?.(t0 - .6 - (demo ? 0 : 0)); const cm = $('#mouth'), cl = $('#line'), trail = [], stop = S.len - S.head - .1; let adj = 0; let word = '', since = 0, show = null;
    const put = (t, cls = '') => { if (t === word) return; word = t; say.textContent = t; say.className = 'say ' + cls; };
    draw = () => {
      const t = c.currentTime - t0, n = mic.now(role === 'free' ? 'la' : tuned || role === 'spice' ? kind : 'ta'); mouths(cm, [n.lips]); let st = null; const o = E.noteAt(line, t);
      if (tuned && n.m != null && t > -.3) { const aim = o || line.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), raw = E.fold(n.m - aim.m - K.all), d = E.fold(raw - adj); st = Math.abs(d) < .8 ? 'on' : d < 0 ? 'low' : 'high'; trail.push([t, aim.m + d, st, raw]);
        /* מי שבחר סולם אחר והחזיק בו: הקו עובר אליו, ולא להפך. בשרשרת הסולם כבר קבוע */
        const w = trail.slice(-90).map(q => q[3]); if (chainKey == null && w.length === 90) { const m = E.med(w), off = w.filter(v => Math.abs(v - m) < .9).length; if (off > 60 && Math.abs(m - adj) > .8) adj += (m - adj) * .08; } }
      paint(cl, line, t, trail, tuned, st);
      if (t < -4 * BEAT) return; if (t < 0) return put(String(Math.max(1, Math.ceil(-t / BEAT))) === '4' ? 'לנשום' : String(Math.ceil(-t / BEAT))); if (t > stop - 1.2) return put('סיום');
      if (S.breath.some(([a, b]) => t > a && t < b) && role !== 'spice') return put('לנשום'); if (!tuned) { const a = line.findLast(q => t >= q.t - .1 && t < q.t + .6); return put(a?.hit || (role === 'free' ? 'לשיר' : 'עכשיו'), 'on'); }
      if (st !== show) { if (!since) since = t; if (t - since > .14) { show = st; since = 0; } } else since = 0; put(show === 'on' ? 'על הקו' : show === 'low' ? 'קצת מתחת' : show === 'high' ? 'קצת מעל' : 'עכשיו', show || '');
    };
    while (on && c.currentTime < t0 + stop + .15) await sleep(60); if (!on) return; draw = null; put('רגע, מלטשים...'); await sleep(40); const a = t0 - 1, raw = await mic.cut(a, t0 + stop); if (!on) return; finish(raw, 1);
  }
  /* שורה אחת בכל פעם, מימין לשמאל: קו המנגינה, הנקודה של הקול, וכדור שקופץ על ההברות */
  function paint(cv, line, t, trail, tuned, st) {
    const [g, W, H] = fit(cv), [a, z] = S.parts[t < S.parts[1][0] - .15 ? 0 : 1], X = u => W - 22 - (u - a) / (z - a) * (W - 44), all = line.map(n => n.m), lo = Math.min(...all) - 2, hi = Math.max(...all) + 2, Y = m => 34 + (1 - (clamp(m, lo - 1, hi + 1) - lo) / (hi - lo)) * (H - 112), L = line.filter(n => n.t >= a - .1 && n.t < z - .05), base = H - 24;
    g.lineCap = g.lineJoin = 'round';
    for (const n of L) { const now = t >= n.t && t < n.t + n.d; g.strokeStyle = now ? '#1c1c1e' : t > n.t ? '#cbbd98' : '#e3ad2e'; g.lineWidth = now ? 15 : 12; g.beginPath(); g.moveTo(X(n.t + .03), Y(n.m)); g.lineTo(X(n.t + Math.max(.1, n.d - .05)), Y(n.m)); g.stroke(); }
    g.lineWidth = 4; for (let i = 1; i < trail.length; i++) { const p = trail[i - 1], q = trail[i]; if (p[0] < a || q[0] - p[0] > .12 || Math.abs(q[1] - p[1]) > 4) continue; g.strokeStyle = COL[q[2]]; g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); g.lineTo(X(q[0]), Y(q[1])); g.stroke(); }
    const y = L.filter(n => !n.tie); g.textAlign = 'center'; g.font = '700 17px system-ui'; let lastX = 1e9; for (const n of y) { const x = X(n.t + .1); g.fillStyle = t >= n.t ? '#1c1c1e' : '#8a7a50'; if (lastX - x < 24) { g.beginPath(); g.arc(x, base, 3.5, 0, 7); g.fill(); continue; } lastX = x; g.fillText(n.hit || (role === 'free' ? '•' : KIND[kind][0] + (kind === 'mm' ? '' : 'ה')), X(n.t + .1), base + 6); }
    const br = S.breath.find(([p]) => p >= a - .3 && p < a + .6); if (a > 0 && br) { g.fillStyle = '#2f6fd0'; g.fillText('נשימה', X(a + .12) - 6, 24); }
    /* הכדור נוחת בדיוק בתחילת כל הברה */
    const i = y.findLastIndex(n => n.t <= t), p = y[i], q = y[i + 1]; let bx, by; if (!p) { const d = (y[0]?.t ?? 0) - t, k = d / S.beat; bx = X((y[0]?.t ?? 0) + .1); by = base - 20 - 26 * Math.abs(Math.sin(Math.PI * k)); } else if (!q) { bx = X(p.t + .1); by = base - 20; } else { const f = (t - p.t) / (q.t - p.t); bx = X(p.t + .1 + (q.t - p.t) * f); by = base - 20 - Math.min(30, 60 * (q.t - p.t)) * 4 * f * (1 - f); } g.fillStyle = '#e5413a'; g.beginPath(); g.arc(bx, by, 8, 0, 7); g.fill();
    const me = trail[trail.length - 1]; if (tuned && me && t - me[0] < .12) { g.fillStyle = COL[me[2]]; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(X(clamp(t, a, z)), Y(me[1]), 12, 0, 7); g.stroke(); g.fill(); }
  }
  /* ---- אחרי ההקלטה ---- */
  async function finish(raw, zero) {
    const clean = Voice.clean(raw); let top = 0; for (const v of raw) top = Math.max(top, Math.abs(v)); if (top < .004) { prep(); return oops('לא נשמע קול בהקלטה. לבדוק את המיקרופון ולנסות שוב.'); }
    let r = E.polish(clean, zero, role, S, { key: chainKey, free: role === 'free' }), same = false;
    /* התכוונו להרמוניה ויצאה המנגינה: לא נלחמים, זה הופך להכפלה שלה */
    if (role === 'harmony') { const m = E.polish(clean, zero, 'melody', S, { key: chainKey }); if (m.hit > r.hit) { r = m; same = true; } }
    const v = E.review(r, S, same ? 'melody' : role), from = Math.round((zero + r.lag - S.head) * SR), before = new Float32Array(Math.round(S.len * SR)); for (let i = 0; i < before.length; i++) before[i] = raw[i + from] || 0;
    if (same) v.tip = 'יצאה המנגינה עצמה, אז הכפלנו אותה, וזה נשמע עשיר. להרמוניה: להתחיל קצת יותר גבוה.'; take = { d: r.d, role, kind, syl: r.syl, key: chainKey ?? r.k, known: r.known, hit: r.hit, review: v, before: E.level(before), name: mem.get('name', '') || 'אני', title: card.title }; extra = {}; result();
  }
  const opts = () => ({ key: take ? take.key : chainKey || 0, band: role !== 'beatbox' || chain.length > 0, ...extra });
  const mixed = (L, o) => Mix.render(L, S, { key: chainKey || 0, band: true, ...o });
  const FIX = [['body', 'יותר גוף'], ['big', 'חדר גדול'], ['double', 'קול כפול']];
  function result() {
    const t = take, v = t.review, A = [...chain, t], good = t.known, last = mem.get('tune', null); let mode = null; const bs = {};
    const btn = (k, label, make) => bs[k] = h('button', { ariaPressed: 'false', on: async () => { const same = mode === k; hush(); if (same) return; ctx(); const b = await make(); if (!bs[k].isConnected) return; mode = k; bs[k].setAttribute('aria-pressed', 'true'); play(b, () => { bs[k].setAttribute('aria-pressed', 'false'); if (mode === k) mode = null; }); } }, label);
    const fixes = h('div', { className: 'row' }, FIX.map(([k, label]) => { const b = h('button', { ariaPressed: String(!!extra[k]), on: () => { if (extra[k] === undefined) { if (!spend(5)) return oops('אין מספיק מטבעות.'); } extra[k] = !extra[k]; b.setAttribute('aria-pressed', String(extra[k])); hush(); bs.after.click(); } }, label); return b; }));
    screen(h('h1', {}, good ? v.gain >= 10 ? 'השתפר ב־' + v.gain + ' אחוז' : 'כבר היה קרוב, רק ליטשנו' : 'ליטשנו בעדינות'), canvas('mouth', 'big'), h('div', { className: 'row' }, btn('before', 'לפני', () => Mix.render([{ d: t.before, role }], S, { plain: true })), btn('after', 'אחרי', () => mixed(A, opts()))), sync(),
      h('p', { className: 'tip' }, good ? v.tip : 'המנגינה לא זוהתה בוודאות, אז השארנו את הגובה כמו שהוא. אפשר לשמוע את הדוגמה ולנסות שוב.', good && last != null && E.pitched(role) && v.before.tune < last - .05 ? h('b', {}, ' מדויק יותר מהפעם הקודמת!') : null),
      h('button', { className: 'go', on: () => { chain.push({ ...t, extra: { ...extra } }); chainKey = t.key; take = null; share(); } }, chain.length ? 'להוסיף לשרשרת' : 'זה טוב, לשלוח הלאה'), h('p', { className: 's' }, 'לשפר עוד ביד, חמישה מטבעות לכל שיפור:'), fixes, h('button', { className: 'no', on: () => { take = null; prep(); } }, 'להקליט שוב, בחינם'));
    if (good && E.pitched(role)) mem.set('tune', v.before.tune); const c = $('#mouth'); draw = () => mouths(c, singing(mode === 'before' ? [t] : A, mySync)); bs.after.focus({ preventScroll: true });
  }
  /* ---- השרשרת ---- */
  const who = L => h('ul', { className: 'who' }, L.map(l => h('li', {}, `${l.name}, ${l.title}: ${ROLE[l.role]}`)));
  const down = d => { const r = SR / 12000, o = new Float32Array(Math.floor(d.length / r)); for (let i = 0; i < o.length; i++) { const p = i * r, j = Math.floor(p), f = p - j; o[i] = .25 * (d[j - 1] || 0) + .5 * ((d[j] || 0) * (1 - f) + (d[j + 1] || 0) * f) + .25 * (d[j + 1] || 0); } return o; }, upTo = d => { const o = new Float32Array(Math.floor(d.length * SR / 12000)); for (let i = 0; i < o.length; i++) { const p = i * 12000 / SR, j = Math.floor(p), f = p - j; o[i] = (d[j] || 0) * (1 - f) + (d[j + 1] || 0) * f; } return o; };
  const enc = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  const fxOf = L => L.reduce((a, l) => ({ ...a, ...Object.fromEntries(Object.entries(l.extra || {}).filter(x => x[1])) }), {});
  async function link() { for (const l of chain) if (!l.id) l.id = await Voice.save(E.level(down(l.d), .2)); const q = chain.map(l => ({ i: l.id, n: l.name, t: l.title, r: l.role, s: l.kind, u: l.syl.map(v => Math.round(v * 100)), x: FIX.map(([k]) => l.extra?.[k] ? 1 : 0).join('') })); return location.href.split('#')[0] + '#z=' + enc({ v: 1, k: chainKey, L: q }); }
  function share() {
    const n = chain.length, p = h('button', {}, 'לשמוע את השרשרת'), b = h('button', { className: 'go' }, 'לשלוח לחבר'); screen(h('h1', {}, n > 1 ? 'השרשרת גדלה' : 'החידה מוכנה'), canvas('mouth', 'big'), who(chain), p, b, h('p', { className: 's' }, 'רק בשליחה ההקלטה נשמרת, לשלושים יום, כדי שהחבר יוכל לשמוע. שם השיר לא מופיע בקישור.'), h('button', { on: pass }, 'להעביר את הטלפון לחבר שלידי'));
    p.onclick = async () => { if (playing) return hush(); ctx(); const q = await mixed(chain, fxOf(chain)); p.textContent = 'לעצור'; play(q, () => { p.textContent = 'לשמוע את השרשרת'; }); }; const c = $('#mouth'); draw = () => mouths(c, singing(chain, mySync)); let url = null;
    b.onclick = async () => { $('.err')?.remove(); b.disabled = true; try { if (!url) { b.textContent = 'שומרים...'; url = await link(); } const text = 'קיבלת חידה מזומזמת! איזה שיר זה?'; if (navigator.share) { try { await navigator.share({ text, url }); b.textContent = 'לשלוח שוב'; } catch (e) { b.textContent = 'לשלוח עכשיו'; } } else { await navigator.clipboard.writeText(text + '\n' + url); b.textContent = 'הקישור הועתק'; } } catch (e) { b.textContent = 'לשלוח לחבר'; oops('השליחה לא הצליחה. ההקלטה עדיין כאן, אפשר ללחוץ שוב.'); } b.disabled = false; };
  }
  function pass() { solved = false; card = null; mem.set('card', null); mem.set('name', ''); purse(); received(); }
  /* ---- מי שקיבל ---- */
  const free = () => { const used = chain.map(l => l.role), order = (card?.roles || ['harmony', 'bass', 'beatbox', 'spice']).filter(r => !used.includes(r)); return order[0] || 'harmony'; };
  function received() {
    const n = chain.length, last = chain[n - 1], p = h('button', { className: 'go' }, 'להשמיע'), box = h('div', { style: 'display:grid;gap:14px' }); screen(h('h1', {}, solved ? 'זה ' + S.title : 'קיבלת חידה מזומזמת מ' + last.name), canvas('mouth', 'big'), who(chain), p, sync(), box);
    p.onclick = async () => { if (playing) return hush(); ctx(); p.disabled = true; const q = await mixed(chain, fxOf(chain)); p.disabled = false; p.textContent = 'לעצור'; play(q, () => { p.textContent = 'להשמיע שוב'; }); }; const c = $('#mouth'); draw = () => mouths(c, singing(chain, mySync));
    if (!solved) { const a = h('input', { type: 'text', placeholder: 'איזה שיר זה?', ariaLabel: 'איזה שיר זה?', autocomplete: 'off' }), m = h('p', { role: 'status' }), won = () => { solved = true; coins += 10; mem.set('coins', coins); purse(); received(); }, go = () => { if (!a.value.trim()) return; if (Answer.check(a.value, S)) won(); else m.textContent = 'עוד לא. להקשיב שוב ולנסות.'; }; a.onkeydown = e => { if (e.key === 'Enter') go(); }; box.append(a, h('button', { on: go }, 'לנחש'), m, h('button', { className: 'no', on: () => { solved = true; received(); } }, 'לגלות לי')); return; }
    const go = r => { role = r; kind = null; if (!card) return home(); heard = 0; r === 'free' || r === 'melody' ? prep() : prep(); };
    if (!card) { box.append(h('p', { className: 'tip' }, 'רוצה לדעת איזה קול יש לך, ואיך הכי מתאים לך להצטרף? זה לוקח עשרים שניות.'), h('button', { className: 'go', on: home }, 'בואו נבדוק')); }
    else if (n < 5) { const r = free(); box.append(h('p', { className: 'tip' }, h('b', {}, card.title + '? כדאי לך ' + ROLE[r] + '. '), HOW[r]), h('button', { className: 'go', on: () => go(r) }, 'לעבות עם ' + ROLE[r]), h('button', { on: () => go('free') }, 'לשיר חופשי על הזמזום')); } else box.append(h('p', { className: 'tip' }, 'השרשרת מלאה: חמישה קולות.'));
    box.append(h('button', { on: share }, 'להעביר הלאה כמו שזה'), h('button', { className: 'no', on: () => { chain = []; chainKey = null; role = 'melody'; kind = null; solved = false; history.replaceState(null, '', location.pathname + location.search); card ? song() : home(); } }, 'להתחיל שרשרת חדשה'));
  }
  async function open() {
    const m = /^#z=([\w-]+)$/.exec(location.hash); if (!m) return false; let q; try { q = dec(m[1]); if (q.v !== 1 || !Array.isArray(q.L) || !q.L.length || q.L.length > 5 || !q.L.every(l => /^[0-9a-f]{32}$/.test(l.i) && ROLE[l.r] && Array.isArray(l.u) && l.u.length < 40 && l.u.every(Number.isFinite))) throw 0; } catch (e) { home(); oops('הקישור לא שלם. כדאי לבקש אותו שוב.'); return true; }
    screen(h('h1', {}, 'החידה בדרך...')); try { const D = await Promise.all(q.L.map(l => Voice.load(l.i))); chain = q.L.map((l, i) => ({ id: l.i, name: String(l.n || 'חבר').slice(0, 14), title: String(l.t || '').slice(0, 24), role: l.r, kind: KIND[l.s] ? l.s : 'la', syl: l.u.map(v => v / 100), extra: Object.fromEntries(FIX.map(([k], j) => [k, String(l.x || '')[j] === '1'])), d: E.level(upTo(D[i])) })); chainKey = clamp(Math.round(+q.k || 0), -6, 6); solved = false; received(); } catch (e) { screen(h('h1', {}, 'החידה לא נטענה'), h('p', {}, 'ייתכן שעברו שלושים יום, או שאין חיבור.'), h('button', { className: 'go', on: open }, 'לנסות שוב')); } return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
  purse(); Mix.load(); open().then(x => { if (!x) card ? showCard() : home(); });
  window.__zz = { shape, open, mouths, get state() { return { card, chain, chainKey, role, kind, take, coins, heard }; } };
})();
