// Abo-Stand. In der Testphase fest; in der Store-Version füllt ihn der In-App-Kauf von Apple bzw. Google.
// Kartendaten sieht und speichert Kladde nie – die verwaltet der Store.
export type Abo = {
  plan: 'test' | 'monat' | 'jahr';
  status: 'aktiv' | 'gekuendigt' | 'abgelaufen';
  preis?: string;            // z. B. „14,99 € / Monat“ – kommt aus dem Store
  bis?: string | null;       // nächste Verlängerung bzw. Ende (ISO)
  zahlweg?: 'apple' | 'google' | null;
};
export const TESTPHASE: Abo = { plan: 'test', status: 'aktiv', zahlweg: null };
export const PLAN_NAME: Record<Abo['plan'], string> = { test: 'Testphase', monat: 'Kladde monatlich', jahr: 'Kladde jährlich' };
export function aboLaden(): Abo { return TESTPHASE; }
// Abo-Verwaltung des jeweiligen Stores (dort ändert man Zahlungsart, kündigt oder wechselt den Plan)
export const VERWALTEN: Record<'apple' | 'google', string> = {
  apple: 'https://apps.apple.com/account/subscriptions',
  google: 'https://play.google.com/store/account/subscriptions',
};
