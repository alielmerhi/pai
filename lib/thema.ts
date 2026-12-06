// Erscheinungsbild: hell, dunkel oder wie das System – nur auf diesem Gerät gespeichert
export type Thema = 'hell' | 'dunkel' | 'system';
const KEY = 'kladde-thema';
export function themaLaden(): Thema {
  try { const t = localStorage.getItem(KEY); return t === 'hell' || t === 'dunkel' ? t : 'system'; } catch { return 'system'; }
}
export function themaSetzen(t: Thema) {
  try { if (t === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch {}
  const h = document.documentElement;
  if (t === 'hell') h.dataset.theme = 'light'; else if (t === 'dunkel') h.dataset.theme = 'dark'; else h.removeAttribute('data-theme');
}
