/* Kanzleramt – Spiel-Engine. Die Spielzeit läuft 1:1 mit der echten Zeit. */
window.K = window.K || {};
(function (K) {
const H = 3600e3, D = 24 * H, W = 7 * D;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = s => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * s * .7; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const P = K.PARTIES, GK = Object.keys(K.GROUPS), IK = Object.keys(K.ISSUES), LK = Object.keys(K.LAENDER);
K.H = H; K.D = D; K.W = W; K.clamp = clamp;

/* ---------- Zeit ---------- */
let S = null;
K.now = () => Date.now() + (S && S.dev ? S.dev.off : 0);
const sod = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const at = (t, h, m = 0) => { const d = new Date(t); d.setHours(h, m, 0, 0); return d.getTime(); };
const isoWeek = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / D - 3 + (w1.getDay() + 6) % 7) / 7); };
const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const sundayNear = t => { const d = new Date(t); const wd = d.getDay(); d.setDate(d.getDate() + (wd === 0 ? 0 : wd < 4 ? -wd : 7 - wd)); d.setHours(0, 0, 0, 0); return d.getTime(); };
const nthWd = (y, m, wd, n) => { const d = new Date(y, m, 1); while (d.getDay() !== wd) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7 * (n - 1)); return d.getTime(); };
K.isoWeek = isoWeek; K.dkey = dkey; K.sod = sod; K.parseD = parseD;

const SIT = new Set([3, 4, 6, 7, 10, 11, 12, 16, 17, 19, 20, 24, 25, 26, 27, 37, 38, 40, 41, 42, 45, 46, 47, 49, 50]);
const BRW = new Set([6, 10, 12, 16, 20, 24, 27, 38, 42, 46, 48, 51]);
const EURW = new Set([12, 25, 43, 51]);
const ECBW = new Set([5, 10, 16, 23, 29, 36, 43, 50]);
const NOKAB = new Set([1, 31, 32, 33, 52, 53]);
K.isSitting = t => SIT.has(isoWeek(t));
K.isBR = t => BRW.has(isoWeek(t)) && new Date(t).getDay() === 5;
K.SLOTS = [[9, 'Vormittag'], [14, 'Nachmittag'], [19, 'Abend']];

/* nächster Termin eines Typs ab t */
function nextWhere(t, test, hour, min = 0, maxDays = 400) {
  let d = sod(t);
  for (let i = 0; i < maxDays; i++, d += D) { const x = at(d, hour, min); if (x >= t && test(d)) return x; }
  return null;
}
K.nextKab = t => nextWhere(t, d => new Date(d).getDay() === 3 && !NOKAB.has(isoWeek(d)), 9, 30);
K.nextBT = t => nextWhere(t, d => new Date(d).getDay() === 4 && SIT.has(isoWeek(d)), 15);
K.nextBR = t => nextWhere(t, d => new Date(d).getDay() === 5 && BRW.has(isoWeek(d)), 9, 30);

/* ---------- Spielstand ---------- */
function newGame(o) {
  const t = K.now(), y = new Date(t).getFullYear();
  S = {
    v: 2, created: t, last: t, dev: o.dev ? { off: 0 } : null,
    me: { name: o.name || 'Alexandra Brandt', titel: o.titel || 'Bundeskanzlerin', pop: 31, auth: 62, energie: 85, eu: 55 },
    bt: Object.assign({}, K.BT_START),
    poll: null, poll0: null, polls: [], pollHist: [],
    grp: {}, iss: {}, wings: {}, people: {}, laender: {}, rel: Object.assign({}, K.REL_START),
    coal: { trust: 58, bvp: 60, sdaProfil: 0, krise: 0, alive: true, minder: false },
    disc: { VU: 72, SDA: 62 },
    eco: { gap: -1.2, g: .6, pot: .4, u: 6.3, pi: 2.2, en: 100, ifo: 88.4, welt: 0, ecb: 2.0, yld: 2.7, avg: 1.75, gdp: 4450, debt: 2830, asyl: 7800, asylSh: 0, sv: .55 },
    ser: { u: [], pi: [], g: [], ifo: [], asyl: [], debt: [], ecb: [], approval: [], en: [] },
    mods: [], bud: null, laws: {}, dos: {}, inbox: [], cal: [], ag: [], news: [], log: [], flags: {}, used: {},
    partyMod: {}, media: -5, elect: {}, over: null, seq: 1, seen: t, lastDaily: sod(t)
  };
  GK.forEach(k => S.grp[k] = { a: 30, pol: 0, sh: 0 });
  IK.forEach(k => S.iss[k] = { perf: 42, pol: 0, sal: K.ISSUES[k].sal });
  S.iss.migr.perf = 38; S.iss.wirt.perf = 36; S.iss.staat.perf = 34; S.iss.vert.perf = 48; S.iss.rente.perf = 44;
  for (const w in K.WINGS) S.wings[w] = { mood: 60 };
  S.wings.vu_kons.mood = 50; S.wings.sda_pl.mood = 52; S.wings.sda_jus.mood = 45;
  for (const p in K.PEOPLE) { const x = K.PEOPLE[p]; S.people[p] = { rel: x.rel, amt: !!x.mini, mini: x.mini || null, n: x.n, r: x.r, p: x.p }; }
  for (const l in K.LAENDER) {
    const L = K.LAENDER[l];
    let next = parseD(L.last); const yrs = L.per;
    while (next <= t + 20 * D) { const d = new Date(next); d.setFullYear(d.getFullYear() + yrs); next = sundayNear(d.getTime()); }
    S.laender[l] = { coal: L.coal.slice(), mp: L.mp, mood: 0, res: Object.assign({}, L.res), next, visits: [] };
  }
  const bd = new Date(t); bd.setFullYear(bd.getFullYear() + 4); bd.setMonth(Math.min(bd.getMonth(), 8));
  S.elect.btw = sundayNear(bd.getTime()) + 18 * H;
  /* Haushalt: der laufende ist beschlossen, die Aufstellung des nächsten beginnt im März */
  const ep = {}; for (const k in K.BUDGET) ep[k] = K.BUDGET[k].b;
  const by = new Date(t).getMonth() >= 11 ? y + 1 : y;
  S.bud = { year: by, ep, draft: Object.assign({}, ep), extra: 0, oneoff: 0, stage: 'in_kraft', nextYear: by + 1, notlage: false, klage: null, nachtrag: 0 };
  const tg0 = issueTargets(); IK.forEach(i => S.iss[i].pol = S.iss[i].perf - tg0[i]);
  const want = { ren: 32, arb: 23, ang: 31, mit: 25, jun: 27, aka: 34, pre: 21 };
  GK.forEach(g => { S.grp[g].a = want[g]; S.grp[g].a0 = want[g]; S.grp[g].off = 0; S.grp[g].off = want[g] - groupTarget(g); });
  S.poll = calcPolls(); S.poll0 = Object.assign({}, S.poll); S.pollAvg = Object.assign({}, S.poll);
  K.EVENTS.forEach(e => S.used[e.id] = 0);
  // EU-Dossiers terminieren
  K.DOSSIERS.forEach((d, i) => {
    let vt = new Date(y, d.mon - 1, 1).getTime(); if (vt < t + 30 * D) vt = new Date(y + 1, d.mon - 1, 1).getTime();
    const tv = at(nthWd(new Date(vt).getFullYear(), d.mon - 1, 2, 3), 11);
    S.dos[d.id] = { t: tv, pos: null, lob: {}, done: false, res: null };
    push(tv - 21 * D, 'dosIn', { id: d.id }); push(tv, 'dos', { id: d.id });
  });
  for (const l in S.laender) push(S.laender[l].next + 18 * H, 'ltw', { l });
  push(S.elect.btw, 'btw', {});
  recordSeries(true);
  log('Sie werden im Bundestag mit 328 Stimmen zur ' + S.me.titel + ' gewählt. Die Koalition aus VU, BVP und SDA hat 12 Stimmen über der Mehrheit.');
  news('Nachrichten 20 Uhr', S.me.name + ' ist ' + S.me.titel, 'Der Bundestag hat ' + S.me.name + ' im ersten Wahlgang gewählt. Die Koalition aus Volksunion, Bayerischer Volkspartei und SDA hat 328 von 630 Sitzen.', 0);
  inbox({ kind: 'info', title: 'Lagebericht des Kanzleramts', text: 'Willkommen im Kanzleramt. Die Wirtschaft stagniert, die Nationale Bewegung liegt in Umfragen vorn, und die SDA erwartet sichtbare Erfolge. Der Koalitionsvertrag enthält 21 Vorhaben. Bringen Sie die ersten auf den Weg: Jeder Entwurf braucht Wochen im Ministerium, dann Kabinett, Bundesrat und Bundestag. Alles läuft in Echtzeit.', src: 'p_stern' });
  scheduleDay(sod(t), t);
  firstKoa(t);
  return S;
}
function firstKoa(t) { const x = nextWhere(t + D, d => new Date(d).getDay() === 2, 19); push(x, 'koa', {}); }
K.newGame = o => { S = newGame(o); K.S = S; if (K.localInit) K.localInit(); return S; };
K.load = s => { S = s; K.S = S; if (K.localInit && !S.probs) K.localInit(); return S; };
K.at = (t, h, m) => at(t, h, m || 0);

/* ---------- Agenda ---------- */
function push(t, k, d) {
  const e = { t: Math.max(t, S.last), k, d, id: S.seq++ };
  let i = S.ag.length; while (i > 0 && S.ag[i - 1].t > e.t) i--; S.ag.splice(i, 0, e); return e.id;
}
K.push = push;
function advance(to) {
  let guard = 0;
  while (guard++ < 20000) {
    const nd = S.lastDaily + D;
    const na = S.ag.length ? S.ag[0].t : Infinity;
    const nx = Math.min(nd, na);
    if (nx > to || S.over) break;
    S.last = nx;
    if (nx === nd && nd <= na) { S.lastDaily = nd; daily(nd); continue; }
    const e = S.ag.shift();
    try { handle(e); } catch (err) { console.error('Agenda', e.k, err); }
  }
  if (!S.over) S.last = Math.max(S.last, to);
}
K.advance = to => { advance(to); };

/* ---------- Hilfen ---------- */
function log(x) { S.log.push({ t: S.last, x }); if (S.log.length > 300) S.log.shift(); }
function news(src, h, x, tone, extra) { S.news.unshift(Object.assign({ t: S.last, src, h, x, tone: tone || 0, id: S.seq++ }, extra || {})); if (S.news.length > 90) S.news.pop(); }
function inbox(o) {
  const it = Object.assign({ id: S.seq++, t: S.last, read: false }, o);
  S.inbox.unshift(it);
  if (it.due) push(it.due, 'due', { id: it.id });
  if (S.inbox.length > 50) { const j = S.inbox.map(x => x.done || !x.o).lastIndexOf(true); if (j >= 0) S.inbox.splice(j, 1); }
  return it;
}
K.log = log; K.news = news; K.inbox = inbox;
const govApproval = () => GK.reduce((t, k) => t + K.GROUPS[k].w * S.grp[k].a, 0);
K.govApproval = govApproval;
const coalSeats = () => (S.coal.alive ? S.bt.VU + S.bt.BVP + S.bt.SDA : S.bt.VU + S.bt.BVP);
K.coalSeats = coalSeats;
const lawById = id => K.LAWS.find(l => l.id === id);
K.lawById = lawById;
const pname = id => (S.people[id] && S.people[id].n) || (K.PEOPLE[id] && K.PEOPLE[id].n) || id;
K.pname = pname;
function relp(id, v) { if (S.people[id]) S.people[id].rel = clamp(S.people[id].rel + v, 0, 100); else if (S.rel[id] != null) S.rel[id] = clamp(S.rel[id] + v, 0, 100); }
function minister(mini) { for (const p in S.people) if (S.people[p].amt && S.people[p].mini === mini) return p; return null; }
K.minister = minister;

/* ---------- Umfragen ---------- */
function calcPolls() {
  const v = {}; for (const p in P) v[p] = 0;
  const avgSal = IK.reduce((t, i) => t + S.iss[i].sal, 0) / IK.length;
  const govP = S.coal.alive ? ['VU', 'BVP', 'SDA'] : ['VU', 'BVP'];
  const fac = { VU: 1 + (S.me.pop - 31) * .008, BVP: 1 + (S.me.pop - 31) * .006 + (S.coal.bvp - 60) * .002, SDA: 1 + S.coal.sdaProfil * .012 - (S.coal.alive ? 0 : .05) };
  const oppW = {};
  for (const q in P) {
    if (govP.includes(q)) continue;
    let x = 0; const own = {};
    IK.forEach(i => { const o = K.ISSUES[i].own[q] || 0; if (o) x += o * (S.iss[i].sal / avgSal) * (45 - S.iss[i].perf) / 45 * .35; });
    if (S.oppX0 && S.oppX0[q] != null) x -= S.oppX0[q]; else { S.oppX0 = S.oppX0 || {}; S.oppX0[q] = x; x = 0; }
    oppW[q] = Math.exp(clamp(x, -1.2, 1.5));
  }
  GK.forEach(g => {
    const G = K.GROUPS[g], a = S.grp[g].a - S.grp[g].a0, m = clamp(1 + a * .013, .45, 1.9);
    let gs = 0; const sh = {};
    govP.forEach(p => { sh[p] = (G.base[p] || 0) * m * fac[p]; gs += sh[p]; });
    gs = Math.min(gs, .85);
    let ow = 0; const os = {};
    for (const q in oppW) { os[q] = (G.base[q] || 0) * oppW[q]; ow += os[q]; }
    const tot = govP.reduce((t, p) => t + sh[p], 0);
    govP.forEach(p => v[p] += G.w * sh[p] * (gs / tot) * 100);
    for (const q in os) v[q] += G.w * (1 - gs) * os[q] / ow * 100;
  });
  for (const p in S.partyMod) v[p] = Math.max(.3, v[p] + S.partyMod[p]);
  const sum = Object.values(v).reduce((a, b) => a + b, 0); for (const p in v) v[p] = v[p] * 100 / sum;
  return v;
}
K.calcPolls = () => calcPolls();

