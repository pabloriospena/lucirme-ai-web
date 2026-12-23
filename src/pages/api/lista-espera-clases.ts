// src/pages/api/lista-espera-clases.ts
// Inscripción a un evento gratis (la clase abierta o una sesión gratis) y lista de espera de Clases en vivo.
// Guarda primero en la base (funnel, db/032) y después en el grupo de MailerLite de clases.
// El grupo (MAILERLITE_GROUP_CLASES) y el campo tema_clase los crea Productos y funnel. Este código no crea nada en MailerLite.
// Sin cuenta: { email, nombre?, temas?, propuesta?, evento?, autorizo }. Con sesión: { conCuenta: true, evento, temas?, propuesta? },
// y el correo sale de la sesión, no del navegador.
import type { APIRoute } from 'astro';
import { registrarAutorizacion } from '../../lib/autorizaciones';
import { personaDe } from '../../lib/cuenta-peticion.ts';
import { hayBaseDeDatos, sql } from '../../lib/db.ts';
import type { Db } from '../../lib/cuenta-datos.ts';
import { fetchMailerLite, ML_SUSCRIPTORES, NO_SE_GUARDO, registrarFormulario } from '../../lib/funnel.ts';
import { eventosGratis, inscribir, propuestaValida, temasValidos } from '../../lib/inscripciones.ts';

const json = (cuerpo: Record<string, unknown>, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async (ctx) => {
  const { request, locals } = ctx;
  try {
    const body = await request.json().catch(() => ({}));
    const conCuenta = body.conCuenta === true;
    const persona = conCuenta ? await personaDe(locals) : undefined;
    if (conCuenta && !persona) return json({ ok: false, error: 'Entra a tu cuenta para inscribirte.' }, 401);
    const email = persona ? persona.email : typeof body.email === 'string' ? body.email.trim() : '';
    const nombre = (persona ? persona.nombre : typeof body.nombre === 'string' ? body.nombre : '').trim().slice(0, 80) || undefined;
    // Acepta la lista de temas del formulario nuevo y, por compatibilidad, un solo tema.
    const temas = temasValidos(Array.isArray(body.temas) ? body.temas : [body.tema]);
    const propuesta = propuestaValida(body.propuesta);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, campo: 'email', error: 'Escribe un correo válido.' }, 400);
    }

    // La persona debe autorizar el uso de su correo. El texto de la casilla se configura en src/data/autorizacion.ts.
    // Con sesión, el texto va bajo el botón Inscribirme.
    if (!persona && body.autorizo !== true) {
      return json({ ok: false, campo: 'autorizo', error: 'Marca la casilla para que podamos escribirte.' }, 400);
    }

    const db = hayBaseDeDatos() ? (sql() as unknown as Db) : undefined;
    const eventos = await eventosGratis(db);
    const pedido = typeof body.evento === 'string' ? body.evento : '';
    const evento = pedido ? eventos.find((e) => e.slug === pedido) : eventos.find((e) => e.esClase);
    if (pedido && !evento) return json({ ok: false, error: 'La inscripción a ese evento ya cerró.' }, 400);

    const apiKey = (process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || '').trim();
    const groupId = (process.env.MAILERLITE_GROUP_CLASES || '').trim();
    const campos: Record<string, string> = {};
    if (temas.length) campos.tema_clase = temas.join(', ');
    if (nombre) campos.name = nombre;
    const cuerpo: Record<string, unknown> = { email, groups: [groupId] };
    if (Object.keys(campos).length) cuerpo.fields = campos;

    let usuarioId: string | undefined;
    if (persona && db) usuarioId = (await db`select id from usuarios where clerk_user_id = ${persona.clerkUserId}`)[0]?.id as string | undefined;

    const registro = await registrarFormulario(ctx, {
      email, nombre, usuarioId, tipo: evento ? 'inscripcion' : 'correo', formulario: 'clases',
      detalle: { evento: evento?.slug, temas, propuesta },
      mailerlite: apiKey && groupId ? cuerpo : undefined,
    });
    if (registro.estado === 'fallo') return json({ ok: false, error: NO_SE_GUARDO }, 503);
    const guardado = registro.estado === 'guardado';
    if (guardado && evento && !(await inscribir(db!, { email, evento, temas, propuesta }))) {
      return json({ ok: false, error: NO_SE_GUARDO }, 503);
    }
    const listo = async () => {
      // Desde el inicio solo se pide el correo, y la casilla que se muestra es otra.
      await registrarAutorizacion(email, persona ? 'inscripcionCuenta' : body.soloCorreo === true ? 'clasesCorreo' : 'clases');
      return json({ ok: true, evento: evento?.slug }, 200);
    };

    if (!apiKey || !groupId) {
      console.error(`[lista-espera-clases] Configuración faltante: apiKey=${Boolean(apiKey)}, groupId=${Boolean(groupId)}`);
      // Guardado en la base: la persona quedó inscrita aunque MailerLite no esté configurado.
      return guardado ? listo() : json({ ok: false, error: 'Servicio no disponible. Intenta más tarde.' }, 500);
    }

    const enviar = (c: Record<string, unknown>) =>
      fetchMailerLite(ML_SUSCRIPTORES, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(c),
      });

    let res = await enviar(cuerpo).catch(() => undefined);
    // Si un campo aún no existe, registra el correo igual y sin los campos.
    if (res?.status === 422 && cuerpo.fields) {
      const { fields: _omitido, ...sinCampos } = cuerpo;
      res = await enviar(sinCampos).catch(() => undefined);
    }
    if (res?.ok || res?.status === 409) {
      await registro.enviado();
    } else {
      console.error(`[lista-espera-clases] Error MailerLite ${res?.status ?? 'sin respuesta'}`);
      if (!guardado) return json({ ok: false, error: 'No pudimos registrar tu correo. Intenta de nuevo.' }, 502);
    }
    return listo();
  } catch (error: unknown) {
    console.error('[lista-espera-clases] Error inesperado en el servidor:', error);
    return json({ ok: false, error: 'Servicio no disponible. Intenta más tarde.' }, 500);
  }
};
