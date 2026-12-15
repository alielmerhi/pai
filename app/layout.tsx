import './globals.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Kladde',
  description: 'Dein zweites Gehirn für die Arbeit mit Kunden',
  appleWebApp: { capable: true, title: 'Kladde', statusBarStyle: 'default' },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content',
  themeColor: '#FAFAF8', colorScheme: 'light dark',
};
// Standard ist hell; dunkel nur, wenn in den Einstellungen gewählt (oder „System“ und Handy dunkel)
const THEMA_SKRIPT = `try{var t=localStorage.getItem('kladde-thema'),h=document.documentElement;if(t==='dunkel')h.dataset.theme='dark';else if(t==='system')h.removeAttribute('data-theme');else h.dataset.theme='light';var d=t==='dunkel'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.addEventListener('DOMContentLoaded',function(){var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content','#121417')})}catch(e){}`;
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" data-theme="light" suppressHydrationWarning>
      <head>
        {/* Erscheinungsbild vor dem ersten Zeichnen setzen (kein Aufblitzen) */}
        <script dangerouslySetInnerHTML={{ __html: THEMA_SKRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@500..800&family=IBM+Plex+Sans:wght@400;500;600&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
