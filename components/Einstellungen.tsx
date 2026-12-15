'use client';
import { useState } from 'react';
import { Profil, Adresse, signaturVorschlag } from '@/lib/state';
import { Thema, themaLaden, themaSetzen } from '@/lib/thema';

export type Persoenlich = {
  name: string; nachname: string; geburtsdatum: string; email: string; telefon: string; firma: string;
  privat: Adresse; arbeit: Adresse; startVon: 'privat' | 'arbeit';
  signaturAn: boolean; signaturText: string;
};
const LEER: Adresse = { strasse: '', plz: '', ort: '' };

export function persoenlichAus(p: Profil): Persoenlich {
  const privat = p.privat || (p.startVon !== 'arbeit' && p.start.plz ? { ...p.start } : { ...LEER });
  return {
    name: p.name || '', nachname: p.nachname || '', geburtsdatum: p.geburtsdatum || '', email: p.email || '', telefon: p.telefon || '', firma: p.firma || '',
    privat: { ...privat }, arbeit: { ...(p.arbeit || LEER) }, startVon: p.startVon || 'privat',
    signaturAn: p.signatur?.an ?? false, signaturText: p.signatur?.text || '',
  };
}

export function Einstellungen({ profil, speichern }: { profil: Profil; speichern: (w: Persoenlich) => Promise<void> }) {
  const [thema, setThema] = useState<Thema>(() => themaLaden());
  const [w, setW] = useState<Persoenlich>(() => persoenlichAus(profil));
  const [busy, setBusy] = useState(false), [fehler, setFehler] = useState('');
  const set = <K extends keyof Persoenlich>(k: K, v: Persoenlich[K]) => { setW(x => ({ ...x, [k]: v })); setFehler(''); };
  const setA = (wo: 'privat' | 'arbeit', k: keyof Adresse, v: string) => setW(x => ({ ...x, [wo]: { ...x[wo], [k]: k === 'plz' ? v.replace(/\D/g, '').slice(0, 5) : v, geo: k === 'plz' ? undefined : x[wo].geo } }));
  const wechsleThema = (t: Thema) => { setThema(t); themaSetzen(t); };

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    if (!w.name.trim()) return setFehler('Bitte gib deinen Vornamen ein.');
    if (w.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(w.email.trim())) return setFehler('Die E-Mail-Adresse sieht nicht vollständig aus.');
    for (const wo of ['privat', 'arbeit'] as const) if (w[wo].plz && w[wo].plz.length !== 5) return setFehler(`Die PLZ ${wo === 'privat' ? 'deiner Privatadresse' : 'deiner Arbeitsadresse'} braucht 5 Ziffern.`);
    if (!w[w.startVon].plz) return setFehler(`Deine Touren starten ${w.startVon === 'privat' ? 'zu Hause' : 'bei der Arbeit'} – dafür fehlt die PLZ.`);
    setBusy(true); try { await speichern(w); } finally { setBusy(false); }
  }

  const adressFelder = (wo: 'privat' | 'arbeit') => (
    <div className="adresse">
      <input aria-label="Straße und Hausnummer" placeholder="Straße und Hausnummer" value={w[wo].strasse} onChange={e => setA(wo, 'strasse', e.target.value)} autoComplete={wo === 'privat' ? 'street-address' : 'off'} />
      <div className="plz-ort">
        <input aria-label="PLZ" placeholder="PLZ" inputMode="numeric" value={w[wo].plz} onChange={e => setA(wo, 'plz', e.target.value)} autoComplete={wo === 'privat' ? 'postal-code' : 'off'} />
        <input aria-label="Ort" placeholder="Ort" value={w[wo].ort} onChange={e => setA(wo, 'ort', e.target.value)} autoComplete={wo === 'privat' ? 'address-level2' : 'off'} />
      </div>
    </div>
  );

  return (
    <>
      <section>
        <h3>Darstellung</h3>
        <div className="segment" role="radiogroup" aria-label="Erscheinungsbild">
          {([['hell', 'Hell'], ['dunkel', 'Dunkel'], ['system', 'System']] as const).map(([t, l]) =>
            <button key={t} type="button" role="radio" aria-checked={thema === t} className={thema === t ? 'an' : ''} onClick={() => wechsleThema(t)}>{l}</button>)}
        </div>
        <p className="hint">Kladde startet hell. „System“ folgt der Einstellung deines Handys.</p>
      </section>

      <form onSubmit={absenden} className="einst-form">
        <section>
          <h3>Persönliche Daten</h3>
          <div className="setup-form">
            <div className="zwei">
              <label>Vorname<input value={w.name} onChange={e => set('name', e.target.value)} autoComplete="given-name" /></label>
              <label>Nachname<input value={w.nachname} onChange={e => set('nachname', e.target.value)} autoComplete="family-name" /></label>
            </div>
            <label>E-Mail<input type="email" value={w.email} onChange={e => set('email', e.target.value)} autoComplete="email" inputMode="email" /></label>
            <div className="zwei">
              <label>Telefon<input type="tel" placeholder="optional" value={w.telefon} onChange={e => set('telefon', e.target.value)} autoComplete="tel" /></label>
              <label>Geburtsdatum<input type="date" value={w.geburtsdatum} onChange={e => set('geburtsdatum', e.target.value)} autoComplete="bday" /></label>
            </div>
            <label>Firma<input placeholder="optional" value={w.firma} onChange={e => set('firma', e.target.value)} autoComplete="organization" /></label>
          </div>
        </section>

        <section>
          <h3>Adressen</h3>
          <div className="setup-form">
            <fieldset><legend>Privat</legend>{adressFelder('privat')}</fieldset>
            <fieldset><legend>Arbeit <small>Büro, Firma oder Lager</small></legend>{adressFelder('arbeit')}</fieldset>
            <fieldset>
              <legend>Deine Touren starten …</legend>
              <div className="wahl">
                <button type="button" className={w.startVon === 'privat' ? 'an' : ''} onClick={() => set('startVon', 'privat')}><b>Zu Hause</b><span>Ich fahre von daheim los</span></button>
                <button type="button" className={w.startVon === 'arbeit' ? 'an' : ''} onClick={() => set('startVon', 'arbeit')}><b>Bei der Arbeit</b><span>Erst ins Büro, dann zu Kunden</span></button>
              </div>
            </fieldset>
          </div>
        </section>

        <section>
          <h3>E-Mails</h3>
          <div className="setup-form">
            <div className="wahl">
              <button type="button" className={w.signaturAn ? 'an' : ''} onClick={() => { set('signaturAn', true); if (!w.signaturText.trim()) set('signaturText', signaturVorschlag({ ...profil, ...w })); }}><b>Mit Signatur</b><span>Kladde setzt meine Signatur unter jede Mail</span></button>
              <button type="button" className={!w.signaturAn ? 'an' : ''} onClick={() => set('signaturAn', false)}><b>Ohne Signatur</b><span>Mein Mail-Programm fügt sie selbst ein</span></button>
            </div>
            {w.signaturAn
              ? <label>Deine Signatur<textarea rows={5} value={w.signaturText} onChange={e => set('signaturText', e.target.value)} />
                  <button type="button" className="btn ghost klein" onClick={() => set('signaturText', signaturVorschlag({ ...profil, ...w }))}>Aus meinen Daten neu erzeugen</button></label>
              : <small>Unter den Gruß setzt Kladde dann nur deinen Vornamen.</small>}
          </div>
        </section>

        <p className="hint schutz">Diese Angaben bleiben auf deinem Gerät. Die KI erfährt nur deinen Vornamen und Postleitzahl und Ort deines Startpunkts. Die Signatur setzt die App selbst unter die Mail.</p>
        {fehler && <p className="setup-fehler" role="alert">{fehler}</p>}
        <div className="setup-aktionen"><button className="btn primary gross" disabled={busy}>{busy ? 'Speichere …' : 'Speichern'}</button></div>
      </form>
    </>
  );
}