/* ---------- Tagesablauf ---------- */
function daily(t) {
  scheduleDay(t, t);
  const d = new Date(t);
  // Kraft
  S.me.energie = clamp(S.me.energie + 14, 0, 100);
  if (d.getDate() === 1) monthStep(t);
  if (d.getDay() === 1) weekStep(t);
  dayStep();
  if (K.localDaily) K.localDaily(t);
}
function scheduleDay(t, from) {
  const d = new Date(t), wd = d.getDay(), wk = isoWeek(t), dom = d.getDate(), mon = d.getMonth();
  const add = (h, m, k, x) => { const tt = at(t, h, m); if (tt >= from) push(tt, k, x || {}); };
  if (wd === 3 && !NOKAB.has(wk)) add(9, 30, 'kab');
  if (wd === 4 && SIT.has(wk)) add(15, 0, 'bt');
  if (wd === 5 && BRW.has(wk)) add(9, 30, 'br');
  if (wd === 5 && EURW.has(wk)) add(16, 0, 'eur');
  if (wd === 4 && ECBW.has(wk)) add(14, 15, 'ezb');
  if (dom === 1 || (dom <= 3 && wd === 1)) { if (!S.flags['al' + mon]) { S.flags['al' + mon] = 1; add(10, 0, 'rel', { x: 'al' }); } }
  if (dom === 2) S.flags['al' + ((mon + 11) % 12)] = 0;
  if (dom === 29) add(14, 0, 'rel', { x: 'vpi' });
  if (dom === 24) add(10, 0, 'rel', { x: 'ifo' });
  if (dom === 12) add(11, 0, 'rel', { x: 'asyl' });
  if (dom === 30 && [0, 3, 6, 9].includes(mon)) add(8, 0, 'rel', { x: 'bip' });
  if (wd >= 1 && wd <= 5) add(12, 0, 'poll', { i: (wd - 1) % K.INSTITUTES.length });
  // Haushaltskalender
  const y = d.getFullYear();
  if (t === sod(nthWd(y, 2, 3, 2))) add(9, 30, 'bud', { s: 'eckwerte' });
  if (t === sod(nthWd(y, 6, 3, 1))) add(9, 30, 'bud', { s: 'regE' });
  if (t === sod(nthWd(y, 8, 2, 3))) add(10, 0, 'bud', { s: 'bt1' });
  if (t === sod(nthWd(y, 10, 4, 2))) add(20, 0, 'bud', { s: 'bereinigung' });
  if (t === sod(nthWd(y, 10, 5, 4))) add(11, 0, 'bud', { s: 'beschluss' });
  if (t === sod(nthWd(y, 11, 5, 2))) add(9, 30, 'bud', { s: 'br' });
  if (mon === 0 && dom === 1) add(0, 5, 'bud', { s: 'neujahr' });
  if (t === sod(nthWd(y, 4, 4, 2)) || t === sod(nthWd(y, 9, 4, 4))) add(15, 0, 'steuer');
  if (mon === 11 && dom === 31) add(19, 0, 'neujahr');
  // Zufallsereignisse
  const pr = (wd === 0 || wd === 6) ? .22 : .42;
  if (Math.random() < pr) { const ev = chooseEvent(d); if (ev) add(Math.floor(rnd(7, 20)), Math.floor(rnd(0, 59)), 'ev', { id: ev.id }); }
  // Termine des Tages auflösen
  S.cal.filter(c => c.day === dkey(t) && !c.done).forEach(c => add(K.SLOTS[c.slot][0] + 2, 0, 'appt', { id: c.id }));
}
function chooseEvent(d) {
  const mon = d.getMonth() + 1;
  const pool = K.EVENTS.filter(e => {
    if (e.once && S.used[e.id]) return false;
    if (S.used[e.id] && S.last - S.used[e.id] < 120 * D) return false;
    if (e.mon && !e.mon.includes(mon)) return false;
    if (e.cond) { try { if (!e.cond(S)) return false; } catch (x) { return false; } }
    return true;
  });
  if (!pool.length) return null;
  let tot = pool.reduce((a, e) => a + e.w, 0), r = Math.random() * tot;
  for (const e of pool) { r -= e.w; if (r <= 0) return e; }
  return pool[0];
}
function issueTargets() {
  const e = S.eco, vertQ = budVal('vert') / e.gdp * 100;
  return {
    wirt: 50 + (e.g - .6) * 10 - (e.u - 6.3) * 7 + (e.ifo - 88) * .7,
    preise: 52 - (e.pi - 2) * 10 - (e.en - 100) * .35,
    migr: 46 - (e.asyl - 7800) / 450,
    rente: 44, vert: 44 + (vertQ - 2.4) * 8, energie: 46 - (e.en - 100) * .5,
    sozial: 44, gesund: 42, wohnen: 38, klima: 42, sicher: 46, bildung: 40, staat: 34 + (e.sv - .55) * 30
  };
}
function groupTarget(g) {
  const G = K.GROUPS[g], s = S.grp[g]; let num = 0, den = 0;
  IK.forEach(i => { const w = (G.prio[i] || .3) * S.iss[i].sal; num += w * S.iss[i].perf; den += w; });
  return 30 + (num / den - 42) * 1.0 + s.pol + s.sh + (s.off || 0) + (S.me.pop - 31) * .15 + S.media * .05;
}
function dayStep() {
  const tgt = issueTargets();
  IK.forEach(i => { const s = S.iss[i]; const tg = clamp(tgt[i] + s.pol, 5, 95); s.perf += .05 * (tg - s.perf); s.sal += .02 * (K.ISSUES[i].sal - s.sal); });
  GK.forEach(g => { const s = S.grp[g]; s.a = clamp(s.a + .06 * (groupTarget(g) - s.a), 3, 90); s.sh *= .97; });
  const ga = govApproval();
  S.me.pop = clamp(S.me.pop + .05 * ((31 + (ga - 30) * .7 + S.media * .12 + (S.me.popB || 0)) - S.me.pop), 5, 85);
  S.me.popB = (S.me.popB || 0) * .97;
  S.media = clamp(S.media * .95 + (ga - 30) * .05, -60, 60);
  for (const p in S.partyMod) S.partyMod[p] *= .985;
  // Autorität
  const vuP = (S.poll.VU + S.poll.BVP) - (S.poll0.VU + S.poll0.BVP);
  S.me.auth = clamp(S.me.auth + .03 * ((60 + vuP * 2 + (S.me.pop - 31) * .5) - S.me.auth), 0, 100);
  if (S.me.energie < 15 && Math.random() < .12) patzer();
  // Landesstimmung zerfällt
  for (const l in S.laender) S.laender[l].mood *= .99;
  S.poll = calcPolls();
  if (S.me.auth < 15) { S.flags.putsch = (S.flags.putsch || 0) + 1; if (S.flags.putsch === 10) putschEvent(); } else S.flags.putsch = 0;
}
function patzer() {
  S.me.popB = (S.me.popB || 0) - 3; S.media -= 6;
  news('BLITZ', 'Übermüdet? ' + S.me.titel + ' verwechselt Länder im Interview', 'Bei einem Termin in Erfurt sprach ' + S.me.name + ' zweimal von Sachsen. Das Kanzleramt verweist auf einen langen Arbeitstag.', -2);
  log('Patzer aus Erschöpfung. Ihre Kraft ist fast aufgebraucht.');
}
function putschEvent() {
  inbox({ kind: 'ev', title: 'Revolte in der Fraktion', cat: 'Partei', text: 'Ihre Autorität ist am Boden. Im Präsidium wird offen über einen Wechsel an der Spitze gesprochen. Hendrik Wüllner aus NRW steht bereit.', due: S.last + 72 * H, def: 1,
    o: [{ t: 'Vertrauensfrage in der Fraktion', d: 'Alles auf eine Karte.', fx: { chance: { p: .55, ok: { auth: 25, pop: 2 }, fail: { over: 'putsch' } } } },
        { t: 'Zurücktreten', d: 'Sie übergeben das Amt.', fx: { over: 'ruecktritt' } }] });
}
function weekStep(t) {
  // Wochenmittel der Umfragen
  const rec = S.polls.filter(p => p.t > t - 14 * D);
  if (rec.length) { const avg = {}; for (const p in P) avg[p] = rec.reduce((a, r) => a + r.v[p], 0) / rec.length; S.pollAvg = avg; }
  S.pollHist.push({ t, v: Object.assign({}, S.pollAvg) }); if (S.pollHist.length > 240) S.pollHist.shift();
  // Koalitionsklima
  const sdaRel = (S.people.p_wendel.rel - 50) * .02;
  S.coal.trust = clamp(S.coal.trust + sdaRel - (S.poll.SDA < 13 ? .8 : 0) + (S.coal.sdaProfil > 3 ? .4 : 0), 0, 100);
  S.coal.bvp = clamp(S.coal.bvp + (S.people.p_hartinger.rel - 50) * .02 - (S.iss.migr.perf < 35 ? .6 : 0), 0, 100);
  S.disc.VU = clamp(S.disc.VU + .1 * ((50 + S.me.auth * .4) - S.disc.VU), 20, 95);
  S.disc.SDA = clamp(S.disc.SDA + .1 * ((30 + S.coal.trust * .5) - S.disc.SDA), 20, 95);
  for (const w in S.wings) S.wings[w].mood = clamp(S.wings[w].mood + .05 * (55 - S.wings[w].mood), 0, 100);
  if (S.coal.alive && S.coal.trust < 22 && !S.flags.krise) koaKrise();
  if (S.coal.alive && S.coal.trust < 8) koaBruch('SDA');
  recordWeek();
}
function recordWeek() { S.ser.approval.push([S.last, Math.round(govApproval() * 10) / 10, Math.round(S.me.pop * 10) / 10]); if (S.ser.approval.length > 260) S.ser.approval.shift(); }

