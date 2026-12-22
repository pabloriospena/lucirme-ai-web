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
      empresa = '',
      dedicacion = '',
      ciudad = '',
      pais = '',
      tieneWeb = '',
      queQuiereMejorar = '',
      tieneDominio = '',
      queTieneListo = [],
      objetivos = [],
      accionPrincipal = '',
      tipo_de_pagina = 'veterinaria',
      tipo_de_empresa = 'veterinaria',
      fuente = 'Landing /soluciones/web-veterinarios',
    } = data;

    const emailStr = typeof email === 'string' ? email.trim() : '';
    const nameStr = typeof name === 'string' ? name.trim() : '';
    const empresaStr = typeof empresa === 'string' ? empresa.trim() : '';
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

    if (isLikelySpam({ email: emailStr, name: nameStr, empresa: empresaStr, honeypot: (data as any).website })) {
      return new Response(
        JSON.stringify({ success: true, mailerliteSaved: false }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const rawToken = process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || '';
    const apiToken = rawToken.trim();
    const groupId = (process.env.MAILERLITE_PAGE_COMMERCIAL_GROUP_ID || '200085259962811937').trim();

    let mailerliteSuccess = false;
    let registro: Awaited<ReturnType<typeof registrarFormulario>> | undefined;

    if (apiToken && apiToken.length > 15 && apiToken !== 'undefined') {
      const listoFormatted = Array.isArray(queTieneListo) ? queTieneListo.join(', ') : String(queTieneListo || '');
      const objetivosFormatted = Array.isArray(objetivos) ? objetivos.join(', ') : String(objetivos || '');

      const limpiarCampos = (o: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(o).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '' && v !== '-')
      );

      const mailerliteBody: any = {
        email: emailStr,
        fields: limpiarCampos({
          name: nameStr,
          company: empresaStr,
          phone: whatsappStr,
          city: ciudad,
          country: pais,
          industria_sector: (tipo_de_pagina || 'veterinaria') === 'veterinaria' ? 'Veterinaria / Salud Animal' : undefined,
          tiene_pagina_web: tieneWeb || 'No',
          que_quiere_mejorar: queQuiereMejorar,
          tiene_dominio: tieneDominio || 'No',
          objetivo_de_la_pagina: objetivosFormatted || 'Conseguir clientes',
          accion_principal: accionPrincipal || 'WhatsApp',
          tipo_de_pagina: tipo_de_pagina || 'veterinaria',
          fuente: fuente || 'Landing /soluciones/web-veterinarios',
        }),
      };

      if (groupId) {
        mailerliteBody.groups = [groupId];
      }

      registro = await registrarFormulario(ctx, {
        email: emailStr, nombre: nameStr, whatsapp: whatsappStr, empresa: empresaStr, tipo: 'pedido_empresa', frente: 'empresas',
        formulario: 'pagina-comercial', detalle: { tipo_de_pagina, mejorar: queQuiereMejorar }, mailerlite: mailerliteBody,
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
          console.warn(`[MailerLite Lead ${mlResponse.status}]: ${errText}`);
        }
      } catch (mlErr) {
        console.error('[MailerLite Lead Exception]:', mlErr);
      }
    } else {
      const sinEnvio = await registrarFormulario(ctx, {
        email: emailStr, nombre: nameStr, whatsapp: whatsappStr, empresa: empresaStr, tipo: 'pedido_empresa', frente: 'empresas',
        formulario: 'pagina-comercial',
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
          empresa: empresaStr,
          tipo_de_pagina,
          tipo_de_empresa,
          fuente,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in /api/page-commercial-lead:', error);
    return new Response(
      JSON.stringify({ error: 'Ocurrió un error inesperado al enviar la solicitud.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
