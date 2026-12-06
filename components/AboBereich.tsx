'use client';
import { aboLaden, PLAN_NAME, VERWALTEN } from '@/lib/abo';
import { fdl } from '@/lib/zeit';

export function AboBereich() {
  const abo = aboLaden();
  const test = abo.plan === 'test';
  const store = abo.zahlweg === 'apple' ? 'Apple-ID' : abo.zahlweg === 'google' ? 'Google-Konto' : null;
  return (
    <section>
      <h3>Abo & Zahlung</h3>
      <dl className="profil">
        <dt>Aktuelles Abo</dt><dd><b>{PLAN_NAME[abo.plan]}</b>{test ? ' · kostenlos' : abo.preis ? ` · ${abo.preis}` : ''}</dd>
        <dt>Status</dt><dd>{abo.status === 'aktiv' ? 'Aktiv' : abo.status === 'gekuendigt' ? 'Gekündigt' : 'Abgelaufen'}{abo.bis ? (abo.status === 'aktiv' ? `, verlängert sich am ${fdl(abo.bis)}` : ` bis ${fdl(abo.bis)}`) : ''}</dd>
        <dt>Zahlung</dt><dd>{store ? `Über deine ${store}` : 'Noch keine Zahlungsart hinterlegt'}</dd>
      </dl>
      <p className="hint">{test
        ? 'Während der Testphase ist Kladde kostenlos und verlängert sich nicht automatisch. Was es danach kostet, erfährst du rechtzeitig vorher.'
        : `Bezahlt wird über deine ${store}. Kladde sieht und speichert keine Kartendaten. Zahlungsart ändern oder kündigen kannst du dort.`}</p>
      {abo.zahlweg
        ? <a className="btn" href={VERWALTEN[abo.zahlweg]} target="_blank" rel="noopener noreferrer">Abo und Zahlung verwalten</a>
        : <button className="btn" disabled title="Ab dem Start im App Store">Abo verwalten <small style={{ fontWeight: 400, marginLeft: 6 }}>ab Store-Start</small></button>}
    </section>
  );
}