/* ---------- Wirtschaft ---------- */
function budVal(k) { return S.bud.ep[k] * S.eco.gdp / 4450; }
function bilanz(ep, draft) {
  ep = ep || S.bud.ep; const e = S.eco, k = e.gdp / 4450;
  let aus = 0; for (const x in ep) aus += ep[x] * k;
  aus += S.bud.extra * k + (draft ? 0 : (S.bud.oneoff || 0));
  const zins = e.debt * .62 * e.avg / 100;
  const ein = 427 * k * (1 + (S.flags.steuerPlus || 0) / 100);
  const nka = aus + zins - ein;
  const vert = ep.vert * k, ausn = Math.max(0, vert - .01 * e.gdp);
  const konj = clamp(-(e.gap || 0) * .5, -1, 1.5) / 100 * e.gdp;
  const erlaubt = .0035 * e.gdp + ausn + konj + (S.flags.sbreform ? .01 * e.gdp : 0);
  const sv = 41.7 * e.sv;
  return { aus: aus + zins, zins, ein, nka, erlaubt, luecke: nka - erlaubt, quote: nka / e.gdp * 100, sv, maast: (nka + sv + .008 * e.gdp) / e.gdp * 100, konj };
}
K.bilanz = (ep, draft) => bilanz(ep, draft);
function modsSum(t) {
  const m = { pot: 0, u: 0, pi: 0, en: 0, asyl: 0, g: 0, sv: 0 };
  S.mods = S.mods.filter(x => !x.to || x.to > t);
  S.mods.forEach(x => { if (x.from <= t) for (const k in m) m[k] += x[k] || 0; });
  return m;
}
function monthStep(t) {
  const e = S.eco, m = modsSum(t), b = bilanz();
  e.sv = clamp(.55 + m.sv, .3, .95);
  const svSpent = 41.7 * e.sv;
  const fiscal = clamp((b.quote - 2.0) * .15, -.5, .6) + svSpent / e.gdp * 100 * .35;
  const conf = S.media / 100 * .2 + (govApproval() - 30) * .006;
  const vorl = S.bud.stage === 'vorlaeufig' ? -.25 : 0;
  const gT = e.pot + m.pot + fiscal + e.welt + m.g + conf + vorl - (e.en - 100) * .012 - (e.yld - 2.7) * .15 + gauss(.3);
  e.g = clamp(e.g + .3 * (gT - e.g), -5, 5);
  e.welt *= .88;
  const uStar = 6.1 + m.u;
  e.u = clamp(e.u + .05 * (uStar - e.u) - .025 * (e.g - .8) + gauss(.03), 3, 14);
  e.en = clamp(e.en + .15 * (100 + m.en - e.en) + gauss(1.5), 60, 220);
  const piT = 2 + .3 * (e.g - e.pot) + (e.en - 100) * .04 + m.pi;
  e.pi = clamp(e.pi + .25 * (piT - e.pi) + gauss(.12), -1, 12);
  e.ifo = clamp(88 + (e.g - .5) * 4 + e.welt * 3 + gauss(.8), 70, 105);
  const mon = new Date(t).getMonth();
  const season = [.85, .8, .9, .95, 1, 1, 1.05, 1.15, 1.2, 1.25, 1.15, .9][mon];
  e.asyl = Math.round(clamp(7800 * season * (1 + m.asyl / 100) * (1 + e.asylSh), 2000, 40000));
  e.asylSh *= .7;
  e.yld = clamp(e.ecb + .6 + .02 * (e.debt / e.gdp * 100 - 63) + gauss(.05), 0, 8);
  e.avg += (e.yld - e.avg) * .012;
  e.gdp *= 1 + (e.g + e.pi) / 1200;
  e.debt += (b.nka - (S.bud.oneoff || 0)) / 12 + svSpent / 12 + e.gdp * .008 / 12;
  e.gap = clamp((e.gap || 0) + (e.g - e.pot) / 12, -5, 5);
  e.pot = .4;
  recordSeries();
  // Asyl & Energie verändern die Debatte
  S.iss.migr.sal = clamp(S.iss.migr.sal + (e.asyl - 7800) / 4000, 5, 35);
  S.iss.preise.sal = clamp(S.iss.preise.sal + (e.pi - 2.2) * .8, 4, 30);
  S.iss.wirt.sal = clamp(S.iss.wirt.sal + (.5 - e.g) * .6, 8, 32);
  // Landtagswahlkampf-Hinweise
  for (const l in S.laender) { const L = S.laender[l]; if (L.next - t < 62 * D && L.next - t > 30 * D && !L.hint) { L.hint = 1; inbox({ kind: 'info', title: 'Wahlkampf in ' + K.LAENDER[l].n, text: 'In ' + K.LAENDER[l].n + ' wird am ' + fmtDay(L.next) + ' gewählt. Besuche vor Ort helfen Ihrer Partei. Planen Sie Termine im Kalender.', src: 'p_brunner' }); } }
}
function recordSeries(init) {
  const e = S.eco, t = S.last, mon = new Date(t).getMonth();
  const seas = [.45, .45, .25, .05, -.1, -.15, .05, .05, -.15, -.25, -.25, -.05][mon];
  const uh = e.u + seas;
  S.ser.u.push([t, Math.round(uh * 10) / 10, Math.round(uh * .465 * 1000) / 1000]);
  S.ser.pi.push([t, Math.round(e.pi * 10) / 10]);
  S.ser.g.push([t, Math.round(e.g * 10) / 10]);
  S.ser.ifo.push([t, Math.round(e.ifo * 10) / 10]);
  S.ser.asyl.push([t, e.asyl]);
  S.ser.debt.push([t, Math.round(e.debt / e.gdp * 1000) / 10]);
  S.ser.ecb.push([t, e.ecb]);
  S.ser.en.push([t, Math.round(e.en)]);
  for (const k in S.ser) if (S.ser[k].length > 72) S.ser[k].shift();
}
const fmt = (v, d = 1) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDay = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
K.fmt = fmt; K.fmtDay = fmtDay;

/* ---------- Ereignis-Handler ---------- */
function handle(e) {
  const d = e.d || {};
  switch (e.k) {
    case 'kab': return kabinett();
    case 'bt': return bundestag();
    case 'br': return bundesrat();
    case 'eur': return gipfel();
    case 'ezb': return ezb();
    case 'rel': return release(d.x);
    case 'poll': return publishPoll(d.i);
    case 'ev': return eventArrives(d.id);
    case 'due': return dueInbox(d.id);
    case 'appt': return resolveAppt(d.id);
    case 'law': return lawTimer(d.id, d.st);
    case 'eff': return lawEffect(d.id);
    case 'koa': return koaSitzung();
    case 'bud': return budgetStage(d.s);
    case 'steuer': return steuerschaetzung();
    case 'neujahr': S.me.popB = (S.me.popB || 0) + 1.5; news('Nachrichten 20 Uhr', 'Neujahrsansprache: ' + S.me.titel + ' ruft zu Zuversicht auf', 'In ihrer Ansprache warb ' + S.me.name + ' für Geduld bei den Reformen.', 1); return;
    case 'dosIn': return dossierIn(d.id);
    case 'dos': return dossierVote(d.id);
    case 'ltw': return landtagswahl(d.l);
    case 'btw': return bundestagswahl(false);
    case 'vgUrteil': return vgUrteil(d.id);
    case 'neuwahl': return bundestagswahl(true);
    default: if (K.HANDLERS && K.HANDLERS[e.k]) return K.HANDLERS[e.k](d, e);
  }
}

/* Kabinett: jeden Mittwoch */
function kabinett() {
  const ready = Object.entries(S.laws).filter(([id, L]) => L.st === 'kab');
  ready.forEach(([id, L]) => {
    const l = lawById(id);
    lawHist(L, 'Kabinett beschließt den Gesetzentwurf.');
    if (L.frakt) { setStage(id, 'l1'); }
    else { L.st = 'br1'; L.brAfter = S.last + (L.eilig ? 3 : 6) * W - 2 * D; L.stT = S.last; }
    news(pick(K.OUTLETS), 'Kabinett bringt „' + l.t + '“ auf den Weg', l.d, 0, { law: id });
  });
  if (ready.length) log('Kabinett: ' + ready.map(([id]) => lawById(id).t).join(', ') + ' beschlossen.');
}
/* Bundestag: Donnerstag in Sitzungswochen */
function bundestag() {
  for (const id in S.laws) {
    const L = S.laws[id], l = lawById(id);
    if (L.st === 'l1') { lawHist(L, 'Erste Lesung im Bundestag, Überweisung in die Ausschüsse.'); L.st = 'aus'; L.ausN = 2 + Math.round(l.wo / 5) + (l.art === 'GG' ? 1 : 0); L.stT = S.last; continue; }
    if (L.st === 'aus') { L.ausN--; if (L.ausN === 1) anhoerung(id); if (L.ausN <= 0) { L.st = 'l23'; L.stT = S.last; lawHist(L, 'Ausschüsse haben beraten. Zweite und dritte Lesung in der nächsten Sitzungswoche.'); } continue; }
    if (L.st === 'l23' && L.stT < S.last - 2 * D) { if (L.vertagt) { L.vertagt = false; lawHist(L, 'Abstimmung wurde vertagt.'); continue; } btVote(id); continue; }
    if (L.st === 'va_bt') { btVote(id, true); }
  }
}
function anhoerung(id) {
  const l = lawById(id), L = S.laws[id];
  const neg = Object.entries(l.grp).filter(([g, v]) => v < 0).sort((a, b) => a[1] - b[1])[0];
  const pos = Object.entries(l.grp).filter(([g, v]) => v > 0).sort((a, b) => b[1] - a[1])[0];
  const txt = 'In der Anhörung zu „' + l.t + '“ ' + (neg ? 'warnen Vertreter der ' + K.GROUPS[neg[0]].n + ' vor Nachteilen' : 'gibt es wenig Kritik') + (pos ? ', Fürsprecher der ' + K.GROUPS[pos[0]].n + ' loben den Entwurf.' : '.');
  lawHist(L, 'Öffentliche Anhörung im Ausschuss.');
  news(pick(K.OUTLETS), 'Anhörung: Streit um „' + l.t + '“', txt, 0, { law: id });
}

/* ---------- Abstimmungen ---------- */
function stanceOf(l, p, L) {
  let s = l.st[p] != null ? l.st[p] : 0;
  if (L) { if (s < 0) s += (L.abs || 0) * .6; if (s > 0 && (L.abs || 0) > 1) s -= .4; }
  return s;
}
function btForecast(id, exact) {
  const l = lawById(id), L = S.laws[id] || {};
  const gov = S.coal.alive ? ['VU', 'BVP', 'SDA'] : ['VU', 'BVP'];
  let yes = 0, no = 0, ab = 0; const def = {};
  for (const w in K.WINGS) {
    const W_ = K.WINGS[w]; if (!gov.includes(W_.p)) continue;
    const seats = Math.round(W_.mdb * S.bt[W_.p] / K.BT_START[W_.p]);
    const ps = stanceOf(l, W_.p, L);
    let ws = l.fl[w] != null ? l.fl[w] : ps;
    if ((L.abs || 0) && ws < 0) ws += L.abs * .5;
    if (L.wdeal && L.wdeal[w]) ws += 1.2;
    const disc = W_.p === 'SDA' ? S.disc.SDA : S.disc.VU;
    let f = ws < 0 ? (-ws) * .09 * (1.7 - S.wings[w].mood / 100) * (1.5 - disc / 100) : 0;
    if (l.art === 'GG' && ws < 0) f *= 1.3;
    f = clamp(f, 0, .7);
    const d = exact ? Math.round(seats * f) : Math.round(seats * f);
    def[w] = d; yes += seats - d; no += Math.round(d * .6); ab += d - Math.round(d * .6);
  }
  const opp = {};
  for (const p in S.bt) {
    if (gov.includes(p) || p === 'SON') continue;
    const s = stanceOf(l, p, L) + (p === 'OEP' || p === 'LB' ? (L.oppDeal && L.oppDeal[p] ? 1.5 : 0) : 0);
    const n = S.bt[p];
    if (s >= 1.5) { yes += n; opp[p] = 'ja'; } else if (s >= .5) { ab += n; opp[p] = 'enth'; } else { no += n; opp[p] = 'nein'; }
  }
  no += S.bt.SON || 0;
  const need = l.art === 'GG' ? Math.ceil(K.BT_SIZE * 2 / 3) : null;
  const pass = need ? yes >= need : yes > no;
  const nbDecisive = opp.NB === 'ja' && pass && !(need ? yes - S.bt.NB >= need : yes - S.bt.NB > no);
  return { yes, no, ab, def, opp, pass, need, nbDecisive };
}
K.btForecast = btForecast;
function btVote(id, afterVA) {
  const l = lawById(id), L = S.laws[id];
  const f = btForecast(id, true);
  // Zufall bei Abweichlern
  const swing = Math.round(gauss(3));
  const yes = f.yes - Math.max(0, swing), no = f.no + Math.max(0, swing);
  const pass = f.need ? yes >= f.need : yes > no;
  L.btRes = { yes, no, ab: f.ab, t: S.last };
  const dsum = Object.values(f.def).reduce((a, b) => a + b, 0);
  if (pass) {
    lawHist(L, 'Bundestag stimmt zu: ' + yes + ' Ja, ' + no + ' Nein, ' + f.ab + ' Enthaltungen.' + (dsum ? ' ' + dsum + ' Abweichler aus der Koalition.' : ''));
    news('Nachrichten 20 Uhr', 'Bundestag beschließt „' + l.t + '“', yes + ' Abgeordnete stimmten dafür, ' + no + ' dagegen.' + (dsum > 4 ? ' Bemerkenswert: ' + dsum + ' Abgeordnete der Koalition verweigerten die Gefolgschaft.' : ''), 1, { law: id });
    if (f.nbDecisive) brandmauer(id);
    if (dsum > 8) { S.me.auth -= 3; S.media -= 3; }
    L.st = afterVA ? 'va_br' : 'br2'; L.stT = S.last; L.brAfter = S.last + 2 * W - 3 * D;
    S.me.auth = clamp(S.me.auth + 1, 0, 100);
  } else {
    L.st = 'fail'; L.stT = S.last;
    lawHist(L, 'Bundestag lehnt ab: ' + yes + ' Ja, ' + no + ' Nein. Das Gesetz ist gescheitert.');
    news('Hauptstadt-Kurier', 'Niederlage für die Regierung: „' + l.t + '“ scheitert im Bundestag', 'Der Koalition fehlten ' + (f.need ? f.need - yes : no - yes + 1) + ' Stimmen. Die Opposition spricht vom Anfang vom Ende.', -3, { law: id });
    S.me.auth = clamp(S.me.auth - 8, 0, 100); S.me.popB = (S.me.popB || 0) - 2; S.media -= 6;
    log('Abstimmungsniederlage im Bundestag: ' + l.t);
  }
}
function brandmauer(id) {
  const l = lawById(id);
  S.coal.trust -= 14; S.media -= 10; S.grp.aka.sh -= 5; S.grp.jun.sh -= 3; S.wings.vu_soz.mood -= 10;
  S.partyMod.NB = (S.partyMod.NB || 0) + .6;
  news('Der Zeitspiegel', 'Mehrheit nur mit der NB: Empörung über „' + l.t + '“', 'Erstmals hat ein Gesetz der Regierung nur dank der Stimmen der Nationalen Bewegung eine Mehrheit gefunden. Die SDA spricht von einem Tabubruch, Zehntausende demonstrieren.', -4);
  log('Brandmauer-Debatte: Gesetz nur mit Stimmen der NB beschlossen.');
}

