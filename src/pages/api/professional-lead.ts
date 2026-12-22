import type { APIRoute } from 'astro';
import { fetchMailerLite, NO_SE_GUARDO, registrarFormulario } from '../../lib/funnel.ts';
import { isLikelySpam } from '../../lib/spam-filter';

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  try {
    const data = await request.json().catch(() => ({}));
    const {
      name = '',
      email = '',
      whatsapp = '',
      problema_principal = '',
      frecuencia = '',
      tiempo_estimado = '',
      herramientas_actuales = [],
      objetivo = '',
      recomendacion = '',
      ciudad = '',
      pais = '',
      fuente = 'Landing /servicios/producto',
      tipo_de_pagina = 'producto',
    } = data;

    const emailStr = typeof email === 'string' ? email.trim() : '';
    const nameStr = typeof name === 'string' ? name.trim() : '';
    const whatsappStr = typeof whatsapp === 'string' ? whatsapp.trim() : '';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailStr || !emailRegex.test(emailStr)) {
      return new Response(
        JSON.stringify({ error: 'Por favor ingresa un correo electrónico válido.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!nameStr) {
      return new Response(
        JSON.stringify({ error: 'Por favor ingresa tu nombre.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!whatsappStr) {
      return new Response(
        JSON.stringify({ error: 'Por favor ingresa tu número de WhatsApp.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (isLikelySpam({ email: emailStr, name: nameStr, empresa: '', honeypot: (data as any).website })) {
      return new Response(
        JSON.stringify({ success: true, mailerliteSaved: false }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const rawToken = process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || '';
    const apiToken = rawToken.trim();
    const groupId = (
      process.env.MAILERLITE_SESSIONS_GROUP_ID ||
      process.env.MAILERLITE_PROFESSIONAL_GROUP_ID ||
      '200155974539937533'
    ).trim();

    let mailerliteSuccess = false;
    let registro: Awaited<ReturnType<typeof registrarFormulario>> | undefined;

    if (apiToken && apiToken.length > 15 && apiToken !== 'undefined') {
      const toolsFormatted = Array.isArray(herramientas_actuales)
        ? herramientas_actuales.join(', ')
        : String(herramientas_actuales || '');

      const problemsFormatted = Array.isArray(problema_principal)
        ? problema_principal.join(', ')
        : String(problema_principal || '');

      const goalsFormatted = Array.isArray(objetivo)
        ? objetivo.join(', ')
        : String(objetivo || '');

      const limpiarCampos = (o: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(o).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '' && v !== '-')
      );

      const mailerliteBody: any = {
        email: emailStr,
        fields: limpiarCampos({
          name: nameStr,
          phone: whatsappStr,
          city: ciudad,
          country: pais,
          sesion_1_1_problema_principal: problemsFormatted,
          sesion_1_1_frecuencia: frecuencia,
          sesion_1_1_tiempo_estimado: tiempo_estimado,
          sesion_1_1_herramientas_actuales: toolsFormatted,
          sesion_1_1_objetivo: goalsFormatted,
          sesion_1_1_resultado_recomendacion: recomendacion,
          fuente: fuente || 'Landing /servicios/producto',
        }),
      };

      if (groupId) {
        mailerliteBody.groups = [groupId];
      }

      registro = await registrarFormulario(ctx, {
        email: emailStr, nombre: nameStr, whatsapp: whatsappStr, tipo: 'pedido_empresa', formulario: 'sesion-1a1',
        detalle: { problema: problemsFormatted, objetivo: goalsFormatted }, mailerlite: mailerliteBody,
      });
      if (registro.estado === 'fallo') return new Response(JSON.stringify({ error: NO_SE_GUARDO }), { status: 503, headers: { 'Content-Type': 'application/json' } });

      try {
        const mlResponse = await fetchMailerLite('https://connect.mailerlite.com/api/subscribers', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(mailerliteBody),
        });

        if (mlResponse.ok) {
          mailerliteSuccess = true;
          await registro.enviado();
        } else {
          const errText = await mlResponse.text();
          console.warn(`[MailerLite Professional Lead ${mlResponse.status}]: ${errText}`);
        }
      } catch (mlErr) {
        console.error('[MailerLite Professional Lead Exception]:', mlErr);
      }
    } else {
      const sinEnvio = await registrarFormulario(ctx, {
        email: emailStr, nombre: nameStr, whatsapp: whatsappStr, tipo: 'pedido_empresa', formulario: 'sesion-1a1',
      });
      if (sinEnvio.estado === 'fallo') return new Response(JSON.stringify({ error: NO_SE_GUARDO }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      console.warn('[MailerLite Notice]: MAILERLITE_API_KEY missing or invalid. Lead processed locally.');
    }

    return new Response(
      JSON.stringify({
        success: true,
        mailerliteSaved: mailerliteSuccess,
        dataProcessed: {
          name: nameStr,
          email: emailStr,
          whatsapp: whatsappStr,
          problema_principal,
          frecuencia,
          tiempo_estimado,
          herramientas_actuales,
          objetivo,
          recomendacion,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in /api/professional-lead:', error);
    return new Response(
      JSON.stringify({ error: 'Ocurrió un error inesperado al enviar la solicitud.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
