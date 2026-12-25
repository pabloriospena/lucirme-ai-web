import type { APIRoute } from "astro";
import { indiceChat } from "../../lib/chat-paginas.ts";
import { buscar, esConsultaB2B, puntuar, variar } from "../../lib/chat-buscar.js";
import { leerSesion } from "../../lib/cuenta-v2.ts";
import { avanceEnLuckiActivo, preguntaPorSuAvance, respuestaDeAvance } from "../../lib/lucki-avance.ts";
import { catalogoLucki } from "../../lib/lucki-catalogo.ts";
import {
  SISTEMA_GUIA, catalogoParaModelo, esPreguntaDeLaboratorios, leerRespuestaModelo, respuestaLaboratorios, tarjetaDe, yaPregunto,
} from "../../lib/lucki.ts";
import { anotarSinRespuesta } from "../../lib/lucki-sin-respuesta.ts";
import { siguientePaso, hayProgreso } from "../../lib/cuenta-v2.ts";

import { contar } from "../../lib/limite.ts";

export const prerender = false;

const MAX_PREGUNTA = 500;
const MAX_HISTORIAL = 4;
const LIMITE_MINUTO = 8;
const LIMITE_DIA = 60;
const MODELO = () => (process.env.CHAT_GROQ_MODELO || "openai/gpt-oss-120b").trim();

// Respuestas fijas para los tres perfiles del inicio (Pablo, 10 dic 2026). Emprendedor y empleado van al camino Claude,
// quien trabaja en producto va a Product Management. Sin buscar ni llamar al modelo, para que siempre sea la misma.
const quitarTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PERFILES: { patron: RegExp; respuesta: string; recomienda: string }[] = [
  {
    patron: /^soy emprendedor/,
    respuesta: "Te recomiendo el camino Claude. Aprendes a usar Claude desde cero con lo que ya tienes en tu negocio, y hay un ejemplo resuelto para emprendedores. Los Pasos 0 a 4 son gratis.",
    recomienda: "camino:claude",
  },
  {
    patron: /^trabajo en una empresa/,
    respuesta: "Te recomiendo el camino Claude. Aprendes a usar Claude con tus documentos y tus tareas del trabajo, con respuestas que puedes comprobar antes de mandarlas. Los Pasos 0 a 4 son gratis.",
    recomienda: "camino:claude",
  },
  {
    patron: /^trabajo en producto/,
    respuesta: "Te recomiendo el camino Product Management. Conectas tus herramientas de producto con IA y recorres el ciclo de vida de producto paso a paso, sobre tus procesos reales. Si trabajas con entrevistas, sigue con el camino Evidencia [ver página](/ruta-evidencia).",
    recomienda: "camino:product-management",
  },
];

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// Con cuenta, el paso donde quedó la persona, para ofrecerle seguir ahí. Sin cuenta lo guarda su navegador.
export const GET: APIRoute = async ({ locals }) => {
  const sesion = await leerSesion({ locals });
  if (!sesion.conSesion || !hayProgreso(sesion.progreso)) return json({ seguir: null });
  const sigue = siguientePaso(sesion.progreso, sesion.estados);
  return json({ seguir: sigue?.paso ? { titulo: `${sigue.camino.titulo}, ${sigue.paso.titulo}`, url: sigue.paso.url } : null });
};

