// src/pages/api/unlock-recurso.ts
// Registra un correo en el grupo MAILERLITE_GROUP_RECURSOS_GRATIS.
// El cliente solo envía { email }. La API key y el group ID viven únicamente en el servidor.
import type { APIRoute } from 'astro';
import { fetchMailerLite, NO_SE_GUARDO, registrarFormulario } from '../../lib/funnel.ts';
import { firmar, COOKIE_NAME, COOKIE_MAX_AGE } from '../../lib/acceso-ruta';

export const POST: APIRoute = async (ctx) => {
  const { request, cookies } = ctx;
  try {
    const body = await request.json().catch(() => ({}));
    const { email } = body;

    // 1. Validar formato de correo antes de llamar a MailerLite
    const emailStr = typeof email === 'string' ? email.trim() : '';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailStr || !emailRegex.test(emailStr)) {
      return new Response(
        JSON.stringify({ error: 'Por favor ingresa un correo electrónico válido.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 2. Leer credenciales exclusivamente del servidor
    const apiKey = (process.env.MAILERLITE_API_KEY || '').trim();
    const groupId = (process.env.MAILERLITE_GROUP_RECURSOS_GRATIS || '').trim();
    const mailerliteBody: Record<string, unknown> = { email: emailStr };
    if (groupId) {
      mailerliteBody.groups = [groupId];
    } else {
      console.warn('[unlock-recurso] MAILERLITE_GROUP_RECURSOS_GRATIS no está configurada.');
    }

    // 3. Guardar primero en la base, con la página del recurso pedido
    const registro = await registrarFormulario(ctx, {
      email: emailStr, tipo: 'correo', formulario: 'recurso', mailerlite: apiKey ? mailerliteBody : undefined,
    });
    if (registro.estado === 'fallo') {
      return new Response(JSON.stringify({ ok: false, error: NO_SE_GUARDO }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
    const guardado = registro.estado === 'guardado';

    // Abre el recurso a quien dejó su correo.
    const abrir = () => {
      try {
        cookies.set(COOKIE_NAME, firmar(emailStr), {
          path: '/',
          maxAge: COOKIE_MAX_AGE,
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
        });
      } catch (signErr) {
        console.error('[unlock-recurso] Error al firmar cookie:', signErr);
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    if (!apiKey) {
      console.error('[unlock-recurso] MAILERLITE_API_KEY no está configurada en el servidor.');
      if (guardado) return abrir();
      return new Response(
        JSON.stringify({ ok: false, error: 'Error de configuración del servidor. Intenta de nuevo más tarde.' }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 4. Llamar a la API de MailerLite
    const mlResponse = await fetchMailerLite('https://connect.mailerlite.com/api/subscribers', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(mailerliteBody),
    });

    // 409 / 422 = suscriptor ya existe en MailerLite → se considera ok
    if (mlResponse.ok || mlResponse.status === 409 || mlResponse.status === 422) {
      await registro.enviado();
      return abrir();
    }

    console.error(`[unlock-recurso] Error MailerLite ${mlResponse.status}: ${await mlResponse.text()}`);
    if (guardado) return abrir();
    return new Response(
      JSON.stringify({ ok: false, error: 'No se pudo registrar el correo. Por favor intenta de nuevo.' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('[unlock-recurso] Error inesperado:', error);
    return new Response(
      JSON.stringify({ ok: false, error: 'Ocurrió un error inesperado. Por favor intenta de nuevo.' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
