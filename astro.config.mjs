import { defineConfig } from 'astro/config';
import clerk from '@clerk/astro';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import { esES } from '@clerk/localizations';
import { tuteoClerk } from './src/lib/clerk-es.mjs';

const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

export default defineConfig({
  output: 'server',
  redirects: {
    '/whatsapp': 'https://wa.me/573053046180',
    '/propuestas/serna-echeverry': '/propuestas/serna-echeverri',
    '/sasa': '/presentaciones/sasa/aportar',
    '/cm': '/presentaciones/cm/aportar',
    '/presentaciones-con-ia': '/recursos/presentaciones-con-ia',
    '/bot-presentaciones': '/recursos/bot-presentaciones',
    '/curso-presentaciones': '/recursos/curso-presentaciones',
    '/recursos/guia-estudio-notebooklm': '/recursos/guia-notebooklm',
    '/recursos/guia-20prompts-notebooklm': '/recursos/guia-notebooklm',
    '/recursos/career-path-notebooklm': '/recursos/guia-notebooklm',
    // Páginas que ya no existen. La limpieza la aprobó Pablo el 7 dic 2026 (_nombre-anterior.astro).
    '/soluciones/empresas': '/empresas',
    '/soluciones/profesionales': '/profesionales',
    '/soluciones/startups': '/empresas',
    '/profesionales/product-managers': '/profesionales',
    '/servicios': '/',
    '/educacion': '/recursos',
    '/content/sobremi': '/sobre-pablo',
    '/forms/pre-taller': '/',
    '/recursos/preventa-vol2': '/recursos',
    '/servicios/producto': '/ruta-product',
    '/empresas/claude-l': '/empresas',
    '/empresas/claude-m': '/empresas',
    '/pagina-comercial': '/empresas',
    '/forms/checklist-sesion-enfoque': '/recursos',
    '/forms/guia-completa-pierde-tiempo': '/recursos',
    '/content/casosreales': '/sobre-pablo',
    '/content/como_funciona': '/recursos',
    '/content/precios': '/recursos',
    '/v2/camino': '/recursos#banda-paso-a-paso',
    // La sección se llamó Gana puntos en la primera vista previa. Desde el 21 dic 2026 es LuciRMe Descubre.
    '/gana-puntos': '/descubre',
    '/gana-puntos/[slug]': '/descubre/[slug]'
  },
  // 60 segundos: armar el plan de LuciRMe Teams con Gemini puede tardar hasta 50 (src/lib/plan-ia.ts).
  adapter: isVercel ? vercel({ maxDuration: 60 }) : node({ mode: 'standalone' }),
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  integrations: [
    clerk({
      localization: tuteoClerk(esES)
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