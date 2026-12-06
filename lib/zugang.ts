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
export function zurAnmeldung() { zugangLoeschen(); location.href = '/login'; }
