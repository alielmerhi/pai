// Zugang zur Testphase: Der Code-Schlüssel liegt als Cookie UND im Gerätespeicher.
// Manche iPhone-Browser (In-App-Browser, Homescreen-App) behalten das Cookie nicht – dann zählt der Header.
const KEY = 'kladde-zugang';
export function zugangSpeichern(t: string) { try { localStorage.setItem(KEY, t); } catch {} }
export function zugangLoeschen() { try { localStorage.removeItem(KEY); } catch {} }
export function hatZugang() { try { return !!localStorage.getItem(KEY); } catch { return false; } }
export function api(url: string, init: RequestInit = {}) {
  let t = ''; try { t = localStorage.getItem(KEY) || ''; } catch {}
  const headers = new Headers(init.headers); if (t) headers.set('x-kladde-zugang', t);
  return fetch(url, { ...init, headers, credentials: 'same-origin' });
}
// Bei 401: zur Anmeldung, danach zurück hierher
// Grund wird angezeigt, damit sich Fehler eingrenzen lassen (keine persönlichen Daten)
export function zurAnmeldung(woher = '') {
  const grund = `${woher || 'api'}-401-k${hatZugang() ? 1 : 0}-s${(navigator as any).standalone ? 1 : 0}-v${process.env.NEXT_PUBLIC_VERSION}`;
  zugangLoeschen(); location.href = '/login?grund=' + encodeURIComponent(grund);
}

// Echte Abmeldung erkennt man an der Antwort der Zugangssperre, nicht an jeder 401
export async function istAbgemeldet(r: Response) {
  if (r.status !== 401) return false;
  try { const d = await r.clone().json(); return d?.error === 'Nicht angemeldet'; } catch { return false; }
}
