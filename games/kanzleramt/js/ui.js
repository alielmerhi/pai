/* Kanzleramt – Oberfläche, Speichern, Gespräche mit Claude */
(function (K) {
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 1) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = (v, d = 1) => (v > 0.049 ? '+' : v < -0.049 ? '−' : '±') + fmt(Math.abs(v), d);
const P = K.PARTIES, D = K.D, H = K.H;
const KEY = 'kanzleramt-v2';
let busy = false, pend = false, cloudReady = false;
let S = null, view = 'lage', sel = { law: null, land: null, mail: null, cat: 'kv', mapMode: 'reg', week: 0 }, lastSeq = 0, lastDay = '', sample = null, db = null, uid = null, saveT = null, flash = '';
const DEV = location.hash === '#zeitraffer';

/* ---------- Format ---------- */
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const dt = t => { const d = new Date(t); return WD[d.getDay()] + ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' + String(d.getFullYear()).slice(2); };
const tm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const dtm = t => dt(t) + ', ' + tm(t);
const left = t => { let s = Math.max(0, t - K.now()) / 1000; const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? d + ' T. ' + h + ' Std.' : h ? h + ' Std. ' + m + ' Min.' : m + ' Min.'; };
const ago = t => { const s = (K.now() - t) / 1000; if (s < 3600) return 'vor ' + Math.max(1, Math.round(s / 60)) + ' Min.'; if (s < 86400) return 'vor ' + Math.round(s / 3600) + ' Std.'; return dt(t); };
const pc = p => p === 'VU' ? 'var(--vu)' : (P[p] ? P[p].c : '#888');
const ttl = () => S.me.titel;

/* ---------- Bilder ---------- */
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function ava(id, size = 44) {
  const p = S.people[id] || K.PEOPLE[id] || { n: id }; const h = hash(id + (p.n || ''));
  const skins = ['#f1c7a5', '#e6b08a', '#c98d64', '#8d5a3b', '#f6d9c1', '#d9a07a'];
  const hairs = ['#2b211c', '#5a3b24', '#9b6430', '#d8b27a', '#7b7b7b', '#cfcfcf', '#161616', '#7a2e1a'];
  const fem = K.PEOPLE[id] ? K.PEOPLE[id].f === 1 : h % 2 === 0;
  const sk = skins[h % skins.length], hr = hairs[(h >> 3) % hairs.length], jac = p.p && P[p.p] ? (p.p === 'VU' ? '#2b2f3a' : P[p.p].c) : '#4b5563';
  const gl = (h >> 6) % 4 === 0, bald = !fem && (h >> 8) % 6 === 0;
  const hairF = fem ? `<path d="M17 30c0-12 7-19 15-19s15 7 15 19v16c-3 2-6 2-8 0V30H25v16c-2 2-5 2-8 0z" fill="${hr}"/>` : '';
  const hairT = bald ? `<path d="M21 26c1-7 5-10 11-10s10 3 11 10c-2-3-5-4-11-4s-9 1-11 4z" fill="${hr}" opacity=".5"/>` : fem ? `<path d="M20 27c0-9 5-14 12-14s12 5 12 14c-3-5-8-7-12-7s-9 2-12 7z" fill="${hr}"/>` : `<path d="M20 28c-1-10 5-15 12-15s13 5 12 15c-1-4-3-6-6-7-4 1-9 1-13 0-3 1-4 3-5 7z" fill="${hr}"/>`;
  const glasses = gl ? `<g fill="none" stroke="#222" stroke-width="1.6"><circle cx="27" cy="32" r="3.6"/><circle cx="37" cy="32" r="3.6"/><path d="M30.6 32h2.8"/></g>` : '';
  return `<svg class="ava" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${fem ? '#e9e3d8' : '#dfe3ea'}"/>${hairF}<path d="M10 64c2-11 10-16 22-16s20 5 22 16z" fill="${jac}"/><path d="M27 48l5 9 5-9z" fill="#fff"/><rect x="28" y="40" width="8" height="9" fill="${sk}"/><ellipse cx="32" cy="31" rx="11" ry="13" fill="${sk}"/>${hairT}${glasses}<path d="M28 39c2 1.5 6 1.5 8 0" stroke="#8a4b3a" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
}
function landLead(l) { const L = S.laender[l]; return L.coal.slice().sort((a, b) => (L.res[b] || 0) - (L.res[a] || 0))[0]; }
function mapSVG(mode, law) {
  const M = K.MAP; let f = null;
  if (mode === 'br' && law) f = K.brForecast(law).lv;
  const fill = l => {
    if (mode === 'br') { const r = f[l].r; return r === 'ja' ? '#16794a' : r === 'nein' ? '#d4202c' : '#9a9aa6'; }
    if (mode === 'mood') { const v = K.landPoll(l), L = S.laender[l]; const own = (v.VU || 0) + (v.BVP || 0), old = (L.res.VU || 0) + (L.res.BVP || 0); const d = Math.max(-8, Math.min(8, own - old)); return d >= 0 ? `rgba(47,134,209,${.25 + d / 10})` : `rgba(212,32,44,${.25 - d / 10})`; }
    if (mode === 'wahl') { const days = (S.laender[l].next - K.now()) / D; return days < 120 ? '#d4202c' : days < 365 ? '#f2b705' : '#9a9aa6'; }
    return pc(landLead(l));
  };
  let out = '';
  for (const l in M.p) out += `<path d="${M.p[l]}" style="fill:${fill(l)}" data-land="${l}" class="${sel.land === l ? 'sel' : ''}"><title>${esc(K.LAENDER[l].n)}</title></path>`;
  for (const l in M.p) { const c = K.LABEL_POS[l] || M.c[l]; const lab = mode === 'br' ? l + ' ' + K.LAENDER[l].v : l; out += `<text x="${c[0]}" y="${c[1]}" text-anchor="middle">${lab}</text>`; }
  return `<svg viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="Karte der Bundesländer">${out}</svg>`;
}
function hemi(seats, order, coal, label) {
  const N = 210, R = [40, 48, 56, 64, 72, 80, 88, 96], tot = R.reduce((a, b) => a + b), ns = R.map(r => Math.round(N * r / tot)); ns[ns.length - 1] += N - ns.reduce((a, b) => a + b);
  const pts = []; R.forEach((r, i) => { const n = ns[i]; for (let j = 0; j < n; j++) { const th = Math.PI - j * Math.PI / (n - 1); pts.push({ x: 100 + r * Math.cos(th), y: 100 - r * Math.sin(th), th }); } });
  pts.sort((a, b) => b.th - a.th);
  const total = order.reduce((t, p) => t + (seats[p] || 0), 0), d = {}, rem = []; let used = 0;
  order.forEach(p => { const x = N * (seats[p] || 0) / total; d[p] = Math.floor(x); used += d[p]; rem.push([x - d[p], p]); });
  rem.sort((a, b) => b[0] - a[0]); for (let i = 0; used < N; i++, used++) d[rem[i % rem.length][1]]++;
  let i = 0, o = ''; order.forEach(p => { for (let k = 0; k < d[p]; k++) { const t = pts[i++]; o += `<circle cx="${t.x.toFixed(1)}" cy="${t.y.toFixed(1)}" r="2.7" style="fill:${pc(p)}" opacity="${!coal || coal.includes(p) ? 1 : .3}"/>`; } });
  return `<svg viewBox="0 0 200 104" style="width:100%;height:auto;display:block">${o}<text x="100" y="90" text-anchor="middle" style="font:700 20px 'IBM Plex Sans Condensed',sans-serif;fill:var(--ink)">${esc(label[0])}</text><text x="100" y="101" text-anchor="middle" style="font:500 7px 'IBM Plex Sans',sans-serif;fill:var(--mut)">${esc(label[1])}</text></svg>`;
}
function chart(arr, o = {}) {
  if (!arr || arr.length < 2) return '<div class="sub small">Noch zu wenige Daten. Werte kommen monatlich.</div>';
  const k = o.k || 1, vs = arr.map(a => a[k]), mn = Math.min(...vs), mx = Math.max(...vs), rg = (mx - mn) || 1, W = 300, Hh = 90;
  const pts = arr.map((a, i) => `${(i / (arr.length - 1) * (W - 40)).toFixed(1)},${(8 + (1 - (a[k] - mn) / rg) * (Hh - 26)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto;display:block"><polyline fill="none" stroke="var(--acc)" stroke-width="2.2" points="${pts}"/><text x="${W - 36}" y="14" style="font:500 10px 'IBM Plex Sans';fill:var(--mut)">${esc(o.f ? o.f(mx) : fmt(mx))}</text><text x="${W - 36}" y="${Hh - 18}" style="font:500 10px 'IBM Plex Sans';fill:var(--mut)">${esc(o.f ? o.f(mn) : fmt(mn))}</text><text x="0" y="${Hh - 3}" style="font:500 10px 'IBM Plex Sans';fill:var(--mut)">${esc(dt(arr[0][0]))}</text><text x="${W - 40}" y="${Hh - 3}" text-anchor="end" style="font:500 10px 'IBM Plex Sans';fill:var(--mut)">${esc(dt(arr[arr.length - 1][0]))}</text></svg>`;
}
function pollTrend() {
  const h = S.pollHist; if (h.length < 2) return '<div class="sub small">Der Trend erscheint nach zwei Wochen.</div>';
  const W = 320, Hh = 130, mx = 35, parties = ['NB', 'VU', 'SDA', 'OEP', 'LB', 'BFS', 'LP'];
  let o = '';
  parties.forEach(p => { const pts = h.map((x, i) => `${(i / (h.length - 1) * (W - 30)).toFixed(1)},${(6 + (1 - (p === 'VU' ? x.v.VU + x.v.BVP : x.v[p]) / mx) * (Hh - 20)).toFixed(1)}`).join(' '); o += `<polyline fill="none" style="stroke:${pc(p)}" stroke-width="2" points="${pts}"/>`; const last = h[h.length - 1].v, y = 6 + (1 - (p === 'VU' ? last.VU + last.BVP : last[p]) / mx) * (Hh - 20); o += `<text x="${W - 26}" y="${y + 3}" style="font:600 9px 'IBM Plex Sans';fill:${pc(p)}">${p === 'VU' ? 'Union' : P[p].s}</text>`; });
  const y5 = 6 + (1 - 5 / mx) * (Hh - 20);
  return `<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto;display:block"><line x1="0" x2="${W - 30}" y1="${y5}" y2="${y5}" stroke="var(--mut)" stroke-dasharray="3 3"/>${o}</svg>`;
}

/* ---------- Kalenderdaten ---------- */
function dayEvents(t) {
  const d = new Date(t), wd = d.getDay(), wk = K.isoWeek(t), key = K.dkey(t), out = [];
  const add = (h, m, x, c) => out.push({ t: new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime(), x, c });
  if (wd === 3 && K.nextKab(K.sod(t)) && K.dkey(K.nextKab(K.sod(t))) === key) add(9, 30, 'Kabinettssitzung', 'fix');
  if (K.isSitting(t) && wd >= 3 && wd <= 5) add(9, 0, 'Plenum des Bundestags', 'bt');
  if (K.isBR(t)) add(9, 30, 'Bundesrat tagt', 'br');
  if (wd === 4 && [12, 25, 43, 51].includes(wk)) add(15, 0, 'Europäischer Rat in Brüssel (bis Freitag)', 'eu');
  S.ag.forEach(e => { if (K.dkey(e.t) !== key) return; const m = { koa: 'Koalitionsausschuss', dos: 'EU-Rat stimmt ab: ' + (K.DOSSIERS.find(x => x.id === (e.d || {}).id) || {}).t, ltw: 'Landtagswahl ' + (K.LAENDER[(e.d || {}).l] || {}).n, btw: 'Bundestagswahl', bud: 'Haushalt: ' + ({ eckwerte: 'Eckwertebeschluss', regE: 'Kabinett beschließt Regierungsentwurf', bt1: 'Haushaltswoche, 1. Lesung', bereinigung: 'Bereinigungssitzung', beschluss: 'Haushaltswoche, Schlussabstimmung', br: 'Bundesrat zum Haushalt', neujahr: 'Neues Haushaltsjahr' })[(e.d || {}).s], steuer: 'Steuerschätzung', ezb: 'EZB-Zinsentscheid', law: 'Gesetz: ' + ((K.lawById((e.d || {}).id) || {}).t || '') + ' – ' + ({ ref: 'Referentenentwurf fertig', ressort: 'Ressortabstimmung beendet', va: 'Vermittlungsausschuss', bp: 'Ausfertigung' })[(e.d || {}).st] }[e.k]; if (m) add(new Date(e.t).getHours(), new Date(e.t).getMinutes(), m, e.k); });
  S.cal.filter(c => c.day === key).forEach(c => add(K.SLOTS[c.slot][0], 0, apptLabel(c), 'mine'));
  for (const l in S.laender) if (K.dkey(S.laender[l].next) === key) add(18, 0, 'Landtagswahl ' + K.LAENDER[l].n, 'ltw');
  return out.sort((a, b) => a.t - b.t).filter((x, i, a) => i === 0 || x.x !== a[i - 1].x);
}
function apptLabel(c) {
  const a = K.APPTS[c.type];
  if (c.type === 'call') return c.arg;
  const arg = c.type === 'land' ? K.LAENDER[c.arg].n : c.type === 'mp' ? (K.mpOf(c.arg) || {}).n + ' (' + K.LAENDER[c.arg].n + ')' : c.type === 'fluegel' ? K.WINGS[c.arg].n : c.type === 'verband' ? K.VERBAENDE[c.arg] : c.type === 'reise' ? K.STAATEN[c.arg] : '';
  return ({ land: 'Besuch: ', mp: 'Treffen: ', fluegel: 'Gespräch: ', verband: 'Treffen: ', reise: 'Reise nach ', partei: 'Parteiveranstaltung', frei: 'Freier Abend' })[c.type] + arg;
}

/* ---------- Gerüst ---------- */
const VIEWS = [['lage', 'Lage'], ['post', 'Posteingang'], ['gesetze', 'Gesetze'], ['kalender', 'Kalender'], ['land', 'Deutschland'], ['parl', 'Parlament'], ['reg', 'Regierung'], ['eu', 'Europa'], ['wirt', 'Wirtschaft & Haushalt'], ['presse', 'Presse'], ['chronik', 'Chronik']];
const openItems = () => S.inbox.filter(x => !x.done && x.o);
function render() {
  if (!S) return renderStart();
  if (S.over) return renderOver();
  const app = $('#app');
  const y = window.scrollY;
  const ga = K.govApproval(), n = openItems().length + S.inbox.filter(x => !x.read && !x.o).length;
  const st = (lab, v, low, m) => `<span class="stat ${low ? 'low' : ''}">${lab}<b>${v}</b>${m != null ? `<span class="meter"><i style="width:${Math.max(0, Math.min(100, m))}%"></i></span>` : ''}</span>`;
  const stats = st('Zufrieden mit Regierung', fmt(ga, 0) + ' %', ga < 25) + st('Ihr Ansehen', fmt(S.me.pop, 0) + ' %', S.me.pop < 25) + st('Autorität', '', S.me.auth < 30, S.me.auth) + st('Kraft', '', S.me.energie < 25, S.me.energie) + st('Koalition', S.coal.alive ? fmt(S.coal.trust, 0) : 'zerbrochen', S.coal.trust < 30);
  app.innerHTML = `<header class="top"><div class="flag"></div><div class="topin"><div class="brand"><h1>Kanzleramt</h1><span class="clock" id="clock"></span></div><div class="stats">${stats}</div><div class="mstats">${stats}</div></div>
  <nav class="tabs" aria-label="Bereiche">${VIEWS.map(([k, l]) => `<button data-view="${k}" ${view === k ? 'aria-current="page"' : ''}>${l}${k === 'post' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('')}</nav></header>
  <div class="shell"><main id="main">${flash ? `<div class="card" style="border-color:var(--gold)">${esc(flash)}</div>` : ''}${VIEW_FN[view]()}</main><aside class="side">${side()}</aside></div>${DEV ? devBar() : ''}`;
  flash = '';
  tickClock();
  window.scrollTo(0, y);
  lastSeq = S.seq;
}
function tickClock() { const c = $('#clock'); if (!c || !S) return; const t = K.now(); c.innerHTML = `<b>${esc(dt(t))}</b> ${esc(new Date(t).toLocaleTimeString('de-DE'))} · Bundestagswahl in ${Math.ceil((S.elect.btw - t) / D)} Tagen`; document.querySelectorAll('[data-left]').forEach(el => { el.textContent = left(+el.dataset.left); }); }
function side() {
  const items = openItems().sort((a, b) => a.due - b.due);
  const today = K.sod(K.now());
  const ev = [...dayEvents(today), ...dayEvents(today + D).map(x => Object.assign({}, x, { tom: 1 }))];
  return `<div class="card"><h2>Zu entscheiden</h2>${items.length ? items.slice(0, 6).map(mailBtn).join('') : '<p class="sub">Keine offenen Vorgänge. Neue kommen über den Tag, oft mit Fristen von wenigen Stunden.</p>'}${items.length > 6 ? `<button class="btn alt sm" data-view="post">Alle ${items.length} anzeigen</button>` : ''}</div>
  <div class="card"><h2>Heute und morgen</h2>${ev.length ? `<ul class="agenda">${ev.map(x => `<li><span class="tm">${x.tom ? 'morgen' : tm(x.t)}</span><span>${esc(x.x)}</span></li>`).join('')}</ul>` : '<p class="sub">Keine festen Termine.</p>'}
  <div class="row sp" style="margin-top:10px"><span class="sub">Freie Zeitfenster heute: ${[0, 1, 2].filter(s => K.freeSlotToday() >= 0 && slotFree(K.dkey(K.now()), s) && K.slotTime(K.dkey(K.now()), s) + 3 * H > K.now()).length}</span><button class="btn alt sm" data-view="kalender">Kalender</button></div></div>`;
}
function slotFree(day, s) { return !K.fixedAt(day, s) && !S.cal.find(c => c.day === day && c.slot === s && !c.done); }
function mailBtn(it) {
  const hot = it.due && it.due - K.now() < 6 * H;
  return `<button class="mail ${it.read ? '' : 'unread'} ${it.done ? 'done' : ''}" data-mail="${it.id}"><div class="t">${esc(it.title)}</div><div class="m"><span>${esc(it.cat || ({ info: 'Information', law: 'Gesetzgebung', bud: 'Haushalt', eu: 'Europa', ev: 'Vorgang' })[it.kind] || '')} · ${esc(ago(it.t))}</span>${it.due && !it.done ? `<span class="due ${hot ? 'hot' : ''}">Frist <span data-left="${it.due}">${esc(left(it.due))}</span></span>` : it.done && it.o ? '<span>erledigt</span>' : ''}</div></button>`;
}
function devBar() { return `<div class="dev">Zeitraffer <button data-dev="${H}">+1 Std.</button><button data-dev="${D}">+1 Tag</button><button data-dev="${7 * D}">+1 Woche</button><button data-dev="${30 * D}">+30 Tage</button></div>`; }

/* ---------- Lage ---------- */
function vLage() {
  const t = K.now(), p = S.pollAvg || S.poll;
  const up = Object.entries(S.laender).sort((a, b) => a[1].next - b[1].next).slice(0, 4);
  const e = S.eco, u = S.ser.u[S.ser.u.length - 1];
  const week = []; for (let i = 0; i < 7; i++) dayEvents(K.sod(t) + i * D).forEach(x => { if (x.t > t && !['mine'].includes(x.c)) week.push(x); });
  return `<section class="card"><div class="hero"><div class="map">${mapSVG('reg')}<div class="legend">${['VU', 'BVP', 'SDA', 'OEP', 'NB'].map(x => `<span><i class="dot" style="background:${pc(x)}"></i>${P[x].s}</span>`).join('')}<span class="sub">Farbe: führende Partei der Landesregierung</span></div></div>
  <div><h2>${esc(ttl())} ${esc(S.me.name)}</h2><p class="sub" style="margin-top:-4px">${esc(dt(t))} · Koalition aus VU, BVP und SDA · ${K.coalSeats()} von 630 Sitzen</p>
  <h3>Sonntagsfrage</h3>${pollBars(p)}
  <h3>Die nächsten Tage</h3><ul class="agenda">${week.slice(0, 7).map(x => `<li><span class="tm">${WD[new Date(x.t).getDay()]} ${tm(x.t)}</span><span>${esc(x.x)}</span></li>`).join('') || '<li><span></span><span class="sub">Keine Termine.</span></li>'}</ul></div></div></section>
  <section class="grid3" style="margin-top:14px">${[['Arbeitslose', fmt(u[2], 2) + ' Mio.', fmt(u[1]) + ' % Quote'], ['Inflation', fmt(e.pi) + ' %', 'Ziel der EZB: 2 %'], ['Wachstum', sg(e.g) + ' %', 'auf Jahressicht'], ['Schuldenquote', fmt(e.debt / e.gdp * 100) + ' %', 'des BIP']].map(([a, b, c]) => `<div class="card"><div class="sub">${a}</div><div style="font:700 28px 'IBM Plex Sans Condensed'">${b}</div><div class="sub small">${c}</div></div>`).join('')}</section>
  <section class="grid2" style="margin-top:14px"><div class="card"><h2>Schlagzeilen</h2>${newsList(S.news.slice(0, 7))}<button class="btn alt sm" data-view="presse">Alle Meldungen</button></div>
  <div class="card"><h2>Nächste Landtagswahlen</h2>${up.map(([l, L]) => { const v = K.landPoll(l); const top = Object.entries(v).filter(([x]) => x !== 'SON').sort((a, b) => b[1] - a[1]).slice(0, 3); return `<div class="kv"><button class="lnk" data-land="${l}"><b>${K.LAENDER[l].n}</b><div class="sub small">${esc(K.fmtDay(L.next))} · ${K.LAENDER[l].v} Stimmen im Bundesrat</div></button><span class="small num">${top.map(([x, y]) => P[x].s + ' ' + fmt(y, 0)).join(' · ')}</span></div>`; }).join('')}
  <h3>Koalition</h3><div class="kv"><span>Vertrauen der SDA</span><b class="${S.coal.trust < 35 ? 'n' : ''}">${fmt(S.coal.trust, 0)} / 100</b></div><div class="kv"><span>Loyalität der BVP</span><b>${fmt(S.coal.bvp, 0)} / 100</b></div><div class="kv"><span>Mehrheit im Bundestag</span><b>${K.coalSeats() - 315} Stimmen über 315</b></div></div></section>`;
}
function pollBars(v, prev) {
  const rows = [['Union', v.VU + v.BVP, pc('VU')], ...['NB', 'SDA', 'OEP', 'LB', 'BFS', 'LP'].map(p => [P[p].s, v[p], pc(p)])].sort((a, b) => b[1] - a[1]);
  return rows.map(([n, x, c]) => `<div class="pollrow"><span>${n}</span><div class="bar"><i style="width:${x / 35 * 100}%;background:${c}"></i><span class="thr" style="left:${5 / 35 * 100}%"></span></div><span class="num" style="text-align:right"><b>${fmt(x)}</b></span></div>`).join('');
}
function newsList(arr) { return `<ul class="news">${arr.map(n => `<li><span class="src">${esc(n.src)}</span><span class="sub small">${esc(ago(n.t))}</span><div class="h">${esc(n.h)}</div><div class="x">${esc(n.x)}</div></li>`).join('')}</ul>`; }

/* ---------- Posteingang ---------- */
function vPost() {
  const all = S.inbox.slice().sort((a, b) => (!!a.done - !!b.done) || (a.o && !a.done ? (a.due || 9e15) - (b.due || 9e15) : b.t - a.t));
  const it = S.inbox.find(x => x.id === sel.mail) || all[0];
  if (it && !it.read && !it.o) it.read = true;
  return `<div class="grid2 split" style="--cols:minmax(0,.9fr) minmax(0,1.3fr)"><div class="card"><h2>Posteingang</h2>${all.map(mailBtn).join('') || '<p class="sub">Leer.</p>'}</div><div>${it ? mailDetail(it) : ''}</div></div>`;
}
function mailDetail(it) {
  const src = it.src ? `<div class="from">${ava(it.src, 48)}<div><b>${esc(K.pname(it.src))}</b><div class="sub small">${esc((S.people[it.src] || {}).r || '')}</div></div></div>` : '';
  let body = `<div class="kick">${esc(it.cat || '')} ${it.due && !it.done ? `· Frist <span data-left="${it.due}">${esc(left(it.due))}</span> (${esc(dtm(it.due))})` : ''}</div><h2>${esc(it.title)}</h2>${src}<p>${esc(it.text)}</p>`;
  if (it.o && !it.done) body += it.o.map((o, i) => `<button class="opt" data-decide="${it.id}" data-i="${i}"><b>${esc(o.t)}</b>${o.d ? `<span>${esc(o.d)}</span>` : ''}${i === it.def ? '<span class="small"> · Geschieht ohne Ihre Entscheidung nach Fristablauf.</span>' : ''}</button>`).join('');
  if (it.done && it.o) body += `<p><b>${it.auto ? 'Frist verpasst. Das Kanzleramt hat entschieden: ' : 'Ihre Entscheidung: '}</b>${esc(it.o[it.choice].t)}</p>`;
  if (it.law) body += `<button class="btn alt" data-law="${it.law}">Zum Gesetz</button>`;
  if (it.kind === 'bud') body += `<button class="btn alt" data-view="wirt">Zum Haushalt</button>`;
  if (it.dos) body += `<button class="btn alt" data-view="eu">Nach Europa</button>`;
  return `<div class="card">${body}</div>`;
}

/* ---------- Gesetze ---------- */
function vGesetze() {
  const run = K.LAWS.filter(l => S.laws[l.id] && !['fail', 'stop'].includes(S.laws[l.id].st));
  const free = K.LAWS.filter(l => !S.laws[l.id] || ['fail', 'stop'].includes(S.laws[l.id].st));
  const list = sel.cat === 'kv' ? free.filter(l => l.kv) : free.filter(l => !l.kv);
  const cur = K.lawById(sel.law) || run[0] || list[0];
  if (cur) sel.law = cur.id;
  return `<div class="grid2 split" style="--cols:minmax(0,.85fr) minmax(0,1.4fr)"><div class="lawlist">
  <div class="card"><h2>Im Verfahren</h2>${run.length ? run.map(lawBtn).join('') : '<p class="sub">Noch keine Vorhaben gestartet. Wählen Sie unten eines aus.</p>'}</div>
  <div class="card"><h2>Vorhaben</h2><div class="row" style="margin-bottom:10px"><button class="btn sm ${sel.cat === 'kv' ? '' : 'alt'}" data-cat="kv">Koalitionsvertrag</button><button class="btn sm ${sel.cat === 'x' ? '' : 'alt'}" data-cat="x">Weitere Ideen</button></div>${list.map(lawBtn).join('')}</div></div>
  <div>${cur ? lawDetail(cur) : ''}</div></div>`;
}
function stepBar(L) {
  const i = L ? K.stepIndex(L.st) : -1, bad = L && ['fail', 'nichtig', 'stop'].includes(L.st), blk = L && L.st === 'block';
  return `<div class="steps">${K.STEPS.map((s, j) => `<i class="${j < i ? 'on' : j === i ? (blk ? 'bad' : 'cur') : ''} ${bad ? 'bad' : ''}"></i>`).join('')}</div>`;
}
function lawBtn(l) {
  const L = S.laws[l.id], st = L ? K.stageInfo[L.st][0] : '';
  return `<button class="law ${sel.law === l.id ? 'sel' : ''}" data-law="${l.id}"><b>${esc(l.t)}</b><div class="tags">${l.kv ? '<span class="tag kv">KoaV</span>' : ''}<span class="tag">${l.art === 'GG' ? 'Grundgesetz' : l.art === 'Z' ? 'Zustimmung' : 'Einspruch'}</span></div>${L ? stepBar(L) + `<div class="sub small">${esc(st)}${L.st === 'block' ? ' · Koalitionsausschuss nötig' : ''}</div>` : `<div class="sub small">${esc(K.MINIS[l.mini])}${l.kosten ? ' · ' + (l.kosten > 0 ? 'kostet ' : 'spart ') + fmt(Math.abs(l.kosten)) + ' Mrd. €/Jahr' : ''}</div>`}</button>`;
}
function stanceChips(l, L) {
  const lab = { '2': 'dafür', '1': 'eher dafür', '0': 'offen', '-1': 'eher dagegen', '-2': 'dagegen' };
  return ['VU', 'BVP', 'SDA', 'OEP', 'LB', 'NB', 'BFS', 'LP', 'FW'].map(p => { const s = l.st[p] || 0; return `<span class="chip"><i class="dot" style="background:${pc(p)}"></i>${P[p].s}: <span class="${s > 0 ? 'p' : s < 0 ? 'n' : ''}">${lab[s]}</span></span>`; }).join(' ');
}
function effChips(l) {
  const ii = Object.entries(l.iss || {}).map(([i, v]) => `<span class="chip ${v > 0 ? 'p' : 'n'}">${esc(K.ISSUES[i].n)} ${sg(v, 0)}</span>`);
  const gg = Object.entries(l.grp || {}).sort((a, b) => b[1] - a[1]).map(([g, v]) => `<span class="chip ${v > 0 ? 'p' : 'n'}">${esc(K.GROUPS[g].n)} ${sg(v, 0)}</span>`);
  return `<div class="sub small" style="margin-top:8px">Wirkung auf Politikfelder</div><div class="row">${ii.join('')}</div><div class="sub small" style="margin-top:8px">Wirkung auf Wählergruppen</div><div class="row">${gg.join('')}</div>`;
}
function lawDetail(l) {
  const L = S.laws[l.id];
  const head = `<div class="kick">${esc(K.MINIS[l.mini])} · ${l.art === 'GG' ? 'Grundgesetzänderung: zwei Drittel in Bundestag und Bundesrat' : l.art === 'Z' ? 'Zustimmungsgesetz: braucht 35 Stimmen im Bundesrat' : 'Einspruchsgesetz: Bundesrat kann nur verzögern'}</div><h2>${esc(l.t)}</h2><p>${esc(l.d)}</p>`;
  const meta = `<div class="row">${l.kv ? '<span class="tag kv">Im Koalitionsvertrag</span>' : '<span class="tag red">Nicht im Koalitionsvertrag</span>'}${l.kosten ? `<span class="tag">${l.kosten > 0 ? 'Kosten' : 'Ersparnis'} ${fmt(Math.abs(l.kosten))} Mrd. €/Jahr</span>` : ''}${l.lk ? `<span class="tag">${l.lk > 0 ? 'Länder verlieren ' : 'Länder gewinnen '}${fmt(Math.abs(l.lk))} Mrd. €</span>` : ''}${l.vg ? `<span class="tag">Verfassungsrisiko ${l.vg >= .35 ? 'hoch' : 'mittel'}</span>` : ''}${l.eu ? '<span class="tag">EU-rechtlich heikel</span>' : ''}${l.lag ? `<span class="tag">Wirkt nach ${l.lag} Monaten</span>` : ''}</div>`;
  if (!L || ['fail', 'stop'].includes(L.st)) {
    const bl = K.coalBlockers(l.id);
    return `<div class="card">${head}${meta}<h3>Haltungen</h3><div class="row">${stanceChips(l)}</div>${effChips(l)}
    ${L ? `<p class="n">Ein früherer Anlauf ist ${L.st === 'fail' ? 'gescheitert' : 'zurückgezogen worden'}.</p>` : ''}
    ${bl.length ? `<p class="w">Achtung: ${bl.map(p => P[p].n).join(' und ')} wird den Entwurf in der Ressortabstimmung blockieren. Sie brauchen dann den Koalitionsausschuss.</p>` : ''}
    <h3>Auf den Weg bringen</h3><div class="row"><button class="btn" data-start="${l.id}" data-o="">Regierungsentwurf</button><button class="btn alt" data-start="${l.id}" data-o="frakt">Über die Fraktionen</button><button class="btn alt" data-start="${l.id}" data-o="eilig">Besonders eilbedürftig</button></div>
    <p class="sub small">Regierungsentwurf: gründlich, das Ministerium schreibt, der Bundesrat nimmt sechs Wochen lang Stellung. Über die Fraktionen: schneller und ohne ersten Bundesratsdurchgang, aber handwerklich riskanter. Eilbedürftig: Bundesrat hat nur drei Wochen, die Länder sind verärgert.</p></div>`;
  }
  const info = K.stageInfo[L.st], nx = K.nextInfo(l.id);
  let act = '';
  if (L.st === 'block') act += `<h3>Blockade lösen</h3><p class="sub">${esc((L.blk || []).map(p => P[p].n).join(' und '))} blockiert. Wählen Sie Ihre Linie für den nächsten Koalitionsausschuss${nextKoa() ? ' am ' + esc(dtm(nextKoa())) : ''}.</p><div class="row">${[['abschw', 'Abschwächen'], ['paket', 'Paket-Deal'], ['macht', 'Richtlinienkompetenz'], ['zurueck', 'Zurückziehen']].map(([k, n]) => `<button class="btn sm ${L.plan === k ? '' : 'alt'}" data-plan="${l.id}" data-k="${k}">${n}</button>`).join('')}<button class="btn sm alt" data-callkoa="1">Koalitionsausschuss einberufen</button></div><p class="sub small">Abschwächen: Wirkung sinkt um ein Viertel. Paket: Partner bekommen ein eigenes Vorhaben. Richtlinienkompetenz: sicher, aber das Vertrauen leidet stark.</p>`;
  const showBT = ['kab', 'br1', 'l1', 'aus', 'l23', 'va_bt', 'ressort', 'ref'].includes(L.st);
  const showBR = l.art !== 'E' || ['br2', 'va', 'va_br', 'l23', 'aus'].includes(L.st);
  let bt = '', br = '';
  if (showBT) {
    const f = K.btForecast(l.id), tot = f.yes + f.no + f.ab;
    bt = `<h3>Prognose Bundestag</h3><div class="vote"><i style="width:${f.yes / tot * 100}%;background:#16794a"></i><i style="width:${f.ab / tot * 100}%;background:#9a9aa6"></i><i style="width:${f.no / tot * 100}%;background:#d4202c"></i></div><div class="row sp small"><span class="p">${f.yes} Ja</span><span>${f.ab} Enthaltung</span><span class="n">${f.no} Nein</span></div><p class="small ${f.pass ? 'p' : 'n'}">${f.need ? 'Nötig: ' + f.need + ' Ja-Stimmen. ' : ''}${f.pass ? 'Mehrheit steht nach heutigem Stand.' : 'Keine Mehrheit nach heutigem Stand.'}${f.nbDecisive ? ' <b class="n">Achtung: Mehrheit nur mit Stimmen der NB.</b>' : ''}</p>
    <div class="scroll"><table class="wings"><tr><th>Flügel</th><th>Stimmung</th><th>Abweichler</th><th></th></tr>${Object.entries(f.def).map(([w, d]) => `<tr><td>${esc(K.WINGS[w].n)}</td><td>${fmt(S.wings[w].mood, 0)}</td><td class="${d ? 'n' : ''}">${d}</td><td>${d && !L.wdeal[w] ? `<button class="btn sm alt" data-wing="${l.id}" data-w="${w}">Überzeugen</button>` : L.wdeal[w] ? '<span class="p small">Zusage</span>' : ''}</td></tr>`).join('')}</table></div>
    <div class="row" style="margin-top:8px">${['OEP', 'LB'].filter(p => (l.st[p] || 0) >= -1 && !L.oppDeal[p] && f.opp[p] !== 'ja').map(p => `<button class="btn sm alt" data-opp="${l.id}" data-p="${p}">Mit ${P[p].s} verhandeln</button>`).join('')}${L.st === 'l23' ? `<button class="btn sm alt" data-vertagen="${l.id}">Abstimmung vertagen</button>` : ''}</div>`;
  }
  if (showBR) {
    const f = K.brForecast(l.id);
    const bad = Object.entries(f.lv).filter(([x, v]) => v.r !== 'ja').sort((a, b) => K.LAENDER[b[0]].v - K.LAENDER[a[0]].v);
    br = `<h3>Prognose Bundesrat</h3><div class="grid2 split" style="--cols:minmax(0,.8fr) minmax(0,1.2fr)"><div class="map">${mapSVG('br', l.id)}</div><div><div class="row small"><span class="p"><b>${f.ja}</b> Ja</span><span><b>${f.enth}</b> Enthaltung</span><span class="n"><b>${f.nein}</b> Nein</span></div><p class="small ${f.pass ? 'p' : 'n'}">${l.art === 'E' ? (f.pass ? 'Kein Einspruch zu erwarten.' : 'Der Bundesrat wird den Vermittlungsausschuss anrufen.') : 'Nötig: ' + f.need + ' Stimmen. ' + (f.pass ? 'Reicht.' : 'Reicht nicht.')}</p><p class="sub small">Länder enthalten sich, sobald ein Koalitionspartner im Land dagegen ist. Bieten Sie Deals an:</p>
    ${bad.slice(0, 8).map(([x, v]) => `<div class="kv"><span><b>${esc(K.LAENDER[x].n)}</b> <span class="sub small">${K.LAENDER[x].v} St. · ${S.laender[x].coal.map(p => P[p].s).join('-')}</span></span><span class="row"><button class="btn sm alt" data-deal="${l.id}" data-l="${x}" data-k="geld" title="Bund übernimmt Kosten">Geld</button><button class="btn sm alt" data-deal="${l.id}" data-l="${x}" data-k="projekt">Projekt</button><button class="btn sm alt" data-deal="${l.id}" data-l="${x}" data-k="wort">Zusage</button></span></div>`).join('')}</div></div>`;
  }
  const res = (L.btRes ? `<div class="kv"><span>Bundestag</span><b>${L.btRes.yes} Ja · ${L.btRes.no} Nein</b></div>` : '') + (L.brRes ? `<div class="kv"><span>Bundesrat</span><b>${L.brRes.ja} von 69</b></div>` : '');
  const tools = !['in', 'nichtig', 'fail', 'stop', 'bp'].includes(L.st) ? `<div class="row" style="margin-top:12px">${(L.abs || 0) < 2 ? `<button class="btn sm alt" data-abs="${l.id}">Entwurf abschwächen (${L.abs || 0}/2)</button>` : ''}<button class="btn sm alt" data-zurueck="${l.id}">Zurückziehen</button></div>` : '';
  return `<div class="card">${head}${meta}${stepBar(L)}<div class="stepl">${K.STEPS.map(s => `<span>${s}</span>`).join('')}</div>
  <p><b>${esc(info[0])}</b>${nx ? ' · nächster Schritt ' + esc(dtm(nx)) : ''}${L.kraft && L.st === 'in' ? ' · gilt seit ' + esc(K.fmtDay(L.kraft)) : ''}${L.abs ? ' · abgeschwächt' : ''}</p>${res}${act}${bt}${br}${tools}
  <h3>Verlauf</h3><ul class="hist">${L.h.slice().reverse().map(([t, x]) => `<li><span class="sub small">${esc(dt(t))}</span> ${esc(x)}</li>`).join('')}</ul>
  <h3>Haltungen</h3><div class="row">${stanceChips(l, L)}</div>${effChips(l)}</div>`;
}
function nextKoa() { const e = S.ag.find(x => x.k === 'koa'); return e ? e.t : null; }

/* ---------- Kalender ---------- */
function vKalender() {
  const t0 = K.sod(K.now()), wd = (new Date(t0).getDay() + 6) % 7, mon = t0 - wd * D + sel.week * 7 * D;
  const days = []; for (let i = 0; i < 7; i++) days.push(mon + i * D);
  const cell = (t, s) => {
    const day = K.dkey(t), st = K.slotTime(day, s), past = st + 3 * H < K.now();
    const fx = K.fixedAt(day, s), c = S.cal.find(x => x.day === day && x.slot === s);
    if (fx) return `<div class="slot fix ${past ? 'past' : ''}"><span class="sl">${K.SLOTS[s][1]}</span>${esc(fx)}</div>`;
    if (c) return `<button class="slot mine ${past ? 'past' : ''}" ${!c.done ? `data-unbook="${c.id}"` : ''}><span class="sl">${K.SLOTS[s][1]}${c.done ? ' · erledigt' : ' · antippen zum Absagen'}</span>${esc(apptLabel(c))}${c.res ? `<div class="sub small">${esc(c.res)}</div>` : ''}</button>`;
    if (past) return `<div class="slot past"><span class="sl">${K.SLOTS[s][1]}</span></div>`;
    return `<button class="slot" data-book="${day}" data-s="${s}"><span class="sl">${K.SLOTS[s][1]}</span><span class="sub">+ Termin</span></button>`;
  };
  return `<div class="card"><div class="row sp"><h2>Kalender</h2><div class="row"><button class="btn sm alt" data-week="-1" ${sel.week <= 0 ? 'disabled' : ''}>Vorige Woche</button><button class="btn sm alt" data-week="1" ${sel.week >= 3 ? 'disabled' : ''}>Nächste Woche</button></div></div>
  <p class="sub">Drei Zeitfenster pro Tag. Gespräche und Verhandlungen belegen ein Fenster am selben Tag, Besuche und Reisen planen Sie vorab. Jeder Termin kostet Kraft. Kalenderwoche ${K.isoWeek(mon)}${K.isSitting(mon) ? ', Sitzungswoche des Bundestags' : ''}.</p>
  <div class="scroll"><div class="week">${days.map(t => `<div class="day ${t === t0 ? 'today' : ''}"><h4>${WD[new Date(t).getDay()]} ${new Date(t).getDate()}.${new Date(t).getMonth() + 1}.</h4>${[0, 1, 2].map(s => cell(t, s)).join('')}<div class="sub small" style="margin-top:6px">${dayEvents(t).filter(x => !['mine', 'fix'].includes(x.c)).map(x => esc(x.x)).join('<br>')}</div></div>`).join('')}</div></div></div>`;
}
function bookDialog(day, s) {
  const opts = Object.entries(K.APPTS).map(([k, a]) => `<option value="${k}">${esc(a.t)}</option>`).join('');
  modal(`<button class="x" data-close="1" aria-label="Schließen">×</button><div class="kick">${esc(dt(K.parseD(day)))} · ${K.SLOTS[s][1]}</div><h2>Termin planen</h2>
  <label for="bt">Art</label><select id="bt">${opts}</select><div id="bargw" style="margin-top:12px"></div><p class="sub" id="bdesc"></p><button class="btn" id="bok">Eintragen</button><div id="berr" class="n"></div>`);
  const upd = () => {
    const k = $('#bt').value, a = K.APPTS[k]; $('#bdesc').textContent = a.d + ' Kraft: ' + (a.en > 0 ? '−' + a.en : '+' + (-a.en)) + '.';
    let o = '';
    if (a.need === 'land') o = Object.entries(K.LAENDER).map(([l, L]) => `<option value="${l}">${esc(L.n)}${a === K.APPTS.mp ? ' – ' + esc((K.mpOf(l) || {}).n) : ''}</option>`).join('');
    if (a.need === 'wing') o = Object.entries(K.WINGS).filter(([w, W]) => W.lead).map(([w, W]) => `<option value="${w}">${esc(W.n)} (${esc(P[W.p].s)})</option>`).join('');
    if (a.need === 'verband') o = Object.entries(K.VERBAENDE).map(([p, n]) => `<option value="${p}">${esc(n)}</option>`).join('');
    if (a.need === 'staat') o = Object.entries(K.STAATEN).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('');
    $('#bargw').innerHTML = o ? `<label for="ba">Mit wem oder wohin</label><select id="ba">${o}</select>` : '';
  };
  $('#bt').onchange = upd; upd();
  $('#bok').onclick = () => { const k = $('#bt').value, a = $('#ba') ? $('#ba').value : null; const r = K.book(k, a, day, s); if (r !== 'ok') { $('#berr').textContent = 'Nicht möglich: ' + r + '.'; return; } closeModal(); save(); render(); };
}

/* ---------- Deutschland ---------- */
function vLand() {
  const l = sel.land || 'NW', L = S.laender[l], LL = K.LAENDER[l], mp = K.mpOf(l), v = K.landPoll(l);
  const modes = [['reg', 'Regierung'], ['mood', 'Stimmung für die Union'], ['wahl', 'Nächste Wahl']];
  const resRows = (r) => Object.entries(r).filter(([p]) => p !== 'SON').sort((a, b) => b[1] - a[1]).map(([p, x]) => `<div class="pollrow"><span>${P[p].s}</span><div class="bar"><i style="width:${x / 45 * 100}%;background:${pc(p)}"></i><span class="thr" style="left:${5 / 45 * 100}%"></span></div><span class="num" style="text-align:right">${fmt(x)}</span></div>`).join('');
  return `<div class="grid2 split" style="--cols:minmax(0,1fr) minmax(0,1fr)"><div class="card"><div class="row sp"><h2>Deutschland</h2></div><div class="row" style="margin-bottom:8px">${modes.map(([k, n]) => `<button class="btn sm ${sel.mapMode === k ? '' : 'alt'}" data-mapmode="${k}">${n}</button>`).join('')}</div><div class="map">${mapSVG(sel.mapMode)}</div>
  <p class="sub small">${sel.mapMode === 'mood' ? 'Blau: Union liegt über dem letzten Landtagswahlergebnis, rot: darunter.' : sel.mapMode === 'wahl' ? 'Rot: Wahl in weniger als vier Monaten, gelb: innerhalb eines Jahres.' : 'Farbe der stärksten Partei in der Landesregierung. Tippen Sie auf ein Land.'}</p></div>
  <div class="card"><div class="kick">${LL.v} Stimmen im Bundesrat · ${fmt(LL.pop)} Mio. Einwohner</div><h2>${esc(LL.n)}</h2>
  <div class="row">${L.coal.map(p => `<span class="chip"><i class="dot" style="background:${pc(p)}"></i>${esc(P[p].n)}</span>`).join('')}</div>
  ${mp ? `<div class="from">${ava(mp.id, 56)}<div><b>${esc(mp.n)}</b><div class="sub small">${esc(S.people[mp.id].r)} · ${esc(P[mp.p] ? P[mp.p].s : '')}</div><div class="small">Verhältnis zu Ihnen: <b>${fmt(mp.rel, 0)}</b>/100</div></div></div>` : ''}
  <div class="row"><button class="btn sm alt" data-view="kalender">Besuch planen</button>${sample && mp ? `<button class="btn sm" data-talk="${mp.id}">Anrufen</button>` : ''}</div>
  <h3>Landtagswahl am ${esc(K.fmtDay(L.next))}</h3><p class="sub small">Projektion nach heutiger Bundesstimmung${L.visits.length ? ', ' + L.visits.length + ' Besuche von Ihnen' : ''}:</p>${resRows(v)}
  <h3>Letztes Ergebnis</h3>${resRows(L.res)}</div></div>`;
}

/* ---------- Parlament ---------- */
function vParl() {
  const coal = S.coal.alive ? ['VU', 'BVP', 'SDA'] : ['VU', 'BVP'];
  const cs = K.coalSeats(), last = {}; S.polls.slice().reverse().forEach(p => { if (!last[p.n]) last[p.n] = p; });
  const brGroups = { 'Nur Koalitionsparteien': 0, 'Mit Oppositionsbeteiligung': 0 };
  for (const l in S.laender) { const c = S.laender[l].coal; if (c.every(p => ['VU', 'BVP', 'SDA'].includes(p))) brGroups['Nur Koalitionsparteien'] += K.LAENDER[l].v; else brGroups['Mit Oppositionsbeteiligung'] += K.LAENDER[l].v; }
  return `<div class="grid2"><div class="card"><h2>Bundestag</h2>${hemi(S.bt, K.SEAT_ORDER, coal, [String(cs), 'Sitze der Koalition · Mehrheit 316'])}<div class="legend">${K.SEAT_ORDER.map(p => `<span><i class="dot" style="background:${pc(p)}"></i>${P[p].s} ${S.bt[p]}</span>`).join('')}</div>
  <h3>Fraktionsflügel der Koalition</h3><div class="scroll"><table class="wings"><tr><th>Flügel</th><th>MdB</th><th>Stimmung</th><th>Sprecher</th></tr>${Object.entries(K.WINGS).filter(([w, W]) => coal.includes(W.p)).map(([w, W]) => `<tr><td>${esc(W.n)}</td><td>${W.mdb}</td><td><div class="bar" style="width:70px"><i style="width:${S.wings[w].mood}%;background:${S.wings[w].mood < 40 ? 'var(--neg)' : 'var(--ink)'}"></i></div></td><td class="small">${W.lead ? esc(K.pname(W.lead)) : ''}</td></tr>`).join('')}</table></div>
  <p class="sub small">Fraktionsdisziplin VU/BVP ${fmt(S.disc.VU, 0)}, SDA ${fmt(S.disc.SDA, 0)}.</p></div>
  <div><div class="card"><h2>Bundesrat</h2>${Object.entries(brGroups).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v} Stimmen</b></div>`).join('')}<p class="sub small">Zustimmungsgesetze brauchen 35 von 69 Stimmen. Länder mit Oppositionsbeteiligung enthalten sich oft.</p><div class="map" style="max-width:300px">${mapSVG('reg')}</div></div>
  <div class="card"><h2>Umfragen</h2>${pollTrend()}<div class="scroll" style="margin-top:8px"><table class="wings"><tr><th>Institut</th><th>Union</th><th>NB</th><th>SDA</th><th>ÖP</th><th>LB</th><th>BfS</th><th>LP</th></tr>${Object.values(last).map(p => `<tr><td>${esc(p.n)}<div class="sub small">${esc(dt(p.t))}</div></td><td>${fmt(p.v.VU + p.v.BVP)}</td>${['NB', 'SDA', 'OEP', 'LB', 'BFS', 'LP'].map(x => `<td>${fmt(p.v[x])}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="8" class="sub">Die erste Umfrage erscheint am nächsten Werktag um 12 Uhr.</td></tr>'}</table></div></div></div></div>`;
}

/* ---------- Regierung ---------- */
function vReg() {
  const kab = Object.entries(S.people).filter(([id, p]) => p.amt).sort((a, b) => (a[1].p === 'SDA') - (b[1].p === 'SDA'));
  const lead = ['p_stern', 'p_vogt', 'p_behrendt', 'p_brunner', 'p_hartinger', 'p_kallweit', 'p_hofer', 'p_ritter', 'p_amsel', 'p_dutt', 'p_kahl', 'p_bauer'];
  const card = (id, p, mini) => `<div class="pc"><div class="person">${ava(id, 52)}<div><h4>${esc(p.n)}</h4><div class="sub small">${esc(mini ? K.MINIS[p.mini] : p.r)} · ${esc(P[p.p] ? P[p.p].s : 'parteilos')}</div><div class="bar" style="margin-top:6px;width:120px"><i style="width:${p.rel}%;background:${p.rel < 35 ? 'var(--neg)' : 'var(--ink)'}"></i></div><div class="sub small">Verhältnis ${fmt(p.rel, 0)}${K.PEOPLE[id] && K.PEOPLE[id].komp ? ' · Kompetenz ' + K.PEOPLE[id].komp : ''}</div></div></div><div class="row" style="margin-top:8px">${sample ? `<button class="btn sm" data-talk="${id}">Gespräch</button>` : ''}${mini ? `<button class="btn sm alt" data-fire="${id}">Entlassen</button>` : ''}</div></div>`;
  return `<div class="card"><h2>Koalition</h2><div class="grid3"><div><div class="sub">Vertrauen der SDA</div><div style="font:700 30px 'IBM Plex Sans Condensed'" class="${S.coal.trust < 30 ? 'n' : ''}">${S.coal.alive ? fmt(S.coal.trust, 0) : 'zerbrochen'}</div></div><div><div class="sub">Loyalität der BVP</div><div style="font:700 30px 'IBM Plex Sans Condensed'">${fmt(S.coal.bvp, 0)}</div></div><div><div class="sub">Erfolge der SDA</div><div style="font:700 30px 'IBM Plex Sans Condensed'">${fmt(S.coal.sdaProfil, 0)}</div></div></div>
  <p class="sub">Die SDA braucht sichtbare Erfolge, sonst sinkt ihr Vertrauen. Unter 22 droht eine Koalitionskrise, unter 8 der Bruch. Nächster Koalitionsausschuss: ${nextKoa() ? esc(dtm(nextKoa())) : 'offen'}.</p><button class="btn alt sm" data-callkoa="1">Koalitionsausschuss einberufen</button></div>
  <div class="card"><h2>Bundeskabinett</h2><div class="ppl">${kab.map(([id, p]) => card(id, p, 1)).join('')}</div></div>
  <div class="card"><h2>Partei, Fraktionen, Opposition, Verbände</h2><div class="ppl">${lead.filter(id => S.people[id]).map(id => card(id, S.people[id], 0)).join('')}</div></div>`;
}

/* ---------- Europa ---------- */
function vEU() {
  const ds = K.DOSSIERS.map(d => [d, S.dos[d.id]]).sort((a, b) => a[1].t - b[1].t);
  return `<div class="card"><h2>Europa</h2><div class="grid3"><div><div class="sub">Ihr Einfluss in Brüssel</div><div style="font:700 30px 'IBM Plex Sans Condensed'">${fmt(S.me.eu, 0)}</div></div>${['FR', 'PL', 'IT', 'US', 'CN', 'UA'].map(c => `<div><div class="sub">Beziehung zu ${esc(({ FR: 'Frankreich', PL: 'Polen', IT: 'Italien', US: 'den USA', CN: 'China', UA: 'der Ukraine' })[c])}</div><div class="bar" style="margin-top:8px"><i style="width:${S.rel[c]}%;background:var(--ink)"></i></div></div>`).join('')}</div>
  <p class="sub">Im Rat der EU braucht ein Beschluss 15 Staaten mit 65 Prozent der Bevölkerung. Bei Einstimmigkeit reicht ein einziges Nein. Sind VU und SDA uneins, enthält sich Deutschland.</p></div>
  ${ds.map(([d, s]) => { const f = K.euForecast(d.id); const undec = Object.entries(f.res).filter(([c, r]) => c !== 'DE' && r !== (s.pos === 'nein' ? 'nein' : 'ja')).sort((a, b) => K.EU[b[0]][1] - K.EU[a[0]][1]).slice(0, 6);
    return `<div class="card"><div class="kick">${d.abst === 'EIN' ? 'Einstimmigkeit' : 'Qualifizierte Mehrheit'} · Abstimmung ${esc(K.fmtDay(s.t))}</div><h2>${esc(d.t)}</h2><p>${esc(d.d)}</p>
    ${s.done ? `<p><b>${s.res.pass ? 'Angenommen' : 'Abgelehnt'}</b> · Deutschland: ${esc(s.pos)}</p>` : `<p>Deutsche Position: <b>${s.pos ? esc({ ja: 'Zustimmung', nein: 'Ablehnung', enth: 'Enthaltung' }[s.pos]) : 'noch offen, die Vorlage kommt drei Wochen vor der Abstimmung'}</b></p>
    <div class="vote"><i style="width:${f.pop}%;background:#16794a"></i><i style="width:${f.npop}%;background:#d4202c;margin-left:auto"></i></div><div class="row sp small"><span class="p">${f.ja} Staaten, ${fmt(f.pop)} % dafür</span><span class="${f.pass ? 'p' : 'n'}">${f.pass ? 'würde angenommen' : 'würde scheitern'}</span><span class="n">${f.nein} dagegen</span></div>
    ${s.pos && s.pos !== 'enth' ? `<h3>Partner gewinnen</h3><div class="row">${undec.map(([c, r]) => `<button class="btn sm alt" data-lobby="${d.id}" data-c="${c}">${esc(K.EU[c][0])} (${r === 'enth' ? 'offen' : r})</button>`).join('')}</div>` : ''}`}</div>`; }).join('')}`;
}

/* ---------- Wirtschaft & Haushalt ---------- */
function vWirt() {
  const s = S.ser, B = S.bud, b = K.bilanz(), d = K.bilanz(B.draft, 1), edit = B.stage === 'eckwerte';
  const stages = [['eckwerte', 'Eckwerte (März)'], ['regE', 'Regierungsentwurf (Juli)'], ['bt1', '1. Lesung (Sept.)'], ['bereinigung', 'Bereinigung (Nov.)'], ['beschlossen', 'Beschluss (Nov./Dez.)'], ['in_kraft', 'In Kraft (Januar)']];
  const si = stages.findIndex(x => x[0] === B.stage);
  const charts = [['Arbeitslose (Mio.)', s.u, 2, v => fmt(v, 2)], ['Inflation (%)', s.pi, 1], ['Wachstum (%, Jahresrate)', s.g, 1], ['Geschäftsklima (Punkte)', s.ifo, 1], ['Asylerstanträge pro Monat', s.asyl, 1, v => fmt(v, 0)], ['Schuldenquote (% BIP)', s.debt, 1], ['EZB-Leitzins (%)', s.ecb, 1, v => fmt(v, 2)], ['Energiepreisindex', s.en, 1, v => fmt(v, 0)]];
  return `<div class="card"><h2>Konjunktur</h2><p class="sub">Neue Daten erscheinen zu festen Terminen: Arbeitsmarkt am Monatsanfang, Inflation am Monatsende, Wachstum 30 Tage nach Quartalsende, EZB alle sechs Wochen.</p><div class="grid3">${charts.map(([n, a, k, f]) => `<div><div class="row sp"><b class="small">${n}</b><b>${a.length ? (f ? f(a[a.length - 1][k]) : fmt(a[a.length - 1][k])) : ''}</b></div>${chart(a, { k, f })}</div>`).join('')}</div></div>
  <div class="card"><h2>Bundeshaushalt ${B.stage === 'in_kraft' || B.stage === 'vorlaeufig' ? B.year : B.nextYear}</h2><div class="steps" style="grid-template-columns:repeat(6,minmax(0,1fr))">${stages.map((x, i) => `<i class="${i < si ? 'on' : i === si ? 'cur' : ''}"></i>`).join('')}</div><div class="stepl" style="grid-template-columns:repeat(6,minmax(0,1fr))">${stages.map(x => `<span>${x[1]}</span>`).join('')}</div>
  ${B.stage === 'vorlaeufig' ? '<p class="n"><b>Vorläufige Haushaltsführung:</b> Kein beschlossener Haushalt, Investitionen liegen auf Eis.</p>' : ''}
  <div class="grid2" style="margin-top:10px"><div><h3>Laufendes Jahr</h3>${[['Einnahmen', b.ein], ['Ausgaben inkl. Zinsen', b.aus], ['davon Zinsen', b.zins], ['Neuverschuldung', b.nka], ['Erlaubt nach Schuldenbremse', b.erlaubt]].map(([k, v]) => `<div class="kv"><span>${k}</span><b class="num">${fmt(v, 1)} Mrd. €</b></div>`).join('')}<div class="kv"><span>Lücke zur Schuldenbremse</span><b class="${b.luecke > 0 ? 'n' : 'p'}">${b.luecke > 0 ? fmt(b.luecke, 1) + ' Mrd. € zu viel' : 'eingehalten'}</b></div><div class="kv"><span>Gesamtstaatliches Defizit (EU)</span><b class="${b.maast > 3 ? 'n' : ''}">${fmt(b.maast)} % des BIP</b></div><div class="kv"><span>Sondervermögen Infrastruktur: Abfluss</span><b>${fmt(S.eco.sv * 100, 0)} %</b></div>
  <p class="sub small">Verteidigungsausgaben über 1 % des BIP sind von der Schuldenbremse ausgenommen. Die Konjunkturkomponente erlaubt in schwachen Jahren mehr Kredite.</p></div>
  <div><h3>Entwurf ${B.nextYear}</h3>${edit ? '<p class="small">Eckwertephase: Legen Sie die Ressortbudgets fest. Kürzungen verärgern die Minister.</p>' : '<p class="sub small">Änderungen sind nur in der Eckwertephase (März bis Juli) möglich.</p>'}
  ${Object.entries(K.BUDGET).map(([k, x]) => `<div style="margin:6px 0"><label for="b-${k}" class="row sp small"><span>${esc(x.n)}</span><b class="num" id="bv-${k}">${fmt(B.draft[k], 1)}</b></label><input type="range" id="b-${k}" data-bud="${k}" min="${Math.round(x.b * .75)}" max="${Math.round(x.b * 1.3)}" step="0.5" value="${B.draft[k]}" ${edit ? '' : 'disabled'}></div>`).join('')}
  <div class="kv"><span>Neuverschuldung im Entwurf</span><b id="bdn">${fmt(d.nka, 1)} Mrd. €</b></div><div class="kv"><span>Lücke zur Schuldenbremse</span><b id="bdl" class="${d.luecke > 0 ? 'n' : 'p'}">${d.luecke > 0 ? fmt(d.luecke, 1) + ' Mrd. €' : 'keine'}</b></div></div></div></div>`;
}

/* ---------- Presse & Chronik ---------- */
function vPresse() {
  return `<div class="grid2 split" style="--cols:minmax(0,1.4fr) minmax(0,.8fr)"><div class="card"><h2>Meldungen</h2>${newsList(S.news.slice(0, 60))}</div><div><div class="card"><h2>Medienklima</h2><div class="bar" style="height:14px"><i style="left:50%;width:${Math.abs(S.media) / 60 * 50}%;${S.media < 0 ? 'left:auto;right:50%;' : ''}background:${S.media < 0 ? 'var(--neg)' : 'var(--pos)'}"></i></div><p class="sub small">${S.media < -15 ? 'Die Berichterstattung ist feindselig.' : S.media < 0 ? 'Eher kritisch.' : S.media < 15 ? 'Ausgewogen.' : 'Wohlwollend.'}</p>
  ${sample ? `<h3>Interview geben</h3><p class="sub small">Stellen Sie sich den Fragen einer Redaktion. Ihre Antworten schreiben Sie selbst, die Wirkung hängt davon ab, was Sie sagen. Kostet ein Zeitfenster heute.</p><select id="outlet">${K.OUTLETS.map(o => `<option>${esc(o)}</option>`).join('')}</select><button class="btn" style="margin-top:8px" data-interview="1">Interview beginnen</button>` : '<p class="sub small">Interviews und freie Gespräche sind verfügbar, wenn das Spiel in Claude geöffnet ist.</p>'}</div>
  <div class="card"><h2>Themen der Debatte</h2>${Object.entries(S.iss).sort((a, b) => b[1].sal - a[1].sal).map(([i, x]) => `<div class="pollrow" style="grid-template-columns:9.5em minmax(0,1fr) 3em"><span class="small">${esc(K.ISSUES[i].n)}</span><div class="bar"><i style="width:${x.perf}%;background:${x.perf < 35 ? 'var(--neg)' : x.perf > 55 ? 'var(--pos)' : 'var(--ink)'}"></i></div><span class="small num" style="text-align:right">${fmt(x.sal, 0)}</span></div>`).join('')}<p class="sub small">Balken: wie gut die Regierung bei dem Thema dasteht. Zahl: wie wichtig es gerade ist.</p></div>
  <div class="card"><h2>Wählergruppen</h2>${Object.entries(S.grp).map(([g, x]) => `<div class="pollrow" style="grid-template-columns:11em minmax(0,1fr) 3em"><span class="small">${esc(K.GROUPS[g].n)}</span><div class="bar"><i style="width:${x.a / 70 * 100}%;background:var(--ink)"></i></div><span class="small num" style="text-align:right">${fmt(x.a, 0)} %</span></div>`).join('')}<p class="sub small">Anteil, der mit der Regierung zufrieden ist.</p></div></div></div>`;
}
function vChronik() { return `<div class="card"><h2>Chronik</h2><ul class="hist">${S.log.slice().reverse().map(x => `<li><span class="sub small">${esc(dtm(x.t))}</span> ${esc(x.x)}</li>`).join('')}</ul></div>`; }
const VIEW_FN = { lage: vLage, post: vPost, gesetze: vGesetze, kalender: vKalender, land: vLand, parl: vParl, reg: vReg, eu: vEU, wirt: vWirt, presse: vPresse, chronik: vChronik };

/* ---------- Start und Ende ---------- */
function renderStart() {
  $('#app').innerHTML = `<div class="start"><div class="pic">${mapSVGStart()}</div><div class="form"><h1>Kanzleramt</h1><p>Sie regieren Deutschland. Die Zeit läuft wie in Wirklichkeit: Eine Sitzungswoche dauert eine Woche, ein Gesetz Monate, bis zur nächsten Bundestagswahl vergehen vier Jahre. Entscheidungen haben Fristen, Krisen kommen ohne Ankündigung.</p><p>Parteien und Personen sind erfunden. Bundestag, Bundesrat, Länder, Verfassungsgericht, EU und Haushaltsrecht funktionieren wie im echten Deutschland.</p>
  <label for="nm">Ihr Name</label><input type="text" id="nm" value="Alexandra Brandt" maxlength="40"><label for="tt">Amtsbezeichnung</label><select id="tt"><option>Bundeskanzlerin</option><option>Bundeskanzler</option></select><button class="btn" id="go" style="max-width:320px">Amtseid ablegen</button><p class="small">Ihr Spielstand wird gespeichert. Schauen Sie mehrmals am Tag vorbei: Was Sie verpassen, entscheidet das Kanzleramt für Sie.</p></div></div>`;
  $('#go').onclick = () => { K.newGame({ name: $('#nm').value.trim() || 'Alexandra Brandt', titel: $('#tt').value, dev: DEV }); S = K.S; save(true); render(); };
}
function mapSVGStart() { const M = K.MAP; let o = ''; for (const l in M.p) o += `<path d="${M.p[l]}" fill="${['BY', 'BW', 'NW', 'HE', 'SN', 'SH', 'ST', 'TH', 'BE', 'RP'].includes(l) ? '#2b2f3a' : '#d4202c'}" stroke="#0c0d10" stroke-width="1.4"/>`; return `<svg viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="Deutschlandkarte">${o}</svg>`; }
function renderOver() {
  const o = S.over;
  let body = '';
  if (o.kind === 'wahl') {
    const seats = o.seats, coal = o.coal;
    body = `<div class="kick">${o.early ? 'Vorgezogene Bundestagswahl' : 'Bundestagswahl'} · ${esc(K.fmtDay(o.t))}</div><h2>${o.win ? 'Sie bleiben im Amt' : 'Abgewählt'}</h2><p>${o.win ? 'Ihre Union kann eine Regierung bilden: ' + coal.filter(p => p !== 'BVP').map(p => P[p].s).join(' + ') + '.' : 'Ohne Sie gibt es eine Mehrheit. Sie gehen in die Opposition.'}</p>${hemi(seats, ['LB', 'BFS', 'SDA', 'OEP', 'FW', 'LP', 'VU', 'BVP', 'NB'].filter(p => seats[p]), coal, [coal ? String(coal.reduce((t, p) => t + (seats[p] || 0), 0)) : '–', 'Sitze Ihrer möglichen Koalition'])}${pollBars(o.v)}`;
  } else body = `<h2>${o.kind === 'putsch' ? 'Von der eigenen Partei gestürzt' : 'Rücktritt'}</h2><p>Ihre Amtszeit endet am ${esc(K.fmtDay(o.t))}.</p>`;
  const passed = Object.values(S.laws).filter(L => L.st === 'in').length;
  $('#app').innerHTML = `<div class="shell" style="grid-template-columns:minmax(0,760px);justify-content:center"><div class="card">${body}<h3>Bilanz</h3><div class="kv"><span>Amtszeit</span><b>${Math.round((o.t - S.created) / D)} Tage</b></div><div class="kv"><span>Gesetze in Kraft</span><b>${passed}</b></div><div class="kv"><span>Arbeitslosenquote</span><b>${fmt(S.eco.u)} %</b></div><div class="kv"><span>Schuldenquote</span><b>${fmt(S.eco.debt / S.eco.gdp * 100)} %</b></div><button class="btn" id="again" style="margin-top:14px">Neue Amtszeit beginnen</button></div></div>`;
  $('#again').onclick = () => { S = null; try { localStorage.removeItem(KEY); } catch (e) {} save(true, true); render(); };
}

/* ---------- Modal ---------- */
function modal(html) { $('#dlg').innerHTML = html; $('#modal').hidden = false; const f = $('#dlg').querySelector('input,select,textarea,button:not(.x)'); if (f) f.focus(); }
function closeModal() { $('#modal').hidden = true; $('#dlg').innerHTML = ''; if (chatAbort) { chatAbort.abort(); chatAbort = null; } }

/* ---------- Gespräche mit Claude ---------- */
let chatAbort = null;
function lageText() {
  const p = S.pollAvg || S.poll, e = S.eco;
  const top = Object.entries(S.iss).sort((a, b) => b[1].sal - a[1].sal).slice(0, 4).map(([i, x]) => K.ISSUES[i].n + ' (Regierung ' + (x.perf < 40 ? 'schwach' : x.perf > 55 ? 'stark' : 'mittel') + ')').join(', ');
  const laws = Object.entries(S.laws).filter(([id, L]) => !['fail', 'stop'].includes(L.st)).map(([id, L]) => K.lawById(id).t + ': ' + K.stageInfo[L.st][0]).join('; ');
  return `Datum: ${K.fmtDay(K.now())}. Umfragen: Union (VU+BVP) ${fmt(p.VU + p.BVP)} %, NB ${fmt(p.NB)} %, SDA ${fmt(p.SDA)} %, ÖP ${fmt(p.OEP)} %, LB ${fmt(p.LB)} %. Zufriedenheit mit der Regierung ${fmt(K.govApproval(), 0)} %. Arbeitslosenquote ${fmt(e.u)} %, Inflation ${fmt(e.pi)} %, Wachstum ${fmt(e.g)} %. Wichtigste Themen: ${top}. Laufende Gesetze: ${laws || 'keine'}. Letzte Schlagzeilen: ${S.news.slice(0, 4).map(n => n.h).join(' | ')}.`;
}
const WORLD = 'Fiktives, aber realistisches Deutschland. Parteien: Volksunion (VU, Mitte-rechts, Partei der Regierungschefin), Bayerische Volkspartei (BVP, Schwesterpartei in Bayern), Sozialdemokratische Allianz (SDA, Koalitionspartner), Ökologische Partei (ÖP), Linksbündnis (LB), Nationale Bewegung (NB, rechtspopulistisch, stärkste Oppositionskraft, mit ihr koaliert niemand), Liberale Partei (LP), Bündnis für Souveränität (BfS). Echte Institutionen: Bundestag, Bundesrat, Länder, Bundesverfassungsgericht, EU.';
function talk(id) {
  const p = S.people[id]; if (!p) return;
  if (!K.useSlotNow('Gespräch mit ' + p.n)) { flash = 'Heute ist kein Zeitfenster mehr frei. Gespräche belegen ein Fenster im Kalender.'; render(); return; }
  S.me.energie = Math.max(0, S.me.energie - 4);
  const msgs = []; let turns = 0;
  const laws = Object.entries(S.laws).filter(([lid, L]) => !['in', 'fail', 'stop', 'nichtig'].includes(L.st)).map(([lid]) => lid);
  const land = Object.keys(S.laender).find(l => S.laender[l].mp === id);
  const wing = Object.keys(K.WINGS).find(w => K.WINGS[w].lead === id);
  const persona = K.PEOPLE[id] || {};
  modal(`<button class="x" data-close="1" aria-label="Schließen">×</button><div class="from">${ava(id, 56)}<div><h2 style="margin:0">${esc(p.n)}</h2><div class="sub small">${esc(p.r)} · Verhältnis ${fmt(p.rel, 0)}/100</div></div></div><div class="chat" id="chat"></div><textarea id="say" placeholder="Was sagen Sie?"></textarea><div class="row" style="margin-top:8px"><button class="btn" id="send">Sagen</button><span class="sub small" id="cst"></span></div>`);
  const chat = $('#chat');
  const add = (who, txt) => { const d = document.createElement('div'); d.className = 'msg ' + who; d.textContent = txt; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
  add('them', p.n.split(' ').slice(-1)[0] === p.n ? 'Ja, bitte?' : 'Guten Tag. Sie wollten mich sprechen?');
  $('#send').onclick = async () => {
    const txt = $('#say').value.trim(); if (!txt || turns >= 6) return; $('#say').value = ''; add('me', txt); msgs.push(['Kanzlerin', txt]); turns++;
    const wait = add('them', '…'); $('#send').disabled = true;
    const prompt = `${WORLD}\nDu spielst ${p.n}, ${p.r}, Partei: ${P[p.p] ? P[p.p].n : 'parteilos'}. Persönlichkeit: Loyalität ${persona.loyal || 50}/100, Ehrgeiz ${persona.ehrg || 50}/100. Dein Verhältnis zur ${ttl()} ${S.me.name}: ${Math.round(p.rel)}/100.${land ? ' Du regierst ' + K.LAENDER[land].n + ' (' + K.LAENDER[land].v + ' Bundesratsstimmen, Koalition ' + S.laender[land].coal.map(x => P[x].s).join('-') + '). Dir sind Geld und Projekte für dein Land wichtig.' : ''}${wing ? ' Du sprichst für den ' + K.WINGS[wing].n + '.' : ''}\nLage: ${lageText()}\nGesetze im Verfahren (ID: Titel): ${laws.map(l => l + ': ' + K.lawById(l).t + ' (Haltung deiner Partei ' + (K.lawById(l).st[p.p] || 0) + ')').join('; ') || 'keine'}.\nBisheriges Gespräch:\n${msgs.map(m => m[0] + ': ' + m[1]).join('\n')}\nAntworte in deiner Rolle, auf Deutsch, höchstens vier Sätze, realistisch und eigensinnig. Gib nur JSON zurück: {"antwort": string, "beziehung": Zahl von -5 bis 5 (wie dieses Gespräch dein Verhältnis ändert), "zusage": null oder {"gesetz": ID aus der Liste, "art": "ja"} (nur wenn dir glaubhaft etwas angeboten wird, das zu deinen Interessen passt)}`;
    try {
      chatAbort = new AbortController();
      const r = await sample.json(prompt, { signal: chatAbort.signal, modelTier: 'quick', cache: false });
      wait.textContent = String((r && r.antwort) || '…');
      const dr = Math.max(-5, Math.min(5, Number(r && r.beziehung) || 0)); p.rel = Math.max(0, Math.min(100, p.rel + dr));
      if (r && r.zusage && laws.includes(r.zusage.gesetz)) {
        const L = S.laws[r.zusage.gesetz];
        if (land) L.land[land] = (L.land[land] || 0) + 1.5;
        if (wing) L.wdeal[wing] = 1;
        if (id === 'p_wendel') S.coal.trust = Math.min(100, S.coal.trust + 3);
        if (id === 'p_hofer') L.oppDeal.OEP = 1; if (id === 'p_ritter') L.oppDeal.LB = 1;
        K.log(p.n + ' sagt Unterstützung zu: ' + K.lawById(r.zusage.gesetz).t);
        $('#cst').textContent = 'Zusage erhalten: ' + K.lawById(r.zusage.gesetz).t;
      } else $('#cst').textContent = dr ? 'Verhältnis ' + (dr > 0 ? 'besser' : 'schlechter') : '';
      msgs.push([p.n, wait.textContent]); save();
    } catch (e) { if (e && e.code === 'not_granted') { sample = null; } wait.textContent = e && e.code === 'not_granted' ? 'Gespräche mit Claude sind nicht freigegeben.' : e && e.code === 'rate_limited' ? 'Gerade nicht erreichbar. Versuchen Sie es später.' : 'Die Verbindung ist abgebrochen.'; }
    $('#send').disabled = turns >= 6;
  };
}
function interview() {
  const outlet = $('#outlet') ? $('#outlet').value : K.OUTLETS[0];
  if (!K.useSlotNow('Interview: ' + outlet)) { flash = 'Heute ist kein Zeitfenster mehr frei.'; render(); return; }
  S.me.energie = Math.max(0, S.me.energie - 8);
  const qa = []; let q = null, done = false, sum = { w: 0, g: {} };
  modal(`<button class="x" data-close="1" aria-label="Schließen">×</button><div class="kick">Interview</div><h2>${esc(outlet)}</h2><div class="chat" id="chat"></div><textarea id="say" placeholder="Ihre Antwort"></textarea><div class="row" style="margin-top:8px"><button class="btn" id="send" disabled>Antworten</button><span class="sub small" id="cst"></span></div>`);
  const chat = $('#chat');
  const add = (who, txt) => { const d = document.createElement('div'); d.className = 'msg ' + who; d.textContent = txt; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
  const ask = async (last) => {
    const w = add('them', '…'); $('#send').disabled = true;
    const final = qa.length >= 3;
    const prompt = `${WORLD}\nDu bist eine erfahrene Journalistin bzw. ein Journalist von „${outlet}“ und führst ein kritisches, faires Interview mit der/dem ${ttl()} ${S.me.name} (VU). Lage: ${lageText()}\nBisher: ${qa.map(x => 'Frage: ' + x[0] + ' Antwort: ' + x[1]).join(' | ') || 'Noch keine Frage gestellt.'}\n${last ? 'Bewerte die letzte Antwort nüchtern, wie sie bei Wählern und Medien ankommt.' : ''} ${final ? 'Das Interview ist zu Ende: Stelle keine Frage mehr, schreibe stattdessen die Schlagzeile, die dein Medium daraus macht.' : 'Stelle dann die nächste Frage zu einem aktuellen, unbequemen Thema (ein bis zwei Sätze).'}\nGib nur JSON zurück: {"bewertung": ${last ? '{"wirkung": Zahl -3 bis 3, "gruppen": {"ren"|"arb"|"ang"|"mit"|"jun"|"aka"|"pre": Zahl -3 bis 3}, "patzer": true|false, "kommentar": ein Satz}' : 'null'}, "frage": ${final ? 'null' : 'string'}, "schlagzeile": ${final ? 'string' : 'null'}}`;
    try {
      chatAbort = new AbortController();
      const r = await sample.json(prompt, { signal: chatAbort.signal, modelTier: 'quick', cache: false });
      if (r && r.bewertung) { const b = r.bewertung; const wv = Math.max(-3, Math.min(3, Number(b.wirkung) || 0)); sum.w += wv; for (const g in (b.gruppen || {})) if (S.grp[g]) sum.g[g] = (sum.g[g] || 0) + Math.max(-3, Math.min(3, Number(b.gruppen[g]) || 0)); if (b.patzer) sum.w -= 2; $('#cst').textContent = String(b.kommentar || ''); }
      if (final || !r || !r.frage) {
        w.textContent = 'Danke für das Gespräch.'; done = true;
        const h = String((r && r.schlagzeile) || (outlet + ': Interview mit ' + S.me.name));
        S.media = Math.max(-60, Math.min(60, S.media + sum.w * 2)); S.me.popB = (S.me.popB || 0) + sum.w * .7;
        for (const g in sum.g) S.grp[g].sh += sum.g[g];
        K.news(outlet, h, 'Interview mit ' + ttl() + ' ' + S.me.name + '.', sum.w > 0 ? 1 : sum.w < 0 ? -1 : 0);
        K.log('Interview mit ' + outlet + ' (' + (sum.w > 0 ? 'gut angekommen' : sum.w < 0 ? 'schlecht angekommen' : 'neutral') + ').');
        add('them', 'Schlagzeile: ' + h); save();
      } else { q = String(r.frage); w.textContent = q; $('#send').disabled = false; }
    } catch (e) { w.textContent = 'Die Redaktion hat abgesagt.'; }
  };
  $('#send').onclick = () => { const a = $('#say').value.trim(); if (!a || done) return; $('#say').value = ''; add('me', a); qa.push([q, a]); ask(true); };
  ask(false);
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('button,[data-land]'); if (!b) return;
  const d = b.dataset;
  if (d.close) return closeModal();
  if (!S) return;
  if (d.view) { view = d.view; window.scrollTo(0, 0); return render(); }
  if (d.mail) { sel.mail = +d.mail; view = 'post'; const it = S.inbox.find(x => x.id === +d.mail); if (it) it.read = true; save(); return render(); }
  if (d.decide) { K.decide(+d.decide, +d.i); save(); return render(); }
  if (d.law && !d.wing && !d.opp && !d.deal) { sel.law = d.law; view = 'gesetze'; return render(); }
  if (d.cat) { sel.cat = d.cat; return render(); }
  if (d.start) { const r = K.startLaw(d.start, { frakt: d.o === 'frakt', eilig: d.o === 'eilig' }); flash = r === 'ok' ? 'Das Vorhaben ist gestartet. Den Fortschritt sehen Sie hier und im Posteingang.' : 'Läuft bereits.'; save(); return render(); }
  if (d.plan) { K.planKoa(d.plan, d.k); save(); return render(); }
  if (d.callkoa) { const t = K.callKoa(); flash = 'Koalitionsausschuss einberufen für ' + dtm(t) + '.'; save(); return render(); }
  if (d.wing) { if (!K.useSlotNow('Gespräch: ' + K.WINGS[d.w].n)) { flash = 'Heute ist kein Zeitfenster mehr frei.'; return render(); } const ok = K.offerWing(d.wing, d.w); flash = ok ? 'Der ' + K.WINGS[d.w].n + ' sagt Zustimmung zu.' : 'Der ' + K.WINGS[d.w].n + ' bleibt skeptisch.'; save(); return render(); }
  if (d.opp) { if (!K.useSlotNow('Verhandlung mit ' + P[d.p].s)) { flash = 'Heute ist kein Zeitfenster mehr frei.'; return render(); } const ok = K.offerOpp(d.opp, d.p); flash = ok ? P[d.p].n + ' stimmt zu, verlangt aber Änderungen. Der Entwurf wird abgeschwächt.' : P[d.p].n + ' lehnt ab.'; save(); return render(); }
  if (d.deal) { if (!K.useSlotNow('Telefonat ' + K.LAENDER[d.l].n)) { flash = 'Heute ist kein Zeitfenster mehr frei.'; return render(); } const r = K.offerLand(d.deal, d.l, d.k); flash = K.LAENDER[d.l].n + ': ' + (r.ok ? 'Einverstanden.' + (r.cost ? ' Kosten ' + fmt(r.cost) + ' Mrd. € pro Jahr.' : '') : 'Abgelehnt.'); save(); return render(); }
  if (d.abs) { K.abschwaechen(d.abs); save(); return render(); }
  if (d.vertagen) { K.vertagen(d.vertagen); save(); return render(); }
  if (d.zurueck) { K.zurueckziehen(d.zurueck); save(); return render(); }
  if (d.book) return bookDialog(d.book, +d.s);
  if (d.unbook) { K.unbook(+d.unbook); save(); return render(); }
  if (d.week) { sel.week = Math.max(0, Math.min(3, sel.week + +d.week)); return render(); }
  if (d.land) { sel.land = d.land; view = 'land'; return render(); }
  if (d.mapmode) { sel.mapMode = d.mapmode; return render(); }
  if (d.lobby) { if (!K.useSlotNow('Telefonat ' + K.EU[d.c][0])) { flash = 'Heute ist kein Zeitfenster mehr frei.'; return render(); } const ok = K.lobby(d.lobby, d.c); flash = K.EU[d.c][0] + ': ' + (ok ? 'unterstützt die deutsche Position.' : 'bleibt bei seiner Haltung.'); save(); return render(); }
  if (d.talk) return talk(d.talk);
  if (d.fire) { const p = S.people[d.fire]; modal(`<button class="x" data-close="1" aria-label="Schließen">×</button><h2>${esc(p.n)} entlassen?</h2><p>${p.p === 'SDA' ? 'Ein SDA-Minister: Das Vertrauen der SDA sinkt stark.' : p.p === 'BVP' ? 'Ein BVP-Minister: Hartinger wird toben.' : 'Ihre eigene Partei wird unruhig.'}</p><button class="btn" data-fireok="${d.fire}">Entlassen</button>`); return; }
  if (d.fireok) { K.fire(d.fireok); closeModal(); save(); return render(); }
  if (d.interview) return interview();
  if (d.dev) { S.dev = S.dev || { off: 0 }; S.dev.off += +d.dev; K.advance(K.now()); save(); return render(); }
});
document.addEventListener('input', ev => {
  const t = ev.target; if (!t.dataset || !t.dataset.bud) return;
  K.setDraft(t.dataset.bud, +t.value); $('#bv-' + t.dataset.bud).textContent = fmt(+t.value, 1);
  const d = K.bilanz(S.bud.draft, 1); $('#bdn').textContent = fmt(d.nka, 1) + ' Mrd. €'; const l = $('#bdl'); l.textContent = d.luecke > 0 ? fmt(d.luecke, 1) + ' Mrd. €' : 'keine'; l.className = d.luecke > 0 ? 'n' : 'p'; save();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------- Speichern ---------- */
function save(now, clear) {
  if (S) { S.saved = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  clearTimeout(saveT);
  saveT = setTimeout(cloudSave, now ? 50 : 4000);
  function cloudSave() { if (!db || !uid || !cloudReady) return; if (busy) { pend = true; return; } busy = true;
    Promise.resolve().then(() => db.doc('data/users/' + uid + '/stand').set(clear || !S ? { json: '', t: Date.now() } : { json: JSON.stringify(S), t: S.saved })).catch(() => {}).then(() => { busy = false; if (pend) { pend = false; cloudSave(); } }); }
}
function loadLocal() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 2 ? s : null; } catch (e) { return null; } }
async function cloud() {
  const c = window.claude; if (!c || !c.use) return;
  try { sample = await c.use('sample'); if (S) render(); } catch (e) {}
  try {
    const u = await c.use('user'); if (!u) return; uid = await u.id(); if (!uid) return;
    db = await c.use('db'); if (!db) return;
    const snap = await Promise.race([db.doc('data/users/' + uid + '/stand').get(), new Promise(r => setTimeout(() => r(null), 10000))]);
    if (!snap) return;
    if (snap.exists) { const d = snap.data(); if (d && d.json) { const s = JSON.parse(d.json); if (s.v === 2 && (!S || (s.saved || 0) > (S.saved || 0))) { S = K.load(s); catchUp(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} render(); } } cloudReady = true; if (S) save(true); }
    else if (!(snap.metadata && snap.metadata.fromCache)) { cloudReady = true; if (S) save(true); }
  } catch (e) {}
}
function catchUp() {
  if (!S) return;
  if (DEV && !S.dev) S.dev = { off: 0 };
  const before = S.seq; K.advance(K.now());
  if (S.seq !== before) save();
}
function loop() {
  tickClock();
}
function boot() {
  const s = loadLocal();
  if (s) { S = K.load(s); catchUp(); }
  render();
  setInterval(loop, 1000);
  setInterval(() => { if (!S || S.over) return; const seq = S.seq, day = K.dkey(K.now()); K.advance(K.now()); if (S.seq !== seq || day !== lastDay) { lastDay = day; save(); if ($('#modal').hidden) render(); } }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S) { catchUp(); render(); } });
  cloud();
}
boot();
})(window.K);