/* Bundesrat */
const LANDTREU = { VU: .7, BVP: .7, SDA: .7 };
function landParty(l, p, law, L) {
  let s = stanceOf(law, p, L);
  if (S.coal.alive && LANDTREU[p]) { if (s >= 0) s = Math.max(s, .6) + LANDTREU[p] * .5; else if (L && (L.kv || L.koaOk)) s += .5; }
  if (law.lk) s -= law.lk / 4;
  if (law.land && ['BY', 'NI', 'MV', 'BB', 'SH', 'ST', 'TH', 'SN', 'RP'].includes(l)) s += .4;
  const mp = mpOf(l); if (mp && mp.p === p) s += (mp.rel - 50) / 45;
  s += S.laender[l].mood / 20;
  if (L && L.land && L.land[l]) s += L.land[l];
  if (L && (L.abs || 0)) s += L.abs * .4;
  return s;
}
function mpOf(l) { const L = S.laender[l]; const id = L.mp; return S.people[id] ? { id, n: S.people[id].n, p: S.people[id].p, rel: S.people[id].rel } : null; }
K.mpOf = mpOf;
function brForecast(id) {
  const law = lawById(id), L = S.laws[id] || {};
  let ja = 0, enth = 0, nein = 0; const lv = {};
  for (const l in S.laender) {
    const c = S.laender[l].coal, v = K.LAENDER[l].v;
    const ss = c.map(p => landParty(l, p, law, L));
    const mn = Math.min(...ss);
    let r = mn >= .5 ? 'ja' : mn < -.6 ? 'nein' : 'enth';
    lv[l] = { r, s: mn };
    if (r === 'ja') ja += v; else if (r === 'nein') nein += v; else enth += v;
  }
  const need = law.art === 'GG' ? 46 : 35;
  return { ja, enth, nein, lv, need, pass: law.art === 'E' ? nein < 35 : ja >= need };
}
K.brForecast = brForecast;
function bundesrat() {
  for (const id in S.laws) {
    const L = S.laws[id], l = lawById(id);
    if (L.st === 'br1' && S.last >= L.brAfter) {
      const f = brForecast(id);
      lawHist(L, 'Bundesrat nimmt Stellung (erster Durchgang): ' + (f.ja >= 35 ? 'überwiegend zustimmend.' : 'kritisch, ' + (69 - f.ja) + ' Stimmen mit Einwänden.'));
      setStage(id, 'l1');
    } else if ((L.st === 'br2' || L.st === 'va_br') && S.last >= L.brAfter) {
      const f = brForecast(id); L.brRes = { ja: f.ja, enth: f.enth, nein: f.nein, t: S.last };
      if (l.art === 'E') {
        if (f.nein >= 35 && L.st === 'br2') { L.st = 'va'; L.stT = S.last; lawHist(L, 'Bundesrat ruft den Vermittlungsausschuss an (' + f.nein + ' Stimmen).'); push(S.last + 5 * W, 'law', { id, st: 'va' }); news('Wirtschaftsblatt', 'Länder stoppen „' + l.t + '“ vorerst', 'Der Bundesrat hat den Vermittlungsausschuss angerufen. Ein Kompromiss wird Wochen dauern.', -1, { law: id }); }
        else if (f.nein >= 35) { const ok = btForecast(id).yes >= 316; if (ok) { lawHist(L, 'Bundesrat legt Einspruch ein, der Bundestag weist ihn mit Kanzlermehrheit zurück.'); toBP(id); } else { L.st = 'fail'; lawHist(L, 'Einspruch des Bundesrats, keine Kanzlermehrheit zur Zurückweisung. Gescheitert.'); news('Hauptstadt-Kurier', 'Aus für „' + l.t + '“', 'Die Koalition verfehlt die Kanzlermehrheit, um den Einspruch der Länder zurückzuweisen.', -3); S.me.auth -= 5; } }
        else { lawHist(L, 'Bundesrat lässt das Gesetz passieren.'); toBP(id); }
      } else {
        if (f.pass) { lawHist(L, 'Bundesrat stimmt zu: ' + f.ja + ' von 69 Stimmen.'); news('Nachrichten 20 Uhr', 'Bundesrat billigt „' + l.t + '“', f.ja + ' Stimmen dafür. Die Länder ' + Object.entries(f.lv).filter(([k, v]) => v.r === 'ja').map(([k]) => K.LAENDER[k].n).slice(0, 4).join(', ') + ' und weitere gaben den Ausschlag.', 1, { law: id }); toBP(id); }
        else if (L.st === 'br2') { L.st = 'va'; L.stT = S.last; lawHist(L, 'Keine Zustimmung im Bundesrat (' + f.ja + ' von ' + f.need + ' nötigen Stimmen). Der Vermittlungsausschuss wird angerufen.'); push(S.last + 5 * W, 'law', { id, st: 'va' }); news('Hauptstadt-Kurier', 'Länder blockieren „' + l.t + '“', 'Nur ' + f.ja + ' Stimmen im Bundesrat, nötig sind ' + f.need + '. Jetzt muss der Vermittlungsausschuss einen Kompromiss finden.', -2, { law: id }); S.me.auth -= 2; }
        else { L.st = 'fail'; lawHist(L, 'Auch nach dem Vermittlungsverfahren keine Mehrheit im Bundesrat. Gescheitert.'); news('Hauptstadt-Kurier', '„' + l.t + '“ endgültig gescheitert', 'Auch der Kompromiss fand im Bundesrat keine Mehrheit.', -3); S.me.auth -= 5; }
      }
    }
  }
}
function toBP(id) { const L = S.laws[id]; L.st = 'bp'; L.stT = S.last; push(S.last + rnd(8, 18) * D, 'law', { id, st: 'bp' }); }
function setStage(id, st) { const L = S.laws[id]; L.st = st; L.stT = S.last; }
function lawHist(L, x) { L.h.push([S.last, x]); }

/* Gesetz starten */
K.startLaw = (id, o) => {
  const l = lawById(id); if (S.laws[id] && !['fail', 'stop', 'aufg'].includes(S.laws[id].st)) return 'läuft';
  const mi = minister(l.mini), komp = mi ? (K.PEOPLE[mi] && K.PEOPLE[mi].komp) || 60 : 60;
  const L = { st: 'ref', stT: S.last, h: [], abs: 0, frakt: !!o.frakt, eilig: !!o.eilig, land: {}, wdeal: {}, oppDeal: {}, kv: !!l.kv, koaOk: !!l.kv, started: S.last, att: (S.laws[id] ? S.laws[id].att || 0 : 0) + 1 };
  S.laws[id] = L;
  const weeks = Math.max(2, l.wo * (1.35 - komp / 100) * (o.frakt ? .6 : 1));
  lawHist(L, (o.frakt ? 'Die Koalitionsfraktionen schreiben den Entwurf selbst, mit Hilfe des Ministeriums.' : 'Das Ministerium ' + K.MINIS[l.mini] + ' erarbeitet den Referentenentwurf.') + ' Geplant: ' + Math.round(weeks) + ' Wochen.');
  push(S.last + weeks * W, 'law', { id, st: 'ref' });
  if (o.eilig) { for (const x in S.laender) S.laender[x].mood -= 1.5; }
  log('Gesetzesvorhaben gestartet: ' + l.t);
  if (!l.kv) news(pick(K.OUTLETS), 'Kanzleramt plant „' + l.t + '“', 'Das Vorhaben steht nicht im Koalitionsvertrag. ' + (l.st.SDA < 0 ? 'Die SDA reagiert verärgert.' : 'Die Partner prüfen.'), 0, { law: id });
  if (!l.kv && l.st.SDA < 0) S.coal.trust -= 4;
  if (l.st.VU < 0) { S.me.auth -= 3 * -l.st.VU; for (const w in l.fl) if (l.fl[w] < 0 && S.wings[w]) S.wings[w].mood -= 4; news('Hauptstadt-Kurier', 'Unmut in der VU über „' + l.t + '“', 'Teile der eigenen Partei halten das Vorhaben für einen Bruch mit dem Programm.', -1, { law: id }); }
  return 'ok';
};
function lawTimer(id, st) {
  const L = S.laws[id]; if (!L || L.st !== st) return;
  const l = lawById(id);
  if (st === 'ref') {
    L.st = 'ressort'; L.stT = S.last;
    lawHist(L, 'Referentenentwurf liegt vor. Ressortabstimmung mit den anderen Ministerien.');
    const blockers = coalBlockers(l, L);
    if (blockers.length) {
      L.st = 'block'; L.blk = blockers;
      lawHist(L, 'Blockiert: ' + blockers.map(p => P[p].n).join(' und ') + ' trägt den Entwurf nicht mit. Klärung im Koalitionsausschuss nötig.');
      inbox({ kind: 'law', law: id, title: 'Blockade: ' + l.t, text: blockers.map(p => P[p].n).join(' und ') + ' verweigert die Zustimmung in der Ressortabstimmung. Legen Sie fest, wie Sie das im nächsten Koalitionsausschuss lösen wollen.', src: 'p_stern' });
      news('Hauptstadt-Kurier', 'Koalitionskrach um „' + l.t + '“', blockers.map(p => P[p].s).join(' und ') + ' blockiert das Vorhaben im Kabinett.', -2, { law: id });
      S.media -= 2;
    } else push(S.last + rnd(7, 16) * D, 'law', { id, st: 'ressort' });
  } else if (st === 'ressort') {
    L.st = 'kab'; L.stT = S.last; lawHist(L, 'Ressortabstimmung abgeschlossen. Der Entwurf geht ins nächste Kabinett.');
  } else if (st === 'va') {
    L.abs = (L.abs || 0) + 1; L.st = 'va_bt'; L.stT = S.last;
    if (l.lk > 0) { S.bud.extra += l.lk * .4; lawHist(L, 'Kompromiss im Vermittlungsausschuss: abgeschwächt, der Bund übernimmt einen Teil der Länderkosten (' + fmt(l.lk * .4) + ' Mrd. € pro Jahr).'); }
    else lawHist(L, 'Kompromiss im Vermittlungsausschuss: Das Gesetz wird abgeschwächt.');
    for (const x in S.laender) L.land[x] = (L.land[x] || 0) + .4;
  } else if (st === 'bp') {
    const vg = (l.vg || 0) * (1 - .2 * (L.abs || 0));
    if (vg > .4 && Math.random() < .2) { L.st = 'fail'; lawHist(L, 'Der Bundespräsident verweigert die Ausfertigung wegen verfassungsrechtlicher Bedenken.'); news('Nachrichten 20 Uhr', 'Bundespräsident stoppt „' + l.t + '“', 'Prof. Amsel unterschreibt das Gesetz nicht. Ein seltener, schwerer Schlag für die Regierung.', -4); S.me.auth -= 6; return; }
    L.st = 'in'; L.stT = S.last; const d = new Date(S.last); d.setMonth(d.getMonth() + 1, 1); d.setHours(0, 0, 0, 0); L.kraft = d.getTime();
    lawHist(L, 'Ausgefertigt und verkündet. Inkrafttreten am ' + fmtDay(L.kraft) + '.');
    news('Republik-Zeitung', '„' + l.t + '“ tritt in Kraft', 'Das Gesetz gilt ab ' + fmtDay(L.kraft) + '.', 1, { law: id });
    applyLaw(id);
  }
}
function coalBlockers(l, L) {
  if (!S.coal.alive) return [];
  const out = [];
  ['SDA', 'BVP'].forEach(p => {
    let s = stanceOf(l, p, L); if (L.kv || L.koaOk) s += 2;
    if (p === 'SDA') s += (S.coal.trust - 50) / 40; else s += (S.coal.bvp - 50) / 40;
    if (s < 0) out.push(p);
  });
  return out;
}
K.coalBlockers = id => coalBlockers(lawById(id), S.laws[id] || {});
function applyLaw(id) {
  const l = lawById(id), L = S.laws[id], f = 1 - .25 * (L.abs || 0);
  for (const g in l.grp) { S.grp[g].pol += l.grp[g] * f * .6; S.grp[g].sh += l.grp[g] * f * .4; }
  if (l.kosten) S.bud.extra += l.kosten * f;
  const from = L.kraft + (l.lag || 0) * 30 * D;
  if (l.eco) S.mods.push(Object.assign({ from, to: null, src: id }, Object.fromEntries(Object.entries(l.eco).map(([k, v]) => [k, v * f]))));
  push(from, 'eff', { id });
  // Profil der Partner
  if (l.st.SDA >= 2) S.coal.sdaProfil += 2; if (l.st.SDA < 0) S.coal.sdaProfil -= 1;
  if (l.st.BVP >= 2) S.coal.bvp = clamp(S.coal.bvp + 3, 0, 100);
  if (l.special === 'sb') S.flags.sbreform = 1;
  // Verfassungsgericht, EU
  const vg = (l.vg || 0) * f;
  if (vg && Math.random() < vg * .9) { const t = L.kraft + rnd(240, 540) * D; push(t, 'vgUrteil', { id }); L.klage = t; lawHist(L, 'Die Opposition kündigt eine Normenkontrollklage in Karlsruhe an.'); }
  if (l.eu && Math.random() < l.eu * .7) { S.me.eu -= 4; lawHist(L, 'Die EU-Kommission prüft ein Vertragsverletzungsverfahren.'); news('Republik-Zeitung', 'Brüssel prüft „' + l.t + '“', 'Die Kommission hat Zweifel, ob das Gesetz mit EU-Recht vereinbar ist.', -1); }
  log('In Kraft: ' + l.t);
}
function lawEffect(id) {
  const l = lawById(id), L = S.laws[id]; if (!L || L.st !== 'in') return;
  const f = 1 - .25 * (L.abs || 0);
  for (const i in l.iss) S.iss[i].pol += l.iss[i] * f;
  lawHist(L, 'Die Wirkung des Gesetzes ist jetzt spürbar.');
}
function vgUrteil(id) {
  if (id === '_haushalt') return haushaltsUrteil();
  const l = lawById(id), L = S.laws[id]; if (!L || L.st !== 'in') return;
  const p = (l.vg || 0) * (1 - .25 * (L.abs || 0));
  if (Math.random() < p * 1.1) {
    L.st = 'nichtig'; lawHist(L, 'Das Bundesverfassungsgericht erklärt das Gesetz für verfassungswidrig.');
    for (const i in l.iss) S.iss[i].pol -= l.iss[i] * .8;
    for (const g in l.grp) S.grp[g].pol -= l.grp[g] * .5;
    if (l.kosten) S.bud.extra -= l.kosten;
    S.mods = S.mods.filter(m => m.src !== id);
    news('Nachrichten 20 Uhr', 'Karlsruhe kippt „' + l.t + '“', 'Das Bundesverfassungsgericht hat das Gesetz für nichtig erklärt. Eine schwere Niederlage für die Regierung.', -5);
    S.me.auth -= 6; S.media -= 8;
  } else { lawHist(L, 'Das Bundesverfassungsgericht weist die Klage ab.'); news('Nachrichten 20 Uhr', 'Karlsruhe bestätigt „' + l.t + '“', 'Die Klage der Opposition ist gescheitert.', 2); S.me.auth += 3; }
}

