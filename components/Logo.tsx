// Kladde-Zeichen (Entwurf 45 „Lesezeichen“): Notizbuch mit farbigem Lesezeichen. Nur Formen, keine Schrift nötig.
export const TINTE = '#1C1F24';
export const AKZENT = '#D0452F';
type P = { fg?: string; akzent?: string };
// Zeichen im 220er-Raster (Notizbuch 58–162 × 40–180)
export function LogoForm({ fg = TINTE, akzent = AKZENT }: P) {
  return (
    <g>
      <rect x="58" y="40" width="104" height="140" rx="14" fill={fg} />
      <path d="M116 40V116L131 102L146 116V40Z" fill={akzent} />
    </g>
  );
}
// Kopfzeile/Login: Zeichen, optional mit Schriftzug „kladde“
export function Logo({ height = 32, fg = 'currentColor', akzent = AKZENT, wort = true, title = 'Kladde' }: P & { height?: number; wort?: boolean; title?: string }) {
  const zeichen = (
    <svg viewBox="56 38 108 144" height={height} width={(height * 108) / 144} role="img" aria-label={title} style={{ color: 'var(--ink)', flex: 'none' }}>
      <LogoForm fg={fg} akzent={akzent} />
    </svg>
  );
  if (!wort) return zeichen;
  return (
    <span className="logo" style={{ display: 'inline-flex', alignItems: 'center', gap: height * 0.28, color: fg === 'currentColor' ? 'var(--ink)' : fg }}>
      {zeichen}
      <span aria-hidden="true" style={{ fontFamily: 'var(--f-display)', fontWeight: 800, fontStretch: '100%', fontSize: height * 0.95, lineHeight: 1, letterSpacing: '-.03em' }}>kladde</span>
    </span>
  );
}
