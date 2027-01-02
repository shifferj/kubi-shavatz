/* בודק תשובה חופשית: שם השיר או שם הזמר, בעברית או באנגלית, גם עם שגיאת כתיב קטנה */
(function (root) {
  /* כתיבים נוספים לכל שיר, לפי מספר השיר */
  const ALT = {
    103: ['ארץ נהדרת', 'shalom lach eretz nehederet', 'eretz nehederet', 'יהורם גאון', 'גאון', 'yehoram gaon'],
    102: ['ירושלים', 'yerushalayim shel zahav', 'jerusalem of gold', 'שולי נתן', 'נעמי שמר', 'shuli natan', 'naomi shemer'],
    101: ['lu yehi', 'לו יהיה', 'כל שנבקש לו יהי', 'חוה אלברשטיין', 'נעמי שמר', 'chava alberstein', 'naomi shemer'],
    1: ['toy', 'netta', 'נטע'], 2: ['hallelujah', 'חלב ודבש', 'גלי עטרי', 'milk and honey'], 3: ['tel aviv', 'עומר אדם', 'אריסה', 'omer adam'], 4: ['todo bom', 'סטטיק', 'בן אל', 'סטטיק ובן אל', 'static and ben el'],
    5: ['golden boy', 'נדב גדג', 'nadav guedj'], 6: ['chai', 'ofra haza'], 8: ['הפרחה', 'ofra haza'], 9: ['yo ya', 'יויה', 'kaveret', 'poogy'], 10: ['ani veata', 'אני ואתה נשנה את העולם', 'איינשטיין', 'arik einstein'],
    11: ['a ba ni bi', 'א ב ני בי', 'יזהר כהן', 'izhar cohen'], 12: ['diva', 'דיוה', 'ויוה לה דיווה', 'viva la diva', 'דנה', 'dana international'], 23: ['רכבת לילה', 'mashina'], 24: ['unicorn', 'noa kirel', 'נועה קירל'],
    13: ['בילי גין', 'בילי גינס', 'מייקל גקסון'], 14: ['דנסינג קווין', 'אבבא', 'אבא'], 15: ['טייק און מי', 'אהא', 'אה הא'], 16: ['יסטרדיי', 'ביטלס', 'הביטלס', 'beatles'], 17: ['לה איסלה בוניטה', 'מדונה'],
    18: ['ליבינג און א פרייר', 'living on a prayer', 'בון גובי'], 19: ['איי אוף דה טייגר', 'עין הנמר', 'סורבייבר', 'סרבייבר', 'רוקי'], 20: ['מקרנה', 'לוס דל ריו'], 21: ['רולינג אין דה דיפ', 'אדל'], 22: ['סבן ניישן ארמי', 'סבן ניישן', 'ווייט סטרייפס', 'white stripes'],
    25: ['bashana habaa', 'עוד תראה', 'אילן ואילנית'], 28: ['toda', 'תודה על כל מה שבראת', 'haim moshe'], 29: ['adon olam', 'חיטמן', 'uzi hitman'], 30: ['אין לי ארץ', 'ein li eretz acheret', 'גלי עטרי', 'gali atari'], 31: ['latet', 'שרעבי', 'boaz sharabi'],
    33: ['היי גוד', 'הי גוד', 'ביטלס', 'הביטלס', 'beatles'], 34: ['לט איט בי', 'ביטלס', 'הביטלס', 'beatles'], 39: ['מאמא מיה', 'ממה מיה', 'אבבא', 'אבא'], 40: ['קאנט הלפ פולינג אין לאב', 'פולינג אין לאב', 'falling in love', 'אלביס', 'אלביס פרסלי'], 41: ['סאמוואן לייק יו', 'סמואן לייק יו', 'אדל']
  };
  const END = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').replace(/['"׳״`’‘]/g, '').replace(/[^a-z0-9א-ת]+/g, ' ').replace(/[ךםןףץ]/g, c => END[c]).trim();
  function far(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
  function hit(ans, target) {
    const A = norm(ans).split(' ').filter(Boolean), t = norm(target), T = t.replace(/ /g, ''), k = t.split(' ').length; if (!A.length || !T) return false;
    const slack = T.length < 5 ? 0 : T.length < 9 ? 1 : 2;
    if (T.length < 4 && A.length > 3) return false;
    for (let n = Math.max(1, k - 1); n <= k + 1; n++) for (let i = 0; i + n <= A.length; i++) if (far(A.slice(i, i + n).join(''), T) <= slack) return true;
    return false;
  }
  /* מי מהכתיבים למעלה הוא זמר או להקה, ולא שם של שיר */
  const WHO = new Set(['יהורם גאון', 'גאון', 'yehoram gaon', 'שולי נתן', 'shuli natan', 'נעמי שמר', 'naomi shemer', 'חוה אלברשטיין', 'chava alberstein', 'netta', 'נטע', 'חלב ודבש', 'גלי עטרי', 'gali atari', 'milk and honey', 'עומר אדם', 'אריסה', 'omer adam', 'סטטיק', 'בן אל', 'סטטיק ובן אל', 'static and ben el', 'נדב גדג', 'nadav guedj', 'ofra haza', 'kaveret', 'poogy', 'איינשטיין', 'arik einstein', 'יזהר כהן', 'izhar cohen', 'דנה', 'dana international', 'mashina', 'noa kirel', 'נועה קירל', 'מייקל גקסון', 'אבבא', 'אבא', 'אהא', 'אה הא', 'ביטלס', 'הביטלס', 'beatles', 'מדונה', 'בון גובי', 'סורבייבר', 'סרבייבר', 'לוס דל ריו', 'אדל', 'ווייט סטרייפס', 'white stripes', 'אילן ואילנית', 'haim moshe', 'חיטמן', 'uzi hitman', 'שרעבי', 'boaz sharabi', 'אלביס', 'אלביס פרסלי'].map(norm));
  /* מחזיר 'song', 'artist' או null */
  function check(ans, s) {
    if (hit(ans, s.title)) return 'song'; if (hit(ans, s.artist)) return 'artist';
    const more = (ALT[s.id] || []).filter(a => hit(ans, a)); return !more.length ? null : more.some(a => !WHO.has(norm(a))) ? 'song' : 'artist';
  }
  root.Answer = { check, norm };
})(typeof window === 'undefined' ? globalThis : window);
