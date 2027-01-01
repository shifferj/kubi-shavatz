/* המטבעות של הזמזמן. כל המספרים במקום אחד, וקל לשנות אותם.
   הארנק נשמר בטלפון עצמו. זה מתאים למשחק חינמי, ולא מספיק אם אי פעם ימכרו מטבעות בכסף. */
(function (root) {
  const COIN = { start: 100, hum: 5, fix: 5, track: 5, advice: 5, voice: 5, person: 15,   // track = תופים או גיטרה; voice = קול עמוק או צעיר, בתוך הטלפון; person = קול של אדם אחר, עולה לנו כסף
    friend: 10,       // חבר חדש פתח את הזמזום
    again: 5,         // חבר שכבר קיבל ממך בעבר פתח זמזום נוסף
    hit: 10,          // החבר זיהה
    words: 15,        // אמר את המילים של הקטע: הכי הרבה
    ear: [8, 4],      // למי שמנחש: אחרי חצי, או אחרי הכול
    clue: 1,          // זיהה בעזרת רמז
    maxFriends: 5,    // על כמה חברים מקבלים מטבעות בכל זמזום
    refill: 20 };     // פעם ביום, למי שנגמרו לו
  let box, onChange = () => {};
  const have = () => box.get('coins', COIN.start);
  const add = n => { box.set('coins', Math.max(0, have() + n)); onChange(n); };
  const can = n => have() >= n;
  function pay(n) { if (!can(n)) return false; add(-n); return true; }
  /* מספר אקראי לטלפון הזה, בלי שום פרט אישי. כך יודעים שפתח חבר אחר */
  function me() { let id = box.get('me', ''); if (!/^[0-9a-f]{16}$/.test(id)) { id = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join(''); box.set('me', id); } return id; }
  function sent(id) { const s = box.get('sent', []); if (!s.some(x => x.id === id)) box.set('sent', [{ id, t: Date.now(), paid: {} }, ...s].slice(0, 40)); }
  /* seen = { מספר זמזום: [[טלפון, זיהה], ...] } ← מה מגיע לשולח, בלי לשלם פעמיים */
  function settle(seen) {
    const s = box.get('sent', []), pals = box.get('pals', []), my = me(), r = { fresh: 0, again: 0, hit: 0, sum: 0 };
    for (const x of s) for (const [who, ok] of seen[x.id] || []) {
      if (who === my) continue;
      if (x.paid[who] == null) {
        if (Object.keys(x.paid).length >= COIN.maxFriends) continue;
        x.paid[who] = 0; if (pals.includes(who)) { r.again++; r.sum += COIN.again; } else { pals.push(who); r.fresh++; r.sum += COIN.friend; }
      }
      if (ok && !x.paid[who]) { x.paid[who] = 1; r.hit++; r.sum += COIN.hit; }
    }
    box.set('sent', s); box.set('pals', pals.slice(-500)); if (r.sum) add(r.sum); return r;
  }
  const waiting = () => box.get('sent', []).filter(x => Date.now() - x.t < 30 * 864e5 && (Object.keys(x.paid).length < COIN.maxFriends || Object.values(x.paid).some(v => !v))).slice(0, 10).map(x => x.id);
  function refill() { const d = new Date().toDateString(); if (can(COIN.hum) || box.get('refill', '') === d) return false; box.set('refill', d); add(COIN.refill - have()); return true; }
  root.Coins = { COIN, init(b, f) { box = b; onChange = f; }, have, can, pay, add, me, sent, settle, waiting, refill };
})(typeof window === 'undefined' ? globalThis : window);
