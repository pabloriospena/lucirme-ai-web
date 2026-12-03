import { defineConfig } from 'astro/config';
import clerk from '@clerk/astro';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import { esES } from '@clerk/localizations';

const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

export default defineConfig({
  output: 'server',
  redirects: {
    '/whatsapp': 'https://wa.me/573053046180',
    '/ruta-claude/kit': '/ruta-claude',
    '/propuestas/serna-echeverry': '/propuestas/serna-echeverri',
    '/sasa': '/presentaciones/sasa/aportar',
    '/cm': '/presentaciones/cm/aportar',
    '/presentaciones-con-ia': '/recursos/presentaciones-con-ia',
    '/bot-presentaciones': '/recursos/bot-presentaciones',
    '/curso-presentaciones': '/recursos/curso-presentaciones',
    '/recursos/guia-estudio-notebooklm': '/recursos/guia-notebooklm',
    '/recursos/guia-20prompts-notebooklm': '/recursos/guia-notebooklm',
    '/recursos/career-path-notebooklm': '/recursos/guia-notebooklm',
    '/v2/camino': '/recursos#banda-paso-a-paso'
  },
  adapter: isVercel ? vercel() : node({ mode: 'standalone' }),
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  integrations: [
    clerk({
      localization: esES
    })
  ],
  devToolbar: {
    enabled: false
  },
  vite: {
    ssr: {
      noExternal: ['xlsx']
    }
  }
});