/* Koalitionsausschuss */
function koaSitzung() {
  const t = S.last;
  const nt = nextWhere(at(t, 0) + 25 * D, d => new Date(d).getDay() === 2, 19); push(nt, 'koa', {});
  if (!S.coal.alive) return;
  const done = [];
  for (const id in S.laws) {
    const L = S.laws[id]; if (L.st !== 'block' || !L.plan) continue;
    const l = lawById(id), pl = L.plan;
    let ok = false, txt = '';
    const base = (S.coal.trust - 40) / 100 + (S.people.p_wendel.rel - 50) / 200 + (S.coal.bvp - 50) / 200;
    if (pl === 'abschw') { ok = Math.random() < .65 + base; if (ok) { L.abs = (L.abs || 0) + 1; txt = 'Einigung: Der Entwurf wird abgeschwächt.'; } }
    if (pl === 'paket') { ok = Math.random() < .8 + base; if (ok) { S.coal.trust += 2; S.flags.paketSchuld = (S.flags.paketSchuld || 0) + 1; txt = 'Einigung im Paket: Die Partner bekommen ein eigenes Vorhaben zugesagt.'; inbox({ kind: 'info', title: 'Zusage an die Partner', text: 'Im Koalitionsausschuss haben Sie zugesagt, ein Vorhaben der Partner zu starten. Starten Sie innerhalb von acht Wochen eines der SDA-Vorhaben (z. B. Tariftreue, Mietpreisbremse, Pflegereform), sonst leidet das Vertrauen.', src: 'p_stern' }); S.flags.paketBis = S.last + 56 * D; } }
    if (pl === 'macht') { ok = true; S.coal.trust -= 12; S.coal.bvp -= 4; S.me.auth += 2; txt = 'Sie setzen das Vorhaben per Richtlinienkompetenz durch. Die Partner sind tief verärgert.'; }
    if (pl === 'zurueck') { L.st = 'stop'; lawHist(L, 'Das Vorhaben wird zurückgezogen.'); done.push(l.t + ': zurückgezogen'); continue; }
    if (ok) { L.koaOk = true; L.blk = null; L.plan = null; L.st = 'kab'; L.stT = S.last; lawHist(L, txt); done.push(l.t + ': ' + txt); }
    else { L.plan = null; lawHist(L, 'Keine Einigung im Koalitionsausschuss.'); done.push(l.t + ': keine Einigung'); S.coal.trust -= 2; }
  }
  if (S.flags.paketBis && S.last > S.flags.paketBis) { S.flags.paketBis = 0; S.coal.trust -= 10; news('Hauptstadt-Kurier', 'SDA wirft Kanzleramt Wortbruch vor', 'Die zugesagten Vorhaben der SDA wurden nicht gestartet.', -2); }
  S.me.energie -= 8;
  const ga = Math.round(S.coal.trust);
  inbox({ kind: 'info', title: 'Koalitionsausschuss', text: (done.length ? done.join(' ') : 'Keine strittigen Vorhaben auf der Tagesordnung. Die Runde endet nach drei Stunden.') + ' Vertrauen der SDA: ' + ga + ' von 100, Loyalität der BVP: ' + Math.round(S.coal.bvp) + '.', src: 'p_stern' });
  log('Koalitionsausschuss getagt.');
}
K.planKoa = (id, plan) => { const L = S.laws[id]; if (L && L.st === 'block') { L.plan = plan; if (plan === 'paket') {} } };
K.callKoa = () => { const t = nextWhere(K.now() + 2 * H, d => true, 19); if (!S.ag.find(e => e.k === 'koa' && e.t - t < 3 * D)) push(t, 'koa', { extra: 1 }); S.me.energie -= 3; return t; };

function koaKrise() {
  S.flags.krise = 1;
  inbox({ kind: 'ev', cat: 'Koalition', title: 'Koalitionskrise', text: 'Wendel stellt ein Ultimatum: Ohne ein sichtbares Zeichen für die SDA werde seine Partei die Koalition verlassen. Die SDA liegt in Umfragen bei ' + fmt(S.poll.SDA) + ' Prozent.', due: S.last + 72 * H, def: 2,
    o: [{ t: 'Kabinettsumbildung zugunsten der SDA', d: 'Die SDA bekommt das Wirtschaftsministerium. Ihre eigene Partei murrt.', fx: { trust: 20, auth: -8, flag: 'umbildung', rel: { p_leutner: -20, p_wendel: 10 } } },
        { t: 'Zugeständnis bei der Rente', d: 'Sie sagen zu, das Rentenniveau dauerhaft zu sichern. Kostet 8 Mrd. € pro Jahr.', fx: { trust: 15, kosten: 8, wing: { vu_wirt: -10, vu_jung: -10 } } },
        { t: 'Hart bleiben', d: 'Es gibt keinen Grund für Extrawürste.', fx: { trust: -6, auth: 3, flag: 'kriseHart' } }] });
}
function koaBruch(p) {
  S.coal.alive = false; S.flags.krise = 2;
  news('Nachrichten 20 Uhr', 'Koalition zerbrochen: SDA verlässt die Regierung', 'Die SDA-Minister haben ihren Rücktritt erklärt. ' + S.me.titel + ' ' + S.me.name + ' führt eine Minderheitsregierung aus VU und BVP mit nur 208 Sitzen.', -5);
  for (const id in S.people) if (S.people[id].p === 'SDA' && S.people[id].amt) S.people[id].amt = false;
  log('Koalitionsbruch: Die SDA verlässt die Bundesregierung.');
  inbox({ kind: 'ev', cat: 'Koalition', title: 'Minderheitsregierung oder Neuwahl?', text: 'Ohne die SDA haben Sie 208 von 630 Sitzen. Jedes Gesetz braucht jetzt Stimmen aus der Opposition. Sie können die Vertrauensfrage stellen und so Neuwahlen herbeiführen.', due: S.last + 96 * H, def: 0,
    o: [{ t: 'Minderheitsregierung', d: 'Wechselnde Mehrheiten, ohne die NB.', fx: { auth: -5 } },
        { t: 'Vertrauensfrage, Neuwahl', d: 'Der Bundespräsident löst den Bundestag auf. Wahl in rund 70 Tagen.', fx: { neuwahl: 1 } }] });
}

/* ---------- Umfragen veröffentlichen ---------- */
function publishPoll(i) {
  const ins = K.INSTITUTES[i] || K.INSTITUTES[0];
  const v = {}; for (const p in P) v[p] = Math.max(.5, S.poll[p] + (ins.h[p] || 0) + gauss(.9));
  const sum = Object.values(v).reduce((a, b) => a + b, 0); for (const p in v) v[p] = Math.round(v[p] * 1000 / sum) / 10;
  const prev = S.polls.filter(p => p.n === ins.n).pop();
  S.polls.push({ t: S.last, n: ins.n, v }); if (S.polls.length > 80) S.polls.shift();
  const top = Object.entries(v).filter(([p]) => p !== 'SON').sort((a, b) => b[1] - a[1]);
  const vu = v.VU + v.BVP;
  let h = ins.n + ': ' + (top[0][0] === 'NB' && v.NB > vu ? 'NB vor der Union aus VU und BVP' : 'VU und BVP bei ' + fmt(vu) + ' Prozent');
  if (prev && v.SDA - prev.v.SDA <= -1.5) h = ins.n + ': SDA rutscht auf ' + fmt(v.SDA) + ' Prozent';
  if (v.LP < 5 && prev && prev.v.LP >= 5) h = ins.n + ': Liberale unter fünf Prozent';
  news('Umfrage', h, 'VU/BVP ' + fmt(vu) + ', NB ' + fmt(v.NB) + ', SDA ' + fmt(v.SDA) + ', ÖP ' + fmt(v.OEP) + ', LB ' + fmt(v.LB) + ', BfS ' + fmt(v.BFS) + ', LP ' + fmt(v.LP) + ' Prozent.', 0, { poll: 1 });
}

/* ---------- Konjunkturdaten ---------- */
function release(x) {
  const e = S.eco, s = S.ser;
  const last = (a, k = 1) => a[a.length - 1][k], prev = (a, k = 1) => a.length > 1 ? a[a.length - 2][k] : a[a.length - 1][k];
  if (x === 'al') { const n = last(s.u, 2), q = last(s.u); const d = n - prev(s.u, 2);
    news('Wirtschaftsblatt', 'Arbeitsmarkt: ' + fmt(n, 2) + ' Millionen Arbeitslose', 'Die Bundesagentur meldet eine Quote von ' + fmt(q) + ' Prozent, ' + (d > 0 ? fmt(d * 1000, 0) + '.000 mehr' : fmt(-d * 1000, 0) + '.000 weniger') + ' als im Vormonat (nicht saisonbereinigt).' + (n >= 3 && prev(s.u, 2) < 3 ? ' Damit ist die Marke von drei Millionen überschritten.' : ''), d > 0 ? -1 : 1, { data: 'u' }); }
  if (x === 'vpi') news('Wirtschaftsblatt', 'Inflation ' + (last(s.pi) > prev(s.pi) ? 'steigt' : last(s.pi) < prev(s.pi) ? 'sinkt' : 'stabil') + ' auf ' + fmt(last(s.pi)) + ' Prozent', 'Das Statistische Bundesamt meldet eine Teuerung von ' + fmt(last(s.pi)) + ' Prozent zum Vorjahresmonat. Energiepreisindex: ' + last(s.en) + '.', last(s.pi) > 3 ? -1 : 0, { data: 'pi' });
  if (x === 'ifo') news('Wirtschaftsblatt', 'Geschäftsklima ' + (last(s.ifo) >= prev(s.ifo) ? 'hellt sich auf' : 'trübt sich ein') + ': ' + fmt(last(s.ifo)) + ' Punkte', 'Die Unternehmen bewerten Lage und Aussichten ' + (last(s.ifo) >= prev(s.ifo) ? 'etwas besser' : 'schlechter') + ' als im Vormonat.', 0, { data: 'ifo' });
  if (x === 'asyl') news('Republik-Zeitung', fmt(last(s.asyl), 0) + ' Asylerstanträge im Vormonat', 'Das Bundesamt für Migration meldet ' + fmt(last(s.asyl), 0) + ' Erstanträge.' + (last(s.asyl) > 10000 ? ' Kommunen klagen über Überlastung.' : ''), last(s.asyl) > 10000 ? -1 : 0, { data: 'asyl' });
  if (x === 'bip') { const q = e.g / 4 + gauss(.12); S.eco.lastQ = q; news('Nachrichten 20 Uhr', 'Wirtschaft ' + (q < 0 ? 'schrumpft' : 'wächst') + ' um ' + fmt(Math.abs(q)) + ' Prozent', 'Das Bruttoinlandsprodukt ' + (q < 0 ? 'sank' : 'stieg') + ' im vergangenen Quartal um ' + fmt(Math.abs(q)) + ' Prozent gegenüber dem Vorquartal.' + (q < 0 && (S.flags.lastQneg) ? ' Damit steckt Deutschland in einer technischen Rezession.' : ''), q < 0 ? -2 : 1, { data: 'g' }); S.flags.lastQneg = q < 0; if (q < 0) S.iss.wirt.sal += 3; }
}
function ezb() {
  const e = S.eco, eu = .7 * e.pi + .3 * 2.1;
  const tgt = clamp(2 + 1.5 * (eu - 2) + .5 * (e.g - .8), 0, 5);
  let ch = 0; if (tgt - e.ecb > .2) ch = .25; if (tgt - e.ecb < -.2) ch = -.25;
  e.ecb = Math.round((e.ecb + ch) * 100) / 100;
  news('Wirtschaftsblatt', 'EZB ' + (ch > 0 ? 'erhöht' : ch < 0 ? 'senkt' : 'belässt') + ' den Leitzins' + (ch ? ' auf ' : ' bei ') + fmt(e.ecb, 2) + ' Prozent', 'Der EZB-Rat in Frankfurt begründet die Entscheidung mit der Inflation im Euroraum. Für den Bundeshaushalt bedeutet das ' + (ch > 0 ? 'höhere' : ch < 0 ? 'sinkende' : 'gleichbleibende') + ' Zinskosten.', 0);
}
function steuerschaetzung() {
  const d = (S.eco.g - .6) * 6 + gauss(3);
  S.flags.steuerPlus = clamp((S.flags.steuerPlus || 0) + d / 4.27 * .5, -6, 6);
  news('Wirtschaftsblatt', 'Steuerschätzung: ' + (d >= 0 ? fmt(d, 0) + ' Mrd. € mehr' : fmt(-d, 0) + ' Mrd. € weniger') + ' als geplant', 'Der Arbeitskreis Steuerschätzungen hat seine Prognose für Bund, Länder und Gemeinden ' + (d >= 0 ? 'angehoben' : 'gesenkt') + '.', d >= 0 ? 1 : -1);
}
function gipfel() {
  S.me.energie -= 15;
  const m = S.me.eu;
  news('Republik-Zeitung', 'EU-Gipfel in Brüssel', 'Die Staats- und Regierungschefs berieten über Wettbewerbsfähigkeit, Verteidigung und Migration. ' + (m > 60 ? S.me.titel + ' ' + S.me.name + ' gilt als einflussreiche Stimme.' : m < 40 ? 'Deutschland wirkte isoliert.' : ''), 0);
  log('Europäischer Rat in Brüssel.');
}

