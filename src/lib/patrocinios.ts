// Solicitudes de patrocinio en Descubre (db/031). No cobra ni envía correos: guarda lo que la empresa pide y, con un
// clic de quien administra, crea el borrador del proyecto. Recibe la conexión para poder probarse con una base local.
import type { Db } from "./cuenta-datos.ts";
import { enlaceDeRed, esHttps, leerPreguntas } from "./preguntas.ts";
import { guardarPrueba, type Errores } from "./pruebas.ts";
import {
  FORMAS_PREMIO, MAX_PREGUNTAS_MARCA, PATROCINIO, REDES, type FormaPremio, type Pregunta, type Redes,
} from "../data/pruebas.ts";

export interface DatosPatrocinio {
  marca: string; linea: string; enlace: string; pasos: string[]; minutos: number;
  totalUsd: number; premioUsd: number; premioGanadores: number; premioForma: FormaPremio;
  redes: Redes; preguntas: Pregunta[];
}
export interface Solicitud {
  id: string; estado: "recibida" | "aceptada" | "descartada"; contacto: string; correo: string; datos: DatosPatrocinio;
  pruebaId: string | null; creadaEn: string;
}

type Campos = { get(nombre: string): unknown };
const dinero = (v: unknown) => Math.round(Number(String(v ?? "").replace(",", ".")) * 100) / 100;

export const leerSolicitud = (f: Campos) => {
  const errores: Errores = {};
  const corto = (n: string, max: number) => String(f.get(n) ?? "").trim().slice(0, max);
  const contacto = corto("contacto", 80);
  const correo = corto("correo", 160).toLowerCase();
  const marca = corto("marca", 80);
  const linea = corto("linea", 160);
  const enlace = corto("enlace", 500);
  const pasos = corto("pasos", 800).split("\n").map((p) => p.trim()).filter(Boolean);
  const minutos = Math.trunc(Number(f.get("minutos")));
  const totalUsd = dinero(f.get("total"));
  const premioUsd = f.get("premio") === null || f.get("premio") === "" ? 0 : dinero(f.get("premio"));
  const premioGanadores = premioUsd > 0 ? Math.trunc(Number(f.get("ganadores"))) : 0;
  const premioForma = (corto("forma", 20) || "primeras") as FormaPremio;

  if (!contacto) errores.contacto = "Escribe tu nombre.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) errores.correo = "Escribe un correo válido.";
  if (!marca) errores.marca = "Escribe el nombre de tu negocio.";
  if (!linea) errores.linea = "Di en una línea qué quieres que prueben.";
  if (!esHttps(enlace)) errores.enlace = "El enlace debe empezar por https.";
  if (pasos.length < 1 || pasos.length > 3) errores.pasos = "Escribe de 1 a 3 pasos, uno por línea.";
  if (!(minutos > 0 && minutos <= 120)) errores.minutos = "Pon los minutos que toma.";
  if (!(totalUsd >= PATROCINIO.minimoUsd && totalUsd <= 100000)) errores.total = `El mínimo es ${PATROCINIO.minimoUsd} USD.`;
  if (!(premioUsd >= 0) || premioUsd > totalUsd / 2) errores.premio = "El premio puede ser hasta la mitad de tu aporte.";
  if (premioUsd > 0 && !(premioGanadores >= 1 && premioGanadores <= PATROCINIO.maxGanadores)) {
    errores.ganadores = `El premio es para 1 a ${PATROCINIO.maxGanadores} personas.`;
  }
  if (!Object.hasOwn(FORMAS_PREMIO, premioForma)) errores.forma = "Elige cómo se entrega.";

  const redes: Redes = {};
  for (const red of Object.keys(REDES) as (keyof typeof REDES)[]) {
    const escrito = corto(red, 300);
    const url = enlaceDeRed(red, escrito);
    if (url) redes[red] = url;
    else if (escrito) errores[red] = red === "web" ? "Escribe tu web o tu número de WhatsApp." : "Escribe tu usuario o el enlace a tu perfil.";
  }
  const armadas = leerPreguntas(f, MAX_PREGUNTAS_MARCA);
  if (armadas.error) errores.preguntas = armadas.error;
  else if (!armadas.preguntas.length) errores.preguntas = "Haz al menos una pregunta.";
  if (f.get("autorizo") === null) errores.autorizo = "Marca la casilla para enviar tu solicitud.";

  const datos: DatosPatrocinio = {
    marca, linea, enlace, pasos, minutos, totalUsd, premioUsd, premioGanadores, premioForma, redes, preguntas: armadas.preguntas,
  };
  return { contacto, correo, datos, errores, bien: Object.keys(errores).length === 0 };
};

