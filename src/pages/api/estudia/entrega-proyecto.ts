// src/pages/api/estudia/entrega-proyecto.ts
// Entrega de proyectos de Estud-IA (nivel Intermedio). Sin login.
//   POST { estudiante, correo, grupo, proyecto, problema, datos, modelo, logro, fallo, mejora, enlace, adicional?, confirmo, website? }
// Guarda en la base de Notion "Entregas de proyectos · Estud-IA Intermedio" (NOTION_TOKEN + NOTION_ENTREGAS_DB).
// Respaldo: copia en Redis (vence a los 14 días) por si Notion falla. Con que una de las dos funcione, responde ok.
import type { APIRoute } from 'astro';
import { agregarALista, json, usaRedis } from '../../../lib/taller-store';

export const prerender = false;

const texto = (v: unknown, max: number) =>
  String(v ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);

const urlValida = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

const rt = (v: string) => ({ rich_text: v ? [{ text: { content: v.slice(0, 1900) } }] : [] });

export const POST: APIRoute = async ({ request }) => {
  const c: any = await request.json().catch(() => ({}));
  if (c.website) return json({ ok: true }); // honeypot

  const d = {
    estudiante: texto(c.estudiante, 120),
    correo: texto(c.correo, 160),
    grupo: texto(c.grupo, 80),
    proyecto: texto(c.proyecto, 160),
    problema: texto(c.problema, 1800),
    datos: texto(c.datos, 1800),
    modelo: texto(c.modelo, 400),
    logro: texto(c.logro, 1800),
    fallo: texto(c.fallo, 1800),
    mejora: texto(c.mejora, 1800),
    enlace: texto(c.enlace, 500),
    adicional: texto(c.adicional, 500),
  };

  if (!d.estudiante || !d.proyecto || !d.grupo) {
    return json({ ok: false, error: 'Completa nombre, grupo y nombre del proyecto.' }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo)) {
    return json({ ok: false, error: 'Escribe un correo válido.' }, 400);
  }
  if (!urlValida(d.enlace)) return json({ ok: false, error: 'El enlace al proyecto debe empezar por https://' }, 400);
  if (d.adicional && !urlValida(d.adicional)) {
    return json({ ok: false, error: 'El enlace adicional debe empezar por https://' }, 400);
  }
  if (!c.confirmo) return json({ ok: false, error: 'Marca la confirmación sobre los datos.' }, 400);

  let guardado = false;

  const token = (process.env.NOTION_TOKEN || '').trim();
  const db = (process.env.NOTION_ENTREGAS_DB || '').trim();
  if (token && db) {
    try {
      const r = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Notion-Version': '2022-06-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          parent: { database_id: db },
          properties: {
            Proyecto: { title: [{ text: { content: d.proyecto } }] },
            Estudiante: rt(d.estudiante),
            Correo: { email: d.correo },
            Grupo: rt(d.grupo),
            'Problema que resuelve': rt(d.problema),
            'Datos usados': rt(d.datos),
            'Modelo o técnica': rt(d.modelo),
            'Qué lograste y cómo lo comprobaste': rt(d.logro),
            'Qué no funcionó o no se comprobó': rt(d.fallo),
            'Qué mejorarías': rt(d.mejora),
            'Enlace del proyecto': { url: d.enlace },
            'Enlace adicional': { url: d.adicional || null },
          },
        }),
      });
      if (r.ok) guardado = true;
      else console.error('[entrega-proyecto] Notion', r.status, (await r.text()).slice(0, 300));
    } catch (e: any) {
      console.error('[entrega-proyecto] Notion', e?.message);
    }
  } else {
    console.error('[entrega-proyecto] Falta NOTION_TOKEN o NOTION_ENTREGAS_DB');
  }

  try {
    if (usaRedis()) {
      await agregarALista('estudia:intermedio:entregas', { ...d, creado: new Date().toISOString() });
      guardado = true;
    }
  } catch (e: any) {
    console.error('[entrega-proyecto] Redis', e?.message);
  }

  if (!guardado) return json({ ok: false, error: 'No se pudo guardar. Intenta de nuevo en un momento.' }, 502);
  return json({ ok: true });
};