/* ---------- EU-Dossiers ---------- */
function dossierIn(id) {
  const D_ = K.DOSSIERS.find(x => x.id === id), d = S.dos[id];
  const k = D_.koal; const split = (k.VU >= 1 && k.SDA <= -1) || (k.SDA >= 1 && k.VU <= -1);
  inbox({ kind: 'eu', dos: id, title: 'Brüssel: ' + D_.t, text: D_.d + ' Abstimmung im Rat am ' + fmtDay(d.t) + '. ' + (split ? 'VU und SDA sind uneins. Ohne Einigung muss sich Deutschland enthalten.' : 'Legen Sie die deutsche Position fest.'), due: d.t - 2 * H, def: split ? 1 : (k.VU + k.SDA + k.BVP > 0 ? 0 : 2),
    o: [{ t: 'Deutschland stimmt zu', fx: { dpos: 'ja' } }, { t: 'Deutschland enthält sich', fx: { dpos: 'enth' } }, { t: 'Deutschland stimmt dagegen', fx: { dpos: 'nein' } }] });
}
function euForecast(id) {
  const D_ = K.DOSSIERS.find(x => x.id === id), d = S.dos[id];
  const res = {}; let ja = 0, pop = 0, nein = 0, npop = 0;
  for (const c in K.EU) {
    let v;
    if (c === 'DE') v = d.pos === 'ja' ? 1 : d.pos === 'nein' ? -1 : 0;
    else { v = D_.pos[c] != null ? D_.pos[c] : 0.4; if (d.lob[c]) v += d.lob[c]; }
    res[c] = v >= .5 ? 'ja' : v <= -.5 ? 'nein' : 'enth';
    if (res[c] === 'ja') { ja++; pop += K.EU[c][1]; } if (res[c] === 'nein') { nein++; npop += K.EU[c][1]; }
  }
  const pass = D_.abst === 'EIN' ? nein === 0 : (ja >= 15 && pop >= 65);
  return { res, ja, pop, nein, npop, pass };
}
K.euForecast = euForecast;
K.lobby = (id, c) => {
  const d = S.dos[id], D_ = K.DOSSIERS.find(x => x.id === id); if (!d || d.done || !d.pos || d.pos === 'enth') return null;
  const dir = d.pos === 'ja' ? 1 : -1, r = S.rel[c] != null ? S.rel[c] : 50;
  const p = clamp(.25 + (r - 50) / 100 + (S.me.eu - 50) / 150, .05, .85);
  const ok = Math.random() < p;
  d.lob[c] = (d.lob[c] || 0) + (ok ? dir * .8 : 0);
  S.me.energie -= 4;
  log('Telefonat mit ' + K.EU[c][0] + ' zu „' + D_.t + '“: ' + (ok ? 'Unterstützung zugesagt.' : 'keine Bewegung.'));
  return ok;
};
function dossierVote(id) {
  const D_ = K.DOSSIERS.find(x => x.id === id), d = S.dos[id];
  if (!d.pos) d.pos = 'enth';
  const f = euForecast(id); d.done = true; d.res = f;
  const fx = f.pass ? D_.ja : D_.nein;
  applyFx(Object.assign({}, fx, { bn: 0 }));
  const win = (d.pos === 'ja' && f.pass) || (d.pos === 'nein' && !f.pass);
  S.me.eu = clamp(S.me.eu + (d.pos === 'enth' ? -3 : win ? 3 : -2), 0, 100);
  news('Republik-Zeitung', 'EU-Rat: ' + D_.t + (f.pass ? ' beschlossen' : ' gescheitert'), (D_.abst === 'EIN' ? 'Einstimmigkeit nötig. ' : '') + f.ja + ' Staaten mit ' + fmt(f.pop) + ' Prozent der EU-Bevölkerung stimmten zu. Deutschland ' + (d.pos === 'ja' ? 'stimmte zu' : d.pos === 'nein' ? 'stimmte dagegen' : 'enthielt sich') + '.' + (d.pos === 'enth' ? ' In Brüssel spottet man erneut über das „German vote“.' : ''), win ? 1 : -1);
  log('EU-Abstimmung „' + D_.t + '“: ' + (f.pass ? 'angenommen' : 'abgelehnt') + '.');
}

/* ---------- Haushalt ---------- */
function budgetStage(s) {
  const B = S.bud, ny = new Date(S.last).getFullYear() + 1;
  if (s === 'neujahr') {
    B.oneoff = 0;
    if (B.stage === 'beschlossen') { B.ep = Object.assign({}, B.draft); B.year = new Date(S.last).getFullYear(); B.stage = 'in_kraft'; B.oneoff = 0; log('Der Haushalt ' + B.year + ' tritt in Kraft.'); }
    else if (B.stage !== 'in_kraft') { B.stage = 'vorlaeufig'; news('Hauptstadt-Kurier', 'Kein Haushalt: Vorläufige Haushaltsführung', 'Der Bund darf nur noch gesetzlich verpflichtende Ausgaben leisten. Neue Investitionen liegen auf Eis.', -4); S.me.auth -= 6; }
    return;
  }
  if (s === 'eckwerte') { B.stage = 'eckwerte'; B.nextYear = ny; B.draft = Object.assign({}, B.ep);
    inbox({ kind: 'bud', title: 'Eckwerte für den Haushalt ' + ny, text: 'Der Finanzminister legt in vier Wochen die Eckwerte vor. Legen Sie im Bereich Wirtschaft die Ausgaben der Ressorts fest. Jede Kürzung verärgert den Minister, jede Lücke den Finanzminister. Kabinettsbeschluss des Regierungsentwurfs Anfang Juli.', src: 'p_wendel' }); return; }
  if (s === 'regE') { if (B.stage !== 'eckwerte' && B.stage !== 'regE') return; B.stage = 'regE';
    const b = bilanz(B.draft, 1), gap = b.luecke;
    for (const k in B.draft) { const mi = minister(K.BUDGET[k].mini); if (mi) relp(mi, clamp((B.draft[k] - B.ep[k]) / Math.max(1, B.ep[k]) * 80, -15, 10)); }
    if (gap > 5) { S.coal.trust -= 4; relp('p_wendel', -6); }
    news('Nachrichten 20 Uhr', 'Kabinett beschließt Haushaltsentwurf ' + B.nextYear, 'Ausgaben ' + fmt(b.aus, 0) + ' Mrd. €, Neuverschuldung ' + fmt(b.nka, 0) + ' Mrd. €.' + (gap > 0 ? ' Der Bundesrechnungshof sieht eine Lücke von ' + fmt(gap, 0) + ' Mrd. € zur Schuldenbremse.' : ''), gap > 0 ? -1 : 0); return; }
  if (s === 'bt1') { if (B.stage !== 'regE') return; B.stage = 'bt1'; news('Hauptstadt-Kurier', 'Haushaltswoche: Generaldebatte im Bundestag', 'Oppositionsführerin Kallweit wirft der Regierung „Schuldenpolitik ohne Plan“ vor.', 0); S.me.energie -= 10; return; }
  if (s === 'bereinigung') { if (B.stage !== 'bt1') return; B.stage = 'bereinigung';
    inbox({ kind: 'ev', cat: 'Haushalt', title: 'Bereinigungssitzung im Haushaltsausschuss', text: 'Die Haushälter der Koalition wollen in der Nachtsitzung 3,5 Mrd. € für eigene Projekte: Kitas, Straßen in ihren Wahlkreisen, Kulturförderung.', due: S.last + 10 * H, def: 0,
      o: [{ t: 'Zustimmen', d: 'Die Fraktionen sind zufrieden, die Lücke wächst.', fx: { budAdd: 3.5, wing: { vu_mitte: 5, sda_mitte: 5, sda_pl: 4 }, auth: 1 } },
          { t: 'Nur die Hälfte', d: 'Kompromiss.', fx: { budAdd: 1.7, wing: { vu_mitte: 1 } } },
          { t: 'Ablehnen', d: 'Haushaltsdisziplin.', fx: { wing: { vu_mitte: -5, sda_pl: -5, sda_mitte: -4 }, rel: { p_wendel: 4 } } }] }); return; }
  if (s === 'beschluss') { if (!['bereinigung', 'bt1'].includes(B.stage)) return;
    const b = bilanz(B.draft, 1);
    B.stage = 'beschlossen';
    news('Nachrichten 20 Uhr', 'Bundestag beschließt Haushalt ' + B.nextYear, 'Ausgaben ' + fmt(b.aus, 0) + ' Mrd. €, davon ' + fmt(b.zins, 0) + ' Mrd. € Zinsen. Neuverschuldung ' + fmt(b.nka, 0) + ' Mrd. €.', 0);
    if (b.luecke > .003 * S.eco.gdp && Math.random() < .55) { const t = S.last + rnd(150, 300) * D; push(t, 'vgUrteil', { id: '_haushalt' }); B.klage = t; news('Der Zeitspiegel', 'Opposition klagt gegen Haushalt', 'NB und LB halten die Kreditaufnahme für verfassungswidrig und ziehen nach Karlsruhe.', -2); }
    return; }
  if (s === 'br') { if (B.stage === 'beschlossen') log('Bundesrat lässt den Haushalt passieren.'); }
}
K.setDraft = (k, v) => { if (S.bud.stage !== 'eckwerte') return; S.bud.draft[k] = v; };
function haushaltsUrteil() {
  S.bud.klage = null;
  if (Math.random() < .55) {
    for (const k in S.bud.ep) S.bud.ep[k] *= .97;
    S.me.auth -= 8; S.media -= 10; S.coal.trust -= 6; S.eco.welt -= .2;
    news('Nachrichten 20 Uhr', 'Karlsruhe: Haushalt verfassungswidrig', 'Das Bundesverfassungsgericht erklärt die Kreditaufnahme für nichtig. Der Finanzminister verhängt eine Haushaltssperre, alle Ressorts müssen 3 Prozent kürzen.', -5);
    log('Urteil des Verfassungsgerichts: Haushalt nichtig, Haushaltssperre.');
  } else { news('Nachrichten 20 Uhr', 'Karlsruhe billigt Haushalt', 'Die Klage gegen die Kreditaufnahme ist gescheitert.', 2); S.me.auth += 3; }
}

