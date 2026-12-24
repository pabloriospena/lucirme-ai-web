import type { APIRoute } from 'astro';
import { fetchMailerLite, NO_SE_GUARDO, registrarFormulario } from '../../lib/funnel.ts';
import { isLikelySpam } from '../../lib/spam-filter';
import { registrarAutorizacion } from '../../lib/autorizaciones';
import { leerBriefAliado } from '../../lib/brief-aliado.ts';
import { personaDe } from '../../lib/cuenta-peticion.ts';
import { usuarioId } from '../../lib/progreso-db.ts';
import { hayBaseDeDatos, sql } from '../../lib/db.ts';
import { CANJE_COMPARATIVO } from '../../lib/comparador-canje.ts';
import { CANJE_PROPUESTA } from '../../lib/propuesta-canje.ts';

// Leads de las landings /empresas/claude-m y /empresas/claude-l, y de LuciRMe Teams en /empresas.
// Se guardan en MailerLite en el grupo "Empresas · Landing Claude" (204054484403357208), que se puede
// cambiar con la variable MAILERLITE_EMPRESAS_LANDING_GROUP_ID.
// `fuente` distingue la página y, si llegó con ?ref=, quién refirió ("... · ref: diego").

const LANDINGS: Record<string, string> = {
  'claude-m': 'Landing /empresas/claude-m',
  'claude-l': 'Landing /empresas/claude-l',
  // LuciRMe Teams en /empresas (14 dic 2026): flujo Empezar de 4 pasos y cotización de formación puntual.
  'teams': 'LuciRMe Teams /empresas · Empezar',
  'teams-formacion': 'LuciRMe Teams /empresas · Formación puntual',
  // Brief de una empresa enviado por un aliado comercial desde /aliados (23 dic 2026).
  'aliados': 'Aliados comerciales /aliados · Brief',
  // Página del servicio que se comparte con empresas (23 dic 2026).
  'acompanamiento': 'Acompañamiento en vivo /acompanamiento',
  // Página de prueba del comparador de cotizaciones de proveedores (24 dic 2026).
  'comparador': 'Comparador de cotizaciones /comparador-proveedores',
  // Página de prueba de Propuesta Express (24 dic 2026).
  'propuesta': 'Propuesta Express /propuesta-express',
};

