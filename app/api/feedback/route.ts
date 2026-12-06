// Meldungen an das Kladde-Team (Fehler, Ideen, Fragen).
// Zustellung per Mail, sobald RESEND_API_KEY und FEEDBACK_AN gesetzt sind; sonst nur im Server-Protokoll.
export const runtime = 'nodejs';
const ARTEN = ['Fehler', 'Idee', 'Frage', 'Sonstiges'] as const;
const kurz = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);

export async function POST(req: Request) {
  let b: any; try { b = await req.json(); } catch { return Response.json({ error: 'Ungültige Anfrage' }, { status: 400 }); }
  const art = ARTEN.includes(b?.art) ? b.art as string : null;
  const text = kurz(b?.text, 4000), antwort = kurz(b?.antwortAn, 200);
  if (!art) return Response.json({ error: 'Bitte wähle aus, worum es geht.' }, { status: 400 });
  if (text.length < 5) return Response.json({ error: 'Bitte beschreib kurz, worum es geht.' }, { status: 400 });
  if (antwort && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(antwort)) return Response.json({ error: 'Die E-Mail für die Antwort sieht nicht vollständig aus.' }, { status: 400 });
  // Technische Angaben nur in fester Form, keine freien Felder
  const t = b?.technik && typeof b.technik === 'object' ? {
    version: kurz(b.technik.version, 20), geraet: kurz(b.technik.geraet, 300), bildschirm: kurz(b.technik.bildschirm, 20),
    darstellung: kurz(b.technik.darstellung, 10), kontakte: Number(b.technik.kontakte) || 0, termine: Number(b.technik.termine) || 0,
  } : null;
  const nr = 'K-' + Date.now().toString(36).toUpperCase();
  const meldung = { nr, art, text, antwortAn: antwort || null, technik: t, zeit: new Date().toISOString() };
  console.log('[kladde-feedback]', JSON.stringify(meldung));

  const key = process.env.RESEND_API_KEY, an = process.env.FEEDBACK_AN;
  if (!key || !an) return Response.json({ ok: true, nr, zugestellt: 'protokoll' });
  const zeilen = [`${art} · ${nr}`, '', text, '', antwort ? `Antwort an: ${antwort}` : 'Keine Antwort-Adresse angegeben',
    t ? `\nTechnik: Version ${t.version}, ${t.bildschirm}, Darstellung ${t.darstellung}, ${t.kontakte} Kontakte, ${t.termine} Termine\n${t.geraet}` : ''];
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.FEEDBACK_VON || 'Kladde <onboarding@resend.dev>', to: [an], subject: `[Kladde] ${art}: ${text.slice(0, 60)}`, text: zeilen.join('\n'), ...(antwort ? { reply_to: antwort } : {}) }),
    });
    if (!r.ok) throw new Error(String(r.status));
    return Response.json({ ok: true, nr, zugestellt: 'mail' });
  } catch (e) {
    console.error('[kladde-feedback] Mailversand fehlgeschlagen', String(e));
    return Response.json({ ok: true, nr, zugestellt: 'protokoll' });
  }
}