/* ---------- Ereignisse und Posteingang ---------- */
function eventArrives(id) {
  const ev = K.EVENTS.find(e => e.id === id); if (!ev) return;
  S.used[id] = S.last;
  inbox({ kind: 'ev', ev: id, cat: ev.cat, title: ev.t, text: ev.d, due: S.last + ev.fr * H, def: ev.def, o: ev.o.map(o => ({ t: o.t, d: o.d, fx: o.fx })) });
  news(pick(K.OUTLETS), ev.t, ev.d, -1, { ev: id });
}
K.decide = (id, i, auto) => {
  const it = S.inbox.find(x => x.id === id); if (!it || it.done) return;
  it.done = true; it.read = true; it.choice = i; it.auto = !!auto;
  const o = it.o && it.o[i]; if (!o) return;
  applyFx(o.fx || {}, it);
  it.o = it.o.map(x => ({ t: x.t, d: x.d }));
  log((auto ? 'Ohne Ihre Entscheidung (Frist abgelaufen): ' : 'Entscheidung: ') + it.title + ' → ' + o.t);
  if (auto) { S.me.auth -= 1; S.media -= 1; }
};
function dueInbox(id) { const it = S.inbox.find(x => x.id === id); if (it && !it.done && it.o) K.decide(id, it.def || 0, true); }
function applyFx(f, it) {
  if (f.chance) { const ok = Math.random() < f.chance.p; applyFx(ok ? f.chance.ok : f.chance.fail, it); log(ok ? 'Es hat geklappt.' : 'Es hat nicht geklappt.'); }
  if (f.iss) for (const i in f.iss) S.iss[i].perf = clamp(S.iss[i].perf + f.iss[i], 0, 100);
  if (f.sal) for (const i in f.sal) S.iss[i].sal = clamp(S.iss[i].sal + f.sal[i], 1, 40);
  if (f.grp) for (const g in f.grp) { S.grp[g].sh += f.grp[g]; S.grp[g].a = clamp(S.grp[g].a + f.grp[g] * .3, 3, 90); }
  if (f.pk) for (const p in f.pk) S.partyMod[p] = (S.partyMod[p] || 0) + f.pk[p];
  if (f.trust) S.coal.trust = clamp(S.coal.trust + f.trust, 0, 100);
  if (f.bvp) S.coal.bvp = clamp(S.coal.bvp + f.bvp, 0, 100);
  if (f.pop) S.me.popB = (S.me.popB || 0) + f.pop;
  if (f.auth) S.me.auth = clamp(S.me.auth + f.auth, 0, 100);
  if (f.media) S.media = clamp(S.media + f.media, -60, 60);
  if (f.energie) S.me.energie = clamp(S.me.energie + f.energie, 0, 100);
  if (f.eco) { const e = S.eco; if (f.eco.g) e.welt += f.eco.g; if (f.eco.welt) e.welt += f.eco.welt; if (f.eco.u) S.mods.push({ u: f.eco.u, from: S.last, to: S.last + 365 * D }); if (f.eco.pi) S.mods.push({ pi: f.eco.pi, from: S.last, to: S.last + 180 * D }); if (f.eco.en) e.en += f.eco.en; if (f.eco.asyl) e.asylSh += f.eco.asyl / 100; }
  if (f.bn) { S.eco.debt += f.bn; S.bud.oneoff += f.bn; }
  if (f.debt) S.eco.debt += f.debt;
  if (f.kosten) S.bud.extra += f.kosten;
  if (f.budAdd) { for (const k of ['bil', 'verk', 'rest']) S.bud.draft[k] += f.budAdd / 3; }
  if (f.rel) for (const r in f.rel) relp(r, f.rel[r]);
  if (f.wing) for (const w in f.wing) if (S.wings[w]) S.wings[w].mood = clamp(S.wings[w].mood + f.wing[w], 0, 100);
  if (f.land) for (const l in f.land) { if (l === 'all') for (const x in S.laender) S.laender[x].mood += f.land.all; else if (S.laender[l]) S.laender[l].mood += f.land[l]; }
  if (f.sv) S.mods.push({ sv: f.sv, from: S.last, to: S.last + 540 * D });
  if (f.flag) S.flags[f.flag] = S.last;
  if (f.fire) fire(f.fire);
  if (f.seat) { S.bt[f.seat.from]--; S.bt[f.seat.to]++; news('Hauptstadt-Kurier', 'Fraktionswechsel: Koalition schrumpft auf ' + coalSeats() + ' Sitze', 'Die Mehrheit liegt bei 316 Stimmen.', -2); }
  if (f.dpos && it && it.dos) { S.dos[it.dos].pos = f.dpos; const k = K.DOSSIERS.find(x => x.id === it.dos).koal; if (f.dpos === 'ja' && k.SDA < 0) S.coal.trust -= 4; if (f.dpos === 'nein' && k.SDA > 0) S.coal.trust -= 4; if (f.dpos === 'ja' && k.BVP < 0) S.coal.bvp -= 4; if (f.dpos === 'nein' && k.VU > 0) S.me.auth -= 2; }
  if (f.neuwahl) { const t = sundayNear(S.last + 70 * D) + 18 * H; S.elect.btw = t; S.ag = S.ag.filter(e => e.k !== 'btw'); push(t, 'btw', {}); news('Nachrichten 20 Uhr', 'Bundestag aufgelöst: Neuwahl am ' + fmtDay(t), 'Der Bundespräsident hat den Bundestag aufgelöst.', -2); }
  if (f.over) gameOver(f.over);
  if (f.ev && it) {}
}
K.applyFx = applyFx;
function fire(id) {
  const p = S.people[id]; if (!p) return; const mini = p.mini; p.amt = false;
  const nid = 'n_' + mini + '_' + S.seq++;
  const names = ['Sabine Hörmann', 'Christoph Albers', 'Daniela Weiß', 'Martin Schuster', 'Katharina Vogel', 'Stefan Neubauer', 'Julia Engel', 'Ralf Gerlach'];
  S.people[nid] = { n: pick(names), r: K.MINIS[mini], p: p.p, rel: 70, amt: true, mini, neu: 1 };
  news('Nachrichten 20 Uhr', pname(id) + ' entlassen', 'Neue Ministerin bzw. neuer Minister für ' + K.MINIS[mini] + ': ' + S.people[nid].n + '.', 0);
  log('Kabinettsumbildung: ' + pname(id) + ' raus, ' + S.people[nid].n + ' übernimmt ' + K.MINIS[mini] + '.');
}
K.fire = id => { fire(id); S.me.auth -= 2; const p = S.people[id]; if (p.p === 'SDA') S.coal.trust -= 15; if (p.p === 'BVP') S.coal.bvp -= 15; };

/* ---------- Termine ---------- */
K.book = (type, arg, day, slot) => {
  if (S.cal.find(c => c.day === day && c.slot === slot && !c.done)) return 'belegt';
  if (fixedAt(day, slot)) return 'belegt';
  const a = K.APPTS[type];
  if (a.ganz) { for (let s = 0; s < 3; s++) if (S.cal.find(c => c.day === day && c.slot === s && !c.done) || fixedAt(day, s)) return 'Tag nicht frei'; }
  const c = { id: S.seq++, type, arg, day, slot, done: false, ganz: !!a.ganz };
  S.cal.push(c);
  const t = at(parseD(day), K.SLOTS[slot][0] + 2);
  if (t > S.last && sod(t) < S.lastDaily + D) push(t, 'appt', { id: c.id });
  return 'ok';
};
K.unbook = id => { S.cal = S.cal.filter(c => c.id !== id || c.done); S.ag = S.ag.filter(e => !(e.k === 'appt' && e.d.id === id)); };
function fixedAt(day, slot) {
  const t = parseD(day), d = new Date(t), wd = d.getDay(), wk = isoWeek(t);
  if (slot === 0 && wd === 3 && !NOKAB.has(wk)) return 'Kabinettssitzung';
  if (wd === 4 && EURW.has(wk) && slot >= 1) return 'Europäischer Rat, Brüssel';
  if (wd === 5 && EURW.has(wk)) return 'Europäischer Rat, Brüssel';
  if (slot === 2 && S.ag.find(e => e.k === 'koa' && dkey(e.t) === day)) return 'Koalitionsausschuss';
  if (slot === 1 && wd === 2 && SIT.has(wk)) return 'Fraktionssitzung';
  if (slot === 0 && wd === 1) return 'Präsidium der VU';
  return null;
}
K.fixedAt = fixedAt;
function resolveAppt(id) {
  const c = S.cal.find(x => x.id === id); if (!c || c.done) return;
  c.done = true; const a = K.APPTS[c.type];
  S.me.energie = clamp(S.me.energie - a.en, 0, 100);
  let txt = '';
  if (c.type === 'land') { const L = S.laender[c.arg]; L.mood += 2.5; L.visits.push(S.last); S.me.popB = (S.me.popB || 0) + .3; txt = 'Besuch in ' + K.LAENDER[c.arg].n + ': volle Säle, gute Lokalpresse.'; const mp = mpOf(c.arg); if (mp && (mp.p === 'VU' || mp.p === 'BVP')) relp(mp.id, 3); }
  if (c.type === 'mp') { const mp = mpOf(c.arg); if (mp) { relp(mp.id, 7 + Math.round(rnd(0, 5))); txt = 'Gespräch mit ' + mp.n + ': konstruktiv.'; } }
  if (c.type === 'fluegel') { S.wings[c.arg].mood = clamp(S.wings[c.arg].mood + 9, 0, 100); const ld = K.WINGS[c.arg].lead; if (ld) relp(ld, 6); txt = 'Gespräch mit dem ' + K.WINGS[c.arg].n + ': Bedenken angehört, Stimmung besser.'; }
  if (c.type === 'verband') { relp(c.arg, 8); txt = 'Treffen mit ' + K.VERBAENDE[c.arg] + '.'; if (c.arg === 'p_dutt') S.grp.mit.sh += 1; if (c.arg === 'p_kahl') S.grp.arb.sh += 1; if (c.arg === 'p_bauer') for (const l of ['BY', 'NI', 'MV']) S.laender[l].mood += .5; }
  if (c.type === 'reise') { S.rel[c.arg] = clamp((S.rel[c.arg] || 50) + 8, 0, 100); S.me.eu = clamp(S.me.eu + (['FR', 'PL', 'IT', 'NL', 'ES'].includes(c.arg) ? 3 : 1), 0, 100); txt = 'Reise nach ' + K.STAATEN[c.arg] + ': Gespräche über Handel, Sicherheit und Europa.'; news('Nachrichten 20 Uhr', S.me.titel + ' in ' + K.STAATEN[c.arg], 'Bei ihrem Besuch warb ' + S.me.name + ' für enge Zusammenarbeit.', 1); }
  if (c.type === 'partei') { S.me.auth = clamp(S.me.auth + 4, 0, 100); txt = 'Parteiveranstaltung: kräftiger Applaus.'; }
  if (c.type === 'frei') { txt = 'Ein freier Abend. Sie haben Kraft getankt.'; }
  c.res = txt; log('Termin: ' + txt);
}
K.slotTime = (day, slot) => at(parseD(day), K.SLOTS[slot][0]);
K.freeSlotToday = () => { const t = K.now(), day = dkey(t); for (let s = 0; s < 3; s++) { if (at(t, K.SLOTS[s][0]) + 3 * H < t) continue; if (!fixedAt(day, s) && !S.cal.find(c => c.day === day && c.slot === s && !c.done)) return s; } return -1; };
K.useSlotNow = (label) => { const s = K.freeSlotToday(); if (s < 0) return false; S.cal.push({ id: S.seq++, type: 'call', arg: label, day: dkey(K.now()), slot: s, done: true, res: label }); return true; };

/* ---------- Verhandlungen ---------- */
K.offerLand = (id, l, kind) => {
  const law = lawById(id), L = S.laws[id], mp = mpOf(l);
  const cur = brForecast(id).lv[l];
  const pop = K.LAENDER[l].pop, cost = kind === 'geld' ? Math.round(pop * .12 * 10) / 10 + .2 : 0;
  const val = kind === 'geld' ? 1.1 : kind === 'projekt' ? .8 : .5;
  const p = clamp(.35 + (mp ? (mp.rel - 50) / 90 : 0) + val * .3 + cur.s * .15, .05, .92);
  const ok = Math.random() < p;
  S.me.energie -= 5;
  if (ok) { L.land[l] = (L.land[l] || 0) + val + .6; if (cost) { S.bud.extra += cost; } if (kind === 'projekt') { S.eco.debt += .6; } if (mp) relp(mp.id, 3); log('Deal mit ' + K.LAENDER[l].n + ' zu „' + law.t + '“' + (cost ? ' (' + fmt(cost) + ' Mrd. € pro Jahr)' : '') + '.'); }
  else { if (mp) relp(mp.id, -2); log(K.LAENDER[l].n + ' lehnt Ihr Angebot zu „' + law.t + '“ ab.'); }
  return { ok, cost };
};
K.offerWing = (id, w) => {
  const L = S.laws[id], ld = K.WINGS[w].lead;
  const p = clamp(.4 + (S.wings[w].mood - 50) / 100 + (ld ? (S.people[ld].rel - 50) / 120 : 0) + S.me.auth / 300, .1, .9);
  const ok = Math.random() < p; S.me.energie -= 4;
  if (ok) { L.wdeal[w] = 1; S.wings[w].mood += 3; if (ld) relp(ld, 2); } else { S.wings[w].mood -= 2; }
  log('Gespräch mit ' + K.WINGS[w].n + ' über „' + lawById(id).t + '“: ' + (ok ? 'Zustimmung signalisiert.' : 'bleibt skeptisch.'));
  return ok;
};
K.offerOpp = (id, p) => {
  const l = lawById(id), L = S.laws[id];
  const base = l.st[p] || 0;
  const prob = clamp(.3 + base * .2 + (S.people[p === 'OEP' ? 'p_hofer' : 'p_ritter'].rel - 40) / 100, .05, .8);
  const ok = Math.random() < prob; S.me.energie -= 5;
  if (ok) { L.oppDeal[p] = 1; L.abs = Math.max(L.abs || 0, 1); S.coal.trust += p === 'OEP' ? 1 : 0; S.wings.vu_kons.mood -= 3; }
  log('Verhandlung mit ' + P[p].n + ' über „' + l.t + '“: ' + (ok ? 'Unterstützung gegen Zugeständnisse.' : 'abgelehnt.'));
  return ok;
};
K.abschwaechen = id => { const L = S.laws[id]; if (!L || (L.abs || 0) >= 2) return; L.abs = (L.abs || 0) + 1; lawHist(L, 'Der Entwurf wird abgeschwächt, um Mehrheiten zu sichern.'); S.me.auth -= 1; };
K.vertagen = id => { const L = S.laws[id]; if (L && L.st === 'l23') { L.vertagt = true; S.me.auth -= 2; S.media -= 2; lawHist(L, 'Die Koalition setzt die Abstimmung ab, die Mehrheit ist unsicher.'); news('Hauptstadt-Kurier', 'Koalition vertagt Abstimmung über „' + lawById(id).t + '“', 'Offenbar fehlen Stimmen in den eigenen Reihen.', -2); } };
K.zurueckziehen = id => { const L = S.laws[id]; if (L && !['in', 'fail', 'stop'].includes(L.st)) { L.st = 'stop'; lawHist(L, 'Zurückgezogen.'); S.me.auth -= 2; } };

