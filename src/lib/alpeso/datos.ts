// Al Peso con cuenta: lo de cada persona en Neon y lo que entra por correo.
// Recibe la conexión como parámetro para poder probarse con una base local.
import { randomBytes } from "node:crypto";
import type { Db } from "../cuenta-datos.ts";
import { leerAlertas, textoPlano } from "./alertas.ts";
import { estadoVacio, operar, type Accion, type Estado, type Hecho } from "./movimientos.ts";

export const hayAlPeso = async (db: Db) => (await db`select to_regclass('al_peso') is not null as hay`)[0]?.hay === true;

const completar = (datos: any): Estado => ({ ...estadoVacio(), ...(datos ?? {}) });

export const leerEstado = async (db: Db, usuarioId: string) => {
  const [f] = await db`select datos, version, codigo, confirmacion_gmail from al_peso where usuario_id = ${usuarioId}`;
  return { estado: completar(f?.datos), version: (f?.version as number | undefined) ?? 0, codigo: (f?.codigo as string | null) ?? null, confirmacion: (f?.confirmacion_gmail as string | null) ?? null };
};

/** Aplica una acción sobre lo guardado. Si alguien más escribió en medio, vuelve a leer y repite. */
export const guardarAccion = async (db: Db, usuarioId: string, accion: Accion): Promise<Hecho> => {
  await db`insert into al_peso (usuario_id) values (${usuarioId}) on conflict (usuario_id) do nothing`;
  for (let intento = 0; intento < 4; intento++) {
    const { estado, version } = await leerEstado(db, usuarioId);
    const hecho = operar(estado, accion);
    if (hecho.estado === estado) return hecho;
    const [ok] = await db`update al_peso set datos = ${JSON.stringify(hecho.estado)}::jsonb, version = version + 1, actualizado_at = now()
      where usuario_id = ${usuarioId} and version = ${version} returning version`;
    if (ok) return hecho;
  }
  throw new Error("al-peso: no se pudo guardar por cambios al mismo tiempo");
};

export const codigoDe = async (db: Db, usuarioId: string): Promise<string> => {
  await db`insert into al_peso (usuario_id) values (${usuarioId}) on conflict (usuario_id) do nothing`;
  await db`update al_peso set codigo = ${randomBytes(8).toString("hex")} where usuario_id = ${usuarioId} and codigo is null`;
  return (await db`select codigo from al_peso where usuario_id = ${usuarioId}`)[0].codigo as string;
};

export const borrarTodo = async (db: Db, usuarioId: string) => {
  // Se conserva que ya usó la tabla gratis y cuántos audios lleva hoy.
  await db`update al_peso set datos = jsonb_strip_nulls(jsonb_build_object('tablaUsada', datos->'tablaUsada', 'voz', datos->'voz')), confirmacion_gmail = null, version = version + 1, actualizado_at = now() where usuario_id = ${usuarioId}`;
};

/** Suma un audio al día y devuelve cuántos van. Queda en la base para que el tope sea exacto. */
export const contarVoz = async (db: Db, usuarioId: string, dia: string): Promise<number> => {
  await db`insert into al_peso (usuario_id) values (${usuarioId}) on conflict (usuario_id) do nothing`;
  const [f] = await db`update al_peso set datos = jsonb_set(datos, '{voz}', jsonb_build_object('dia', ${dia}::text, 'n',
    case when datos->'voz'->>'dia' = ${dia}::text then (datos->'voz'->>'n')::int + 1 else 1 end)), version = version + 1
    where usuario_id = ${usuarioId} returning (datos->'voz'->>'n')::int as n`;
  return Number(f.n);
};

export interface Correo { para: string; de: string; asunto?: string; texto?: string; html?: string }
export type Recibido = "sin-destino" | "codigo-gmail" | "no-es-del-banco" | "sin-plan" | "guardado" | "sin-movimientos";

const direccionDe = (t: string) => (/<([^<>]+)>/.exec(t)?.[1] ?? t).trim().toLowerCase();
const DEL_BANCO = /@([a-z0-9-]+\.)*notificacionesbancolombia\.com$|@([a-z0-9-]+\.)*bancolombia\.com\.co$/;

/** Un correo reenviado. No se guarda el correo: solo los movimientos que salen de él. */
export const recibirCorreo = async (
  db: Db, correo: Correo, tienePlan: (usuarioId: string) => Promise<boolean>,
): Promise<{ estado: Recibido; agregados?: number }> => {
  const codigo = /^([0-9a-f]{16})@/.exec(direccionDe(String(correo.para ?? "")))?.[1];
  const [f] = codigo ? await db`select usuario_id from al_peso where codigo = ${codigo}` : [];
  if (!f) return { estado: "sin-destino" };
  const usuarioId = f.usuario_id as string;
  const de = direccionDe(String(correo.de ?? ""));
  const texto = textoPlano(String(correo.texto || correo.html || ""));

  // Gmail pide confirmar la dirección de reenvío con un código que llega aquí.
  if (de === "forwarding-noreply@google.com") {
    const c = /(?:c[oó]digo de confirmaci[oó]n|confirmation code)\D{0,10}(\d{6,12})/i.exec(texto)?.[1] ?? /\(#(\d{6,12})\)/.exec(String(correo.asunto ?? ""))?.[1];
    if (c) await db`update al_peso set confirmacion_gmail = ${c} where usuario_id = ${usuarioId}`;
    return { estado: "codigo-gmail" };
  }
  if (!DEL_BANCO.test(de)) return { estado: "no-es-del-banco" };
  if (!(await tienePlan(usuarioId))) return { estado: "sin-plan" };
  const { movimientos } = leerAlertas(texto);
  if (!movimientos.length) return { estado: "sin-movimientos" };
  const { agregados } = await guardarAccion(db, usuarioId, { accion: "agregar", nuevos: movimientos });
  return { estado: "guardado", agregados };
};
