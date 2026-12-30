import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Te llaman',
    short_name: 'Te llaman',
    description: 'Aviso de turno accesible: vibra, destella y te dice a qué box ir.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fff9ea',
    theme_color: '#fff9ea',
    lang: 'es-AR',
    icons: [
      { src: '/icon', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  }
}
