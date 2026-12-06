import { NextResponse, type NextRequest } from 'next/server';

// Zugangsschutz der Testphase für die Server-Schnittstellen (KI, Websuche, Geodienst, Meldungen).
// Die Seiten selbst enthalten keine Daten (die liegen auf dem Gerät); sie prüfen den Zugang beim Start.
// Gültig ist das Cookie ODER der Header x-kladde-zugang (für Browser, die das Cookie nicht behalten).
async function token(p: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pai:' + p));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function middleware(req: NextRequest) {
  const soll = process.env.PAI_PASSCODE;
  const t = soll ? await token(soll) : null;
  const ok = !!t && (req.cookies.get('pai')?.value === t || req.headers.get('x-kladde-zugang') === t);
  if (ok) return NextResponse.next();
  return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 });
}
// Frei: Anmeldung sowie die reinen Download-Helfer für Kalender und Kontaktkarte (enthalten nur, was das Gerät schickt)
export const config = { matcher: ['/api/((?!login|ics|vcard).*)'] };
