// src/pages/api/lista-espera-ruta-web.ts
// Registra un correo en el grupo de MailerLite de la lista de espera de la Ruta Web (señal de demanda).
// El cliente envía { email, segmento, autorizo, utm }. La API key y el group ID viven únicamente en el servidor.
// El grupo (MAILERLITE_GROUP_RUTA_WEB) y los campos segmento_ruta_web y utm_source_ruta_web los crea Productos y funnel.
// Este código no crea nada en MailerLite. Si falta el grupo, responde que el servicio no está disponible.
import type { APIRoute } from 'astro';
import { fetchMailerLite, NO_SE_GUARDO, registrarFormulario } from '../../lib/funnel.ts';
import { registrarAutorizacion } from '../../lib/autorizaciones';
import { SEGMENTOS_RUTA_WEB } from '../../data/ruta-web';

const SEGMENTOS: readonly string[] = SEGMENTOS_RUTA_WEB;

const json = (cuerpo: Record<string, unknown>, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

// El canal de origen sale del UTM de la visita. Solo letras, números y guiones, como pide Reglas sección 9.
const limpiarUtm = (v: unknown) => (typeof v === 'string' && /^[a-z0-9_-]{1,40}$/.test(v.trim()) ? v.trim() : '');

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const segmento = typeof body.segmento === 'string' ? body.segmento.trim() : '';
    const utmSource = limpiarUtm(body.utm?.source);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, campo: 'email', error: 'Escribe un correo válido.' }, 400);
    }
    if (!SEGMENTOS.includes(segmento)) {
      return json({ ok: false, campo: 'segmento', error: 'Elige la opción que más se parece a ti.' }, 400);
    }
    if (body.autorizo !== true) {
      return json({ ok: false, campo: 'autorizo', error: 'Marca la casilla para que podamos escribirte.' }, 400);
    }

    const apiKey = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || '').trim();
    const groupId = (process.env.MAILERLITE_GROUP_RUTA_WEB || '').trim();
    const fields: Record<string, string> = { segmento_ruta_web: segmento };
    if (utmSource) fields.utm_source_ruta_web = utmSource;
    const cuerpo: Record<string, unknown> = { email, groups: [groupId], fields };

    const registro = await registrarFormulario(ctx, {
      email, tipo: 'correo', formulario: 'rutaWeb', detalle: { segmento }, mailerlite: apiKey && groupId ? cuerpo : undefined,
    });
    if (registro.estado === 'fallo') return json({ ok: false, error: NO_SE_GUARDO }, 503);
    const guardado = registro.estado === 'guardado';
    if (!apiKey || !groupId) {
      console.error(`[lista-espera-ruta-web] Configuración faltante: apiKey=${Boolean(apiKey)}, groupId=${Boolean(groupId)}`);
      if (!guardado) return json({ ok: false, error: 'Servicio no disponible. Intenta más tarde.' }, 500);
      await registrarAutorizacion(email, 'rutaWeb');
      return json({ ok: true }, 200);
    }

    const enviar = (c: Record<string, unknown>) =>
      fetchMailerLite('https://connect.mailerlite.com/api/subscribers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(c),
      });

    let res = await enviar(cuerpo);
    // Si un campo aún no existe, registra el correo igual y sin los campos.
    if (res.status === 422) {
      const { fields: _omitido, ...sinCampos } = cuerpo;
      res = await enviar(sinCampos);
    }
    if (!res.ok && res.status !== 409) {
      console.error(`[lista-espera-ruta-web] Error MailerLite ${res.status}: ${await res.text()}`);
      if (!guardado) return json({ ok: false, error: 'No pudimos registrar tu correo. Intenta de nuevo.' }, 502);
    } else {
      await registro.enviado();
    }
    await registrarAutorizacion(email, 'rutaWeb');
    return json({ ok: true }, 200);
  } catch (error: unknown) {
    console.error('[lista-espera-ruta-web] Error inesperado en el servidor:', error);
    return json({ ok: false, error: 'Servicio no disponible. Intenta más tarde.' }, 500);
  }
};
