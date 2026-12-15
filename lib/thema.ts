// Erscheinungsbild: Kladde startet hell. Dunkel oder „wie das System“ wählt man bewusst in den Einstellungen.
export type Thema = 'hell' | 'dunkel' | 'system';
const KEY = 'kladde-thema';
export function themaLaden(): Thema {
  try { const t = localStorage.getItem(KEY); return t === 'dunkel' || t === 'system' ? t : 'hell'; } catch { return 'hell'; }
}
export function themaSetzen(t: Thema) {
  try { if (t === 'hell') localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch {}
  const h = document.documentElement;
  if (t === 'dunkel') h.dataset.theme = 'dark'; else if (t === 'system') h.removeAttribute('data-theme'); else h.dataset.theme = 'light';
  const dunkel = t === 'dunkel' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dunkel ? '#121417' : '#FAFAF8');
}
