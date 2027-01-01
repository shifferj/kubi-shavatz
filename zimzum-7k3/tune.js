/* נמדד מהשירים עצמם, ונשמר רק אם שתי הופעות של אותו פזמון יצאו דומות. t0 = השנייה בסרטון, נקודה כל עשירית, גובה יחסי בלבד */
window.TUNE = {
  3: {t0:52.28,m:"..........uuu.sss.OQ...s.s......uus.MNQQRPP......g..i..QUT.trss.LMMMMM.PQ.ggh...",lo:0.34,hi:0.80},
  5: {t0:67.51,m:".b....WW.hdcdgh.cccddbaaWW.VWbg.ddgg..cc...ddg..ikkkjkm.h.gg...gh.k.kmmmn..qnl.kg",lo:0.36,hi:0.80},
  6: {t0:57.44,m:"..npqg.gfgg..YYYYYY.....mm.m.mmcd..ZZ.YZ......agg..g..mn.nppqqrqqq.",lo:0.33,hi:0.80},
  10: {t0:33.19,m:".eeee.iijjjggcd.nnn.n.nn...on.iiigggVVVVVV......h..cdddd",lo:0.47,hi:0.75},
  14: {t0:105.75,m:"b.c....rrrrrr.rrddd.gg.ggggg.g..gg..ggg.......cbaaabb..bbaa......ffb...________",lo:0.41,hi:0.80},
  15: {t0:51.9,m:"....b.ccd..d......bbc.d.d...bc..g...g..glnopppppppoppppqqqqqq.......ed....dddd.ff",lo:0.51,hi:0.70},
  16: {t0:4.94,m:".....O...OOOOOOO....................TW.aa.cdggg.kkk.ll..gikkkkgggggggggggggg..",lo:0.45,hi:0.80},
  17: {t0:42.96,m:"kheeef..........gffgh.hgffefe......gillkkkkikklkgghggh...oo...eefeeddg",lo:0.59,hi:0.80},
  18: {t0:90.76,m:"ggggggggg.hg..._.___.k.k....k...k...._._gggg.ggggggg...kkkk_",lo:0.53,hi:0.80},
  21: {t0:58.52,m:".ggZb..fgAA.gggkjkkkkkkkklkkkikkffgfgfh.......fgg.aZgg.a..hgi",lo:0.51,hi:0.80},
  28: {t0:15.1,m:".......jjjj..eed.d.mTTSS..ighigikhh..jj.cd.dccdc.............jijik..dce....TTTShh.g.........x..0..0cc",lo:0.37,hi:0.80},
  30: {t0:7.6,m:"giiijj...gggg.....cccca.c..jjj.E....OOO..P..PQTT.VVV......opqroqqrpnnn.fiii.......gggg",lo:0.36,hi:0.80},
  33: {t0:201.9,m:"................u..u...PPPPQQ..XWWWWWVXjm.hkkk..ghgggggghhhg............lk.hjkkk.hgggg",lo:0.42,hi:0.80},
  34: {t0:37.8,m:"gggggggggggggggggggg..uuyy.W..WW...WWW.kk.gggggggg..aaY..lmoooWW....WWWW......o..",lo:0.35,hi:0.80},
  39: {t0:49.3,m:"dgg.y11..ggfce.fdb.........ccc.fgkk..fc.u.u.ihgg.mm.....mn..mmmmn.mln..bd......hhdc.gd",lo:0.39,hi:0.80},
  40: {t0:27.2,m:".....hh..Zbbccdfg.hhiiiigggggfhh.hhhhh.......XYccdd.d.d..dcc..ccaaaa.a...W....h..hhh.....nn",lo:0.55,hi:0.80},
  41: {t0:73.2,m:"........immmmmlmlmlk.kjljhg.....ikkjkkkkmm.fgggggggggggggggeffggfggfggg.lk.mml..bcbbcc",lo:0.43,hi:0.80}
};
/* כמה הזמזום קרוב למנגינה ששר הזמר בקטע. ההשוואה היא לטביעת גובה גסה שנמדדה מהשיר (TUNE.m), בלי תווים ובלי מילים.
   לא משנה באיזה גובה מזמזמים, ומותר להקדים או לאחר קצת. */