export const hayPatrocinios = async (db: Db) =>
  (await db`select exists (select 1 from information_schema.tables where table_name = 'patrocinios') as hay`)[0]?.hay === true;

export const guardarSolicitud = async (db: Db, s: { contacto: string; correo: string; datos: DatosPatrocinio }) =>
  (await db`insert into patrocinios (contacto, correo, datos) values (${s.contacto}, ${s.correo}, ${JSON.stringify(s.datos)}::jsonb) returning id`)[0].id as string;

/** Las que esperan respuesta, la más nueva primero. */
export const solicitudesPendientes = async (db: Db): Promise<Solicitud[]> => {
  if (!(await hayPatrocinios(db))) return [];
  const filas = await db`
    select id, estado, contacto, correo, datos, prueba_id, to_char(created_at at time zone 'America/Bogota', 'YYYY-MM-DD') as creada
    from patrocinios where estado = 'recibida' order by created_at desc limit 50`;
  return filas.map((f) => ({
    id: f.id, estado: f.estado, contacto: f.contacto, correo: f.correo, datos: f.datos, pruebaId: f.prueba_id, creadaEn: f.creada,
  })) as Solicitud[];
};

const codigoNuevo = () =>
  `LR-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("")}`;

/** Crea el proyecto en borrador con lo que pidió la marca. Sin cobro entra con 30 cupos y sin premio. */
export const crearBorrador = async (db: Db, id: string, sinCobro: boolean): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
  // Se marca primero, para que dos clics no creen dos proyectos.
  const [s] = await db`update patrocinios set estado = 'aceptada', updated_at = now() where id = ${id} and estado = 'recibida' returning datos`;
  if (!s) return { ok: false, error: "Esa solicitud ya se atendió." };
  const d = s.datos as DatosPatrocinio;
  const campos = new Map<string, string>(Object.entries({
    nombre: d.marca, linea: d.linea, enlace: d.enlace, pasos: d.pasos.join("\n"), minutos: String(d.minutos),
    cupo: String(sinCobro ? PATROCINIO.cupoPiloto : PATROCINIO.cupoPago), estado: "borrador", tipo: "patrocinado", marca: d.marca,
    codigo: codigoNuevo(), formulario: "propio", premioUsd: String(sinCobro ? 0 : d.premioUsd),
    premioGanadores: String(sinCobro ? 0 : d.premioGanadores), premioForma: d.premioForma,
    instagram: d.redes.instagram ?? "", tiktok: d.redes.tiktok ?? "", web: d.redes.web ?? "",
  }));
  d.preguntas.forEach((q, i) => {
    campos.set(`q${i}_texto`, q.texto);
    campos.set(`q${i}_tipo`, q.tipo);
    campos.set(`q${i}_opciones`, (q.opciones ?? []).join("\n"));
    campos.set(`q${i}_imagen`, q.imagen ?? "");
  });
  const r = await guardarPrueba(db, campos);
  if (!r.ok) {
    await db`update patrocinios set estado = 'recibida' where id = ${id}`;
    return r;
  }
  await db`update patrocinios set prueba_id = ${r.id} where id = ${id}`;
  return r;
};

export const descartar = async (db: Db, id: string) =>
  (await db`update patrocinios set estado = 'descartada', updated_at = now() where id = ${id} and estado = 'recibida' returning id`).length > 0;
