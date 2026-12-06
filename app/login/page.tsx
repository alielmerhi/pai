'use client';
import { useEffect, useState } from 'react';
import { Logo } from '@/components/Logo';
import { zugangSpeichern } from '@/lib/zugang';

export default function Login() {
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [grund, setGrund] = useState('');
  useEffect(() => { setGrund(new URLSearchParams(location.search).get('grund') || ''); }, []);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    if (r.ok) { const d = await r.json().catch(() => ({})); if (d.zugang) zugangSpeichern(d.zugang); location.replace('/'); } else { setErr((await r.json().catch(() => ({}))).error || 'Fehler'); setBusy(false); }
  }
  return (
    <main className="login">
      <form onSubmit={go}>
        <Logo height={56} />
        <p className="muted">Zugang nur mit Code. Demo mit Testdaten.</p>
        <input type="password" inputMode="numeric" autoComplete="current-password" placeholder="Zugangscode" value={code} onChange={e => setCode(e.target.value)} autoFocus aria-label="Zugangscode" />
        <button className="btn primary" disabled={busy || !code}>{busy ? 'Prüfe …' : 'Öffnen'}</button>
        {err && <p className="err">{err}</p>}
        <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>Version {process.env.NEXT_PUBLIC_VERSION}{grund ? ` · Grund: ${grund}` : ''}</p>
      </form>
    </main>
  );
}
