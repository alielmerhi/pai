'use client';
import { api, zurAnmeldung, istAbgemeldet } from '@/lib/zugang';
import { useState } from 'react';
import { State } from '@/lib/state';

const ARTEN = [
  { id: 'Fehler', titel: 'Fehler melden', hilfe: 'Was hast du gemacht, und was ist dann passiert?' },
  { id: 'Idee', titel: 'Idee oder Wunsch', hilfe: 'Was würde dir die Arbeit leichter machen?' },
  { id: 'Frage', titel: 'Frage', hilfe: 'Was möchtest du wissen?' },
  { id: 'Sonstiges', titel: 'Sonstiges', hilfe: 'Schreib uns, was du loswerden willst.' },
] as const;

// Kontakt zum Kladde-Team. Kundendaten werden nie automatisch mitgeschickt.
export function Kontakt({ S }: { S: State }) {
  const [art, setArt] = useState<string>(''), [text, setText] = useState(''), [antwort, setAntwort] = useState(S.profil.email || '');
  const [technik, setTechnik] = useState(true), [status, setStatus] = useState<'' | 'sendet' | 'fertig'>(''), [fehler, setFehler] = useState(''), [nr, setNr] = useState('');
  const gewaehlt = ARTEN.find(a => a.id === art);

  async function senden(e: React.FormEvent) {
    e.preventDefault(); setFehler('');
    if (!art) return setFehler('Bitte wähle aus, worum es geht.');
    if (text.trim().length < 5) return setFehler('Bitte beschreib kurz, worum es geht.');
    setStatus('sendet');
    try {
      const dunkel = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
      const r = await api('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        art, text, antwortAn: antwort.trim(),
        technik: technik ? { version: process.env.NEXT_PUBLIC_VERSION, geraet: navigator.userAgent, bildschirm: `${innerWidth}×${innerHeight}`, darstellung: dunkel ? 'dunkel' : 'hell', kontakte: S.kontakte.length, termine: S.termine.length } : null,
      }) });
      if (await istAbgemeldet(r)) { zurAnmeldung('feedback'); return; }
      const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Senden hat nicht geklappt.');
      setNr(d.nr); setStatus('fertig'); setText(''); setArt('');
    } catch (err) { setFehler(err instanceof Error ? err.message : 'Senden hat nicht geklappt.'); setStatus(''); }
  }

  if (status === 'fertig') return (
    <section>
      <h3>Kontakt zu uns</h3>
      <p className="kontakt-ok"><b>Danke, ist angekommen.</b> Deine Meldung hat die Nummer {nr}.{antwort ? ' Wir melden uns per Mail.' : ''}</p>
      <button className="btn" onClick={() => setStatus('')}>Noch etwas melden</button>
    </section>
  );
  return (
    <section>
      <h3>Kontakt zu uns</h3>
      <p className="hint">Fehler gefunden oder eine Idee? Schreib direkt an das Kladde-Team.</p>
      <form className="setup-form" onSubmit={senden}>
        <fieldset>
          <legend>Worum geht es?</legend>
          <div className="chips">{ARTEN.map(a => <button key={a.id} type="button" className={art === a.id ? 'an' : ''} aria-pressed={art === a.id} onClick={() => { setArt(a.id); setFehler(''); }}>{a.titel}</button>)}</div>
        </fieldset>
        <label>Deine Nachricht<textarea rows={5} value={text} onChange={e => { setText(e.target.value); setFehler(''); }} placeholder={gewaehlt?.hilfe || 'Erst oben auswählen, worum es geht.'} maxLength={4000} />
          <small>Bitte keine Namen oder Daten deiner Kunden hineinschreiben.</small></label>
        <label>Antwort an<input type="email" inputMode="email" value={antwort} onChange={e => setAntwort(e.target.value)} placeholder="optional – deine E-Mail" autoComplete="email" /></label>
        <label className="haken"><input type="checkbox" checked={technik} onChange={e => setTechnik(e.target.checked)} /><span>Technische Angaben mitschicken <small>(Version, Gerät, Anzahl Kontakte – keine Namen oder Inhalte)</small></span></label>
        {fehler && <p className="setup-fehler" role="alert">{fehler}</p>}
        <div className="setup-aktionen"><button className="btn primary" disabled={status === 'sendet'}>{status === 'sendet' ? 'Sende …' : 'Abschicken'}</button></div>
      </form>
    </section>
  );
}
