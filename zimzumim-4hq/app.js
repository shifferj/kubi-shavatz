/* המסכים של זמזומים. S = השיר הנוכחי. use(שיר) מחליף אותו במקום. BASE = השיר שיש לו קול לדוגמה */
(() => {
  const S = SONG, BASE = SONGS[0], E = Engine, $ = s => document.querySelector(s), main = $('#main'), SR = 16000;
  const KIND = { la: 'לה', mm: 'מממ', ta: 'טה' }, ROLE = { melody: 'מנגינה', harmony: 'הרמוניה', bass: 'בס', beatbox: 'ביטבוקס', spice: 'תיבול', free: 'שירה חופשית' };
  const HOW = { melody: 'לזמזם את השורה עצמה.', harmony: 'אותו קצב, קצת מעל המנגינה.', bass: 'צליל נמוך וארוך, עם כל פתיחה של הפה.', beatbox: "בום וצ'ה, יחד עם הפה.", spice: 'שלוש קריאות קטנות בין השורות.', free: 'לשיר איך שבא, עם המילים.' };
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
  async function example(k) { const S = BASE, x = await get('sounds/example.wav'); exTrack ||= E.track(x); return exDone[k] ||= await Mix.render([{ d: E.level(E.warp(x, exTrack, S.len, u => u - S.head + .55, () => k)), role: 'melody' }], S, { band: false }); }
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
  /* הפה עולה בצליל גבוה ויורד בנמוך, במקום תרשים. 1- עד 1 */
  const lift = (line, t) => { const ms = line.map(n => n.m), lo = Math.min(...ms), hi = Math.max(...ms), v = n => hi > lo ? 2 * (n.m - lo) / (hi - lo) - 1 : 0, i = line.findLastIndex(n => n.t <= t); if (i < 0) return v(line[0]); const a = i ? v(line[i - 1]) : v(line[0]); return a + (v(line[i]) - a) * ease((t - line[i].t) / .12); };
  const canvas = (id, cls = '') => h('canvas', { id, className: cls, ariaHidden: 'true' });
  function fit(c) { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), q = Math.round(c.clientHeight * r); if (c.width !== w || c.height !== q) { c.width = w; c.height = q; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, q); g.setTransform(r, 0, 0, r, 0, 0); return [g, c.clientWidth, c.clientHeight]; }
  function mouths(c, M) { const [g, W, H] = fit(c), n = M.length, [a, ...b] = M; const one = (m, x, y, w) => { g.save(); g.translate(x, y); if (m.spin) { g.rotate(m.spin); g.scale(m.pop || 1, m.pop || 1); } Mouth.draw(g, w, m); g.restore(); }; if (!a) return; const big = n > 1 ? Math.min(H * .84, W * .62) : Math.min(H * 1.06, W * 1.06); one(a, W / 2, H * ((n > 1 ? .4 : .46) - .03 * (a.lift || 0)), big); b.forEach((m, i) => one(m, W * (b.length === 1 ? .84 : (i + .5) / b.length), H * .84, Math.min(H * .32, W / 5))); }
  (function loop() { requestAnimationFrame(loop); try { draw?.(); } catch (e) { console.error(e); draw = null; } })();
  /* הפה של מה שמתנגן עכשיו */
  const singing = (L, sync = 0) => { const t = playing ? playing.at() - S.head - sync : -9; return L.map(l => { if (!playing || !l.syl.length) return REST; if (!WORDY[l.role]) return shape(l.kind, l.syl, t, l.role); const q = sungBy(l); return paul(t, q.L, q.K); }); };
  function sync(change) { const o = h('output'), show = () => { o.textContent = mySync ? (mySync > 0 ? 'מאחר ' : 'מקדים ') + Math.abs(mySync).toFixed(1) + ' שניות' : 'היסט 0.0'; }, go = d => { mySync = +clamp(mySync + d, -.5, .5).toFixed(1); mem.set('sync', mySync); show(); change?.(); }; show(); return h('div', { className: 'sync', role: 'group', ariaLabel: 'כיוון השפתיים' }, h('button', { on: () => go(-.1) }, 'שפתיים מוקדם'), o, h('button', { on: () => go(.1) }, 'שפתיים מאוחר')); }
  /* ---- הפה מדבר ---- */
  /* במקום מסכי הסבר: הפה אומר את זה, והמשפט כתוב מתחתיו למי שאין לו צליל. כל משפט נאמר פעם אחת בביקור */
  const TALK = { hello: 'היי! אני הפה. בואו נגלה איזה קול יש לכם.', how: 'שרים משפט קצר, שלוש פעמים. הטלפון במרחק כף יד מהפה.', ball: 'רואים את הכדור? בכל פעם שהוא נוחת על נקודה, שרים לה.', high: 'נקודה למטה, צליל נמוך. נקודה למעלה, צליל גבוה. לא חזק יותר, רק גבוה יותר.', echo: 'אני שר חצי שורה, ואתם חוזרים אחריי.', you: 'עכשיו אתם!', next: 'יופי! ועכשיו ההמשך.', all: 'מצוין. עכשיו הכול ביחד, ומקליטים. אני פותח את הפה איתכם.', done: 'וזה אתם! תקשיבו.', got: '', again: 'לא שמעתי טוב. עוד פעם אחת, קצת יותר קרוב?' }, said = new Set(), words = {};
  const word = id => words[id] ||= fetch('sounds/talk/' + id + '.mp3').then(r => { if (!r.ok) throw Error(id); return r.arrayBuffer(); }).then(b => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b)).catch(e => { delete words[id]; throw e; });
  /* טבלת ההברות של כל משפט: עיצור פותח ותנועה. השפתיים לפי ההברות, והזמנים לפי הרגעים שבהם באמת מדברים */
  const SYL = { hello: 'ha y a ni ha pe bo u ne ga le e ze kol ye shla khem', how: 'sha rim mi shpat ka tsar sha losh pe a mim ha te le fon be mer khak kaf yad me ha pe', ball: 'ro im et ha ka dur be khol pa am she hu no khet al ne ku da sha rim la', high: 'ne ku da le ma ta tsli il na mukh ne ku da le ma la tsli il ga vo ha lo kha zak yo ter rak ga vo ha yo ter', echo: 'a ni shar kha tsi shu ra ve a tem kho zrim a kha ray', you: 'akh shav a tem', next: 'yo fi ve akh shav ha hem shekh', all: 'me tsu yan akh shav ha kol be ya khad u ma kli tim a ni po te akh et ha pe it khem', done: 've ze a tem ta kshi vu', got: 'ki bal ta me ha me zam zem zim zum shel shir ve zo khi da ve a ta tsa rikh le ga lot e ze shir ze o a fi lu et ha mi lim bo tak shiv be va ka sha', again: 'lo sha ma ti tov od pa am a khat ktsat yo ter ka rov' };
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
  /* שלוש פעימות של הפה, בקצב השיר. מחזיר שקר כשכבר שרים */
  function count(c, t, first) {
    const q = (first - t) / S.beat, n = Math.ceil(q); if (n < 1) return false; if (n > 3) { mouths(c, [REST]); return true; }
    /* בלי מספרים: שלוש פעימות קטנות של הפה, ואז הוא נפתח ושרים */
    const f = n - q; mouths(c, [{ ...REST, jaw: .34 * Math.exp(-f * 5), part: .12 * Math.exp(-f * 5), press: .2 }]); return true;
  }
  /* ---- שרים יחד: הפה שר חצי שורה, והלקוח חוזר אחריו. בלי מיקרופון, בלי ציון ובלי לחץ ---- */
  async function lesson() {
    ctx(); let on = true; const K = myKey(), line = E.lineFor(role, S), syl = line.filter(n => !n.tie).map(n => n.t), cap = h('h1', { className: 'say talk', role: 'status' }, 'רגע...'), who = h('p', { style: 'text-align:center' }, ' '); let sing, band, F = null; const box = h('div');
    let step = null; const no = h('button', { className: 'no', on: () => { if (step) { step.off = true; return hush(); } on = false; hush(); record(); } }, 'לדלג ולהקליט'); screen(canvas('mouth', 'big'), cap, who, h('div', { className: 'yt low' }, box), no); leave(() => { on = false; F?.end(); }); const wait = film(box).then(f => { F = f; if (!on) f.end(); }, () => { box.parentNode?.remove(); }); const cm = $('#mouth'), cl = $('#line'); paint(cl, line, -2, [], true, null);
    try { [sing, band] = await Promise.all([example(K.k), Mix.render([], S, { key: K.k })]); } catch (e) { if (on) oops('השיר לא נטען. אפשר לדלג ולהקליט.'); return; } if (!on) return;
    /* הפה מוביל בשני התורות: פעם עם קול, ופעם רק בתנועה */
    const turn = (buf, [a, z], mine) => new Promise(ok => { const from = Math.max(0, a + S.head), first = syl.find(x => x >= a), me = play(piece(buf, from, z + S.head), ok, mine ? ac.currentTime + 3 * S.beat + .3 - (first - a) : 0); who.textContent = mine ? 'לשיר בקול, ' + 'יחד עם הפה' : 'מקשיבים לפה'; draw = () => { const t = playing === me ? me.at() + from - S.head : z; paint(cl, line, t, [], true, null, S.parts.findIndex(p => p[0] === a)); if (!mine || !count(cm, t, first)) mouths(cm, [{ ...shape(mine ? kind : 'la', syl, t - mySync, role), lift: lift(line, t) }]); }; });
    /* לפני השיר: דבר אחד בכל פעם. קודם אומרים, ומיד מדגימים. ההדגמה חתוכה מאותו קול ששר אחר כך */
    const show = async (id, L) => {
      if (said.has(id)) return; const me = step = {}, Q = L.map(([from], i) => ({ t: i, d: .6, m: line.find(n => n.t === from)?.m ?? 60 })), r = sing.sampleRate, out = new AudioBuffer({ length: Math.round((L.length + .9) * r), numberOfChannels: 1, sampleRate: r });
      L.forEach(([from, d], i) => out.copyToChannel(piece(sing, from + S.head - .03, from + S.head + d).getChannelData(0), 0, Math.round((i + .77) * r))); no.textContent = 'הבנתי, הלאה'; who.textContent = ' ';
      draw = () => { paint(cl, Q, performance.now() / 1000 % S.beat - 2 * S.beat, [], true, null); mouths(cm, [REST]); }; await talk(id, cap); if (!on || me.off) return;
      who.textContent = 'ככה:'; await new Promise(ok => { const p = play(out, ok); draw = () => { const t = playing === p ? p.at() - .8 : 9; paint(cl, Q, t, [], true, null); mouths(cm, [shape('la', Q.map(n => n.t), t - mySync, role)]); }; });
    };
    step = null; no.textContent = 'לדלג ולהקליט'; who.textContent = 'מקשיבים לפה'; paint(cl, line, -2, [], true, null); draw = () => { paint(cl, line, -2, [], true, null); mouths(cm, [REST]); };
    /* התור של הלקוח הוא יחד עם השיר עצמו, בגובה המקורי. אם אין יוטיוב, הליווי שלנו מחליף אותו */
    const along = async i => {
      const [a, z] = S.parts[i], first = syl.find(x => x >= a), lead = first - 3 * S.beat - .8; if (!F) return turn(band, S.parts[i], true); cap.textContent = 'השיר מתחיל...'; draw = () => { paint(cl, line, a - .8, [], true, null, i); mouths(cm, [REST]); };
      const good = await F.run(lead, () => { cap.textContent = 'ללחוץ על הסרטון, והשיר יתחיל'; }); if (!on) return; if (!good) { F = null; return turn(band, S.parts[i], true); }
      cap.textContent = 'שרים יחד עם הפה'; let t = lead, still = 0; const word = cap.textContent; draw = () => { t = F.now() ?? t; paint(cl, line, t, [], true, null, i); if (!count(cm, t, first)) mouths(cm, [{ ...shape(kind, syl, t - mySync, role), lift: lift(line, t) }]); };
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
    const cap = h('p', { className: 'say talk', role: 'status' }), ex = h('button', {}, 'לשמוע דוגמה');
    screen(h('h1', { style: 'text-align:center' }, 'חידת זמזום'), h('p', { style: 'text-align:center' }, 'מזמזמים שיר, והחבר מנחש'), canvas('mouth', 'big'), cap, h('button', { className: 'go', on: pick }, 'יאללה, לזמזם'), ex, card && h('button', { className: 'no', on: () => showCard() }, 'הכרטיס שלי'));
    const c = $('#mouth'), idle = () => mouths(c, [paul(performance.now() / 1000 % (S.len + 1.5) - 1)]); draw = idle; c.onclick = () => ex.click();
    ex.onclick = async () => { if (playing) return hush(); ctx(); ex.disabled = true; try { const [b, voice] = await sampleAB(); ex.disabled = false; if (!ex.isConnected) return; ex.textContent = 'לעצור'; cap.textContent = 'איזה שיר זה?'; draw = () => mouths(c, singing([voice], mySync)); play(b, () => { ex.textContent = 'לשמוע דוגמה'; cap.textContent = ''; draw = idle; }); } catch (e) { ex.disabled = false; oops('הדוגמה לא נטענה. אפשר ללחוץ שוב.'); } };
  }
  /* הדוגמה בפתיחה עוברת בדיוק אותו שיפוץ כמו הלקוח */
  let abDone = null; async function sampleAB() {
    if (abDone) return abDone; const S = BASE, x = Voice.clean(await get(SAMPLE.melody)), r = E.polish(x, .6, 'melody', S, {}), from = Math.round((.6 + r.lag - S.head) * SR), s = swell(new Float32Array(Math.round(S.len * SR)).map((_, i) => x[i + from] || 0), r, undefined, S); return abDone = [await Mix.render([{ d: s.d, role: 'melody', snd: s }], S, {}), { d: s.d, syl: s.syl, role: 'melody', kind: 'la' }]; }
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
  const next = () => take ? result() : chain.length ? received() : pick();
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
  /* השפתיים ליד הסרטון: שרות עם הזמר בהגזמה, ומגניבות לו נשיקה כשהוא נושם ובסוף. הן נשארות בקנבס שלהן, הסרטון עצמו לא מכוסה.
     end = שניות מאז שהקטע נגמר, או null */
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), KISS = { jaw: .05, part: .04, press: .45, round: 1, spread: -.3, tip: 0 };
  function heart(g, x, y, z, a) { g.save(); g.translate(x, y); g.rotate(.25 * Math.sin(y * .05)); g.scale(z, z); g.globalAlpha = clamp(a, 0, 1); g.fillStyle = '#e5413a'; g.beginPath(); g.moveTo(0, .9); g.bezierCurveTo(-1.5, -.1, -.8, -1.1, 0, -.35); g.bezierCurveTo(.8, -1.1, 1.5, -.1, 0, .9); g.fill(); g.restore(); }
  /* מול הסרטון הפה עושה את התנועות של השיר ולא "לה": [שפתיים נסגרות לפני, התנועה]. אותן צורות וסגירות שכבר אושרו מול אותו סרטון */
  const LIPS = { shape: ['-r', 'be', 'bu', '-u', 'le', '-e', '-i', '-u', '-u', '-a', '-e', '-u', '-a', '-a', '-u', 'be', '-i', 'be', '-e'], /* נמדד שוב בהאטה לרבע מהירות: המילה הראשונה נפתחת כבר לפני הזמן, נסגרת ב-0.10 עד 0.25 וב-0.43 עד 0.66 */ early: { 0: -.1 }, /* כמה פול פותח בכל הברה. גדול רק בשיאים */ big: { 0: 1.7, 5: .45, 6: .8, 10: .45, 11: .8, 12: .7 }, shut: { 1: [-.14, 0], 2: [-.21, .01], 15: [-.08, .01], 17: [-.07, .06] } }, VW = { o: { jaw: .62, part: .1, spread: -.1, round: .6 }, e: { jaw: .92, part: .12, spread: .2, round: .05 }, i: { jaw: .6, part: .34, spread: .85, round: 0 }, a: { jaw: .95, part: .12, spread: .12, round: .05 }, u: { jaw: .36, part: .1, spread: -.2, round: .9 }, r: { jaw: .34, part: .1, spread: -.05, round: .5 } };
  function paul(x, L = SONGLINE, K = null) {
    /* K = לאיזו הברה בשיר שייכת כל הברה של המזמזם. בלי K: השיר עצמו */ const w = k => K ? K[k] : k, F = k => k < L.length && SHUT[w(k)] && (!K || k && L[k].t - L[k - 1].t > .2) ? SHUT[w(k)] : null;
    const T = L.map((q, k) => q.t + (K ? 0 : EARLY[k] || 0)), E = .02, i = T.findLastIndex(t => t <= x + E), low = k => k < 0 || k + 1 >= T.length ? 0 : /* שפתיים נסגרות רק איפה שהוא באמת סוגר. בין שאר ההברות הן נשארות פתוחות קצת */ Math.max(SHAPE[w(k + 1)][0] === 'b' || T[k + 1] - L[k].z > .15 ? 0 : .4, .4 * clamp((.36 - T[k + 1] + T[k]) / .14, 0, 1)); if (i < 0) return REST; const age = x - T[i] + E, left = i + 1 < T.length ? T[i + 1] - x - E : 9, hold = L[i].z - T[i];
    let o = low(i - 1) + (1 - low(i - 1)) * ease(age / .1); o *= 1 - ease((age - hold) / .2); o = Math.min(o, low(i) + (1 - low(i)) * ease((left - .02) / .12)); const seal = k => F(k) ? ease((x - T[k] - F(k)[0] + .07) / .07) * (1 - ease((x - T[k] - F(k)[1]) / .08)) : 0, shut = Math.max(seal(i), seal(i + 1)), c = SHAPE[w(i)], V = VW[c[1]]; o *= (1 - shut) * (BIG[w(i)] || 1);
    return { jaw: V.jaw * o, part: V.part * o, press: .3 * (1 - o) + .6 * shut, spread: .18 * (1 - o) + V.spread * o, round: V.round * o, tip: c[0] === 'l' ? .9 * (1 - ease((age - .05) / .12)) * o : 0, vib: 0 };
  }
  /* גיא: הפה תמיד שר מילים, גם כשזמזמו "מממ". ההברות והעצירות לפי הקול עצמו: כשהקול שותק, הפה נסגר */
  const sungs = new WeakMap(); function sungBy(l) {
    if (sungs.has(l)) return sungs.get(l); const T = [...l.syl].sort((x, y) => x - y).filter((t, i, A) => !i || t - A[i - 1] > .07), n = T.length, N = SONGLINE.length; let e = null;
    if (l.d) { const W = SR / 50; e = []; for (let i = 0; i + W <= l.d.length; i += W) { let s = 0; for (let k = 0; k < W; k += 3) s += l.d[i + k] ** 2; e.push(Math.sqrt(s)); } const top = [...e].sort((x, y) => x - y)[Math.floor(e.length * .9)] || 1; e = e.map(v => v > .16 * top); }
    const L = T.map((t, i) => { const z = i + 1 < n ? T[i + 1] : t + 1.4; if (!e) return { t, z: Math.min(z, t + .8) }; let k = Math.round((z + S.head) * 50); const lo = Math.round((t + S.head) * 50) + 4; while (k > lo && !e[k]) k--; return { t, z: k / 50 - S.head }; }), K = T.map((_, i) => n === N ? i : Math.round(i * (N - 1) / Math.max(1, n - 1))), r = { L, K }; sungs.set(l, r); return r;
  }
  const WORDY = { melody: 1, free: 1, harmony: 1 };
  let SONGLINE, SHAPE, EARLY, BIG, SHUT;
  function use(song) { if (S.id !== song.id) first = take = null; if (song.solo) demo = false; for (const k in S) delete S[k]; Object.assign(S, song); const l = song.lips || LIPS; SHAPE = l.shape; EARLY = l.early || {}; BIG = l.big || {}; SHUT = l.shut || {}; SONGLINE = S.notes.reduce((o, n) => { if (n.tie) o[o.length - 1].z = n.t + n.d; else o.push({ t: n.t, z: n.t + n.d }); return o; }, []); }
  function diva(c, t, end) {
    const [g, W, H] = fit(c), still = calm.matches ? 0 : 1, L = SONGLINE, i = L.findLastIndex(n => n.t <= t + .02), n = L[i], sway = still * Math.sin(Math.PI * t / (2 * S.beat)), B0 = Math.min(W * .82, H * .94);
    let m = t == null ? { ...REST } : { ...paul(t) }, size = B0, x = W / 2, y = H * .48, rot = 0, tall = 1, kiss = 0, smack = null;
    if (t != null && end == null) {
      const open = m.jaw || 0; x += sway * W * .04; rot = .13 * sway; size *= .84 + .16 * open;
      /* ההגזמה רק מגדילה את מה שפול עושה. אין חיוך, פתיחה או רעד משלה, כי הם שברו את הסנכרון */
      tall = 1 + .14 * open;
      const a = L.findLast(q => q.z < S.breath[1][1] + .1).z, z = S.breath[1][1] - .06, f = (t - a) / (z - a); if (z - a > .2 && f > 0 && f < 1) kiss = ease(f / .4) * ease((1 - f) / .28); if (z - a > .2 && t > a + .5 * (z - a)) smack = t - a - .5 * (z - a);
    }
    /* בסוף: נשיקה ארוכה, ואז חיוך מרוצה */
    if (end != null) { kiss = ease(end / .3) * ease((1.25 - end) / .3); smack = end > .5 ? end - .5 : null; if (end > 1) m = { ...REST, spread: .18 + .8 * ease((end - 1) / .4) }; }
    if (kiss) { const K = { ...KISS }; for (const k in K) m[k] = (m[k] || 0) * (1 - kiss) + K[k] * kiss; rot *= 1 - kiss; const hit = smack != null && smack < .25 ? Math.sin(Math.PI * smack / .25) : 0; size *= 1 + .3 * kiss + .15 * hit; tall = tall * (1 - kiss) + kiss * (1 - .12 * hit); x += (W / 2 - x) * kiss; y += (B0 * .3 - y) * kiss; }
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, tall); Mouth.draw(g, size, m); g.restore();
    if (smack != null && smack < 1.6) for (let k = 0; k < (end == null ? 3 : 6); k++) { const q = smack - k * .07; if (q < 0) continue; const d = k % 2 ? 1 : -1; heart(g, W / 2 + d * (W * .17 + W * .05 * k + q * 34), H * .2 + 26 * (k % 3) - still * q * 26, 9 + 3 * ((k * 2) % 3), Math.min(1, q * 8) * (1.5 - q) / .5); }
  }
  /* מהלך אחד, בלי החלטות באמצע: השיר מתנגן והפה שר איתו, שלוש פעימות שקטות, ואז תורך.
     הפה מחכה לקול ולא להפך, וההקלטה נעצרת לבד כשמפסיקים לזמזם */
  let allowed = false, shutErr = null; async function permit() { if (allowed || demo) return true; try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach(t => t.stop()); return allowed = true; } catch (e) { shutErr = e; return false; } }
  /* הפה בספירה ובהמתנה, באותו גודל ומקום כמו בשירה */
  function pose(c, m, size = 1) { const [g, W, H] = fit(c); g.save(); g.translate(W / 2, H * .48); Mouth.draw(g, Math.min(W * .82, H * .94) * .84 * size, { ...REST, ...m }); g.restore(); }
  /* בוחרים שיר. לחיצה אחת, והוא מתחיל */
  function pick() {
    role = 'melody'; screen(h('h1', { style: 'text-align:center' }, 'איזה שיר לזמזם?'), canvas('mouth'), SONGS.map(s => h('button', { className: 'song', on: () => { use(s); song(); } }, h('b', {}, s.title), h('small', {}, s.artist))));
    const c = $('#mouth'); draw = () => mouths(c, [paul(performance.now() / 1000 % (S.len + 1.5) - 1)]);
  }
  function song(auto = true) {
    role = 'melody'; kind = bestKind(); const box = h('div'), say = h('h1', { className: 'say', role: 'status' }, 'רגע...'), b = h('button', { className: 'go', hidden: true }, 'להתחיל'), again = h('button', { hidden: true }, 'להתחיל מחדש'); let P = null, live = true, phase = 'load', ours = null, mic = null, G = null, started = 0;
    screen(say, h('div', { className: 'yt' }, box), canvas('mouth', 'diva'), b, again); main.classList.add('tight'); leave(() => { live = false; main.classList.remove('tight'); try { P?.destroy(); } catch (e) {} mic?.stop(); });
    const c = $('#mouth'), put = (t, on, cls = '') => { if (say.textContent !== t) say.textContent = t; const k = `say${on ? ' on' : ''} ${cls}`.trim(); if (say.className !== k) say.className = k; }, ready = (t = 'להתחיל') => { phase = 'ready'; put(' '); b.textContent = t; b.hidden = false; };
    /* שעון הסרטון: נצמד לדיווח של הנגן ברכות, ולא רץ לפניו כשהוא עוד נטען. השפתיים זזות רק כשהסרטון באמת זז */
    let off = null, was = 0; const clock = () => { const w = performance.now() / 1000, v = P.getCurrentTime(); if (P.getPlayerState() !== 1 || v < S.from + .03) { off = null; return v; } const o = v - w, dt = Math.min(.1, w - was); was = w; off = off == null || Math.abs(o - off) > .2 ? o : off + (o - off) * (1 - Math.exp(-dt / .12)); return off + w; };
    draw = () => {
      if (phase === 'song') { const t = P ? clock() - S.at : playing ? playing.at() - S.head : null; diva(c, t == null ? null : t - mySync, null); if (t != null && t >= S.to - S.at) { P ? P.pauseVideo() : hush(); turn(); } return; }
      if (phase === 'turn' && G) return G(); pose(c, {});
    };
    const go = async () => {
      if (phase === 'song' || phase === 'turn') return; b.hidden = true; if (!await permit() && live) return noMic(shutErr || Error('mic'), () => { demo = false; song(); }, !S.solo && (() => { demo = true; song(); })); if (!live) return;
      put('מקשיבים'); off = null; started = performance.now();
      if (ours) { ctx(); phase = 'song'; return play(ours, stop => { if (live && !stop) turn(); }); }
      phase = 'wait'; P.seekTo(S.from, true); P.playVideo(); setTimeout(() => { if (live && phase === 'wait') ready(); }, 4000);
    };
    b.onclick = go;
    /* טעה באמצע (שר מילים, צחק): זורקים את ההקלטה וישר שוב לשלוש הפעימות, בלי לשמוע את השיר מהתחלה */
    again.onclick = () => { if (phase !== 'turn' || !mic) return; if (demo) { mic.stop(); mic = null; } /* המיקרופון נשאר פתוח */ phase = 'redo'; turn(); };
    /* תורך */
    async function turn() {
      if (phase === 'turn') return; phase = 'turn'; G = null; put('ועכשיו לזמזם מממ'); try { mic ||= await listen(demo ? SAMPLE.melody : null); } catch (e) { return live && noMic(e, () => { demo = false; song(); }, !S.solo && (() => { demo = true; song(); })); } if (!live) return mic.stop(); again.hidden = false;
      const k = ctx(), B = S.beat, t0 = k.currentTime + .2 + 3 * B, lastT = Math.max(...S.notes.map(n => n.t + n.d)); mic.start?.(t0 - .6); let base = .002, on = null, seen = 0, last = 0, from = null, over = false, tick = k.currentTime, grace = 1.5;
      G = () => {
        const now = k.currentTime; /* הטלפון נתקע לרגע: זה לא שקט של המזמזם */ if (now - tick > .25) { const g = Math.min(now - tick, grace); last += g; grace -= g; } tick = now; const t = now - t0, n = mic.now('la'), voice = n.m != null && n.e > Math.max(.003, 2.5 * base);
        /* שלוש פעימות של הפה, ואז שאיפה קטנה */
        if (t < 0) { if (!voice || n.e < .004) base = Math.min(.02, Math.max(base, n.e * .8)); const q = -t / B, f = Math.ceil(q) - q; if (t > -.9 * B && voice) { seen ||= now; } else if (!voice) seen = 0; if (q > 3) return pose(c, {}); put(String(4 - Math.max(1, Math.ceil(q))), false, 'num'); const p = Math.exp(-f * 4.5); if (!(seen && now - seen > .15)) return pose(c, { jaw: .55 * p, part: .2 * p, press: .1 }, 1 + .07 * p); }
        if (on == null) { if (voice) { seen ||= now; if (now - seen > .1) { on = seen; last = now; put('יופי, ממשיכים', true); } } else if (t >= 0) seen = 0;
          if (on == null) { if (t >= 0) put('עכשיו!', true, 'num'); if (t > 9) { phase = 'end'; again.hidden = true; mic.stop(); mic = null; ready('לנסות שוב'); return put('לא שמענו אותך'); } const w = .5 + .5 * Math.sin(now * 3.2); return pose(c, { jaw: .3 + .12 * w, part: .25, press: 0 }, 1 + .03 * w); } }
        if (voice) last = now; const s = now - on, rest = now - last, enough = s >= lastT - 1.2; diva(c, Math.min(s, lastT + .2), null);
        if (!over && (s > 2.5 && rest > (enough ? .8 : 1.7) || s > lastT + 4.5)) { over = true; end(on, last); }
      };
    }
    async function end(on, last) { again.hidden = true; try { navigator.vibrate?.(50); } catch (e) {} put('יש!', true); const k = ctx(); while (k.currentTime < last + .45) await sleep(40); const raw = await mic.cut(on - 1, last + .4); if (!live) return; G = () => pose(c, { spread: .8 }); await sleep(30); if (live) finish(raw, 1); }
    /* אין יוטיוב: אותו קטע בקול שלנו, באותו מהלך */
    const begin = () => { if (!live || phase !== 'load') return; auto ? go() : ready(); };
    const own = async () => { if (!live || ours) return; if (S.solo) { phase = 'dead'; put('השיר לא נטען'); b.textContent = 'לבחור שיר אחר'; b.hidden = false; b.onclick = pick; return; } try { const x = await example(0); if (!live) return; P = null; ours = x; $('.yt')?.remove(); main.classList.remove('tight'); phase = 'load'; begin(); } catch (e) { if (live) oops('הקטע לא נטען. כדאי לבדוק את החיבור ולרענן.'); } };
    permit(); ytApi().then(() => { if (!live) return; const p = new YT.Player(box, { host: 'https://www.youtube.com', videoId: S.yt, playerVars: { start: Math.floor(S.from), controls: 0, playsinline: 1, rel: 0, disablekb: 1 }, events: { onReady: () => { if (!live || ours) return; P = p; begin(); }, onError: own, onStateChange: e => { if (ours || !P) return; if (e.data === 1) { if (phase === 'turn' || phase === 'end') return p.pauseVideo(); if (phase !== 'song') { phase = 'song'; b.hidden = true; put('מקשיבים'); off = null; if (Math.abs(p.getCurrentTime() - S.from) > .4) p.seekTo(S.from, true); } } if ((e.data === 2 || e.data === 0) && phase === 'song') ready(); } } }); }).catch(own);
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
    if (role === 'melody') return song();
    let mic, cue, bg; ctx(); hush(); if (!KIND[kind]) kind = role === 'bass' ? 'mm' : bestKind(); const stepBack = role === 'melody' ? song : prep; const tuned = E.pitched(role) && role !== 'free', line = E.lineFor(role, S), K = role === 'free' ? E.keyFor(myVoice(), line, chainKey) : myKey(), flat = line.map(n => ({ ...n, m: 60 }));
    try { [cue, bg] = await Promise.all([null /* בלי צליל פתיחה: גיא שמע קולות מהפה בדיוק כשהיה אמור להתחיל, וזה בלבל */, phones && chain.length ? mixed(chain) : null]); mic = await listen(demo ? SAMPLE[role] : null); } catch (e) { return e.message === 'mic' || e.name?.startsWith('Not') ? noMic(e, () => { demo = false; record(); }, SAMPLE[role] && (() => { demo = true; record(); })) : oops('משהו לא נטען. אפשר ללחוץ שוב.'); }
    const say = h('h1', { className: 'say', role: 'status' }, 'מוכנים'); screen(canvas('mouth', 'big'), say, h('p', { className: 's', style: 'text-align:center' }, 'הפה נפתח, מתחילים. הפה נסגר, עוצרים.'), h('button', { className: 'no', on: stepBack }, 'לעצור')); let on = true, F = null; leave(() => { on = false; mic.stop(); F?.end(); });
    /* עם אוזניות שומעים את השיר עצמו, והספירה נצמדת אליו. בלי אוזניות הוא היה נכנס למיקרופון */
    const c = ctx(), BEAT = S.beat; let at = null; if (phones && !chain.length && role === 'melody') { const box = h('div'), frame = h('div', { className: 'yt low' }, box); say.after(frame); say.textContent = 'השיר מתחיל...'; draw = () => { paint($('#line'), flat, -2, [], true, null); mouths($('#mouth'), [REST]); }; try { F = await film(box); } catch (e) {} if (!on) return F?.end(); main.classList.add('tight'); leave(() => main.classList.remove('tight')); if (F && await F.run(-4 * BEAT - 1, () => { say.textContent = 'ללחוץ על הסרטון'; })) { await sleep(500); const v = F.now(); if (v != null) at = c.currentTime - v; } if (!on) return; if (at == null) { F?.end(); F = null; frame.remove(); main.classList.remove('tight'); } else cue = null; }
    const t0 = at ?? c.currentTime + (cue ? 1.5 : .4) + 4 * BEAT; if (cue) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = cue; s.connect(g); g.connect(c.destination); g.gain.setValueAtTime(1, c.currentTime + 1.05); g.gain.linearRampToValueAtTime(0, c.currentTime + 1.25); s.start(c.currentTime + .1, S.head, 1.25); leave(() => { try { s.stop(); } catch (e) {} }); }
    if (bg) play(bg, null, t0 - S.head); mic.start?.(t0 - .6 - (demo ? 0 : 0)); const cm = $('#mouth'), cl = $('#line'), trail = [], lead = line.filter(n => !n.tie).map(n => n.t), stop = S.len - S.head - .1; let adj = 0; let word = '', since = 0, show = null;
    const put = (t, cls = '') => { if (t === word) return; word = t; say.textContent = t; say.className = 'say ' + cls; };
    draw = () => {
      const t = c.currentTime - t0, n = mic.now(role === 'free' ? 'la' : tuned || role === 'spice' ? kind : 'ta'); /* הפה מוביל: נפתח בדיוק בכל הברה. הקול של הלקוח מופיע בנקודה על הקו */ if (!count(cm, t, 0)) mouths(cm, [WORDY[role] ? paul(t - mySync) : { ...shape(kind, lead, t - mySync, role), lift: lift(line, t) }]); let st = null; const o = E.noteAt(line, t);
      if (tuned && n.m != null && t > -.3) { const aim = o || line.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), raw = E.fold(n.m - aim.m - K.all), d = E.fold(raw - adj); st = Math.abs(d) < .8 ? 'on' : d < 0 ? 'low' : 'high'; trail.push([t, aim.m + d, st, raw]);
        /* מי שבחר סולם אחר והחזיק בו: הקו עובר אליו, ולא להפך. בשרשרת הסולם כבר קבוע */
        const w = trail.slice(-90).map(q => q[3]); if (chainKey == null && w.length === 90) { const m = E.med(w), off = w.filter(v => Math.abs(v - m) < .9).length; if (off > 60 && Math.abs(m - adj) > .8) adj += (m - adj) * .08; } }
      paint(cl, flat, t, trail, tuned, st);
      if (t < -4 * BEAT) return; if (t < 0) return put(-t / BEAT > 3 ? 'עוד רגע' : 'הפה פועם שלוש פעמים, ואז שרים'); if (t > stop - 1.2) return put('סיום'); if (t < 1.1) return put('עכשיו!', 'on');   /* גיא: לא ברור מתי מתחילים ולמה לנשום */
      if (S.breath.some(([a, b]) => t > a && t < b) && role !== 'spice') return put('לנשום'); if (!tuned) { const a = line.findLast(q => t >= q.t - .1 && t < q.t + .6); return put(a?.hit || (role === 'free' ? 'לשיר' : 'עכשיו'), 'on'); }
      if (st !== show) { if (!since) since = t; if (t - since > .14) { show = st; since = 0; } } else since = 0; put(show === 'on' ? 'יופי, ככה' : 'לזמזם עם הפה', show === 'on' ? 'on' : '');
    };
    while (on && c.currentTime < t0 + stop + .15) await sleep(60); if (!on) return; draw = null; F?.stop(); put('רגע, משפצים...'); await sleep(40); const a = t0 - 1, raw = await mic.cut(a, t0 + stop); if (!on) return; finish(raw, 1);
  }
  /* נקודה אחת לכל הברה, מימין לשמאל. גבוהה = צליל גבוה, ארוכה = מחזיקים. הכדור קופץ מנקודה לנקודה, וכשהוא נוחת שרים.
     מי ששר קרוב צובע את הנקודה בירוק. מי שלא, הנקודה פשוט נשארת כהה */
  const sung = new WeakMap();
  function paint(cv, line, t, trail, tuned, st, part) {
    if (!cv) return; const [g, W, H] = fit(cv), p = part ?? (t < S.parts[1][0] - .15 ? 0 : 1), [a, z] = S.parts[p], all = []; for (const n of line) { const q = all[all.length - 1]; if (n.tie && q) q.end = n.t + n.d; else all.push({ t: n.t, end: n.t + n.d, m: n.m, hit: n.hit }); }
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
  /* הצליל עם הסחף. x כבר מיושר לשיר. tune = הכיוון של הטייק הקודם */
  function swell(x, r, tune, S = SONG) {
    const HOME = S.chords[S.chords.length - 1].root % 12;
    /* לא זיהינו לפי הקצב: מחפשים את השיר שנבחר לפי המנגינה, כולו או רק השורה הראשונה */
    if (!r.known) { const all = Sahaf.follow(x, S.head, r.line), half = all && Sahaf.follow(x, S.head, r.line.filter(o => o.t < S.parts[0][1])), hits = w => w.good * w.line.length, ok = !all ? null : all.good >= .45 && hits(all) > 1.15 * hits(half) ? all : half.good >= .6 ? half : null; if (ok) r = { ...ok, known: true }; }
    const s = Sahaf.tidy(x, S.head, r.known ? { line: r.line, U: r.U, off: r.off, home: HOME } : null, tune); if (!s || s.notes.length < 3) return null;
    /* שיר ידוע: האקורדים שלו, בקצב שבו שרו אותו באמת */
    const sungAt = t => { const L = r.line, U = r.U; let i = L.findLastIndex(o => o.t <= t + .01); if (i < 0) return U[0] + t - L[0].t; const j = Math.min(i + 1, L.length - 1); return U[i] + (j > i ? (U[j] - U[i]) * (t - L[i].t) / (L[j].t - L[i].t) : t - L[i].t); }, end = s.notes[s.notes.length - 1][0] + s.notes[s.notes.length - 1][1];
    const B = S.chords.map((c, i) => ({ a: i ? s.when(S.head + sungAt(c.t)) : Math.max(0, s.notes[0][0] - .3), c: [c.root, ...c.pc.filter(p => p % 12 !== c.root % 12)].map(p => (p % 12 - HOME + 12) % 12) })); B.forEach((c, i) => { c.b = B[i + 1]?.a ?? end + 2.2; });
    return { d: s.d, notes: s.notes, key: s.key, th: s.th, off: r.off, known: r.known, fit: r.known ? r : null, chords: r.known ? B : null, syl: (r.known ? r.line.map((o, i) => o.tie ? null : s.when(S.head + r.U[i])) : s.notes.map(n => n[0])).filter(v => v != null).map(v => +(v - S.head).toFixed(2)) };
  }
  /* בשרשרת הקול הראשון חוזר לסולם ולקצב המשותפים, כמו קודם */
  const grids = new WeakMap(), grid = l => { if (!l.snd) return l; if (!grids.has(l)) grids.set(l, { ...l, snd: null, d: E.auto(l.d, S.head, l.role, S, { key: chainKey, free: l.role === 'free' }).d }); return grids.get(l); };
  /* שני טייקים: מכל אחד השורה היפה. אם הם בגבהים שונים, הטוב מביניהם */
  let first = null;
  function join(a, b) {
    const gap = t => t.snd.notes.reduce((s, n) => s + (n[3] ? Math.min(2, Math.abs(n[2] - n[4])) : 1.5) * n[1], 0) / t.snd.notes.reduce((s, n) => s + n[1], 1e-6) + (t.snd.known ? 0 : 1);
    if (!a.snd.known || !b.snd.known || a.snd.key !== b.snd.key || Math.abs(a.snd.th - b.snd.th) > .01 || Math.abs(a.snd.off - b.snd.off) > 1) return gap(a) <= gap(b) ? a : b;
    const cut = S.head + S.parts[0][1], half = S.chords.filter(c => c.t < S.parts[0][1]).length, q = Sahaf.best({ ...a.snd, d: a.d }, { ...b.snd, d: b.d }, cut), [p, z] = q.from.map(i => i === 1 ? a : b), before = p.before.map((v, i) => i < cut * SR ? v : z.before[i]);
    return { ...b, d: q.d, before, syl: [...p.syl.filter(t => t + S.head < cut), ...z.syl.filter(t => t + S.head >= cut)], snd: { ...p.snd, d: null, notes: q.notes, chords: [...p.snd.chords.slice(0, half), ...z.snd.chords.slice(half)].map((c, i, A) => ({ ...c, b: A[i + 1]?.a ?? c.b })) } };
  }
  async function finish(raw, zero) {
    const clean = Voice.clean(raw); const bad = E.trouble(raw, role); if (bad) { role === 'melody' ? song(false) : prep(); return oops({ quiet: 'כמעט לא שמענו. עוד פעם, קצת יותר קרוב לטלפון?', loud: 'היה חזק מדי לטלפון. עוד פעם, קצת יותר רחוק?', noisy: 'יש רעש מסביב. עוד פעם, במקום שקט יותר?' }[bad]); }
    if (!demo) learn(clean);
    /* המערכת בוחרת בשקט בין ליטוש עדין לסידור ההברות על המנגינה. הלקוח לא רואה ולא יודע */
    const alone = !chain.length && (role === 'melody' || role === 'free'); let r = alone ? { ...E.polish(clean, zero, role, S, { free: role === 'free' }), way: 'soft' } : E.auto(clean, zero, role, S, { key: chainKey, free: role === 'free' }), same = false;
    /* התכוונו להרמוניה ויצאה המנגינה: לא נלחמים, זה הופך להכפלה שלה */
    if (role === 'harmony') { const m = E.polish(clean, zero, 'melody', S, { key: chainKey }); if (m.known && m.hit > r.hit) { r = E.auto(clean, zero, 'melody', S, { key: chainKey }); same = true; } }
    const v = E.review(r, S, same ? 'melody' : role), from = Math.round((zero + r.lag - S.head) * SR), before = new Float32Array(Math.round(S.len * SR)); for (let i = 0; i < before.length; i++) before[i] = raw[i + from] || 0;
    const snd = alone ? swell(before.map((_, i) => clean[i + from] || 0), r, first?.snd?.th) : null;
    if (same) v.tip = 'הכפלת את המנגינה, וזה נשמע עשיר.'; if (r.way === 'rebuilt') v.tip = 'בפעם הבאה: לשמוע את הדוגמה פעם אחת, ואז ללכת עם ההרגשה.'; take = { way: r.way, d: r.d, role, kind, syl: r.syl, key: chainKey ?? r.k, known: r.known, hit: r.hit, review: v, score: !alone && r.known ? E.score(r) : null, before: E.level(before), name: mem.get('name', ''), title: card?.title || '', demo };
    /* הציון נמדד לפי אותו ליווי של הליטוש. גיא שר נכון וקיבל ציון נמוך, כי המזהה הישן מפספס מי ששר בקצב שלו */ const mark = snd?.fit && role === 'melody' ? Sahaf.mark(before.map((_, i) => clean[i + from] || 0), S.head, snd.fit.line, snd.fit) : null; if (snd) { take.d = snd.d; take.syl = snd.syl; take.snd = snd; if (first) { take = join(first, take); first = null; }  } if (alone) take = { ...take, score: mark, lost: role === 'melody' && !mark }; extra = {}; result();
  }
  const opts = () => ({ key: take ? take.key : chainKey || 0, band: role !== 'beatbox' || chain.length > 0, ...extra });
  const mixed = (L, o) => Mix.render(L.length > 1 ? L.map(grid) : L, S, { key: chainKey || 0, band: true, ...o });
  const FIX = [['body', 'יותר גוף'], ['big', 'חדר גדול'], ['double', 'קול כפול']];
  /* גיא: לפני ההשמעה השפתיים עושות סיבוב מהיר אחד, ואז זה מתחיל */
  const whirl = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? null : new Promise(ok => { const t1 = performance.now(), keep = draw, cm = $('#mouth'); draw = () => { const f = Math.min(1, (performance.now() - t1) / 700), e = f * f * (3 - 2 * f), k = Math.sin(Math.PI * f); mouths(cm, [{ ...REST, round: .55 * k, part: .1 * k, spin: 2 * Math.PI * e, pop: 1 - .12 * k }]); if (f >= 1) { draw = keep; ok(); } }; setTimeout(ok, 1200); });
  /* גיא: ההשמעה אחרי ההקלטה הייתה בלאגן. עכשיו שומעים פעם אחת את התוצאה, ומחליטים: לשלוח או שוב */
  function result() {
    const t = take, A = [...chain, t]; extra = t.extra || {}; t.extra = extra; let buf = null; const hear = h('button', {}, 'לשמוע שוב');
    const run = async () => { if (playing) return hush(); const c = ctx(); hear.disabled = true; buf ||= await mixed(A, opts()); if (!hear.isConnected) return; if (c.state !== 'running') await Promise.race([c.resume(), sleep(400)]); hear.disabled = false; if (!hear.isConnected) return; if (c.state !== 'running') { hear.textContent = 'לשמוע'; return; } hear.textContent = 'לעצור'; play(buf, () => { hear.textContent = 'לשמוע שוב'; }); };
    hear.onclick = run; const send = h('button', { className: 'go', on: () => { own = { ...t, extra: { ...extra } }; chain.push(own); chainKey = t.key; take = null; share(); } }, chain.length ? 'להוסיף לשרשרת' : 'לשלוח לחבר');
    /* גיא: לא אחוז אחד סתום. ארבעה מדדים, וכל אחד מוסבר במילים פשוטות. הניסוח תמיד מעודד */
    const sc = t.score, row = (name, v, say) => h('div', {}, h('b', {}, name), h('span', {}, say), v != null && h('div', { className: 'bar' }, h('i', { style: 'width:' + Math.round(100 * Math.max(.12, v)) + '%' }))), pick = (v, a, b, c) => v >= .8 ? a : v >= .55 ? b : c;
    /* גיא: שלושת המדדים מובילים למספר אחד, ומדעי ככל האפשר: ממוצע משוקלל מאפס עד מאה, בלי רצפה. בלי מנגינה וצליל (ביטבוקס) רק הקצב קובע */ const num = sc && (sc.all ?? Math.round(100 * (sc.tune != null ? .45 * sc.tune + .3 * sc.time + .25 * sc.tone : sc.time)));
/* לא זיהינו: לא ממציאים מספר */ const grade = t.lost ? h('p', { role: 'status', style: 'text-align:center;font-size:22px' }, 'לא קלטתי את השיר הפעם') : !sc ? null : h('div', { className: 'grade', role: 'status' }, h('strong', {}, String(num)), sc.tune != null && row('מנגינה', sc.tune, pick(sc.tune, 'כמעט כל הצלילים במקום', 'רוב הצלילים במקום', 'המנגינה עוד מחפשת את עצמה')), row('קצב', sc.time, pick(sc.time, 'הקצב יושב יפה', 'רוב הקצב במקום', 'אפשר לזרום יותר עם השיר')), sc.tone != null && row('צליל', sc.tone, pick(sc.tone, 'קול יציב ונעים', 'קול נעים, קצת רועד', 'שווה לזמזם קרוב יותר וברוגע')), row('החבר', null, 'נדע כשהחבר ינחש'));
    const again = h('button', { className: t.lost ? 'go' : 'no', on: () => { first = t.snd && !t.demo && !t.lost ? t : null; take = null; role === 'melody' ? song() : prep(); } }, 'לזמזם שוב'); if (t.lost) send.className = 'no';
    screen(h('h1', { style: 'text-align:center' }, 'וזה הזמזום שלך'), grade, canvas('mouth', sc ? '' : 'big'), t.demo && h('p', { className: 's', style: 'text-align:center' }, 'זה קול לדוגמה'), ...(t.lost ? [again, hear, send] : [send, hear, again]));
    const c = $('#mouth'); draw = () => mouths(c, singing(A, mySync)); run();
  }
  /* ---- השרשרת ---- */
  const who = L => h('ul', { className: 'who' }, L.map(l => h('li', {}, `${l.name || 'אני'}${l.title ? ', ' + l.title : ''}: ${ROLE[l.role]}`)));
  /* המחסן מקבל עד 210,000 תווים. שיר ארוך נשמר בקצב דגימה נמוך יותר, וגם החבר מחשב את אותו קצב לפי השיר */
  const rate = () => Math.min(12000, Math.floor(156000 / S.len));
  const down = d => { const r = SR / rate(), o = new Float32Array(Math.floor(d.length / r)); for (let i = 0; i < o.length; i++) { const p = i * r, j = Math.floor(p), f = p - j; o[i] = .25 * (d[j - 1] || 0) + .5 * ((d[j] || 0) * (1 - f) + (d[j + 1] || 0) * f) + .25 * (d[j + 1] || 0); } return o; }, upTo = d => { const o = new Float32Array(Math.floor(d.length * SR / rate())); for (let i = 0; i < o.length; i++) { const p = i * rate() / SR, j = Math.floor(p), f = p - j; o[i] = (d[j] || 0) * (1 - f) + (d[j + 1] || 0) * f; } return o; };
  const enc = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  const fxOf = L => L.reduce((a, l) => ({ ...a, ...Object.fromEntries(Object.entries(l.extra || {}).filter(x => x[1])) }), {});
  /* לינק קצר: זמזום אחד בלבד. מספר ההקלטה ב-22 אותיות, ואחריו שיר, סולם, סוג ושם. כל השאר הטלפון של החבר מחשב לבד מההקלטה */
  const HOME = location.hostname === 'kubishbetz.app' ? 'https://kubishbetz.app/zimzumim/' : location.origin + location.pathname, KS = Object.keys(KIND);
  const HEB = 'אבגדהוזחטיכלמנסעפצקרשתךםןףץ ', ABC = 'abcdefghijklmnopqrstuvwxyzA_', nick = n => [...n].every(c => HEB.includes(c)) ? 'h' + [...n].map(c => ABC[HEB.indexOf(c)]).join('') : 'u' + enc(n), full = c => c[0] === 'h' ? [...c.slice(1)].map(x => HEB[ABC.indexOf(x)] || '').join('') : dec(c.slice(1));
  const brief = L => { const l = L[0]; if (L.length !== 1 || !l.g || l.r !== 'melody' || l.x.includes('1')) return null; return btoa(l.i.match(/../g).map(h => String.fromCharCode(parseInt(h, 16))).join('')).slice(0, 22).replace(/\+/g, '-').replace(/\//g, '_') + '.' + S.id.toString(36) + '.' + ((chainKey || 0) + 6).toString(36) + Math.max(0, KS.indexOf(l.s)) + (l.n === 'חבר' ? '' : '.' + nick(l.n)); };
  const long = c => { const [i, o, k, n] = c.split('.'), b = atob(i.replace(/-/g, '+').replace(/_/g, '/') + '=='); return { v: 1, k: parseInt(k[0], 36) - 6, o: parseInt(o, 36), L: [{ i: [...b].map(x => x.charCodeAt(0).toString(16).padStart(2, '0')).join(''), n: n ? full(n) : 'חבר', r: 'melody', s: KS[+k[1]], u: [], x: '', g: 1 }] }; };
  async function link() { for (const l of chain) if (!l.id) l.id = await Voice.save(E.level(down(l.d), .2)); const q = chain.map(l => ({ i: l.id, n: l.name || 'חבר', t: l.title, r: l.role, s: l.kind, u: l.syl.map(v => Math.round(v * 100)), x: FIX.map(([k]) => l.extra?.[k] ? 1 : 0).join(''), ...(l.snd ? { g: 1 } : {}) })); const s = brief(q); return HOME + '#' + (s || 'z=' + enc({ v: 1, k: chainKey, L: q, ...(S.id === BASE.id ? {} : { o: S.id }) })); }
  let own = null, guessed = false; /* guessed = החבר ניחש בעצמו, ולא לחץ על לגלות לי */
  /* היציאה היחידה, מהמסך של החבר ומהמסך שאחרי השליחה */
  const toHome = () => { hush(); chain = []; chainKey = null; first = null; role = 'melody'; kind = null; solved = guessed = false; own = null; heard = 0; history.replaceState(null, '', location.pathname + location.search); home(); };
  function share() {
    const mine = own && chain[chain.length - 1] === own, name = h('input', { type: 'text', maxLength: 14, placeholder: 'השם שלי', value: mem.get('name', ''), ariaLabel: 'השם שלי', oninput: () => { own.name = name.value.trim(); mem.set('name', own.name); url = null; list.replaceWith(list = who(chain)); } }); let list = who(chain);
    const n = chain.length, HEAR = n > 1 ? 'לשמוע את השרשרת' : 'לשמוע את החידה', p = h('button', {}, HEAR), b = h('button', { className: 'go' }, 'לשלוח לחבר'); screen(h('h1', {}, n > 1 ? 'השרשרת גדלה' : 'החידה מוכנה'), canvas('mouth', 'big'), n > 1 && list, mine && name, b, p, h('p', { className: 's' }, 'אחרי השליחה ההקלטה נשמרת שלושים יום.'), h('button', { on: () => received(true) }, 'מה החבר יראה?'), h('button', { on: pass }, 'החבר לידי'));
    p.onclick = async () => { if (playing) return hush(); ctx(); const q = await mixed(chain, fxOf(chain)); p.textContent = 'לעצור'; play(q, () => { p.textContent = HEAR; }); }; const c = $('#mouth'); draw = () => mouths(c, singing(chain, mySync)); let url = null;
    /* גיא נתקע אחרי השליחה: אומרים שנשלח, ונותנים דרך החוצה */ const out = h('button', { className: 'go', on: toHome }, 'לדף הבית'), sent = (title, label) => { if (!b.isConnected) return; $('h1').textContent = title; b.textContent = label; b.className = 'no'; if (!out.isConnected) b.before(out); };
    b.onclick = async () => { $('.err')?.remove(); b.disabled = true; try { if (!url) { b.textContent = 'שומרים...'; url = await link(); } const text = 'קיבלת חידה מזומזמת! איזה שיר זה?'; if (navigator.share) { try { await navigator.share({ text, url }); sent('נשלח!', 'לשלוח שוב'); } catch (e) { b.textContent = 'לשלוח עכשיו'; } } else { await navigator.clipboard.writeText(text + '\n' + url); sent('הקישור הועתק', 'להעתיק שוב'); } } catch (e) { b.textContent = 'לשלוח לחבר'; oops('השליחה לא הצליחה. ההקלטה עדיין כאן, אפשר ללחוץ שוב.'); } b.disabled = false; };
  }
  function pass() { first = null; solved = false; own = null; card = null; learned = []; mem.set('learned', []); mem.set('card', null); mem.set('name', ''); purse(); received(); }
  /* ---- מי שקיבל ---- */
  const free = () => { const used = chain.map(l => l.role), order = (card?.roles || ['harmony', 'bass', 'beatbox', 'spice']).filter(r => !used.includes(r)); return order[0] || 'harmony'; };
  function received(peek) {
    const n = chain.length, last = chain[n - 1], p = h('button', { className: 'go' }, solved && !peek ? 'להשמיע' : 'להקשיב'), cap = h('p', { style: 'text-align:center;min-height:1.4em', role: 'status' }, ''), box = h('div', { style: 'display:grid;gap:14px' }); screen(h('h1', {}, solved && !peek ? 'זה ' + S.title : 'חידה מ' + (last.name || 'המזמזם')), canvas('mouth', 'big'), cap, n > 1 && who(chain), p, box);
    let warm = null; try { warm = mixed(chain, fxOf(chain)); warm.catch(() => { warm = null; }); } catch (e) { warm = null; } /* מיוז: מחכים בטעינה. הצליל מוכן עוד לפני הלחיצה */ let told = solved && !peek; /* גיא: כמה שפחות לקרוא. השפתיים מציגה את החידה בקול, בקצרה, וזה מתחיל. עד שיש הקלטה (sounds/talk/got.mp3) המשפט רק כתוב */
    p.onclick = async () => { if (playing) return hush(); ctx(); p.disabled = true; const first = !told; if (first) { told = true; TALK.got = 'קיבלת מ' + (last.name || 'המזמזם') + ' זמזום של שיר, וזו חידה! צריך לגלות איזה שיר זה, או אפילו את המילים. בוא תקשיב... בבקשה.'; await talk('got', cap); if (!p.isConnected) return; } const q = await (warm ||= mixed(chain, fxOf(chain))); if (!p.isConnected) return; if (first) { await whirl(); cap.textContent = ''; if (!p.isConnected) return; } /* מיוז: הפה לא זז. אם הצליל של הטלפון לא התעורר, לא מעמידים פנים שמנגנים */ const k = ctx(); if (k.state !== 'running') await Promise.race([k.resume(), sleep(400)]); p.disabled = false; if (!p.isConnected) return; if (k.state !== 'running') { p.textContent = 'להקשיב'; cap.textContent = 'הצליל לא התחיל. ללחוץ שוב.'; return; } cap.textContent = ''; p.textContent = 'לעצור'; play(q, () => { p.textContent = 'להשמיע שוב'; }); }; const c = $('#mouth'); draw = () => mouths(c, singing(chain, mySync));
    /* גיא: איך אני יוצא מפה ולאן? תמיד יש דרך החוצה, גם לפני שניחשו */ /* גיא: היציאה תמיד לדף הבית */ if (peek) box.append(h('p', { className: 'tip' }, 'ככה זה נראה אצל החבר. שם השיר לא מופיע.'), h('button', { on: share }, 'לחזור לשליחה'));
    if (!solved || peek) { const a = h('input', { type: 'text', placeholder: 'שם השיר או הזמר', ariaLabel: 'איזה שיר זה? כותבים כאן', autocomplete: 'off', enterKeyHint: 'done', style: 'border:3px solid var(--k);font-size:22px;text-align:center' }), m = h('p', { role: 'status' }), won = () => { if (peek) { m.textContent = 'נכון! כאן החבר מרוויח עשרה מטבעות.'; return; } solved = true; guessed = true; coins += 10; mem.set('coins', coins); purse(); received(); }, go = () => { if (!a.value.trim()) return; if (Answer.check(a.value, S)) won(); else m.textContent = 'עוד לא. להקשיב שוב ולנסות.'; }; a.onkeydown = e => { if (e.key === 'Enter') go(); }; box.append(h('b', { style: 'text-align:center' }, 'איזה שיר זה? כותבים כאן:'), a, h('button', { on: go }, 'לנחש'), m, ...(peek ? [] : [h('button', { className: 'no', on: () => { solved = true; received(); } }, 'לגלות לי'), h('button', { on: toHome }, 'לדף הבית')])); return; }
    /* גיא שלח לחמישה ולא קיבל תשובה: לא הייתה לחבר שום דרך לספר שניחש */
    if (guessed) { const to = last.name && last.name !== 'חבר' ? last.name : '', tell = h('button', { className: 'go', on: async () => { const text = 'ניחשתי את הזמזום שלך! זה ' + S.title; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); } tell.textContent = navigator.share ? 'נשלח!' : 'התשובה הועתקה'; } catch (e) {} } }, to ? 'לספר ל' + to : 'לספר שניחשתי'); p.className = ''; box.append(tell); }
    const go = r => { role = r; kind = null; demo = false; heard = 0; prep(); };
    if (S.solo) { /* לשיר הזה אין עדיין קולות נוספים */ } else if (n < 5) { const r = free(); box.append(h('button', { className: guessed ? '' : 'go', on: () => go(r) }, 'להוסיף את הקול שלי'), h('button', { className: 'no', on: () => go('free') }, 'לשיר חופשי')); } else box.append(h('p', { className: 'tip' }, 'השרשרת מלאה: חמישה קולות.'));
    box.append(h('button', { on: share }, 'להעביר הלאה'), h('button', { className: 'no', on: toHome }, 'לדף הבית'));
  }
  async function open() {
    const m = /^#(z=)?([\w-]+|[\w-]{22}\.[\w.-]+)$/.exec(location.hash); if (!m || !m[1] !== m[2].includes('.')) return false; let q; try { q = m[1] ? dec(m[2]) : long(m[2]); if (q.v !== 1 || !Array.isArray(q.L) || !q.L.length || q.L.length > 5 || !q.L.every(l => /^[0-9a-f]{32}$/.test(l.i) && ROLE[l.r] && Array.isArray(l.u) && l.u.length < 40 && l.u.every(Number.isFinite))) throw 0; const s = SONGS.find(s => s.id === (q.o ?? BASE.id)); if (!s) throw 0; use(s); } catch (e) { home(); oops('הקישור לא שלם. כדאי לבקש אותו שוב.'); return true; }
    screen(h('h1', {}, 'החידה בדרך...')); try { const D = await Promise.all(q.L.map(l => Voice.load(l.i))); chain = q.L.map((l, i) => ({ id: l.i, name: String(l.n || 'המזמזם').slice(0, 14), title: String(l.t || '').slice(0, 24), role: l.r, kind: KIND[l.s] ? l.s : 'la', syl: l.u.map(v => v / 100), extra: Object.fromEntries(FIX.map(([k], j) => [k, String(l.x || '')[j] === '1'])), d: E.level(upTo(D[i])) })); chainKey = clamp(Math.round(+q.k || 0), -6, 6); chain.forEach((l, i) => { if (q.L[i].g === 1) { const s = swell(l.d, E.polish(l.d, S.head, l.role, S, { free: l.role === 'free' })); if (s) { l.snd = s; if (!l.syl.length) l.syl = s.syl; } } }); solved = guessed = false; received(); } catch (e) { screen(h('h1', {}, 'החידה לא נטענה'), h('p', {}, 'ייתכן שעברו שלושים יום, או שאין חיבור.'), h('button', { className: 'go', on: open }, 'לנסות שוב')); } return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
  use(BASE); purse(); Mix.load(); open().then(x => { if (!x) home(); });
  window.__zz = { swell, use, pick, paul, sungBy, diva, noMic, film, piece, example, paint, speech, word, shape, open, mouths, get state() { return { card, chain, chainKey, role, kind, take, coins, heard }; } };
})();
