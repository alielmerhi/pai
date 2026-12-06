'use client';
import { useEffect, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Geo } from '@/lib/region';
import { State, laden, speichern, leererState, logP } from '@/lib/state';
import { ausfuehren, Card } from '@/lib/tools';
import { kontext } from '@/lib/prompt';
import { termineAm } from '@/lib/planung';
import { Knopf, nachAktion, hinweise, auswaehlen, Statistik } from '@/lib/vorschlaege';
import { ft, fdl } from '@/lib/zeit';
import { Logo } from '@/components/Logo';
import { api as apiFetch, zurAnmeldung, istAbgemeldet } from '@/lib/zugang';
import { Einstellungen, Persoenlich } from '@/components/Einstellungen';
import { AboBereich } from '@/components/AboBereich';
import { Kontakt } from '@/components/Kontakt';
import { Einrichtung, Einrichtungswerte, Wissen } from '@/components/Einrichtung';
import { WissenEditor } from '@/components/WissenEditor';

type UiMsg = { role: 'user' | 'ai'; text: string; acts: { t: string; err?: boolean }[]; cards: Card[]; quellen?: { url: string; titel: string }[]; starts?: boolean; busy?: boolean; knoepfe?: Knopf[]; lokal?: boolean };
type ApiMsg = { role: 'user' | 'assistant'; content: any };
const MKEY = 'pai-ui-v2', AKEY = 'pai-api-v2', GKEY = 'pai-geo-v1', TKEY = 'pai-tipps-v1', HKEY = 'pai-hinweise-v1';

// PLZ-Koordinaten im Gerät zwischenspeichern; übertragen wird nur die PLZ.
let GEO: Record<string, Geo | null> = {};
async function geoFuer(plz: unknown) {
  const p = String(plz || '').replace(/\D/g, '');
  if (p.length !== 5 || p in GEO) return;
  try { const r = await apiFetch('/api/geo?plz=' + p); const d = await r.json(); if (r.ok) { GEO[p] = d.geo ?? null; localStorage.setItem(GKEY, JSON.stringify(GEO)); } } catch {}
}

const STARTS = ['Was steht heute an?', 'Wie fahre ich morgen?', 'Was weiß ich über Thomas Berger?', 'Wann passt ein Termin mit Petra Lindner?', 'Wie arbeitest du gerade?'];
const STARTS_NEU = ['Beispieldaten laden'];

function begruessung(S: State): UiMsg {
  const jetzt = new Date(), h = jetzt.getHours();
  const gruss = h >= 5 && h < 11 ? 'Guten Morgen' : h >= 11 && h < 18 ? 'Guten Tag' : 'Guten Abend';
  if (!S.profil.eingerichtet) return { role: 'ai', acts: [], cards: [], text: '' };
  if (!S.kontakte.length && !S.termine.length) return { role: 'ai', acts: [], cards: [], text:
    `${gruss}, ${S.profil.name}. Ich bin ${S.profil.assistent || 'Kladde'} und arbeite ab jetzt so, wie du es eingerichtet hast.\n\nSo nutzt du mich am besten:\n\n1. **Neuer Kunde?** Füg die Mail oder Signatur ein – ich lege den Kontakt an.\n2. **Nach dem Termin?** Tipp aufs Mikrofon und erzähl, wie es war – ich merke mir alles.\n3. **Unterwegs?** Frag „Wie fahre ich morgen?“ – ich plane die Route.\n\nWillst du erst mit erfundenen Beispielkunden ausprobieren?`,
    knoepfe: [{ key: 'beispiele', label: 'Beispieldaten laden', text: 'Beispieldaten laden' }, { key: 'erster-kontakt', label: 'Ersten Kontakt anlegen', text: 'Ich möchte einen neuen Kontakt anlegen.' }] };
  const heute = termineAm(S, jetzt).filter(t => +new Date(t.start) > +jetzt).length;
  const morgen = termineAm(S, new Date(+jetzt + 864e5)).length;
  const auf = S.aufgaben.filter(a => !a.erledigt && (!a.faellig || +new Date(a.faellig) <= +jetzt + 864e5)).length;
  const teile = [heute ? `heute noch ${heute} Termin${heute > 1 ? 'e' : ''}` : '', morgen ? `morgen ${morgen}` : '', auf ? `${auf} Aufgabe${auf > 1 ? 'n' : ''} fällig` : ''].filter(Boolean);
  return { role: 'ai', acts: [], cards: [], starts: true, text:
    `${gruss}${S.profil.name ? ', ' + S.profil.name : ''}. ${fdl(jetzt)}, ${ft(jetzt)} Uhr.\n\n${teile.length ? teile.join(', ').replace(/^./, c => c.toUpperCase()) + '.' : 'Nichts Dringendes.'}\n\nErzähl mir nach einem Termin, wie es war, füg eine Mail ein oder frag, was ansteht.` };
}