(root => {
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', STEP = .1;
  const open = s => Array.from(s, c => c === '.' ? null : ABC.indexOf(c) / 2), med = a => a.sort((x, y) => x - y)[a.length >> 1];
  /* hum.p = 50 נקודות בשנייה, at = השנייה בקטע שבה הזמזום מתחיל */
  function near(ref, p, at, slack = .6) {
    const R = open(ref), U = R.map(() => null); let best = { s: 0, lag: 0 }; const voiced = R.filter(x => x != null).length; if (!voiced) return best;
    for (let lag = -slack; lag <= slack + .001; lag += .05) {
      R.forEach((_, i) => { const k = Math.round((i * STEP - at - lag) * 50), v = []; for (let j = k; j < k + 5; j++) if (p[j] != null) v.push(p[j]); U[i] = v.length > 1 ? med(v) : null; });
      for (let t = 0; t < 12; t += .25) { let s = 0, n = 0; for (let i = 0; i < R.length; i++) { if (R[i] == null) continue; if (U[i] == null) { n += .45; continue; } n++; const e = Math.abs(((U[i] - R[i] + t + 6) % 12 + 12) % 12 - 6); s += Math.max(0, Math.min(1, (1.5 - e) / .8)); } s /= n; if (s > best.s) best = { s, lag, t }; }
    }
    return best;
  }
  /* 0..1. 0 = כמו שיר אחר לגמרי, 1 = כמו שהזמר עצמו יוצא כשהוא חוזר על הפזמון */
  const score = (id, p, when) => { const T = (root.TUNE || {})[id]; if (!T) return null; return Math.max(0, Math.min(1, (near(T.m, p, when - T.t0).s - T.lo) / (T.hi - T.lo))); };
  /* זמזום חופשי: לא יודעים מתי התחיל ובאיזו מהירות. מחפשים את המקום הכי דומה, ומשווים למה שיוצא מול שירים אחרים */
  function best(R, p) {
    const V = R.filter(x => x != null).length, need = Math.max(18, V * .5); let top = 0;
    for (const sp of [.8, .88, .95, 1, 1.06, 1.14, 1.25]) {
      const n = Math.floor(p.length * sp / 5), U = Array.from({ length: n }, (_, j) => { const k = Math.round(j * 5 / sp), v = []; for (let q = k; q < k + 5; q++) if (p[q] != null) v.push(p[q]); return v.length > 1 ? med(v) : null; });
      for (let o = -40; o < R.length - 20; o++) {
        const H = new Float32Array(24), a = Math.max(0, o), z = Math.min(R.length, o + n); let m = 0, c = 0;
        for (let i = a; i < z; i++) { if (R[i] == null) continue; if (U[i - o] == null) { m += .45; continue; } c++; const d = ((U[i - o] - R[i]) % 12 + 12) % 12 * 2; for (let t = 0; t < 24; t++) { let e = Math.abs(d - t); if (e > 12) e = 24 - e; e /= 2; if (e < 1.5) H[t] += e < .7 ? 1 : (1.5 - e) / .8; } }
        if (c < need) continue; const s = Math.max(...H) / (c + m); if (s > top) top = s;
      }
    }
    return top;
  }
  /* 15, 18: מנגינה כמעט על צליל אחד. בלי ספירה אי אפשר לזהות אותה בביטחון, ולכן לא שופטים */
  function free(id, p) {
    const T = root.TUNE || {}; if (!T[id] || id == 15 || id == 18) return null; const own = best(open(T[id].m), p), all = Object.keys(T).filter(k => k !== String(id)).map(k => best(open(T[k].m), p)).sort((a, b) => a - b), mid = all[all.length >> 1], far = all[Math.floor(all.length * .85)];
    free.last = { own, mid, far }; return Math.max(0, Math.min(1, (own - (mid + far) / 2) / Math.max(.15, .8 - (mid + far) / 2)));
  }
  root.Tune = { near, score, free, open };
})(typeof window === 'undefined' ? globalThis : window);
