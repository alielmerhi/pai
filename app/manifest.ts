import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Kladde', short_name: 'Kladde', start_url: '/', display: 'standalone', background_color: '#FAFAF8', theme_color: '#FAFAF8', lang: 'de',
    icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }, { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' }] };
}