// Verlauf kürzen, ohne Werkzeug-Paare zu zerreißen: Schnitt nur vor einer echten Nutzer-Nachricht.
function kuerzen(m: ApiMsg[], max = 40): ApiMsg[] {
  if (m.length <= max) return m;
  for (let i = m.length - max; i < m.length; i++) if (m[i].role === 'user' && typeof m[i].content === 'string') return m.slice(i);
  return m.slice(-2);
}

// Abgeschlossene Runden schlank halten: Websuche-Ergebnisse sind groß und werden später nicht mehr gebraucht.
function verdichten(m: ApiMsg[]): ApiMsg[] {
  return m.map(x => {
    if (x.role !== 'assistant' || !Array.isArray(x.content)) return x;
    if (!x.content.some((b: any) => b.type === 'server_tool_use' || b.type === 'web_search_tool_result' || b.citations)) return x;
    const c = x.content.filter((b: any) => b.type !== 'server_tool_use' && b.type !== 'web_search_tool_result')
      .map((b: any) => (b.type === 'text' && b.citations ? { type: 'text', text: b.text } : b));
    return { ...x, content: c.length ? c : [{ type: 'text', text: '(Websuche)' }] };
  });
}

export default function Chat() {
  const [S, setS] = useState<State | null>(null);
  const [msgs, setMsgs] = useState<UiMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [resetArm, setResetArm] = useState(false);
  const api = useRef<ApiMsg[]>([]);
  const feed = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try { GEO = JSON.parse(localStorage.getItem(GKEY) || '{}'); } catch {}
    const s = laden() || leererState(); speichern(s); setS(s);
    try { api.current = JSON.parse(localStorage.getItem(AKEY) || '[]'); } catch { api.current = []; }
    let ui: UiMsg[] = []; try { ui = JSON.parse(localStorage.getItem(MKEY) || '[]'); } catch {}
    setMsgs(ui.length ? ui.map(m => ({ ...m, busy: false })) : [begruessung(s)]);
  }, []);
  const scrollZiel = useRef<'ende' | 'antwort' | null>('ende');
  useEffect(() => {
    try { localStorage.setItem(MKEY, JSON.stringify(msgs.filter(m => !m.busy).slice(-60))); } catch {}
    const f = feed.current; if (!f || !scrollZiel.current) return;
    if (scrollZiel.current === 'ende') { f.scrollTo({ top: f.scrollHeight, behavior: 'smooth' }); scrollZiel.current = null; return; }
    // Lange Antworten von oben lesen: die eigene Nachricht bleibt knapp oben sichtbar
    const el = f.querySelectorAll('.m-user'); const last = el[el.length - 1] as HTMLElement | undefined;
    if (last) f.scrollTo({ top: Math.max(0, last.offsetTop - 12), behavior: 'smooth' });
  }, [msgs]);

  const zeige = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3500); };

  // Diktat über die Spracherkennung des Browsers (Safari/Chrome). Der Text landet im Eingabefeld und wird erst beim Senden verschickt.
  const [hoert, setHoert] = useState(false);
  const [diktatMoeglich, setDiktatMoeglich] = useState(false);
  const rec = useRef<any>(null);
  const basis = useRef('');
  useEffect(() => { setDiktatMoeglich(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)); }, []);
  function startDiktat(vor?: string) {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!SR) return;
    const r = new SR(); r.lang = 'de-DE'; r.continuous = true; r.interimResults = true;
    const b = vor ?? input; basis.current = b ? b.trimEnd() + ' ' : '';
    r.onresult = (e: any) => {
      let t = ''; for (let k = 0; k < e.results.length; k++) t += e.results[k][0].transcript;
      setInput(basis.current + t);
      if (ta.current) { ta.current.style.height = 'auto'; ta.current.style.height = Math.min(ta.current.scrollHeight, 200) + 'px'; }
    };
    r.onerror = (e: any) => { setHoert(false); if (e.error === 'not-allowed') zeige('Mikrofon nicht erlaubt – in den Einstellungen freigeben'); else if (e.error !== 'aborted' && e.error !== 'no-speech') zeige('Diktat unterbrochen'); };
    r.onend = () => setHoert(false);
    try { r.start(); rec.current = r; setHoert(true); } catch { zeige('Diktat nicht möglich – nutze die Diktiertaste der Tastatur'); }
  }
  function stopDiktat() { try { rec.current?.stop(); } catch {} setHoert(false); }

  // Neue Version erkennen (Startbildschirm-App lädt sonst die alte weiter)
  const [neu, setNeu] = useState(false);
  useEffect(() => {
    const pruefe = () => apiFetch('/api/version', { cache: 'no-store' }).then(r => { if (r.status === 401) { zurAnmeldung('version'); throw new Error('401'); } return r.json(); }).then(d => { if (d.v && d.v !== process.env.NEXT_PUBLIC_VERSION) setNeu(true); }).catch(() => {});
    pruefe(); const t = setInterval(pruefe, 120000);
    const sicht = () => { if (document.visibilityState === 'visible') pruefe(); };
    document.addEventListener('visibilitychange', sicht);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', sicht); };
  }, []);

  async function senden(text: string) {
    if (!S || busy || !text.trim()) return;
    if (hoert) stopDiktat();
    setInput(''); setBusy(true); S.zug = (S.zug || 0) + 1; scrollZiel.current = 'antwort';
    if (ta.current) ta.current.style.height = 'auto';
    const cur: UiMsg = { role: 'ai', text: '', acts: [], cards: [], busy: true };
    setMsgs(m => [...m.map(x => ({ ...x, starts: false })), { role: 'user', text, acts: [], cards: [] }, cur]);
    const upd = () => setMsgs(m => [...m.slice(0, -1), { ...cur }]);
    const letzte = api.current[api.current.length - 1];
    let vorschlag: Knopf[] = [];
    let verlauf = letzte?.role === 'user' // nach abgebrochener Werkzeug-Runde: Text an die offenen Ergebnisse hängen
      ? kuerzen([...api.current.slice(0, -1), { role: 'user', content: [...(Array.isArray(letzte.content) ? letzte.content : [{ type: 'text', text: String(letzte.content) }]), { type: 'text', text }] }])
      : kuerzen([...api.current, { role: 'user', content: text }]);
    try {
      for (let runde = 0; runde < 10; runde++) {
        const r = await apiFetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: verlauf, kontext: kontext(S, new Date()) }) });
        if (await istAbgemeldet(r)) { zurAnmeldung('chat'); return; }
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Fehler');
        verlauf = [...verlauf, { role: 'assistant', content: d.content }];
        const texte = d.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim();
        if (texte) cur.text = texte;
        for (const b of d.content) {
          if (b.type === 'server_tool_use' && b.name === 'web_search') cur.acts.push({ t: `Im Internet gesucht: ${b.input?.query || ''}` });
          if (b.type === 'web_search_tool_result' && !Array.isArray(b.content)) cur.acts.push({ t: 'Websuche fehlgeschlagen', err: true });
          if (b.type === 'text' && Array.isArray(b.citations)) for (const c of b.citations) if (c.url && !(cur.quellen ||= []).some(q => q.url === c.url)) cur.quellen!.push({ url: c.url, titel: c.title || c.url });
        }
        upd();
        if (d.stop_reason === 'pause_turn') continue; // lange Websuche: unverändert zurückschicken
        const calls = d.content.filter((b: any) => b.type === 'tool_use');
        if (d.stop_reason !== 'tool_use' || !calls.length) break;
        for (const c of calls) { if (c.input?.plz) await geoFuer(c.input.plz); if (c.input?.start_plz) await geoFuer(c.input.start_plz); if (c.name === 'profil_aendern' && c.input?.feld === 'start_plz') await geoFuer(c.input.wert); }
        const results = calls.map((c: any) => {
          const ctx = { S, acts: [] as string[], cards: [] as Card[], now: new Date(), zug: S.zug, geo: GEO };
          try {
            const out = ausfuehren(c.name, c.input || {}, ctx);
            cur.acts.push(...ctx.acts.map(t => ({ t }))); cur.cards.push(...ctx.cards);
            vorschlag = [...nachAktion(S, c.name, c.input || {}, out), ...vorschlag];
            return { type: 'tool_result', tool_use_id: c.id, content: JSON.stringify(out ?? null) };
          } catch (e: any) {
            cur.acts.push({ t: e.message, err: true });
            return { type: 'tool_result', tool_use_id: c.id, content: 'FEHLER: ' + e.message, is_error: true };
          }
        });
        speichern(S); upd();
        verlauf = [...verlauf, { role: 'user', content: results }];
      }
      api.current = verdichten(verlauf);
    } catch (e: any) {
      cur.text = `Das hat nicht geklappt: ${e.message}`; cur.acts.push({ t: 'Keine Verbindung zur KI', err: true });
      // Verlauf auf den Stand vor dieser Nachricht zurücksetzen (keine halben Werkzeug-Paare); Aktionen bleiben in der Akte
      api.current = kuerzen(api.current);
    } finally {
      cur.knoepfe = zeigeKnoepfe(vorschlag);
      cur.busy = false; upd(); speichern(S); setS({ ...S }); scrollZiel.current = null;
      try { localStorage.setItem(AKEY, JSON.stringify(api.current)); } catch {}
      setBusy(false);
    }
  }

  // Vorschläge: Statistik fürs Lernen (gezeigt / genutzt), nur auf diesem Gerät
  const stat = () => { try { return JSON.parse(localStorage.getItem(TKEY) || '{}') as Statistik; } catch { return {} as Statistik; } };
  function zeigeKnoepfe(k: Knopf[]) {
    const st = stat(), w = auswaehlen(st, k);
    for (const x of w) { st[x.key] ||= { gezeigt: 0, genutzt: 0 }; st[x.key].gezeigt++; }
    try { localStorage.setItem(TKEY, JSON.stringify(st)); } catch {}
    return w;
  }
  function knopfDruck(k: Knopf) {
    const st = stat(); st[k.key] ||= { gezeigt: 1, genutzt: 0 }; st[k.key].genutzt++;
    try { localStorage.setItem(TKEY, JSON.stringify(st)); } catch {}
    if (k.diktat) { setInput(k.text); setMsgs(m => m.map((x, j) => (j === m.length - 1 ? { ...x, knoepfe: [] } : x))); if (diktatMoeglich) startDiktat(k.text); else { ta.current?.focus(); zeige('Erzähl per Diktiertaste der Tastatur'); } return; }
    senden(k.text);
  }

  // Hinweise zum richtigen Zeitpunkt: beim Öffnen, beim Zurückkehren in die App und alle 5 Minuten
  const sRef = useRef<State | null>(null); sRef.current = S;
  const busyRef = useRef(false); busyRef.current = busy;
  function pruefeHinweise() {
    const s = sRef.current; if (!s || busyRef.current) return;
    let gezeigt: Record<string, number> = {}; try { gezeigt = JSON.parse(localStorage.getItem(HKEY) || '{}'); } catch {}
    const neu = hinweise(s, new Date()).filter(h => !gezeigt[h.id]).slice(0, 2);
    if (!neu.length) return;
    neu.forEach(h => (gezeigt[h.id] = Date.now()));
    for (const [id, t] of Object.entries(gezeigt)) if (Date.now() - t > 7 * 864e5) delete gezeigt[id];
    try { localStorage.setItem(HKEY, JSON.stringify(gezeigt)); } catch {}
    scrollZiel.current = 'ende';
    setMsgs(m => [...m.map(x => ({ ...x, starts: false })), { role: 'ai', lokal: true, acts: [], cards: [], text: neu.map(h => h.text).join('\n\n'), knoepfe: zeigeKnoepfe(neu.flatMap(h => h.knoepfe)) }]);
  }
  useEffect(() => {
    if (!S) return;
    const t0 = setTimeout(pruefeHinweise, 800), t = setInterval(pruefeHinweise, 5 * 60000);
    const sicht = () => { if (document.visibilityState === 'visible') pruefeHinweise(); };
    document.addEventListener('visibilitychange', sicht);
    return () => { clearTimeout(t0); clearInterval(t); document.removeEventListener('visibilitychange', sicht); };
  }, [!!S]);

  function neuStart() {
    if (!resetArm) { setResetArm(true); setTimeout(() => setResetArm(false), 3000); return; }
    stopDiktat(); try { localStorage.removeItem(HKEY); } catch {} const s = leererState(); speichern(s); setS(s); api.current = []; localStorage.removeItem(AKEY);
    setMsgs([begruessung(s)]); setResetArm(false); zeige('Kladde neu gestartet');
  }

  const mobil = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const [panel, setPanel] = useState(false);
  const [profilEdit, setProfilEdit] = useState(false);
  const [einlesen, setEinlesen] = useState<'' | 'laeuft' | string>('');
  async function einrichten(w: Einrichtungswerte, wissen: Wissen | null) {
    if (!S) return;
    const bearbeitet = S.profil.eingerichtet;
    await geoFuer(w.start_plz);
    S.profil.eingerichtet = false;
    ausfuehren('profil_einrichten', w, { S, acts: [], cards: [], now: new Date(), geo: GEO });
    S.profil[S.profil.startVon === 'arbeit' ? 'arbeit' : 'privat'] = { ...S.profil.start };
    S.profil.startVon ||= 'privat';
    S.profil.wissen = wissen;
    speichern(S); setS({ ...S }); setProfilEdit(false); setPanel(false);
    if (bearbeitet) { setMsgs(m => [...m, { role: 'ai', lokal: true, acts: [{ t: 'Profil aktualisiert' }], cards: [], text: 'Dein Profil ist aktualisiert. Ab jetzt arbeite ich mit den neuen Angaben.' }]); scrollZiel.current = 'ende'; return; }
    api.current = []; localStorage.removeItem(AKEY);
    setMsgs([begruessung(S)]); scrollZiel.current = 'ende';
  }
  async function persoenlichSpeichern(w: Persoenlich) {
    if (!S) return;
    await Promise.all([geoFuer(w.privat.plz), geoFuer(w.arbeit.plz)]);
    const p = S.profil, mitGeo = (a: Persoenlich['privat']) => ({ strasse: a.strasse.trim(), plz: a.plz, ort: a.ort.trim(), geo: a.plz ? GEO[a.plz] ?? null : null });
    p.name = w.name.trim(); p.nachname = w.nachname.trim(); p.geburtsdatum = w.geburtsdatum; p.email = w.email.trim(); p.telefon = w.telefon.trim(); p.firma = w.firma.trim();
    p.privat = mitGeo(w.privat); p.arbeit = mitGeo(w.arbeit); p.startVon = w.startVon;
    p.start = { ...p[w.startVon]! };
    p.signatur = { an: w.signaturAn, text: w.signaturText.trim() };
    logP(S, 'Persönliche Daten in den Einstellungen geändert');
    speichern(S); setS({ ...S }); zeige('Einstellungen gespeichert');
  }
  function wissenSpeichern(text: string) {
    if (!S) return;
    S.profil.wissen = { quellen: [], ...(S.profil.wissen || {}), text, stand: S.profil.wissen?.stand || new Date().toISOString() };
    S.log.push({ ts: new Date().toISOString(), text: 'Branchenwissen von dir bearbeitet' });
    speichern(S); setS({ ...S }); zeige('Branchenwissen gespeichert');
  }
  async function neuEinlesen() {
    if (!S) return; setEinlesen('laeuft');
    try {
      const p = S.profil;
      const r = await apiFetch('/api/wissen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ beruf: p.beruf, branche: p.branche, ort: p.start.ort, arbeitsweise: p.arbeitsweise, nervt: p.nervt }) });
      if (await istAbgemeldet(r)) { zurAnmeldung('wissen2'); return; }
      const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Einlesen hat nicht geklappt.');
      S.profil.wissen = { text: d.text, quellen: d.quellen || [], stand: new Date().toISOString() };
      speichern(S); setS({ ...S }); setEinlesen(''); zeige('Neu eingelesen');
    } catch (e: any) { setEinlesen(e.message || 'Keine Verbindung.'); }
  }
  if (S && (!S.profil.eingerichtet || profilEdit)) return <Einrichtung fertig={einrichten} vorlage={profilEdit ? S.profil : null} abbrechen={profilEdit ? () => setProfilEdit(false) : undefined} />;

  return (
    <div className="chat">
      <header className="top"><div className="col">
        <div className="mark"><Logo height={28} /><span className="test">Testdaten</span></div>
        <div className="kopf-rechts"><button className="reset" onClick={() => setPanel(true)}>Einstellungen</button>
        <button className={'reset' + (resetArm ? ' arm' : '')} onClick={neuStart}>{resetArm ? 'Alles löschen? Nochmal tippen' : 'Neu starten'}</button></div>
      </div></header>
      <main className="feed" ref={feed}><div className="col"><div className="msgs">
        {msgs.map((m, i) => m.role === 'user'
          ? <UserNachricht key={i} text={m.text} />
          : <div key={i} className="m-ai">
              <div className="who">{S?.profil?.assistent || 'Kladde'}</div>
              {m.acts.length > 0 && <ul className="acts">{m.acts.map((a, j) => <li key={j} className={a.err ? 'err' : ''}>{a.t}</li>)}</ul>}
              {m.busy && !m.text && <div className="thinking" aria-label="Kladde denkt"><span>·</span><span>·</span><span>·</span></div>}
              {m.text && <div className="txt md"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ node, ...p }) => <a {...p} target="_blank" rel="noopener noreferrer" /> }}>{m.text}</ReactMarkdown></div>}
              {m.quellen && m.quellen.length > 0 && <div className="quellen">Quellen: {m.quellen.slice(0, 6).map((q, j) => <a key={j} href={q.url} target="_blank" rel="noopener noreferrer">{q.titel}</a>)}</div>}
              {m.cards.map((c, j) => c.type === 'mail' ? <MailKarte key={j} c={c} zeige={zeige} /> : c.type === 'ics' ? <KalenderKarte key={j} c={c} /> : c.type === 'navi' ? <NaviKarte key={j} c={c} /> : c.type === 'route' ? <RoutenKarte key={j} c={c} /> : <KontaktKarte key={j} c={c} zeige={zeige} />)}
              {i === msgs.length - 1 && !m.busy && m.knoepfe && m.knoepfe.length > 0 && <div className="knoepfe">{m.knoepfe.map(k => <button key={k.key + k.text} className={k.diktat ? 'diktat' : ''} onClick={() => knopfDruck(k)}>{k.diktat && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}{k.label}</button>)}</div>}
              {m.starts && <div className="starts">{(S && S.kontakte.length ? STARTS : STARTS_NEU).map(s => <button key={s} onClick={() => senden(s)}>{s}</button>)}</div>}
            </div>)}
      </div></div></main>
      <footer className="compose"><div className="col">
        <form className="box" onSubmit={e => { e.preventDefault(); senden(input); }}>
          {diktatMoeglich && <button type="button" className={'mic' + (hoert ? ' an' : '')} onClick={() => (hoert ? stopDiktat() : startDiktat())} aria-label={hoert ? 'Diktat beenden' : 'Diktieren'} title={hoert ? 'Diktat beenden' : 'Diktieren'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </button>}
          <textarea ref={ta} rows={1} value={input} placeholder={hoert ? 'Ich höre zu …' : 'Nachricht, Mail oder Notiz'} aria-label="Nachricht an Kladde"
            onChange={e => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px'; }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !mobil) { e.preventDefault(); senden(input); } }} />
          <button className="send" disabled={busy || !input.trim()} aria-label="Senden">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </form>
        <p className="note">Nur Testdaten. Alles bleibt auf diesem Gerät. Kladde sendet nichts selbst. <span className="ver">Version {process.env.NEXT_PUBLIC_VERSION}</span></p>
      </div></footer>
      {panel && S && <div className="panel" role="dialog" aria-label="Einstellungen">
        <div className="panel-col">
          <div className="panel-kopf"><h2>Einstellungen</h2><button className="btn ghost" onClick={() => setPanel(false)}>Schließen</button></div>
          <Einstellungen key={S.profil.name + (S.profil.startVon || '')} profil={S.profil} speichern={persoenlichSpeichern} />
          <section>
            <h3>Arbeitsweise</h3>
            <dl className="profil">
              <dt>Beruf</dt><dd>{S.profil.beruf}{S.profil.branche ? ` · ${S.profil.branche}` : ''}</dd>
              <dt>{S.profil.zeitmodell === 'flexibel' ? 'Termine' : 'Arbeitszeit'}</dt><dd>{S.profil.zeitmodell === 'flexibel' ? `flexibel, ${S.profil.arbeitsbeginn}–${S.profil.arbeitsende}` : `${S.profil.arbeitsbeginn}–${S.profil.arbeitsende}`}</dd>
              <dt>Assistent</dt><dd>{S.profil.assistent || 'Kladde'}</dd>
            </dl>
            <button className="btn" onClick={() => setProfilEdit(true)}>Arbeitsweise bearbeiten</button>
          </section>
          <section>
            <h3>Branchenwissen</h3>
            <p className="hint">{S.profil.wissen ? `Im Internet recherchiert am ${fdl(S.profil.wissen.stand)}. Was nicht stimmt, kannst du ändern oder löschen – ich arbeite dann mit deiner Version.` : 'Noch kein Branchenwissen.'}</p>
            {S.profil.wissen?.text && <WissenEditor key={S.profil.wissen.stand + S.profil.wissen.text.length} text={S.profil.wissen.text} speichern={wissenSpeichern} />}
            {S.profil.wissen && S.profil.wissen.quellen.length > 0 && <div className="quellen">Quellen: {S.profil.wissen.quellen.map((q, i) => <a key={i} href={q.url} target="_blank" rel="noopener noreferrer">{q.titel}</a>)}</div>}
            <button className="btn" disabled={einlesen === 'laeuft'} onClick={neuEinlesen}>{einlesen === 'laeuft' ? 'Lese mich ein … (ca. 1 Min.)' : S.profil.wissen ? 'Neu einlesen' : 'Jetzt einlesen'}</button>
            {einlesen && einlesen !== 'laeuft' && <p className="setup-fehler">{einlesen}</p>}
          </section>
          <AboBereich />
          <Kontakt S={S} />
        </div>
      </div>}
      {neu && <button className="update" onClick={() => location.reload()}>Neue Version da – tippen zum Laden</button>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

async function kopieren(t: string, label: string, zeige: (t: string) => void) {
  try { await navigator.clipboard.writeText(t); zeige(label + ' kopiert'); } catch { zeige('Kopieren nicht möglich – Text markieren'); }
}

function UserNachricht({ text }: { text: string }) {
  const lang = text.split('\n').length > 6 || text.length > 400;
  const [auf, setAuf] = useState(false);
  return (
    <div className={'m-user' + (lang && !auf ? ' zu' : '')}>
      {lang && !auf ? text.split('\n').slice(0, 4).join('\n') : text}
      {lang && <button className="mehr" onClick={() => setAuf(!auf)}>{auf ? 'Weniger' : `Ganze Mail (${text.split('\n').length} Zeilen)`}</button>}
    </div>
  );
}

function MailKarte({ c, zeige }: { c: Extract<Card, { type: 'mail' }>; zeige: (t: string) => void }) {
  const mailto = `mailto:${encodeURIComponent(c.an || '')}?subject=${encodeURIComponent(c.betreff)}&body=${encodeURIComponent(c.text)}`;
  const [auf, setAuf] = useState(false);
  const lang = c.text.split('\n').length > 9;
  return (
    <div className="card">
      <div className="to">Mail-Entwurf an {c.an || '–'}</div>
      <div className="subj">{c.betreff}</div>
      <pre className={lang && !auf ? 'zu' : ''}>{c.text}</pre>
      {lang && <button className="mehr" onClick={() => setAuf(!auf)}>{auf ? 'Weniger' : 'Ganzen Text zeigen'}</button>}
      <div className="row">
        <button className="btn primary" onClick={() => kopieren(c.text, 'Text', zeige)}>Text kopieren</button>
        <button className="btn" onClick={() => kopieren(c.betreff, 'Betreff', zeige)}>Betreff kopieren</button>
        <a className="btn ghost" href={mailto}>In Mail-App</a>
      </div>
    </div>
  );
}

function KontaktKarte({ c, zeige }: { c: Extract<Card, { type: 'vcard' }>; zeige: (t: string) => void }) {
  const form = useRef<HTMLFormElement>(null);
  let svg = '';
  try { const q: any = qrcode(0, 'L'); q.stringToBytes = (qrcode as any).stringToBytesFuncs['UTF-8']; q.addData(c.vcf, 'Byte'); q.make(); svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch {}
  const tel = (c.vcf.match(/^TEL;TYPE=CELL:(.+)$/m) || [])[1]?.trim();
  async function teilen() {
    const file = new File([c.vcf], `${c.name}.vcf`, { type: 'text/vcard' });
    if ((navigator as any).canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: c.name }); } catch {} }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = `${c.name}.vcf`; a.click(); zeige('Kontaktkarte geladen'); }
  }
  return (
    <div className="card vcard">
      {svg && <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} aria-label="QR-Code der Kontaktkarte" />}
      <div className="vc-body">
        <div className="to">Kontaktkarte · {c.nr}</div>
        <div className="subj">{c.name}</div>
        <div className="hint qr-hint">Am Rechner: QR-Code mit der iPhone-Kamera scannen.</div>
        <form ref={form} method="POST" action="/api/vcard" target="_blank">
          <input type="hidden" name="vcf" value={c.vcf} /><input type="hidden" name="name" value={c.name} />
          <div className="row">
            <button className="btn primary" type="submit">Kontakt speichern</button>
            {tel && <a className="btn" href={`tel:${tel}`}>Anrufen</a>}
            <button className="btn ghost" type="button" onClick={teilen}>Teilen</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function KalenderKarte({ c }: { c: Extract<Card, { type: 'ics' }> }) {
  return (
    <div className="card">
      <div className="to">Kalendereintrag</div>
      <div className="subj">{c.titel}</div>
      <div className="hint">Antippen öffnet „Zum Kalender hinzufügen“.</div>
      <form method="POST" action="/api/ics" target="_blank">
        <input type="hidden" name="ics" value={c.ics} /><input type="hidden" name="name" value={c.name} />
        <div className="row"><button className="btn primary" type="submit">In Kalender eintragen</button></div>
      </form>
    </div>
  );
}

function NaviKarte({ c }: { c: Extract<Card, { type: 'navi' }> }) {
  const ios = typeof navigator !== 'undefined' && /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  return (
    <div className="card">
      <div className="to">Navigation</div>
      <div className="subj">{c.titel}</div>
      <div className="hint">{c.ziel}</div>
      <div className="row">
        <a className="btn primary" href={ios ? c.apple : c.google} target="_blank" rel="noopener noreferrer">Route starten</a>
        <a className="btn ghost" href={ios ? c.google : c.apple} target="_blank" rel="noopener noreferrer">{ios ? 'Google Maps' : 'Apple Karten'}</a>
      </div>
    </div>
  );
}

function RoutenKarte({ c }: { c: Extract<Card, { type: 'route' }> }) {
  return (
    <div className="card">
      <div className="to">Tagesroute</div>
      <div className="subj">{c.titel}</div>
      <ol className="stopps">{c.stationen.map((s, i) => <li key={i}>{s}</li>)}</ol>
      <div className="row"><a className="btn primary" href={c.link} target="_blank" rel="noopener noreferrer">Ganze Route in Google Maps</a></div>
    </div>
  );
}
