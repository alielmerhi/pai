// Kladde-Logo (Entwurf 75 „Heftseite“): der Name auf einer Heftzeile, links der rote Rand.
// Als Schriftzug für Kopfzeile und Login. Im Dunkelmodus ohne Heftlinien: nur Name und roter Rand.
export const ROT = '#D0452F';
export function Logo({ height = 32, title = 'Kladde' }: { height?: number; title?: string }) {
  return (
    <svg viewBox="0 0 168 56" height={height} width={(height * 168) / 56} role="img" aria-label={title} style={{ color: 'var(--ink)', flex: 'none', overflow: 'visible' }}>
      <rect className="logo-linie" x="0" y="9" width="168" height="1.6" style={{ fill: 'var(--line)' }} />
      <rect className="logo-linie" x="0" y="45" width="168" height="1.6" style={{ fill: 'var(--line)' }} />
      <rect x="0" y="0" width="3.5" height="56" fill={ROT} />
      <text x="13" y="44" fill="currentColor" style={{ fontFamily: 'var(--f-display)', fontWeight: 800, fontSize: 40, letterSpacing: '-0.045em' }}>kladde</text>
    </svg>
  );
}