/* ---------- Wahlen ---------- */
const COMPAT = { VU: ['BVP', 'SDA', 'OEP', 'LP', 'FW', 'BFS'], BVP: ['VU', 'FW', 'SDA', 'LP', 'OEP'], SDA: ['VU', 'BVP', 'OEP', 'LB', 'LP', 'BFS', 'FW'], OEP: ['VU', 'SDA', 'LB', 'LP', 'BVP'], LB: ['SDA', 'OEP', 'BFS'], LP: ['VU', 'BVP', 'SDA', 'OEP', 'FW'], BFS: ['SDA', 'VU', 'LB'], FW: ['BVP', 'VU', 'SDA', 'LP'], NB: [] };
function seatsFrom(v, n) {
  const ok = Object.keys(v).filter(p => p !== 'SON' && v[p] >= 5); const sum = ok.reduce((a, p) => a + v[p], 0);
  const s = {}; let used = 0; const rem = [];
  ok.forEach(p => { const x = n * v[p] / sum; s[p] = Math.floor(x); used += s[p]; rem.push([x - s[p], p]); });
  rem.sort((a, b) => b[0] - a[0]); for (let i = 0; used < n; i++, used++) s[rem[i % rem.length][1]]++;
  return s;
}
K.seatsFrom = seatsFrom;
function formCoalition(seats, n, lead) {
  const parties = Object.keys(seats).filter(p => p !== 'NB');
  const maj = Math.floor(n / 2) + 1;
  let best = null;
  const order = lead ? [lead] : parties.slice().sort((a, b) => seats[b] - seats[a]);
  for (const L of order) {
    const others = parties.filter(p => p !== L && COMPAT[L] && COMPAT[L].includes(p));
    const subs = [[]]; others.forEach(p => subs.slice().forEach(s => { if (s.length < 3) subs.push([...s, p]); }));
    const cand = subs.map(s => [L, ...s]).filter(c => c.every(a => c.every(b => a === b || (COMPAT[a] || []).includes(b) || (a === 'VU' && b === 'BVP') || (a === 'BVP' && b === 'VU'))))
      .map(c => ({ c, s: c.reduce((t, p) => t + seats[p], 0) })).filter(x => x.s >= maj)
      .sort((a, b) => a.c.length - b.c.length || a.s - b.s);
    if (cand.length) { best = cand[0]; break; }
  }
  return best;
}
K.landPoll = l => {
  const L = S.laender[l], v = {};
  for (const p in L.res) { const nat0 = S.poll0[p] || 1, nat = S.poll[p] || 1; v[p] = L.res[p] * Math.pow(Math.max(.2, nat) / Math.max(.2, nat0), .75); }
  const lead = l === 'BY' ? 'BVP' : 'VU';
  if (v[lead]) v[lead] += L.mood * .35 + L.visits.filter(t => S.last - t < 70 * D).length * .5;
  const sum = Object.values(v).reduce((a, b) => a + b, 0); for (const p in v) v[p] = v[p] * 100 / sum;
  return v;
};
function landtagswahl(l) {
  const L = S.laender[l], K_ = K.LAENDER[l];
  const v = {};
  for (const p in L.res) {
    const nat0 = p === 'BVP' ? S.poll0.BVP : S.poll0[p] || 1, nat = p === 'BVP' ? S.poll.BVP : S.poll[p] || 1;
    v[p] = L.res[p] * Math.pow(Math.max(.2, nat) / Math.max(.2, nat0), .75);
  }
  const lead = l === 'BY' ? 'BVP' : 'VU';
  if (v[lead]) v[lead] += L.mood * .35 + L.visits.filter(t => S.last - t < 70 * D).length * .5;
  for (const p in v) v[p] = Math.max(.5, v[p] + gauss(1.4));
  const sum = Object.values(v).reduce((a, b) => a + b, 0); for (const p in v) v[p] = Math.round(v[p] * 1000 / sum) / 10;
  const seats = seatsFrom(v, 100);
  const old = L.coal.slice();
  let co = formCoalition(seats, 100);
  let minder = false;
  if (!co) { minder = true; const big = Object.keys(seats).filter(p => p !== 'NB').sort((a, b) => seats[b] - seats[a]); co = { c: big.slice(0, 2), s: seats[big[0]] + seats[big[1]] }; }
  const oldRes = L.res; L.coal = co.c; L.res = v; L.last = S.last; L.mood = 0; L.hint = 0;
  const nx = new Date(S.last); nx.setFullYear(nx.getFullYear() + K_.per); L.next = sundayNear(nx.getTime()); push(L.next + 18 * H, 'ltw', { l });
  const leadP = co.c.slice().sort((a, b) => seats[b] - seats[a])[0];
  const oldMp = S.people[L.mp];
  if (!oldMp || oldMp.p !== leadP) {
    const nid = 'mpn_' + l + S.seq++;
    const names = ['Katrin Ohlendorf', 'Bernd Rautenberg', 'Silke Möhring', 'Frank Ostermann', 'Petra Lindqvist', 'Holger Brede', 'Svenja Kolb', 'Uwe Tannert'];
    S.people[nid] = { n: pick(names), r: (l === 'BE' ? 'Regierende Bürgermeisterin/Regierender Bürgermeister' : l === 'HH' || l === 'HB' ? 'Bürgermeister/in' : 'Regierungschef/in') + ' ' + K_.n, p: leadP, rel: leadP === 'VU' || leadP === 'BVP' ? 60 : 40 };
    L.mp = nid;
  }
  const own = (v.VU || 0) + (v.BVP || 0), ownOld = (oldRes.VU || 0) + (oldRes.BVP || 0);
  const txt = K_.n + ' hat gewählt: ' + Object.entries(v).filter(([p]) => p !== 'SON').sort((a, b) => b[1] - a[1]).map(([p, x]) => P[p].s + ' ' + fmt(x)).join(', ') + '. ' + (minder ? 'Keine Mehrheit ohne die NB: Minderheitsregierung aus ' : 'Neue Regierung: ') + co.c.map(p => P[p].s).join(', ') + '.';
  const nbStrong = (v.NB || 0) > 33.3;
  news('Nachrichten 20 Uhr', 'Landtagswahl in ' + K_.n + (nbStrong ? ': NB mit Sperrminorität' : ''), txt, own < ownOld - 3 ? -3 : own > ownOld + 2 ? 2 : 0);
  log('Landtagswahl ' + K_.n + ': ' + co.c.map(p => P[p].s).join('-') + (old.join() !== co.c.join() ? ' (Regierungswechsel)' : ''));
  if (lead !== 'BVP') { S.me.auth = clamp(S.me.auth + (own - ownOld) * .6, 0, 100); }
  inbox({ kind: 'info', title: 'Wahlabend: ' + K_.n, text: txt + ' Im Bundesrat ' + (old.join() !== co.c.join() ? 'verschieben sich damit ' + K_.v + ' Stimmen.' : 'ändert sich nichts.'), src: 'p_brunner' });
}
function bundestagswahl(early) {
  const v = {}; for (const p in P) v[p] = Math.max(.3, S.poll[p] + gauss(1.3));
  const sum = Object.values(v).reduce((a, b) => a + b, 0); for (const p in v) v[p] = Math.round(v[p] * 1000 / sum) / 10;
  const vv = Object.assign({}, v); const union = vv.VU + vv.BVP;
  const seats = seatsFrom(Object.assign({}, vv, { VU: union, BVP: 0 }), 630);
  const vuShare = vv.VU / union; seats.BVP = Math.round(seats.VU * (1 - vuShare)); seats.VU -= seats.BVP;
  const largest = Object.keys(seats).filter(p => p !== 'BVP').map(p => [p, p === 'VU' ? seats.VU + seats.BVP : seats[p]]).sort((a, b) => b[1] - a[1])[0][0];
  const s2 = Object.assign({}, seats); s2.VU = seats.VU + seats.BVP; delete s2.BVP;
  const mine = formCoalition(s2, 630, 'VU');
  let win = !!mine;
  if (mine && largest !== 'VU') { const alt = formCoalition(Object.fromEntries(Object.entries(s2).filter(([p]) => p !== 'VU')), 630); if (alt && s2[largest] > s2.VU) win = false; }
  S.over = { kind: 'wahl', early, v: vv, seats, coal: mine ? mine.c.map(p => p === 'VU' ? ['VU', 'BVP'] : [p]).flat() : null, win, t: S.last };
  log('Bundestagswahl: ' + (win ? 'Sie bleiben im Amt.' : 'Machtwechsel.'));
  news('Nachrichten 20 Uhr', win ? S.me.name + ' bleibt ' + S.me.titel : 'Machtwechsel im Kanzleramt', 'Ergebnis: VU/BVP ' + fmt(union) + ', NB ' + fmt(vv.NB) + ', SDA ' + fmt(vv.SDA) + ', ÖP ' + fmt(vv.OEP) + ', LB ' + fmt(vv.LB) + ' Prozent.', win ? 2 : -4);
}
function gameOver(kind) { S.over = { kind, t: S.last, win: false }; log(kind === 'putsch' ? 'Sie wurden von der eigenen Partei gestürzt.' : 'Sie sind zurückgetreten.'); }

/* ---------- Kennzahlen für die Oberfläche ---------- */
K.stageInfo = {
  ref: ['Referentenentwurf', 'Ministerium'], ressort: ['Ressortabstimmung', 'Ministerium'], block: ['Blockiert', 'Koalition'], kab: ['Wartet auf Kabinett', 'Kabinett'],
  br1: ['Bundesrat, 1. Durchgang', 'Bundesrat'], l1: ['1. Lesung', 'Bundestag'], aus: ['Ausschüsse', 'Bundestag'], l23: ['2./3. Lesung', 'Bundestag'],
  br2: ['Bundesrat, 2. Durchgang', 'Bundesrat'], va: ['Vermittlungsausschuss', 'Bundesrat'], va_bt: ['Bundestag nach Vermittlung', 'Bundestag'], va_br: ['Bundesrat nach Vermittlung', 'Bundesrat'],
  bp: ['Beim Bundespräsidenten', 'Bundespräsident'], in: ['In Kraft', 'Gesetz'], fail: ['Gescheitert', ''], stop: ['Zurückgezogen', ''], nichtig: ['Vom Verfassungsgericht gekippt', '']
};
K.STEPS = ['Ministerium', 'Koalition', 'Kabinett', 'Bundesrat I', 'Bundestag', 'Bundesrat II', 'Präsident', 'Gesetz'];
K.stepIndex = st => ({ ref: 0, ressort: 1, block: 1, kab: 2, br1: 3, l1: 4, aus: 4, l23: 4, br2: 5, va: 5, va_bt: 5, va_br: 5, bp: 6, in: 7 })[st];
K.nextInfo = id => {
  const L = S.laws[id]; if (!L) return '';
  const e = S.ag.find(x => x.k === 'law' && x.d.id === id && x.d.st === L.st);
  if (e) return e.t;
  if (L.st === 'kab') return K.nextKab(S.last);
  if (['l1', 'aus', 'l23', 'va_bt'].includes(L.st)) return K.nextBT(S.last + (L.st === 'l23' && L.stT > S.last - 2 * D ? 2 * D : 0));
  if (['br1', 'br2', 'va_br'].includes(L.st)) return K.nextBR(Math.max(S.last, L.brAfter || 0));
  return null;
};

})(window.K);
