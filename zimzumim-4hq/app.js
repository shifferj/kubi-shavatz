/* המסכים של זמזומים, שלב ראשון: שיר אחד, כרטיס קול אחד, שרשרת אחת. */
(() => {
  const S = SONG, E = Engine, $ = s => document.querySelector(s), main = $('#main'), SR = 16000;
  const KIND = { la: 'לה', mm: 'מממ', ta: 'טה' }, ROLE = { melody: 'מנגינה', harmony: 'הרמוניה', bass: 'בס', beatbox: 'ביטבוקס', spice: 'תיבול', free: 'שירה חופשית' };
  const HOW = { melody: 'לזמזם את השורה עצמה.', harmony: 'אותו קצב, קצת מעל המנגינה.', bass: 'צליל נמוך וארוך, אחד לכל נקודה.', beatbox: "בום וצ'ה, לפי הנקודות.", spice: 'שלוש קריאות קטנות בין השורות.', free: 'לשיר איך שבא, עם המילים.' };
  const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('zz-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('zz-' + k, JSON.stringify(v)); } catch (e) {} } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sleep = ms => new Promise(f => setTimeout(f, ms));
  /* ---- מצב ---- */
  let card = mem.get('card', null), coins = mem.get('coins', 100), heard = 0, chain = [], chainKey = null, role = 'melody', kind = null, demo = false, take = null, solved = false, phones = false, extra = {}, mySync = mem.get('sync', 0);
  /* המטבעות מופיעים רק במקום שבו משתמשים בהם */
  const purse = () => { const e = $('#coins'); if (e) e.textContent = coins; }, spend = n => { if (coins < n) return false; coins -= n; mem.set('coins', coins); purse(); return true; };
  /* ---- בניית מסך ---- */
  function h(tag, a = {}, ...kids) { const e = document.createElement(tag); for (const k in a) { if (k === 'on') e.onclick = a[k]; else if (k in e && k !== 'list') e[k] = a[k]; else e.setAttribute(k, a[k]); } e.append(...kids.flat().filter(x => x != null && x !== false)); return e; }
  let draw = null, bye = []; const leave = f => bye.push(f);
  function screen(...kids) { bye.forEach(f => f()); bye = []; hush(); draw = null; main.replaceChildren(...kids.flat().filter(Boolean)); scrollTo(0, 0); const t = main.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); t.style.outline = 'none'; } }
  const oops = t => { $('.err')?.remove(); main.append(h('p', { className: 'err', role: 'alert' }, t)); };
  /* ---- צליל ---- */
  /* בטלפון, פתיחת המיקרופון משנה את קצב הרמקול. לכן להקלטה ולהשמעה יש מנוע צליל נפרד, והישן נסגר */
  let recording = false; const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) {} }, fresh = rec => { hush(); recording = rec; const old = ac; ac = null; old?.close?.().catch(() => {}); session(rec ? 'play-and-record' : 'playback'); };
  let ac = null, playing = null; const ctx = () => { ac ||= new (window.AudioContext || webkitAudioContext)({ latencyHint: recording ? 'interactive' : 'playback' }); if (ac.state !== 'running') ac.resume(); return ac; };
  function hush() { if (!playing) return; const p = playing; playing = null; try { p.s.onended = null; p.s.stop(); } catch (e) {} p.done?.(true); }
  function play(buf, done, when = 0) { hush(); const c = ctx(), s = c.createBufferSource(); s.buffer = buf; s.connect(c.destination); const t0 = when || c.currentTime + .05; s.start(t0); const me = playing = { s, done, at: () => c.currentTime - t0 - (c.outputLatency || 0) }; s.onended = () => { if (playing === me) { playing = null; done?.(); } }; return me; }
  const wrap = d => { const b = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: SR }); b.copyToChannel(d, 0); return b; };
  async function file(u) { const r = await fetch(u); if (!r.ok) throw Error(u); return (await new OfflineAudioContext(1, 1, SR).decodeAudioData(await r.arrayBuffer())).getChannelData(0); }
  const files = {}; const get = u => files[u] ||= file(u).catch(e => { delete files[u]; throw e; });
  let exTrack = null; const exDone = {};
  /* הדוגמה: קול אחד ששר שורה שלמה. זזה לכל היותר שלושה חצאי טון */
  async function example(k) { const x = await get('sounds/example.wav'); exTrack ||= E.track(x); return exDone[k] ||= await Mix.render([{ d: E.level(E.warp(x, exTrack, S.len, u => u - S.head + .55, () => k)), role: 'melody' }], S, { band: false }); }
  /* ---- מיקרופון ---- */
  const WORK = `registerProcessor('grab',class extends AudioWorkletProcessor{process(i){const x=i[0][0];if(x)this.port.postMessage([currentFrame,new Float32Array(x)]);return true}})`;
  async function listen(demoFile) {
    /* קול לדוגמה לא פותח מיקרופון, אז אין צורך להחליף מנוע */
    if (!demoFile) fresh(true); let c = null, node, stop; if (demoFile) { c = ctx(); const d = await get(demoFile); node = c.createGain(); stop = () => node.disconnect(); node.start = at => { const s = c.createBufferSource(); s.buffer = wrap(d); s.connect(node); s.start(at); }; }
    else { if (!navigator.mediaDevices?.getUserMedia) throw Error('mic'); const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).catch(e => { fresh(false); throw e; }); c = ctx(); node = c.createMediaStreamSource(st); stop = () => { node.disconnect(); st.getTracks().forEach(t => t.stop()); }; }
    const an = c.createAnalyser(); an.fftSize = 4096; node.connect(an); const nil = c.createGain(); nil.gain.value = 0; nil.connect(c.destination); let parts = [], first = null, got = 0, w;
    if (c.audioWorklet) { const u = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' })); try { if (!c.grab) { await c.audioWorklet.addModule(u); c.grab = true; } } finally { URL.revokeObjectURL(u); } w = new AudioWorkletNode(c, 'grab'); w.port.onmessage = e => { if (first == null) first = e.data[0] / c.sampleRate; const hole = e.data[0] - Math.round(first * c.sampleRate) - got; if (hole > 0 && hole < c.sampleRate) { parts.push(new Float32Array(hole)); got += hole; } parts.push(e.data[1]); got += e.data[1].length; }; }
    else { w = c.createScriptProcessor(2048, 1, 1); w.onaudioprocess = e => { if (first == null) first = e.playbackTime - 2048 / c.sampleRate; parts.push(new Float32Array(e.inputBuffer.getChannelData(0))); }; }
    node.connect(w); w.connect(nil); let jaw = 0, loud = .02; const buf = new Float32Array(4096), x8 = new Float32Array(E.NEED), lips = Lips.live(); let last = c.currentTime;
    return { an, start: node.start,
      /* הגובה ותנועת הפה ברגע זה */
      now(sound = 'la') { an.getFloatTimeDomainData(buf); const q = c.sampleRate / 8000, n = E.NEED; for (let i = 0; i < n; i++) { const a = 4096 - (n - i) * q, j = Math.floor(a), m = Math.max(1, Math.floor(q)); let s = 0; for (let k = 0; k < m; k++) s += buf[j + k] || 0; x8[i] = s / m; } const t = c.currentTime, dt = clamp(t - last, .001, .1); last = t; const r = E.pitch(x8) || { m: null, e: 0 }, L = lips(buf, c.sampleRate, dt), open = sound === 'la' || sound === 'ta'; loud = Math.max(.02, loud * (1 - .06 * dt), r.e);
        /* יודעים איזה צליל ביקשנו, אז הפה נפתח איתו ברגע שיש קול, ונסגר ביניהם */
        jaw += ((r.m != null && open ? .35 + .5 * Math.min(1, r.e / loud * 1.3) : 0) - jaw) * (1 - Math.exp(-dt * 22)); return { ...r, lips: open ? { ...L, jaw, part: .14 * jaw, press: .2 * (1 - jaw), spread: .2, round: sound === 'ta' ? .15 : .05, vib: 0 } : { ...L, jaw: Math.min(.05, L.jaw), part: 0 } }; },
      async cut(a, b) { const n = parts.reduce((s, p) => s + p.length, 0), all = new Float32Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } const i = Math.max(0, Math.round((a - first) * c.sampleRate)), j = Math.min(n, Math.round((b - first) * c.sampleRate)), d = all.slice(i, Math.max(i + 1, j)), oc = new OfflineAudioContext(1, Math.max(1, Math.ceil(d.length / c.sampleRate * SR)), SR), s = oc.createBufferSource(), B = oc.createBuffer(1, d.length, c.sampleRate); B.copyToChannel(d, 0); s.buffer = B; s.connect(oc.destination); s.start(); return new Float32Array((await oc.startRendering()).getChannelData(0)); },
      stop() { try { w.disconnect(); if (w.port) w.port.onmessage = null; stop(); } catch (e) {} parts = []; if (!demoFile && ac === c) fresh(false); } };
  }
  /* הקול נלמד מההקלטות עצמן: הגובה האמצעי של כל הקלטה טובה. זה מספיק כדי להתאים גובה, בלי בדיקה */
  let learned = mem.get('learned', []); const learn = raw => { const p = [...E.track(raw).p].filter(v => v != null); if (p.length < 150) return; learned = [...learned, +E.med(p).toFixed(1)].slice(-7); mem.set('learned', learned); };
  const myVoice = () => { if (card) return card; const home = learned.length ? E.med(learned) : 50; return { home, low: home - 7, high: home + 9 }; };
  const bestKind = () => card ? E.kindFor(card, S) : 'la';
  /* אין מיקרופון: אף פעם לא מבוי סתום. צעדים פשוטים, ניסיון נוסף, או המשך עם קול לדוגמה */
  function noMic(e, again, sample) {
    const shut = e.name === 'NotAllowedError'; screen(h('h1', {}, shut ? 'המיקרופון חסום' : 'לא מצאנו מיקרופון'), canvas('mouth'),
      h('ol', { className: 'steps' }, (shut ? ['ללחוץ על הסמל הקטן ליד כתובת האתר', 'לבחור הרשאות, ואז מיקרופון', 'לאשר, ולחזור לכאן'] : ['לבדוק שהמיקרופון מחובר', 'לסגור שיחה או אפליקציה שמשתמשת בו', 'לחזור לכאן']).map(t => h('li', {}, t))),
      h('button', { className: 'go', on: again }, 'לנסות שוב'), sample && h('button', { on: sample }, 'להמשיך עם קול לדוגמה'), shut && h('p', { className: 's' }, 'פתחת מתוך וואטסאפ או אפליקציה אחרת? לפעמים צריך לפתוח את הקישור בדפדפן.'));
    const c = $('#mouth'); draw = () => mouths(c, [REST]);
  }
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
  function mouths(c, M) { const [g, W, H] = fit(c), n = M.length, [a, ...b] = M; const one = (m, x, y, w) => { g.save(); g.translate(x, y); Mouth.draw(g, w, m); g.restore(); }; if (!a) return; const big = n > 1 ? Math.min(H * .84, W * .62) : Math.min(H * 1.19, W * 1.12); one(a, W / 2, H * (n > 1 ? .4 : .44), big); b.forEach((m, i) => one(m, W * (b.length === 1 ? .84 : (i + .5) / b.length), H * .84, Math.min(H * .32, W / 5))); }
  (function loop() { requestAnimationFrame(loop); try { draw?.(); } catch (e) { console.error(e); draw = null; } })();
  /* הפה של מה שמתנגן עכשיו */
  const singing = (L, sync = 0) => { const t = playing ? playing.at() - S.head - sync : -9; return L.map(l => playing ? shape(l.kind, l.syl, t, l.role) : REST); };
  function sync(change) { const o = h('output'), show = () => { o.textContent = mySync ? (mySync > 0 ? 'מאחר ' : 'מקדים ') + Math.abs(mySync).toFixed(1) + ' שניות' : 'היסט 0.0'; }, go = d => { mySync = +clamp(mySync + d, -.5, .5).toFixed(1); mem.set('sync', mySync); show(); change?.(); }; show(); return h('div', { className: 'sync', role: 'group', ariaLabel: 'כיוון השפתיים' }, h('button', { on: () => go(-.1) }, 'שפתיים מוקדם'), o, h('button', { on: () => go(.1) }, 'שפתיים מאוחר')); }
  /* ---- הפה מדבר ---- */
  /* במקום מסכי הסבר: הפה אומר את זה, והמשפט כתוב מתחתיו למי שאין לו צליל. כל משפט נאמר פעם אחת בביקור */
  const TALK = { hello: 'היי! אני הפה. בואו נגלה איזה קול יש לכם.', how: 'שרים משפט קצר, שלוש פעמים. הטלפון במרחק כף יד מהפה.', ball: 'רואים את הכדור? בכל פעם שהוא נוחת על נקודה, שרים לה.', high: 'נקודה למטה, צליל נמוך. נקודה למעלה, צליל גבוה. לא חזק יותר, רק גבוה יותר.', echo: 'אני שר חצי שורה, ואתם חוזרים אחריי.', you: 'עכשיו אתם!', next: 'יופי! ועכשיו ההמשך.', all: 'מצוין. עכשיו הכול ביחד, ומקליטים. אני פותח את הפה איתכם.', done: 'וזה אתם! תקשיבו.', again: 'לא שמעתי טוב. עוד פעם אחת, קצת יותר קרוב?' }, said = new Set(), words = {};
  const word = id => words[id] ||= fetch('sounds/talk/' + id + '.mp3').then(r => { if (!r.ok) throw Error(id); return r.arrayBuffer(); }).then(b => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b)).catch(e => { delete words[id]; throw e; });
  /* טבלת ההברות של כל משפט: עיצור פותח ותנועה. השפתיים לפי ההברות, והזמנים לפי הרגעים שבהם באמת מדברים */
  const SYL = { hello: 'ha y a ni ha pe bo u ne ga le e ze kol ye shla khem', how: 'sha rim mi shpat ka tsar sha losh pe a mim ha te le fon be mer khak kaf yad me ha pe', ball: 'ro im et ha ka dur be khol pa am she hu no khet al ne ku da sha rim la', high: 'ne ku da le ma ta tsli il na mukh ne ku da le ma la tsli il ga vo ha lo kha zak yo ter rak ga vo ha yo ter', echo: 'a ni shar kha tsi shu ra ve a tem kho zrim a kha ray', you: 'akh shav a tem', next: 'yo fi ve akh shav ha hem shekh', all: 'me tsu yan akh shav ha kol be ya khad u ma kli tim a ni po te akh et ha pe it khem', done: 've ze a tem ta kshi vu', again: 'lo sha ma ti tov od pa am a khat ktsat yo ter ka rov' };
  const VOW = { a: { jaw: .78, part: .3, spread: .2 }, e: { jaw: .5, part: .4, spread: .5 }, i: { jaw: .26, part: .5, spread: .75 }, o: { jaw: .5, part: .2, round: .75 }, u: { jaw: .24, part: .15, round: 1 } };
  function speech(id, b) {
    const d = b.getChannelData(0), F = 100, W = b.sampleRate / F, n = Math.floor(d.length / W), e = []; for (let i = 0; i < n; i++) { let q = 0; for (let k = 0; k < W; k += 4) q += d[Math.round(i * W) + k] ** 2; e.push(Math.sqrt(q)); } const top = [...e].sort((x, y) => x - y)[Math.floor(n * .9)], live = e.map(v => v > .12 * top), all = live.filter(Boolean).length, L = SYL[id].split(' '), T = []; let k = 0, c = 0;
    for (let i = 0; i < n && k < L.length; i++) { if (live[i]) c++; if (c >= (k + .5) * all / L.length) { let m = i; for (let j = i - 6; j <= i + 6; j++) if ((e[j] || 0) > e[m]) m = j; T.push(Math.max(m / F, (T[T.length - 1] ?? -1) + .08)); k++; } }
    const on = (t, a = Math.round(t * F)) => live[a] || live[a - 5] || live[a + 5];
    return t => { if (!on(t)) return REST; let i = 0; while (i + 1 < T.length && T[i + 1] <= t) i++; const at = j => VOW[(L[j]?.match(/[aeiou]/) || ['e'])[0]], shut = j => /^(m|b|p)/.test(L[j] || '') || /(m|v)$/.test(L[j - 1] || ''), a = T[i], z = T[i + 1] ?? a + .25, f = ease((t - a) / (z - a)), dip = 1 - (shut(i + 1) ? .95 : .55) * Math.exp(-(((t - (a + z) / 2) / .045) ** 2)), o = {}; if (t < a) return Object.fromEntries(Object.entries({ ...REST, ...at(i) }).map(([q, v]) => [q, q === 'jaw' || q === 'part' ? v * ease((t - a + .12) / .12) : v]));
      for (const q of ['jaw', 'part', 'round', 'spread']) o[q] = (at(i)[q] || 0) * (1 - f) + (at(Math.min(i + 1, T.length - 1))[q] || 0) * f; o.jaw *= dip; o.part *= dip; o.press = shut(i + 1) ? .6 * (1 - dip) : 0; o.tip = 0; return o; };
  }
  /* אומר משפט והשפתיים איתו. נגמר גם אם עצרו באמצע או שהקובץ לא נטען, כדי שהמסך לעולם לא ייתקע */
  async function talk(id, cap, { once = false } = {}) {
    if (cap) cap.textContent = TALK[id]; if (once && said.has(id)) return; ctx(); let b; try { b = await word(id); } catch (e) { await sleep(1500); return; } const c = $('#mouth'); if (!c || (cap && !cap.isConnected)) return; said.add(id);
    const L = speech(id, b), keep = draw; await new Promise(ok => { const me = play(b, ok); let m = { ...REST }, was = ac.currentTime; /* לפה יש משקל: הוא נסגר ונפתח מהר, אבל לא קופץ */ draw = () => { keep?.(); const now = ac.currentTime, f = 1 - Math.exp(-Math.min(.1, now - was) / .035), to = playing === me ? L(me.at() + .06) : REST; was = now; for (const q in REST) m[q] += ((to[q] || 0) - m[q]) * f; mouths(c, [m]); }; }); if (c.isConnected) draw = keep; }
  /* חתיכה מתוך השמעה, עם קצוות רכים */
  function piece(b, a, z) { const r = b.sampleRate, i = Math.max(0, Math.round(a * r)), n = Math.min(b.length, Math.round(z * r)) - i, o = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: r }), f = Math.round(.06 * r); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c).slice(i, i + n); for (let k = 0; k < f; k++) { d[k] *= k / f; d[n - 1 - k] *= k / f; } o.copyToChannel(d, c); } return o; }
  /* שלוש, שתיים, אחת, בתוך הפה ובקצב השיר. מחזיר שקר כשכבר שרים */
  function count(c, t, first) {
    const q = (first - t) / S.beat, n = Math.ceil(q); if (n < 1) return false; if (n > 3) { mouths(c, [REST]); return true; }
    const f = n - q, pop = 1 + .25 * Math.exp(-f * 9); mouths(c, [{ ...REST, jaw: 1, part: .3, press: 0 }]); const g = c.getContext('2d'), W = c.clientWidth, H = c.clientHeight, z = Math.min(H * .36, W * .34) * pop;
    g.font = '800 ' + z + 'px ' + getComputedStyle(document.body).fontFamily; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = z * .14; g.strokeStyle = '#1c1c1e'; g.fillStyle = '#fff'; g.strokeText(n, W / 2, H * .5); g.fillText(n, W / 2, H * .5); return true;
  }
  /* ---- שרים יחד: הפה שר חצי שורה, והלקוח חוזר אחריו. בלי מיקרופון, בלי ציון ובלי לחץ ---- */
  async function lesson() {
    ctx(); let on = true; const K = myKey(), line = E.lineFor(role, S), syl = line.filter(n => !n.tie).map(n => n.t), cap = h('h1', { className: 'say talk', role: 'status' }, 'רגע...'), who = h('p', { style: 'text-align:center' }, ' '); let sing, band, F = null; const box = h('div');
    let step = null; const no = h('button', { className: 'no', on: () => { if (step) { step.off = true; return hush(); } on = false; hush(); record(); } }, 'לדלג ולהקליט'); screen(canvas('mouth', 'big'), cap, who, canvas('line'), h('div', { className: 'yt low' }, box), no); leave(() => { on = false; F?.end(); }); const wait = film(box).then(f => { F = f; if (!on) f.end(); }, () => { box.parentNode?.remove(); }); const cm = $('#mouth'), cl = $('#line'); paint(cl, line, -2, [], true, null);
    try { [sing, band] = await Promise.all([example(K.k), Mix.render([], S, { key: K.k })]); } catch (e) { if (on) oops('השיר לא נטען. אפשר לדלג ולהקליט.'); return; } if (!on) return;
    /* הפה מוביל בשני התורות: פעם עם קול, ופעם רק בתנועה */
    const turn = (buf, [a, z], mine) => new Promise(ok => { const from = Math.max(0, a + S.head), first = syl.find(x => x >= a), me = play(piece(buf, from, z + S.head), ok, mine ? ac.currentTime + 3 * S.beat + .3 - (first - a) : 0); who.textContent = mine ? 'לשיר בקול, ' + KIND[kind] + ' על כל נקודה' : 'מקשיבים לפה'; draw = () => { const t = playing === me ? me.at() + from - S.head : z; paint(cl, line, t, [], true, null, S.parts.findIndex(p => p[0] === a)); if (!mine || !count(cm, t, first)) mouths(cm, [shape(mine ? kind : 'la', syl, t - mySync, role)]); }; });
    /* לפני השיר: דבר אחד בכל פעם. קודם אומרים, ומיד מדגימים. ההדגמה חתוכה מאותו קול ששר אחר כך */
    const show = async (id, L) => {
      if (said.has(id)) return; const me = step = {}, Q = L.map(([from], i) => ({ t: i, d: .6, m: line.find(n => n.t === from)?.m ?? 60 })), r = sing.sampleRate, out = new AudioBuffer({ length: Math.round((L.length + .9) * r), numberOfChannels: 1, sampleRate: r });
      L.forEach(([from, d], i) => out.copyToChannel(piece(sing, from + S.head - .03, from + S.head + d).getChannelData(0), 0, Math.round((i + .77) * r))); no.textContent = 'הבנתי, הלאה'; who.textContent = ' ';
      draw = () => { paint(cl, Q, performance.now() / 1000 % S.beat - 2 * S.beat, [], true, null); mouths(cm, [REST]); }; await talk(id, cap); if (!on || me.off) return;
      who.textContent = 'ככה:'; await new Promise(ok => { const p = play(out, ok); draw = () => { const t = playing === p ? p.at() - .8 : 9; paint(cl, Q, t, [], true, null); mouths(cm, [shape('la', Q.map(n => n.t), t - mySync, role)]); }; });
    };
    await show('ball', [[3.25, .6], [3.25, .6], [3.25, .6]]); if (!on) return; await show('high', [[9.69, .6], [1.45, .54], [9.69, .6], [1.45, .54]]); if (!on) return; step = null; no.textContent = 'לדלג ולהקליט'; who.textContent = 'מקשיבים לפה'; paint(cl, line, -2, [], true, null); draw = () => { paint(cl, line, -2, [], true, null); mouths(cm, [REST]); };
    /* התור של הלקוח הוא יחד עם השיר עצמו, בגובה המקורי. אם אין יוטיוב, הליווי שלנו מחליף אותו */
    const along = async i => {
      const [a, z] = S.parts[i], first = syl.find(x => x >= a), lead = first - 3 * S.beat - .8; if (!F) return turn(band, S.parts[i], true); cap.textContent = 'השיר מתחיל...'; draw = () => { paint(cl, line, a - .8, [], true, null, i); mouths(cm, [REST]); };
      const good = await F.run(lead, () => { cap.textContent = 'ללחוץ על הסרטון, והשיר יתחיל'; }); if (!on) return; if (!good) { F = null; return turn(band, S.parts[i], true); }
      cap.textContent = 'עם השיר, ' + KIND[kind] + ' על כל נקודה'; let t = lead, still = 0; const word = cap.textContent; draw = () => { t = F.now() ?? t; paint(cl, line, t, [], true, null, i); if (!count(cm, t, first)) mouths(cm, [shape(kind, syl, t - mySync, role)]); };
      /* נעצר באמצע: אומרים איך ממשיכים, ולא משאירים מסך קפוא */
      while (on && (F.now() ?? -9) < z) { still = F.now() == null ? still + 1 : 0; const w = still > 24 ? 'ללחוץ על הסרטון, והשיר ימשיך' : word; if (cap.textContent !== w) cap.textContent = w; await sleep(50); } F.stop();
    };
    await Promise.race([wait, sleep(5000)]); if (!on) return; if (F) { sing = await example(0); if (!on) return; main.classList.add('tight'); leave(() => main.classList.remove('tight')); } else box.parentNode?.remove();
    await talk('echo', cap, { once: true }); if (!on) return;
    for (let i = 0; i < 2; i++) { if (i) { await talk('next', cap); if (!on) return; } cap.textContent = 'אני שר'; await turn(sing, S.parts[i], false); if (!on) return; await talk('you', cap); if (!on) return; await along(i); if (!on) return; }
    who.textContent = ''; draw = () => mouths(cm, [REST]); await talk('all', cap, { once: true }); if (on) record();
  }
  /* ---- בדיקת הקול ---- */
  /* משפט קבוע אחד, שלוש פעמים. אף פעם לא קובעים לפי מדידה אחת */
  const SAY = { la: ['לה לה לה', 'בגובה שהכי נעים לך'], ta: ['טה טה טה', 'קליל, באותו גובה'], low: ['מממ ויורדים', 'לאט למטה, רק עד איפה שנעים'], high: ['מממ ועולים', 'לאט למעלה, רק עד איפה שנעים'] }, TIMES = ['פעם ראשונה', 'פעם שנייה', 'פעם שלישית'], GAP = 1;
  function home() {
    const cap = h('p', { className: 'say talk', role: 'status' }, 'החבר שלך ינחש איזה שיר זה'), ex = h('button', {}, 'לשמוע דוגמה');
    screen(h('h1', {}, 'מזמזמים שיר, ושולחים חידה לחבר'), canvas('mouth', 'big'), cap, h('button', { className: 'go', on: () => { role = 'melody'; song(); } }, 'יאללה, לזמזם'), ex, card && h('button', { className: 'no', on: () => showCard() }, 'הכרטיס שלי'));
    const c = $('#mouth'), idle = () => { const t = performance.now() / 1000 % 6; mouths(c, [shape(t < 3 ? 'la' : 'mm', [0, .6, 1.2, 1.8, 3.2], t, 'melody')]); }; draw = idle; c.onclick = () => ex.click();
    ex.onclick = async () => { if (playing) return hush(); ctx(); ex.disabled = true; try { const [a, b, syl] = await sampleAB(); ex.disabled = false; if (!ex.isConnected) return; ex.textContent = 'לעצור'; draw = () => mouths(c, singing([{ kind: 'la', syl, role: 'melody' }], mySync)); ab(a, b, w => { if (!w) { ex.textContent = 'לשמוע שוב את הדוגמה'; draw = idle; } cap.textContent = { before: 'ככה זימזמו...', after: 'וככה זה יצא!' }[w] || 'החבר שלך ינחש איזה שיר זה'; }); } catch (e) { ex.disabled = false; oops('הדוגמה לא נטענה. אפשר ללחוץ שוב.'); } };
  }
  /* הדוגמה בפתיחה עוברת בדיוק אותו שיפוץ כמו הלקוח */
  let abDone = null; async function sampleAB() {
    if (abDone) return abDone; const raw = await get(SAMPLE.melody), x = E.auto(Voice.clean(raw), .6, 'melody', S, {}), d = new Float32Array(Math.round(S.len * SR)), from = Math.round((.6 + x.lag - S.head) * SR); for (let i = 0; i < d.length; i++) d[i] = raw[i + from] || 0;
    const n = S.head + S.parts[0][1], a = await Mix.render([{ d: E.level(d), role: 'melody' }], S, { plain: true }), b = await Mix.render([{ d: x.d, role: 'melody' }], S, { key: x.k }); return abDone = [piece(a, 0, n), piece(b, 0, n), x.syl]; }
  /* לפני ואז אחרי, ברצף. אומר כל פעם מה שומעים, ובסוף null */
  const ab = (a, b, tell) => { tell('before'); play(a, stop => { if (stop) return tell(null); tell('after'); play(b, cut => tell(null, !cut)); }); };
  /* ההסבר נאמר לפני שהמיקרופון נפתח, כדי שלא יוקלט */
  async function explain(isDemo) { if (said.has('how')) return test(isDemo); let on = true; const cap = h('h1', { className: 'say talk', role: 'status' }, TALK.how); screen(canvas('mouth', 'big'), cap, h('button', { className: 'no', on: () => { on = false; hush(); test(isDemo); } }, 'הבנתי, להתחיל')); leave(() => { on = false; }); const c = $('#mouth'); draw = () => mouths(c, [REST]); await talk('how', cap); if (on) test(isDemo); }
  const back = t => { take ? result() : card ? showCard() : home(); oops(t); };
  async function test(isDemo) {
    demo = isDemo; let mic; ctx(); try { mic = await listen(demo ? 'sounds/demo-test.wav' : null); } catch (e) { return noMic(e, () => test(false), () => test(true)); }
    const nth = h('p', { className: 's', style: 'text-align:center' }), say = h('h1', { className: 'say', role: 'status' }, 'מוכנים?'), sub = h('p', { style: 'text-align:center' }, 'הטלפון במרחק כף יד מהפה'), i = h('i'); screen(canvas('mouth', 'big'), nth, say, sub, h('div', { className: 'bar' }, i)); let on = true; leave(() => { on = false; mic.stop(); });
    const c = ctx(), cv = $('#mouth'), marks = []; let a = 0; for (const [k, d] of E.PHRASE) { marks.push([k, a]); a += d; }
    /* משפט אחד שמתחיל ב־at. מחזיר את המדידה, או null אם לא נשמע טוב */
    const once = async (at, label, full) => {
      let was = null; draw = () => { const t = c.currentTime - at, m = t >= 0 && t < E.LONG ? marks.findLast(q => t >= q[1])[0] : null, n = mic.now(m === 'ta' ? 'ta' : m === 'la' ? 'la' : 'mm'); mouths(cv, [n.lips]); i.style.width = clamp(full(t), 0, 1) * 100 + '%'; if (m && m !== was) { was = m; nth.textContent = label; [say.textContent, sub.textContent] = SAY[m]; } };
      while (on && c.currentTime < at + E.LONG + .1) await sleep(40); if (!on) return null; return E.sample(await mic.cut(at, at + E.LONG)); };
    const t0 = c.currentTime + 3, L = []; mic.start?.(t0);
    for (let k = 0; k < 3; k++) { if (k) { say.textContent = 'לנשום'; sub.textContent = 'ועוד פעם, אותו דבר'; } L.push(await once(t0 + k * (E.LONG + GAP), TIMES[k] + ' מתוך שלוש', t => (k * (E.LONG + GAP) + t) / (3 * E.LONG + 2 * GAP))); if (!on) return; }
    let v = E.voice(L);
    /* המדידות רחוקות או חלשות: עוד פעם אחת, ולא תוצאה שקרית */
    if (!v && !demo && L.filter(Boolean).length > 1) { draw = null; nth.textContent = ''; sub.textContent = 'באותו גובה נעים'; say.textContent = 'עוד פעם אחת?'; draw = () => mouths(cv, [REST]); await talk('again'); await sleep(700); if (!on) return; L.push(await once(c.currentTime + .3, 'פעם אחרונה', t => t / E.LONG)); if (!on) return; v = E.voice(L); }
    draw = null; nth.textContent = ''; if (!v) return back('עוד לא שמענו מספיק ברור, אז לא נמציא. כדאי לנסות שוב במקום שקט, עם הטלפון במרחק כף יד מהפה.');
    if (!demo && !wasDemo && E.stranger(card, v)) return whose(v); keep(v, demo || wasDemo);
  }
  let wasDemo = mem.get('demo', false);
  const keep = (v, clear) => { card = E.settle(clear ? null : card, v); wasDemo = demo; mem.set('card', card); mem.set('demo', demo); if (take) take.title = card.title; showCard(true); };
  const whose = v => screen(h('h1', {}, 'מי שר עכשיו?'), h('p', {}, 'הקול הזה נשמע אחרת מהכרטיס ששמור כאן.'), h('button', { className: 'go', on: () => keep(v, false) }, 'זה אני, כמו קודם'), h('button', { on: () => { mem.set('name', ''); keep(v, true); } }, 'מישהו אחר, כרטיס חדש'));
  const zone = m => m < 45 ? 'נמוך' : m < 54 ? 'אמצע' : m < 64 ? 'גבוה' : 'גבוה מאוד', reach = c => zone(c.low) === zone(c.high) ? 'באזור ה' + zone(c.low) : 'מ' + zone(c.low) + ' עד ' + zone(c.high), SURE = { high: 'בטוחים', mid: 'די בטוחים', between: 'בין שני סוגים' };
  const face = (c, name) => h('section', { className: 'card' }, h('small', {}, name || 'כרטיס הקול שלי'), h('h2', {}, c.title), h('dl', {}, [['הטווח הנוח שלך', reach(c)], ['הכי מתאים לך לשיר', ROLE[c.role]], ['ואיך', { la: 'לה לה לה', mm: 'מממ, בפה סגור', ta: 'טה טה טה' }[c.best]], c.sure && ['כמה אנחנו בטוחים', SURE[c.sure]]].filter(Boolean).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))));
  function showCard(fresh) {
    const name = h('input', { type: 'text', maxLength: 14, placeholder: 'השם שלי', value: mem.get('name', ''), ariaLabel: 'השם שלי', oninput: () => mem.set('name', name.value.trim()) }), mood = fresh && card.mood ? 'היום הקול שלך קצת יותר ' + (card.mood === 'low' ? 'נמוך' : 'גבוה') + ' מהרגיל. זה טבעי, והכרטיס נשאר שלך.' : null;
    screen(h('h1', {}, fresh ? 'זה הקול שלך' : 'הכרטיס שלי'), face(card, mem.get('name', '')), mood && h('p', { className: 'tip' }, mood), name, h('button', { className: 'go', on: next }, take ? 'לחזור לחידה שלי' : chain.length ? 'להמשיך לשרשרת' : 'לזמזם חידה'), h('p', { className: 's' }, 'הכותרת על הכרטיס נראית לכל מי שמקבל את הזמזום. היא הערכה, והיא מתעדכנת לאט, רק אחרי כמה בדיקות טובות.'), h('button', { className: 'no', on: () => explain(false) }, 'לבדוק שוב את הקול שלי'));
  }
  const next = () => take ? result() : chain.length ? received() : song();
  /* ---- השיר ---- */
  let yt = null; const ytApi = () => yt ||= new Promise((ok, no) => { if (window.YT?.Player) return ok(); window.onYouTubeIframeAPIReady = ok; const s = h('script', { src: 'https://www.youtube.com/iframe_api' }); s.onerror = () => { yt = null; no(Error('yt')); }; document.head.append(s); setTimeout(() => { if (!window.YT?.Player) { yt = null; no(Error('yt')); } }, 12000); });
  /* השיר מהנגן הרשמי, בתור ליווי. הנגן מדווח זמן רק כמה פעמים בשנייה, אז בין דיווח לדיווח סופרים לבד. הזמנים ביחס להברה הראשונה */
  const film = box => ytApi().then(() => new Promise((ok, no) => {
    let st = -1, off = null, last = null, aim = 0; const wall = () => performance.now() / 1000, late = setTimeout(() => no(Error('yt')), 12000);
    const p = new YT.Player(box, { host: 'https://www.youtube.com', videoId: S.yt, width: '100%', height: '100%', playerVars: { start: Math.floor(S.from - 2), cc_load_policy: 1, controls: 0, playsinline: 1, rel: 0, disablekb: 1 }, events: { onReady: () => { clearTimeout(late); ok(F); }, onError: () => { F.dead = true; no(Error('yt')); }, onStateChange: e => { st = e.data; if (st !== 1) off = null; } } });
    const F = { dead: false, now() { if (st !== 1) return null; const v = p.getCurrentTime(), w = wall(); if (v !== last && v > aim + .05 && v < aim + 30) { last = v; const o = v - w; off = off == null || Math.abs(o - off) > .35 ? o : Math.max(o, off - .002); } return off == null ? null : off + w - S.at; },
      /* אמת כשהשיר באמת מתנגן. אם הטלפון דורש לחיצה על הסרטון עצמו, מבקשים אותה */
      async run(t, ask) { aim = S.at + t; off = null; last = null; p.seekTo(aim, true); p.playVideo(); const t0 = wall(); let asked = false; while (F.now() == null) { if (F.dead || F.gone || wall() - t0 > 15) { F.stop(); return false; } if (!asked && wall() - t0 > 3) { asked = true; ask?.(); } await sleep(40); } return true; },
      stop() { try { p.pauseVideo(); } catch (e) {} }, end() { F.gone = true; try { p.destroy(); } catch (e) {} } };
  }));
  function song() {
    role = 'melody'; const box = h('div'), b = h('button', { className: 'go', disabled: true }, 'טוען את הקטע...'), left = h('p', { className: 's', role: 'status' }), T = S.notes.filter(n => !n.tie).map(n => n.t); let P = null, live = true, run = false, ours = null;
    const hum = h('button', { className: 'go', on: () => { demo = false; record(); } }, 'עכשיו אני! לזמזם'), ck = h('input', { type: 'checkbox', checked: phones, onchange: () => { phones = ck.checked; } }), ear = h('label', { className: 'ck' }, ck, 'יש לי אוזניות, שהשיר ימשיך ברקע');
    screen(h('h1', {}, 'מקשיבים, ומיד מזמזמים'), h('div', { className: 'yt' }, box), canvas('mouth', 'small'), hum, ear, b, left); leave(() => { live = false; try { P?.destroy(); } catch (e) {} });
    const upd = () => { const n = 5 - heard, ready = heard > 0 && !run; hum.hidden = !ready; ear.hidden = !ready || !P; left.textContent = ready && n < 3 ? n ? 'נשארו ' + n + ' שמיעות' : 'זהו, חמש שמיעות. עכשיו מהזיכרון.' : ''; b.className = ready ? '' : 'go'; b.disabled = (!P && !ours) || !n || run; b.textContent = !P && !ours ? 'טוען את הקטע...' : run ? 'מקשיבים...' : heard ? 'לשמוע שוב' : 'לשמוע את הקטע'; }; const c = $('#mouth'); upd();
    draw = () => { const t = run && P ? P.getCurrentTime() : 0; mouths(c, [!run ? REST : P ? shape('la', T, t - S.at - mySync, 'melody') : singing([{ kind: 'la', syl: T, role: 'melody' }], mySync)[0]]); if (run && P && t >= S.to) { run = false; P.pauseVideo(); upd(); } };
    /* אין יוטיוב: אותו קטע בקול שלנו, באותו כפתור */
    const own = async () => { if (!live || ours) return; try { const x = await example(0); if (!live) return; P = null; run = false; ours = x; box.parentNode?.remove(); $('.yt')?.remove(); upd(); } catch (e) { if (live) oops('הקטע לא נטען. כדאי לבדוק את החיבור ולרענן.'); } };
    /* מכינים את הצליל הראשון כבר עכשיו, כדי שהלחיצה על הזמזום תגיב מיד */ example(0).catch(() => {});
    ytApi().then(() => { if (!live) return; const p = new YT.Player(box, { host: 'https://www.youtube.com', videoId: S.yt, playerVars: { start: 69, controls: 0, playsinline: 1, rel: 0, disablekb: 1 }, events: { onReady: () => { if (!live) return; P = p; upd(); }, onError: own, onStateChange: e => { if (ours) return; if (e.data === 1 && !run) { if (heard >= 5) { p.pauseVideo(); return; } heard++; run = true; p.seekTo(S.from, true); upd(); } if (e.data === 2 || e.data === 0) { run = false; upd(); } } } }); }).catch(own);
    b.onclick = () => { if (heard >= 5) return; ctx(); if (ours) { heard++; run = true; upd(); return play(ours, () => { run = false; if (live) upd(); }); } if (!P) return; P.seekTo(S.from, true); P.playVideo(); };
  }
  /* ---- הכנה ---- */
  /* קולות לדוגמה למי שאין לו מיקרופון. יש רק למנגינה ולהרמוניה */
  const SAMPLE = { melody: 'sounds/demo-rough.wav', free: 'sounds/demo-rough.wav', harmony: 'sounds/demo-harmony.wav' };
  /* המנגינה נשארת בגובה של הקטע ששמעו עכשיו */
  const myKey = () => role === 'melody' && chainKey == null ? { all: 0, k: 0 } : E.keyFor(myVoice(), E.lineFor(role, S), chainKey);
  function prep() {
    if (!SAMPLE[role]) demo = false;
    const best = bestKind(); kind = role === 'bass' ? 'mm' : kind && KIND[kind] ? kind : best; const K = myKey(), L = E.lineFor(role, S), syl = L.filter(n => !n.tie).map(n => n.t), ex = h('button', {}, 'לשמוע דוגמה טובה'), only = role === 'beatbox' || role === 'spice' || role === 'free';
    const pick = h('div', { className: 'row', role: 'group', ariaLabel: 'סוג זמזום' }, Object.keys(KIND).map(k => h('button', { ariaPressed: String(k === kind), on: () => { kind = k; [...pick.children].forEach((b, i) => b.setAttribute('aria-pressed', Object.keys(KIND)[i] === k)); } }, KIND[k])));
    const ck = h('input', { type: 'checkbox', checked: phones, onchange: () => { phones = ck.checked; } });
    screen(h('h1', {}, role === 'melody' ? 'מומלץ לך: ' + KIND[kind] : 'התפקיד שלך: ' + ROLE[role]), canvas('mouth'), h('p', {}, role === 'melody' ? 'בחרנו צליל וגובה שמתאימים לשיר ולקול שלך.' : HOW[role]), only ? null : pick, role === 'melody' || role === 'free' ? ex : h('button', { on: async e => { const b = e.currentTarget; if (playing) return hush(); play(await mixed(chain), () => { b.textContent = 'לשמוע את השרשרת'; }); b.textContent = 'לעצור'; } }, 'לשמוע את השרשרת'),
      chain.length || role === 'melody' ? h('label', { className: 'ck' }, ck, chain.length ? 'יש לי אוזניות, להשמיע את השרשרת בזמן ההקלטה' : 'יש לי אוזניות, לשמוע את השיר גם בזמן ההקלטה') : null, role === 'melody' ? h('button', { className: 'go', on: lesson }, 'לשיר יחד עם הפה') : null, h('button', { className: role === 'melody' ? '' : 'go', on: () => record() }, role === 'melody' ? 'להקליט ישר' : 'להקליט'), h('p', { className: 's' }, role === 'melody' ? 'הפה מסביר, שר חצי שורה ואתם אחריו, ואז מקליטים. בערך דקה.' : 'שורה וחצי, אחת עשרה שניות. אפשר לחזור בלי הגבלה.'), SAMPLE[role] && h('button', { className: 'no', on: () => { demo = !demo; prep(); } }, demo ? 'עכשיו: קול לדוגמה. לעבור למיקרופון' : 'בלי מיקרופון: לנסות עם קול לדוגמה'));
    const c = $('#mouth'); draw = () => mouths(c, singing([{ kind: role === 'melody' ? 'la' : kind, syl, role }], mySync));
    ex.onclick = async () => { if (playing) return hush(); ctx(); ex.disabled = true; try { const b = await example(K.k); ex.disabled = false; if (!ex.isConnected) return; ex.textContent = 'לעצור'; play(b, () => { ex.textContent = 'לשמוע דוגמה טובה'; }); } catch (e) { ex.disabled = false; oops('הדוגמה לא נטענה. אפשר ללחוץ שוב.'); } };
  }
  /* ---- הקלטה ---- */
  const COL = { on: '#1f8a5b' };
  async function record() {
    let mic, cue, bg; ctx(); hush(); if (!KIND[kind]) kind = role === 'bass' ? 'mm' : bestKind(); const stepBack = role === 'melody' ? song : prep; const tuned = E.pitched(role) && role !== 'free', line = E.lineFor(role, S), K = role === 'free' ? E.keyFor(myVoice(), line, chainKey) : myKey(), flat = line.map(n => ({ ...n, m: 60 }));
    try { [cue, bg] = await Promise.all([tuned && role === 'melody' ? example(K.k) : null, phones && chain.length ? mixed(chain) : null]); mic = await listen(demo ? SAMPLE[role] : null); } catch (e) { return e.message === 'mic' || e.name?.startsWith('Not') ? noMic(e, () => { demo = false; record(); }, SAMPLE[role] && (() => { demo = true; record(); })) : oops('משהו לא נטען. אפשר ללחוץ שוב.'); }
    const say = h('h1', { className: 'say', role: 'status' }, 'להקשיב לצליל הראשון'); screen(canvas('mouth', 'big'), say, canvas('line', 'one'), tuned && h('p', { className: 's', style: 'text-align:center' }, KIND[kind] + ' בכל פעם שהכדור נוחת'), h('button', { className: 'no', on: stepBack }, 'לעצור ולחזור')); let on = true, F = null; leave(() => { on = false; mic.stop(); F?.end(); });
    /* עם אוזניות שומעים את השיר עצמו, והספירה נצמדת אליו. בלי אוזניות הוא היה נכנס למיקרופון */
    const c = ctx(), BEAT = S.beat; let at = null; if (phones && !chain.length && role === 'melody') { const box = h('div'), frame = h('div', { className: 'yt low' }, box); $('#line').after(frame); say.textContent = 'השיר מתחיל...'; draw = () => { paint($('#line'), flat, -2, [], true, null); mouths($('#mouth'), [REST]); }; try { F = await film(box); } catch (e) {} if (!on) return F?.end(); main.classList.add('tight'); leave(() => main.classList.remove('tight')); if (F && await F.run(-4 * BEAT - 1, () => { say.textContent = 'ללחוץ על הסרטון'; })) { await sleep(500); const v = F.now(); if (v != null) at = c.currentTime - v; } if (!on) return; if (at == null) { F?.end(); F = null; frame.remove(); main.classList.remove('tight'); } else cue = null; }
    const t0 = at ?? c.currentTime + (cue ? 1.5 : .4) + 4 * BEAT; if (cue) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = cue; s.connect(g); g.connect(c.destination); g.gain.setValueAtTime(1, c.currentTime + 1.05); g.gain.linearRampToValueAtTime(0, c.currentTime + 1.25); s.start(c.currentTime + .1, S.head, 1.25); leave(() => { try { s.stop(); } catch (e) {} }); }
    if (bg) play(bg, null, t0 - S.head); mic.start?.(t0 - .6 - (demo ? 0 : 0)); const cm = $('#mouth'), cl = $('#line'), trail = [], lead = line.filter(n => !n.tie).map(n => n.t), stop = S.len - S.head - .1; let adj = 0; let word = '', since = 0, show = null;
    const put = (t, cls = '') => { if (t === word) return; word = t; say.textContent = t; say.className = 'say ' + cls; };
    draw = () => {
      const t = c.currentTime - t0, n = mic.now(role === 'free' ? 'la' : tuned || role === 'spice' ? kind : 'ta'); /* הפה מוביל: נפתח בדיוק בכל הברה. הקול של הלקוח מופיע בנקודה על הקו */ if (!count(cm, t, 0)) mouths(cm, [role === 'melody' ? shape(kind, lead, t - mySync, role) : n.lips]); let st = null; const o = E.noteAt(line, t);
      if (tuned && n.m != null && t > -.3) { const aim = o || line.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), raw = E.fold(n.m - aim.m - K.all), d = E.fold(raw - adj); st = Math.abs(d) < .8 ? 'on' : d < 0 ? 'low' : 'high'; trail.push([t, aim.m + d, st, raw]);
        /* מי שבחר סולם אחר והחזיק בו: הקו עובר אליו, ולא להפך. בשרשרת הסולם כבר קבוע */
        const w = trail.slice(-90).map(q => q[3]); if (chainKey == null && w.length === 90) { const m = E.med(w), off = w.filter(v => Math.abs(v - m) < .9).length; if (off > 60 && Math.abs(m - adj) > .8) adj += (m - adj) * .08; } }
      paint(cl, flat, t, trail, tuned, st);
      if (t < -4 * BEAT) return; if (t < 0) return put(String(Math.max(1, Math.ceil(-t / BEAT))) === '4' ? 'לנשום' : String(Math.ceil(-t / BEAT))); if (t > stop - 1.2) return put('סיום');
      if (S.breath.some(([a, b]) => t > a && t < b) && role !== 'spice') return put('לנשום'); if (!tuned) { const a = line.findLast(q => t >= q.t - .1 && t < q.t + .6); return put(a?.hit || (role === 'free' ? 'לשיר' : 'עכשיו'), 'on'); }
      if (st !== show) { if (!since) since = t; if (t - since > .14) { show = st; since = 0; } } else since = 0; put(show === 'on' ? 'יופי, ככה' : 'לזמזם עם הפה', show === 'on' ? 'on' : '');
    };
    while (on && c.currentTime < t0 + stop + .15) await sleep(60); if (!on) return; draw = null; F?.stop(); put('רגע, משפצים...'); await sleep(40); const a = t0 - 1, raw = await mic.cut(a, t0 + stop); if (!on) return; finish(raw, 1);
  }
  /* נקודה אחת לכל הברה, מימין לשמאל. גבוהה = צליל גבוה, ארוכה = מחזיקים. הכדור קופץ מנקודה לנקודה, וכשהוא נוחת שרים.
     מי ששר קרוב צובע את הנקודה בירוק. מי שלא, הנקודה פשוט נשארת כהה */
  const sung = new WeakMap();
  function paint(cv, line, t, trail, tuned, st, part) {
    const [g, W, H] = fit(cv), p = part ?? (t < S.parts[1][0] - .15 ? 0 : 1), [a, z] = S.parts[p], all = []; for (const n of line) { const q = all[all.length - 1]; if (n.tie && q) q.end = n.t + n.d; else all.push({ t: n.t, end: n.t + n.d, m: n.m, hit: n.hit }); }
    let ok = sung.get(line); if (!ok || t < 0) sung.set(line, ok = new Set());
    const L = all.filter(n => n.t >= a - .1 && n.t < z - .05); if (!L.length) return; const ms = L.map(n => n.m), lo = Math.min(...ms), hi = Math.max(lo + 5, ...ms), long = n => n.end - n.t > .7 ? 1 : 0, GAP = .45, units = L.reduce((q, n) => q + 1 + long(n), 0) + GAP * (L.length - 1), R = Math.min(17, (W - 36) / units / 2), Y = m => H - 34 - (hi > lo ? (m - lo) / (hi - lo) : .5) * (H - 128); let x = W - (W - units * 2 * R) / 2;
    for (const n of L) { const w = 2 * R * (1 + long(n)); n.x0 = x - R; n.x1 = x - w + R; n.y = Y(n.m); x -= w + 2 * R * GAP; }
    const i = L.findLastIndex(n => n.t <= t), now = L[i], live = now && t < now.end; if (live && st === 'on') ok.add(now.t);
    g.lineCap = 'round';
    L.forEach((n, j) => { const on = live && j === i, r = on ? R * 1.3 : R, line = (x1, c) => { g.strokeStyle = c; g.lineWidth = 2 * r; g.beginPath(); g.moveTo(n.x0, n.y); g.lineTo(x1 - .01, n.y); g.stroke(); }, full = ok.has(n.t) ? COL.on : '#1c1c1e';
      if (j > i) return line(n.x1, '#ecd9a6'); if (!on || !long(n)) return line(n.x1, full); /* צליל ארוך מתמלא לאט, כדי שיהיה ברור כמה להחזיק */ line(n.x1, '#ecd9a6'); line(n.x0 + (n.x1 - n.x0) * clamp((t - n.t) / (n.end - n.t), 0, 1), full); });
    /* הכדור */
    const q = L[i + 1], top = n => n.y - R * 1.3 - 9; let bx, by; if (!now) { const d = (q.t - t) / S.beat; bx = q.x0; by = top(q) - 26 * Math.abs(Math.sin(Math.PI * d)); } else { const hold = long(now) ? clamp((t - now.t) / (now.end - now.t), 0, 1) : 0, x0 = now.x0 + (now.x1 - now.x0) * hold, from = q && q.t - now.end > .05 || long(now) ? Math.max(now.t, Math.min(now.end, q ? q.t - .3 : 1e9)) : now.t; if (!q || t < from) { bx = x0; by = top(now); } else { const f = clamp((t - from) / (q.t - from), 0, 1); bx = x0 + (q.x0 - x0) * f; by = top(now) + (top(q) - top(now)) * f - 30 * 4 * f * (1 - f) * Math.min(1, (q.t - from) / .4); } }
    g.fillStyle = '#e5413a'; g.beginPath(); g.arc(bx, Math.max(10, by), 9, 0, 7); g.fill();
  }
  /* ---- אחרי ההקלטה ---- */
  async function finish(raw, zero) {
    const clean = Voice.clean(raw); const bad = E.trouble(raw, role); if (bad) { role === 'melody' ? song() : prep(); return oops({ quiet: 'כמעט לא שמענו. עוד פעם, קצת יותר קרוב לטלפון?', loud: 'היה חזק מדי לטלפון. עוד פעם, קצת יותר רחוק?', noisy: 'יש רעש מסביב. עוד פעם, במקום שקט יותר?' }[bad]); }
    if (!demo) learn(clean);
    /* המערכת בוחרת בשקט בין ליטוש עדין לסידור ההברות על המנגינה. הלקוח לא רואה ולא יודע */
    let r = E.auto(clean, zero, role, S, { key: chainKey, free: role === 'free' }), same = false;
    /* התכוונו להרמוניה ויצאה המנגינה: לא נלחמים, זה הופך להכפלה שלה */
    if (role === 'harmony') { const m = E.polish(clean, zero, 'melody', S, { key: chainKey }); if (m.known && m.hit > r.hit) { r = E.auto(clean, zero, 'melody', S, { key: chainKey }); same = true; } }
    const v = E.review(r, S, same ? 'melody' : role), from = Math.round((zero + r.lag - S.head) * SR), before = new Float32Array(Math.round(S.len * SR)); for (let i = 0; i < before.length; i++) before[i] = raw[i + from] || 0;
    if (same) v.tip = 'הכפלת את המנגינה, וזה נשמע עשיר.'; if (r.way === 'rebuilt') v.tip = 'בפעם הבאה: לשמוע את הדוגמה פעם אחת, ואז ללכת עם ההרגשה.'; take = { way: r.way, d: r.d, role, kind, syl: r.syl, key: chainKey ?? r.k, known: r.known, hit: r.hit, review: v, before: E.level(before), name: mem.get('name', ''), title: card?.title || '', demo }; extra = {}; result();
  }
  const opts = () => ({ key: take ? take.key : chainKey || 0, band: role !== 'beatbox' || chain.length > 0, ...extra });
  const mixed = (L, o) => Mix.render(L, S, { key: chainKey || 0, band: true, ...o });
  const FIX = [['body', 'יותר גוף'], ['big', 'חדר גדול'], ['double', 'קול כפול']];
  function result() {
    const t = take, v = t.review, A = [...chain, t], good = t.known, last = mem.get('tune', null); let mode = null; const bs = {}; extra = t.extra || extra; t.extra = extra;
    const btn = (k, label, make) => bs[k] = h('button', { ariaPressed: 'false', on: async () => { const same = mode === k; hush(); if (same) return; ctx(); const b = await make(); if (!bs[k].isConnected) return; mode = k; bs[k].setAttribute('aria-pressed', 'true'); play(b, () => { bs[k].setAttribute('aria-pressed', 'false'); if (mode === k) mode = null; }); } }, label);
    /* הרגע המרגש קודם: לשמוע את עצמך לפני ואחרי. אחר כך שולחים, ורק אז מציעים עוד */
    const both = h('button', { className: 'go', on: async () => { if (playing) return hush(); ctx(); both.disabled = true; await talk('done', null, { once: true }); if (!both.isConnected) return; const a = await Mix.render([{ d: t.before, role }], S, { plain: true }), b = await mixed(A, opts()); both.disabled = false; if (!both.isConnected) return;
      ab(piece(a, 0, S.head + S.parts[0][1]), b, (w, end) => { mode = w; both.textContent = { before: 'לפני...', after: 'ועכשיו אחרי!' }[w] || 'לשמוע שוב'; if (!w && end) { t.heard = true; seen(); } }); } }, 'לשמוע את עצמי');
    const send = h('button', { on: () => { own = { ...t, extra: { ...extra } }; chain.push(own); chainKey = t.key; take = null; share(); } }, chain.length ? 'להוסיף לשרשרת' : 'לשלוח את החידה');
    const offer = h('section', { className: 'tip ask' }, h('p', {}, 'תוך כדי שימוש אנחנו לומדים את הקול שלך. רוצה בדיקת קול קצרה וכרטיס? לא חובה.'), h('div', { className: 'row' }, h('button', { on: () => { hush(); explain(t.demo); } }, 'כן, לבדוק'), h('button', { on: () => { t.skip = true; seen(); } }, 'לא עכשיו')));
    const seen = () => { both.className = t.heard ? '' : 'go'; send.className = t.heard ? 'go' : ''; offer.hidden = !t.heard || !!card || !!t.skip; };
    const fixes = h('div', { className: 'row' }, FIX.map(([k, label]) => { const b = h('button', { ariaPressed: String(!!extra[k]), on: () => { if (extra[k] === undefined) { if (!spend(5)) return oops('אין מספיק מטבעות. מרוויחים עוד כשמנחשים חידה של חבר.'); } extra[k] = !extra[k]; b.setAttribute('aria-pressed', String(extra[k])); hush(); mode = null; bs.after.click(); } }, label); return b; }));
    const more = h('details', {}, h('summary', {}, 'לשפר עוד'), h('div', { className: 'row' }, btn('before', 'לפני', () => Mix.render([{ d: t.before, role }], S, { plain: true })), btn('after', 'אחרי', () => mixed(A, opts()))), h('p', { className: 's' }, 'יש לך ', h('b', { id: 'coins' }, String(coins)), ' מטבעות. כל תוספת עולה חמישה, וכל חידה של חבר שמנחשים נותנת עשרה.'), fixes, h('p', { className: 's' }, v.tip, t.way === 'soft' && good && last != null && E.pitched(role) && v.before.tune < last - .05 ? h('b', {}, ' וזה כבר יותר טוב מהפעם הקודמת!') : null), role === 'melody' && h('button', { on: () => { take = null; lesson(); } }, 'להתאמן עם הפה, ולהקליט שוב'), sync());
    screen(h('h1', {}, t.way === 'soft' && good && v.gain >= 25 ? 'השתפר ב־' + v.gain + ' אחוז' : 'החידה שלך מוכנה'), canvas('mouth', 'big'), t.demo && h('p', { className: 's' }, 'זה הקול לדוגמה, לא הקול שלך.'), both, send, offer, h('button', { className: 'no', on: () => { take = null; role === 'melody' ? record() : prep(); } }, 'לזמזם שוב, בחינם'), more); seen();
    if (t.way === 'soft' && good && E.pitched(role)) mem.set('tune', v.before.tune); const c = $('#mouth'); draw = () => mouths(c, singing(mode === 'before' ? [t] : A, mySync)); both.focus({ preventScroll: true });
  }
  /* ---- השרשרת ---- */
  const who = L => h('ul', { className: 'who' }, L.map(l => h('li', {}, `${l.name || 'אני'}${l.title ? ', ' + l.title : ''}: ${ROLE[l.role]}`)));
  const down = d => { const r = SR / 12000, o = new Float32Array(Math.floor(d.length / r)); for (let i = 0; i < o.length; i++) { const p = i * r, j = Math.floor(p), f = p - j; o[i] = .25 * (d[j - 1] || 0) + .5 * ((d[j] || 0) * (1 - f) + (d[j + 1] || 0) * f) + .25 * (d[j + 1] || 0); } return o; }, upTo = d => { const o = new Float32Array(Math.floor(d.length * SR / 12000)); for (let i = 0; i < o.length; i++) { const p = i * 12000 / SR, j = Math.floor(p), f = p - j; o[i] = (d[j] || 0) * (1 - f) + (d[j + 1] || 0) * f; } return o; };
  const enc = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  const fxOf = L => L.reduce((a, l) => ({ ...a, ...Object.fromEntries(Object.entries(l.extra || {}).filter(x => x[1])) }), {});
  async function link() { for (const l of chain) if (!l.id) l.id = await Voice.save(E.level(down(l.d), .2)); const q = chain.map(l => ({ i: l.id, n: l.name || 'חבר', t: l.title, r: l.role, s: l.kind, u: l.syl.map(v => Math.round(v * 100)), x: FIX.map(([k]) => l.extra?.[k] ? 1 : 0).join('') })); return location.href.split('#')[0] + '#z=' + enc({ v: 1, k: chainKey, L: q }); }
  let own = null;
  function share() {
    const mine = own && chain[chain.length - 1] === own, name = h('input', { type: 'text', maxLength: 14, placeholder: 'השם שלי, שהחבר ידע ממי', value: mem.get('name', ''), ariaLabel: 'השם שלי', oninput: () => { own.name = name.value.trim(); mem.set('name', own.name); url = null; list.replaceWith(list = who(chain)); } }); let list = who(chain);
    const n = chain.length, HEAR = n > 1 ? 'לשמוע את השרשרת' : 'לשמוע את החידה', p = h('button', {}, HEAR), b = h('button', { className: 'go' }, 'לשלוח לחבר'); screen(h('h1', {}, n > 1 ? 'השרשרת גדלה' : 'החידה מוכנה'), canvas('mouth', 'big'), list, mine && name, b, p, h('p', { className: 's' }, 'רק בשליחה ההקלטה נשמרת, לשלושים יום, כדי שהחבר יוכל לשמוע. שם השיר לא מופיע בקישור.'), h('button', { on: pass }, 'להעביר את הטלפון לחבר שלידי'));
    p.onclick = async () => { if (playing) return hush(); ctx(); const q = await mixed(chain, fxOf(chain)); p.textContent = 'לעצור'; play(q, () => { p.textContent = HEAR; }); }; const c = $('#mouth'); draw = () => mouths(c, singing(chain, mySync)); let url = null;
    b.onclick = async () => { $('.err')?.remove(); b.disabled = true; try { if (!url) { b.textContent = 'שומרים...'; url = await link(); } const text = 'קיבלת חידה מזומזמת! איזה שיר זה?'; if (navigator.share) { try { await navigator.share({ text, url }); b.textContent = 'לשלוח שוב'; } catch (e) { b.textContent = 'לשלוח עכשיו'; } } else { await navigator.clipboard.writeText(text + '\n' + url); b.textContent = 'הקישור הועתק'; } } catch (e) { b.textContent = 'לשלוח לחבר'; oops('השליחה לא הצליחה. ההקלטה עדיין כאן, אפשר ללחוץ שוב.'); } b.disabled = false; };
  }
  function pass() { solved = false; own = null; card = null; learned = []; mem.set('learned', []); mem.set('card', null); mem.set('name', ''); purse(); received(); }
  /* ---- מי שקיבל ---- */
  const free = () => { const used = chain.map(l => l.role), order = (card?.roles || ['harmony', 'bass', 'beatbox', 'spice']).filter(r => !used.includes(r)); return order[0] || 'harmony'; };
  function received() {
    const n = chain.length, last = chain[n - 1], p = h('button', { className: 'go' }, 'להשמיע'), box = h('div', { style: 'display:grid;gap:14px' }); screen(h('h1', {}, solved ? 'זה ' + S.title : 'קיבלת חידה מזומזמת מ' + (last.name || 'חבר')), canvas('mouth', 'big'), who(chain), p, box);
    p.onclick = async () => { if (playing) return hush(); ctx(); p.disabled = true; const q = await mixed(chain, fxOf(chain)); p.disabled = false; p.textContent = 'לעצור'; play(q, () => { p.textContent = 'להשמיע שוב'; }); }; const c = $('#mouth'); draw = () => mouths(c, singing(chain, mySync));
    if (!solved) { const a = h('input', { type: 'text', placeholder: 'איזה שיר זה?', ariaLabel: 'איזה שיר זה?', autocomplete: 'off' }), m = h('p', { role: 'status' }), won = () => { solved = true; coins += 10; mem.set('coins', coins); purse(); received(); }, go = () => { if (!a.value.trim()) return; if (Answer.check(a.value, S)) won(); else m.textContent = 'עוד לא. להקשיב שוב ולנסות.'; }; a.onkeydown = e => { if (e.key === 'Enter') go(); }; box.append(a, h('button', { on: go }, 'לנחש'), m, h('button', { className: 'no', on: () => { solved = true; received(); } }, 'לגלות לי')); return; }
    const go = r => { role = r; kind = null; demo = false; heard = 0; prep(); };
    if (n < 5) { const r = free(); box.append(h('p', { className: 'tip' }, h('b', {}, (card ? card.title + '? כדאי לך ' : 'אפשר להוסיף ') + ROLE[r] + '. '), HOW[r]), h('button', { className: 'go', on: () => go(r) }, 'להוסיף את הקול שלי'), h('button', { on: () => go('free') }, 'לשיר חופשי על הזמזום')); } else box.append(h('p', { className: 'tip' }, 'השרשרת מלאה: חמישה קולות.'));
    box.append(h('button', { on: share }, 'להעביר הלאה כמו שזה'), h('button', { className: 'no', on: () => { chain = []; chainKey = null; role = 'melody'; kind = null; solved = false; own = null; heard = 0; history.replaceState(null, '', location.pathname + location.search); song(); } }, 'להכין חידה משלי'));
  }
  async function open() {
    const m = /^#z=([\w-]+)$/.exec(location.hash); if (!m) return false; let q; try { q = dec(m[1]); if (q.v !== 1 || !Array.isArray(q.L) || !q.L.length || q.L.length > 5 || !q.L.every(l => /^[0-9a-f]{32}$/.test(l.i) && ROLE[l.r] && Array.isArray(l.u) && l.u.length < 40 && l.u.every(Number.isFinite))) throw 0; } catch (e) { home(); oops('הקישור לא שלם. כדאי לבקש אותו שוב.'); return true; }
    screen(h('h1', {}, 'החידה בדרך...')); try { const D = await Promise.all(q.L.map(l => Voice.load(l.i))); chain = q.L.map((l, i) => ({ id: l.i, name: String(l.n || 'חבר').slice(0, 14), title: String(l.t || '').slice(0, 24), role: l.r, kind: KIND[l.s] ? l.s : 'la', syl: l.u.map(v => v / 100), extra: Object.fromEntries(FIX.map(([k], j) => [k, String(l.x || '')[j] === '1'])), d: E.level(upTo(D[i])) })); chainKey = clamp(Math.round(+q.k || 0), -6, 6); solved = false; received(); } catch (e) { screen(h('h1', {}, 'החידה לא נטענה'), h('p', {}, 'ייתכן שעברו שלושים יום, או שאין חיבור.'), h('button', { className: 'go', on: open }, 'לנסות שוב')); } return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
  purse(); Mix.load(); open().then(x => { if (!x) home(); });
  window.__zz = { noMic, film, piece, example, paint, speech, word, shape, open, mouths, get state() { return { card, chain, chainKey, role, kind, take, coins, heard }; } };
})();
