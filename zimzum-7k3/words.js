/* המילים של הקטע. המזמזם אומר או כותב אותן, והמנחש צריך להגיד אותן.
   המילים עצמן לא נשמרות ולא נשלחות: בקישור יש רק טביעת אצבע של כל מילה, שאי אפשר לקרוא. */
(root => {
  const MAX = 24, SAME = { 'ק': 'כ', 'ט': 'ת', 'ח': 'כ', 'ע': 'א' };
  /* כתיב מלא וחסר, ק או כ, ט או ת: אותה מילה */
  const bone = w => /[א-ת]/.test(w) ? w[0].replace(/[קטחע]/, c => SAME[c]) + w.slice(1).replace(/[קטחע]/g, c => SAME[c]).replace(/[ויאה]/g, '') : w.replace(/ing$/, 'in').replace(/(.)\1+/g, '$1');
  const list = t => root.Answer.norm(t).split(' ').filter(Boolean).map(bone);
  const mark = w => { let h = 2166136261; for (const c of w) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h ^ h >>> 16) & 65535; };
  const count = t => list(t).length;
  function seal(t) { const L = list(t).slice(0, MAX); if (L.length < 2) return ''; return btoa(String.fromCharCode(...L.flatMap(w => { const m = mark(w); return [m >> 8, m & 255]; }))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function open(s) { try { const u = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (u.length < 4 || u.length % 2 || u.length > MAX * 2) return null; return Array.from({ length: u.length / 2 }, (_, i) => u[2 * i] << 8 | u[2 * i + 1]); } catch (e) { return null; } }
  /* כמה מילים נכונות, לפי הסדר */
  function same(a, b) { let p = new Array(b.length + 1).fill(0); for (const x of a) { const q = [0]; b.forEach((y, j) => q.push(x === y ? p[j] + 1 : Math.max(p[j + 1], q[j]))); p = q; } return p[b.length]; }
  /* hit = אלה המילים. מספיק רוב הקטע, או שורה שלמה ממנו. near = חלק מהמילים נכון */
  function check(t, M) { const A = list(t).map(mark), n = same(A, M), part = n / M.length, pure = n / (A.length || 1); return { n, hit: n >= 2 && pure >= .45 && part >= .6 || n >= 4 && pure >= .7 && part >= .3, near: n >= 2 }; }
  root.Words = { seal, open, check, count };
})(typeof window === 'undefined' ? globalThis : window);
