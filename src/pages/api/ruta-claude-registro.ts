// src/pages/api/ruta-claude-registro.ts
// Registra un correo en el grupo de MailerLite Aviso Claude Pasos 5 a 7 (desde el 10 dic 2026, Canal growth:
// un solo grupo de aviso para FormularioAviso y AvisoCorreo). Antes iba a Claude desde cero - Ruta inscritos.
// El cliente envía { email, ref? }. La API key, el group ID y REF_SECRET viven solo en el servidor.
//
// Referidos: cada inscrito recibe un enlace personal (campo claude_enlace). Si alguien nuevo entra
// por ese enlace, se guarda quién lo trajo (claude_referido_por) y se suma 1 a claude_referidos de
// quien compartió. Solo cuenta si el correo es nuevo y distinto al de quien comparte.
// Si REF_SECRET no está configurada, el registro funciona igual, sin referidos.
import type { APIRoute } from 'astro';
import { fetchMailerLite, NO_SE_GUARDO, registrarFormulario } from '../../lib/funnel.ts';
import { registrarAutorizacion } from '../../lib/autorizaciones';
import { crearCodigoRef, enlacePersonal, leerCodigoRef } from '../../lib/ruta-ref';

const ML = 'https://connect.mailerlite.com/api/subscribers';

const json = (cuerpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  try {
    const body = await request.json().catch(() => ({}));
    const { email, honeypot, ref, autorizo } = body;

    // Anti-bot: si el campo oculto viene lleno, se responde ok sin registrar
    if (honeypot) return json({ ok: true });

    const emailStr = typeof email === 'string' ? email.trim() : '';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailStr || !emailRegex.test(emailStr)) {
      return json({ ok: false, error: 'Por favor ingresa un correo electrónico válido.' }, 400);
    }

    // La persona debe autorizar que le escribamos (Ley 1581 de 2012). Texto en src/data/autorizacion.ts.
    if (autorizo !== true) {
      return json({ ok: false, campo: 'autorizo', error: 'Marca la casilla para que podamos escribirte.' }, 400);
    }

    const apiKey = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || '').trim();
    const groupId = (process.env.MAILERLITE_GROUP_AVISO_CLAUDE_KIT || '').trim();
    const secreto = (process.env.REF_SECRET || '').trim();

    const cabeceras = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    const miCodigo = secreto ? crearCodigoRef(emailStr, secreto) : '';
    const fields: Record<string, string> = { camino: 'claude', paso: 'ruta-claude-kit' };
    if (miCodigo) fields.claude_enlace = enlacePersonal(miCodigo, 'ruta-claude');

    const cuerpo = { email: emailStr, groups: [groupId], fields };
    const registro = await registrarFormulario(ctx, {
      email: emailStr, tipo: 'correo', formulario: 'ruta-claude', detalle: { paso: fields.paso },
      mailerlite: apiKey && groupId ? cuerpo : undefined,
    });
    if (registro.estado === 'fallo') return json({ ok: false, error: NO_SE_GUARDO }, 503);
    const guardado = registro.estado === 'guardado';

    if (!apiKey || !groupId) {
      console.error(`[ruta-claude-registro] Configuración faltante: apiKey=${Boolean(apiKey)}, groupId=${Boolean(groupId)}`);
      if (!guardado) return json({ ok: false, error: 'Servicio no disponible. Intenta más tarde.' }, 500);
      await registrarAutorizacion(emailStr, 'avisoClaude');
      return json({ ok: true, ref: miCodigo || undefined });
    }

    const mlResponse = await fetchMailerLite(ML, {
      method: 'POST',
      headers: cabeceras,
      body: JSON.stringify(cuerpo),
    });

    if (mlResponse.ok || mlResponse.status === 409) {
      await registro.enviado();
    } else {
      console.error(`[ruta-claude-registro] Error MailerLite ${mlResponse.status}: ${await mlResponse.text()}`);
      if (!guardado) return json({ ok: false, error: 'No pudimos registrar tu correo. Intenta de nuevo.' }, 502);
    }

    await registrarAutorizacion(emailStr, 'avisoClaude');

    // Atribución. Un fallo aquí no debe tumbar el registro, que ya quedó hecho.
    const esNuevo = mlResponse.status === 201;
    if (esNuevo && secreto && typeof ref === 'string' && ref && ref.length < 300) {
      try {
        const quien = leerCodigoRef(ref, secreto);
        if (quien && quien.toLowerCase() !== emailStr.toLowerCase()) {
          const refResp = await fetchMailerLite(`${ML}/${encodeURIComponent(quien)}`, { headers: cabeceras });
          if (refResp.ok) {
            const dato = await refResp.json();
            const actual = Number(dato?.data?.fields?.claude_referidos) || 0;
            await fetchMailerLite(ML, {
              method: 'POST',
              headers: cabeceras,
              body: JSON.stringify({ email: quien, fields: { claude_referidos: actual + 1 } }),
            });
            await fetchMailerLite(ML, {
              method: 'POST',
              headers: cabeceras,
              body: JSON.stringify({ email: emailStr, fields: { claude_referido_por: quien } }),
            });
          }
        }
      } catch (e) {
        console.error('[ruta-claude-registro] No se pudo guardar el referido:', e);
      }
    }

    // El código vuelve al navegador para que sus botones de compartir usen su enlace personal.
    return json({ ok: true, ref: miCodigo || undefined });
  } catch (error: unknown) {
    console.error('[ruta-claude-registro] Error inesperado en el servidor:', error);
    return json({ ok: false, error: 'Servicio no disponible. Intenta más tarde.' }, 500);
  }
};