// Servicios que se piden desde su página: piden la casilla de datos y se pueden pagar con puntos.
const SERVICIOS = {
  comparador: { canje: CANJE_COMPARATIVO, autorizacion: 'comparador' },
  propuesta: { canje: CANJE_PROPUESTA, autorizacion: 'propuesta' },
} as const;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const texto = (v: unknown, max = 600) =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  try {
    const data = await request.json().catch(() => ({}));

    const name = texto(data.name, 120);
    const email = texto(data.email, 160);
    const empresa = texto(data.empresa, 160);
    const rol = texto(data.rol, 120);
    const tamano = texto(data.tamano, 60);
    const proceso = texto(data.proceso, 800);
    const whatsapp = texto(data.whatsapp, 40);
    const ref = texto(data.ref, 60).replace(/[^a-zA-Z0-9_-]/g, '');
    const landing = typeof data.landing === 'string' ? data.landing : '';

    if (!LANDINGS[landing]) {
      return json({ error: 'No pudimos identificar la página de origen.' }, 400);
    }
    // El brief de aliados pide otros datos y quien queda registrado es el aliado.
    const brief = landing === 'aliados' ? leerBriefAliado(data) : null;
    if (brief?.errores) {
      return json({ error: brief.errores }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'Escribe un correo electrónico válido.' }, 400);
    }
    if (!name) {
      return json({ error: 'Escribe tu nombre.' }, 400);
    }
    if (!empresa) {
      return json({ error: 'Escribe el nombre de tu empresa.' }, 400);
    }
    if (!brief && !proceso) {
      return json({ error: 'Cuéntame brevemente qué proceso o tarea les pesa más.' }, 400);
    }

    // La cotización pide la casilla de datos (Ley 1581 de 2012). Texto en src/data/autorizacion.ts.
    const pideCotizacion = landing === 'teams-formacion' || landing === 'acompanamiento';
    const servicio = SERVICIOS[landing as keyof typeof SERVICIOS];
    if ((pideCotizacion || servicio) && data.autorizo !== true) {
      return json({ error: 'Marca la casilla para que podamos escribirte.' }, 400);
    }

    // Los envíos que parecen bot responden con éxito pero no se guardan.
    if (isLikelySpam({ email, name, empresa, honeypot: data.website })) {
      return json({ success: true, mailerliteSaved: false });
    }

    const apiToken = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || '').trim();
    const groupId = (process.env.MAILERLITE_EMPRESAS_LANDING_GROUP_ID || '204054484403357208').trim();

    const fuente = ref ? `${LANDINGS[landing]} · ref: ${ref}` : LANDINGS[landing];
    const contexto = brief ? brief.resumen : [
      proceso,
      rol ? `Rol: ${rol}` : '',
      tamano ? `Tamaño del equipo: ${tamano}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const fields = Object.fromEntries(
      Object.entries({
        name,
        company: empresa,
        phone: whatsapp,
        que_quiere_mejorar: contexto,
        fuente,
      }).filter(([, v]) => v !== '')
    );
    const cuerpo = { email, fields, groups: [groupId] };
    const hayToken = Boolean(apiToken && apiToken.length > 15 && apiToken !== 'undefined');

    // Servicio pagado con puntos: se descuentan antes de anotar el pedido y se devuelven si el pedido no queda guardado.
    let canje: { usuario: string; numero: number; cuenta: string } | undefined;
    if (servicio && data.pago === 'puntos') {
      const persona = await personaDe(ctx.locals);
      if (!persona) return json({ error: 'Entra a tu cuenta para pagar con puntos.' }, 401);
      if (!hayBaseDeDatos()) return json({ error: NO_SE_GUARDO }, 503);
      const usuario = await usuarioId({ clerkUserId: persona.clerkUserId, email: persona.email });
      const vistos = Number.isInteger(data.vistos) ? (data.vistos as number) : -1;
      const c = await servicio.canje.canjear(sql(), { id: usuario, clerkUserId: persona.clerkUserId }, vistos);
      if (c.resultado !== 'canjeado') {
        const motivo = c.resultado === 'puntos-insuficientes' ? 'No te alcanzan los puntos.'
          : c.resultado === 'ya-canjeado' ? 'Ya hay un canje hecho. Recarga la página antes de enviar otro.'
          : 'No pudimos canjear tus puntos. Recarga la página e inténtalo de nuevo.';
        return json({ error: motivo }, 409);
      }
      canje = { usuario, numero: c.numero, cuenta: persona.email };
      fields.que_quiere_mejorar = `${contexto} | Pagado con ${servicio.canje.puntos} puntos, cuenta ${persona.email}, canje ${c.numero}`;
    }

    const registro = await registrarFormulario(ctx, {
      email, nombre: name, whatsapp, tipo: 'pedido_empresa', frente: 'empresas', formulario: `empresas-${landing}`,
      // La empresa del brief no es la del aliado, así que no se anota en su contacto.
      empresa: brief ? undefined : empresa,
      detalle: brief ? { ...brief.detalle, ref } : { proceso, rol, tamano, ref, ...(canje ? { pago: 'puntos', cuenta: canje.cuenta, canje: canje.numero } : {}) },
      mailerlite: hayToken ? cuerpo : undefined,
    });
    if (servicio && canje && registro.estado !== 'guardado') {
      await servicio.canje.devolver(sql(), canje.usuario, canje.numero);
      return json({ error: NO_SE_GUARDO }, 503);
    }
    if (registro.estado === 'fallo') return json({ error: NO_SE_GUARDO }, 503);

    let mailerliteSaved = false;

    if (hayToken) {
      try {
        const res = await fetchMailerLite('https://connect.mailerlite.com/api/subscribers', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(cuerpo),
        });
        if (res.ok) {
          mailerliteSaved = true;
          await registro.enviado();
        } else {
          console.warn(`[MailerLite empresas-lead ${res.status}]: ${await res.text()}`);
        }
      } catch (err) {
        console.error('[MailerLite empresas-lead Exception]:', err);
      }
    } else {
      console.warn('[MailerLite Notice]: MAILERLITE_API_KEY missing or invalid. empresas-lead processed locally.');
    }

    if (pideCotizacion) await registrarAutorizacion(email, 'cotizacion');
    if (servicio) await registrarAutorizacion(email, servicio.autorizacion);
    if (brief) await registrarAutorizacion(email, 'briefAliado');

    return json({ success: true, mailerliteSaved });
  } catch (error) {
    console.error('Error in /api/empresas-lead:', error);
    return json({ error: 'Ocurrió un error inesperado al enviar. Intenta de nuevo.' }, 500);
  }
};