export const POST: APIRoute = async ({ request, clientAddress, locals }) => {
  let datos: any;
  try { datos = await request.json(); } catch { return json({ error: "Mensaje no válido." }, 400); }

  const pregunta = String(datos?.mensaje ?? "").trim().slice(0, MAX_PREGUNTA);
  if (pregunta.length < 3) return json({ error: "Escribe tu pregunta." }, 400);

  const ip = (request.headers.get("x-forwarded-for") || clientAddress || "anon").split(",")[0].trim();
  if ((await contar(`chat:m:${ip}`, 60)) > LIMITE_MINUTO || (await contar(`chat:d:${ip}`, 86400)) > LIMITE_DIA) {
    return json({ error: "Hiciste muchas preguntas seguidas. Intenta de nuevo en un rato." }, 429);
  }

  const catalogo = catalogoLucki();

  const perfil = PERFILES.find((p) => p.patron.test(quitarTildes(pregunta)));
  if (perfil) {
    const e = catalogo.find((x) => x.id === perfil.recomienda);
    return json({ respuesta: perfil.respuesta, fuentes: [], recomendacion: e ? tarjetaDe(e) : undefined });
  }

  if (esConsultaB2B(pregunta)) {
    return json({ respuesta: "De los clientes de LuciRMe no puedo hablar por aquí. Escríbele a Pablo por WhatsApp y lo ven juntos.", fuentes: [] });
  }

  // Solo con sesión. Sin sesión, la pregunta sigue el camino de siempre.
  if (avanceEnLuckiActivo() && preguntaPorSuAvance(pregunta)) {
    const respuesta = respuestaDeAvance(await leerSesion({ locals }));
    if (respuesta) return json({ respuesta, fuentes: [] });
  }

  if (esPreguntaDeLaboratorios(pregunta)) return json({ respuesta: respuestaLaboratorios(catalogo), fuentes: [] });

  const llave = (process.env.GROQ_API_KEY || "").trim();
  if (!llave) return json({ error: "El asistente no está disponible en este momento." }, 503);

  const historial = (Array.isArray(datos?.historial) ? datos.historial : [])
    .slice(-MAX_HISTORIAL)
    .filter((h: any) => (h?.rol === "usuario" || h?.rol === "asistente") && typeof h?.texto === "string")
    .map((h: any) => ({ role: h.rol === "usuario" ? "user" : "assistant", content: h.texto.slice(0, 700) }));

  // La búsqueda usa también lo que la persona dijo antes, para que una respuesta corta no pierda el tema.
  const consulta = [...historial.filter((h: any) => h.role === "user").map((h: any) => h.content), pregunta].slice(-2).join(" ");
  // Máximo dos fragmentos por página, para que una sola no llene la respuesta.
  const encontrados = variar(buscar(indiceChat(), consulta, 12), 4);
  const contexto = encontrados.map((e, i) => `[${i + 1}] Página: ${e.t.titulo} (${e.t.url})\n${e.t.texto.slice(0, 900)}`).join("\n\n");
  const cierre = yaPregunto(historial) ? "\n\nYa hiciste tu pregunta. Ahora recomienda, no preguntes más." : "";

  const pedir = (conJson: boolean) =>
    fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: MODELO(),
        temperature: 0.2,
        // gpt-oss razona antes de responder: le damos espacio y poco razonamiento para que no gaste la respuesta.
        max_tokens: 1200,
        ...(MODELO().includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
        ...(conJson ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: SISTEMA_GUIA },
          ...historial,
          {
            role: "user",
            content: `CATALOGO:\n<catalogo>\n${catalogoParaModelo(catalogo, consulta)}\n</catalogo>\n\nCONTENIDO:\n<contenido>\n${contexto}\n</contenido>\n\nPREGUNTA: ${pregunta}${cierre}`,
          },
        ],
      }),
    });

  try {
    let r = await pedir(true);
    // Si el modo JSON falla, se pide una vez más sin él.
    if (r.status === 400) r = await pedir(false);
    if (!r.ok) throw new Error(`Groq ${r.status} ${(await r.text()).slice(0, 200)} modelo=${MODELO()}`);
    const d = await r.json();
    const leida = leerRespuestaModelo(String(d?.choices?.[0]?.message?.content ?? ""), catalogo);
    if (!leida.respuesta) throw new Error("Respuesta vacía");
    // [[n]] -> enlace [ver página](/ruta) solo si n es un bloque real; si no, se quita.
    const citadas = new Set<(typeof encontrados)[number]>();
    const respuesta = leida.respuesta
      .replace(/\[\[(\d{1,2})\]\]|\[(\d{1,2})\]/g, (_m, a, b) => {
        const e = encontrados[Number(a ?? b) - 1];
        if (e) citadas.add(e);
        return e ? `[ver página](${e.t.url})` : "";
      })
      .replace(/ +([.,!?])/g, "$1");
    // Con una recomendación o una pregunta de vuelta no va lista. Solo cuando respondió con un contenido se enlaza.
    const vistas = new Set<string>();
    const fuentes = leida.recomendacion
      ? []
      : [...citadas]
          .map((e) => ({ titulo: e.t.titulo.replace(/^Prompt: /, ""), url: e.t.url }))
          .filter((f) => !vistas.has(f.url) && vistas.add(f.url))
          .slice(0, 2);
    await anotarSinRespuesta(leida.tema);
    return json({ respuesta: puntuar(respuesta), fuentes, recomendacion: leida.recomendacion ? tarjetaDe(leida.recomendacion) : undefined });
  } catch (e) {
    console.error("chat:", e);
    return json({ error: "No pude responder ahora. Intenta de nuevo en un momento." }, 502);
  }
};
