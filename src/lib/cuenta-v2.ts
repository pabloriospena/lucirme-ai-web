// Estado de cuenta de la web nueva (Web LuciRMe v2).
//
// Fase 2 del PRD: la sesión viene de Clerk y el progreso, los derechos y las invitaciones de Neon.
// Este archivo fija la forma del estado, las reglas que la cabecera y /v2/mi-cuenta necesitan y
// leerSesion, el único punto que lee la sesión real.
//
// Nombres de caminos y de pasos salen de src/data/caminos.ts, precios de precios.ts y accesos de recursos.ts.
// Nada de eso se escribe a mano aquí.
import { CAMINOS, pasosGratis, type Camino, type PasoCamino } from "../data/caminos.ts";
import { RECURSOS, type Recurso } from "../data/recursos.ts";
import { caminosConAvance } from "../data/caminos-45.ts";
import { hayBaseDeDatos, sql } from "./db.ts";
import { calcularAvance, type Avance } from "./avance.ts";
import { leerSaldo, SIN_SALDO, type Saldo } from "./puntos.ts";

export type EstadoMuestra = "nueva" | "mitad" | "terminado" | "sin-acceso";
export const ESTADOS_MUESTRA: EstadoMuestra[] = ["nueva", "mitad", "terminado", "sin-acceso"];

// Pasos gratis aplicados por camino. La barra cuenta solo lo aplicado (26 nov 2026) y solo lo gratis (7 dic 2026).
export type ProgresoCaminos = Record<string, number>;

export interface Acceso {
  recurso: Recurso;
  // De dónde viene el acceso. Un recurso de pago sin compra queda bloqueado.
  via: "correo" | "compra" | "invitaciones" | "bloqueado";
}

export type SesionV2 =
  | { conSesion: false }
  | {
      conSesion: true;
      estado: EstadoMuestra;
      progreso: ProgresoCaminos;
      // Pasos leídos por camino (leída o aplicada). No mueve la barra, solo se muestra aparte.
      leidos?: ProgresoCaminos;
      // Estado guardado de cada contenido (slug → estado), para marcar la casilla Ya lo apliqué.
      estados?: Record<string, string>;
      accesos: Acceso[];
      // Puntos disponibles por origen y personas que crearon cuenta con su invitación.
      saldo: Saldo;
      // Racha diaria, de los logros guardados. Sus puntos son el total disponible.
      avance?: Avance;
    };

export const SIN_SESION: SesionV2 = { conSesion: false };

// ---------------------------------------------------------------------------------------------
// Reglas de lectura del progreso
// ---------------------------------------------------------------------------------------------

const aplicadosDe = (c: Camino, p: ProgresoCaminos) => Math.min(p[c.slug] ?? 0, pasosGratis(c).length);
export const caminoTerminado = (c: Camino, p: ProgresoCaminos) => aplicadosDe(c, p) >= pasosGratis(c).length;
export const caminoEmpezado = (c: Camino, p: ProgresoCaminos) => aplicadosDe(c, p) > 0;
export const aplicadosEn = aplicadosDe;

export const leidosEn = (c: Camino, l: ProgresoCaminos | undefined) => Math.min(l?.[c.slug] ?? 0, pasosGratis(c).length);
export const hayLeidos = (l: ProgresoCaminos | undefined) => caminosConAvance().some((c) => leidosEn(c, l) > 0);

// Cuenta los caminos nuevos. Terminar todo sigue siendo de los cinco de Paso a paso.
export const hayProgreso = (p: ProgresoCaminos) => caminosConAvance().some((c) => caminoEmpezado(c, p));
export const todosTerminados = (p: ProgresoCaminos) => CAMINOS.length > 0 && CAMINOS.every((c) => caminoTerminado(c, p));

// Camino y paso que sigue. Es el primer camino empezado y sin terminar, y dentro de él el primer paso gratis sin
// aplicar. Con los estados guardados se respeta el orden real aunque la persona haya saltado pasos.
export const siguientePaso = (p: ProgresoCaminos, estados?: Record<string, string>): { camino: Camino; paso: PasoCamino; numero: number } | undefined => {
  const camino = caminosConAvance().find((c) => caminoEmpezado(c, p) && !caminoTerminado(c, p));
  if (!camino) return undefined;
  const gratis = pasosGratis(camino);
  let i = estados ? gratis.findIndex((x) => estados[x.slug] !== "aplicada" && !x.proximamente) : -1;
  if (i < 0) i = aplicadosDe(camino, p);
  return { camino, paso: gratis[i], numero: i + 1 };
};

// ---------------------------------------------------------------------------------------------
// Botón de color de la cabecera (Design System, Web v2 cuenta, entrar e icono en la cabecera)
// ---------------------------------------------------------------------------------------------

export interface BotonColor {
  texto: string;
  href: string;
  // Clave para medir el clic.
  clave: "empieza-gratis" | "empezar-camino" | "continuar-camino" | "ver-recursos-nuevos";
}

export const botonColor = (s: SesionV2): BotonColor => {
  // Personas, corte A (17 dic 2026): Empieza gratis lleva al arranque de 5 preguntas.
  if (!s.conSesion) return { texto: "Empieza gratis", href: "/empezar", clave: "empieza-gratis" };
  if (todosTerminados(s.progreso) && !siguientePaso(s.progreso, s.estados)) return { texto: "Ver recursos nuevos", href: "/recursos", clave: "ver-recursos-nuevos" };
  const sigue = siguientePaso(s.progreso, s.estados);
  if (!hayProgreso(s.progreso) || !sigue) {
    return { texto: "Empezar mi camino", href: "/#caminos", clave: "empezar-camino" };
  }
  return { texto: "Continuar mi camino", href: sigue.paso.url, clave: "continuar-camino" };
};

// Destino del icono de cuenta.
export const RUTA_ENTRAR = "/v2/entrar";
export const RUTA_MI_CUENTA = "/v2/mi-cuenta";
export const RUTA_DESTINO = "/v2/destino";

export const iconoCuenta = (s: SesionV2) =>
  s.conSesion
    ? { nombre: "Mi cuenta", href: RUTA_MI_CUENTA, clave: "mi-cuenta" }
    : { nombre: "Entrar", href: RUTA_ENTRAR, clave: "entrar" };

// ---------------------------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------------------------

// Punto único de la sesión. Con sesión de Clerk, lee de Neon el progreso, los derechos y las invitaciones.
// Sin sesión, o si Clerk no está configurado, devuelve sin sesión y la web se ve como siempre.
// Solo usa el id de Clerk que ya viene en la petición: no llama a la API de Clerk en cada página.
// Si la base falla, la persona sigue con sesión pero sin datos, para no romper la cabecera.
export const idClerk = (locals: any): string | undefined => {
  const auth = typeof locals?.auth === "function" ? locals.auth() : locals?.auth;
  return auth?.userId ?? undefined;
};

const VIA: Record<string, Acceso["via"]> = { compra: "compra", invitacion: "invitaciones", gratis: "correo" };

export const leerSesion = async (astro?: { locals?: any }): Promise<SesionV2> => {
  let clerkId: string | undefined;
  try {
    clerkId = idClerk(astro?.locals);
  } catch {
    return SIN_SESION;
  }
  if (!clerkId) return SIN_SESION;

  const vacia: SesionV2 = { conSesion: true, estado: "nueva", progreso: {}, accesos: [], saldo: SIN_SALDO };
  if (!hayBaseDeDatos()) return vacia;

  try {
    const db = sql();
    const [filas, derechos, saldo, logros] = await Promise.all([
      db`select p.contenido_slug, p.estado from progreso p join usuarios u on u.id = p.usuario_id where u.clerk_user_id = ${clerkId}`,
      db`select d.contenido_slug, d.origen from derechos d join usuarios u on u.id = d.usuario_id
         where u.clerk_user_id = ${clerkId} and (d.hasta is null or d.hasta > now())`,
      leerSaldo(db, clerkId).catch((e) => (console.warn("No se pudieron leer las Luquitas", e), SIN_SALDO)),
      // Aparte del resto: si la tabla de logros falla, el progreso se sigue viendo.
      db`select a.dia::text as dia, a.puntos, a.tipo, a.cuenta_racha from avance_eventos a join usuarios u on u.id = a.usuario_id
         where u.clerk_user_id = ${clerkId}`.catch(() => undefined),
    ]);

    // La barra cuenta solo lo aplicado (decisión de Pablo, 26 nov 2026).
    const aplicados = new Set(filas.filter((f) => f.estado === "aplicada").map((f) => f.contenido_slug as string));
    const progreso: ProgresoCaminos = Object.fromEntries(
      caminosConAvance().map((c) => [c.slug, pasosGratis(c).filter((p) => aplicados.has(p.slug)).length]).filter(([, n]) => (n as number) > 0),
    );

    const avance = logros && calcularAvance(logros.map((l) => ({ dia: l.dia as string, puntos: l.puntos as number, tipo: l.tipo as string, cuentaRacha: l.cuenta_racha as boolean })));
    if (avance) avance.puntos = saldo.total;

    const leidosSet = new Set(filas.filter((f) => f.estado === "leida" || f.estado === "aplicada").map((f) => f.contenido_slug as string));
    const leidos: ProgresoCaminos = Object.fromEntries(
      caminosConAvance().map((c) => [c.slug, pasosGratis(c).filter((p) => leidosSet.has(p.slug)).length]).filter(([, n]) => (n as number) > 0),
    );

    const accesos: Acceso[] = [];
    const vistos = new Set<string>();
    for (const d of derechos) {
      const r = RECURSOS.find((x) => x.slug === d.contenido_slug);
      if (!r || vistos.has(r.slug)) continue;
      vistos.add(r.slug);
      accesos.push({ recurso: r, via: VIA[d.origen as string] ?? "correo" });
    }
    for (const f of filas) {
      const r = RECURSOS.find((x) => x.slug === f.contenido_slug);
      if (!r || vistos.has(r.slug) || r.acceso === "de-pago") continue;
      vistos.add(r.slug);
      accesos.push({ recurso: r, via: "correo" });
    }

    const estado: EstadoMuestra = todosTerminados(progreso) ? "terminado" : hayProgreso(progreso) || accesos.length ? "mitad" : "nueva";
    const estados = Object.fromEntries(filas.map((f) => [f.contenido_slug as string, f.estado as string]));
    return { conSesion: true, estado, progreso, leidos, estados, accesos, saldo, avance };
  } catch (e) {
    console.warn("No se pudo leer la sesión de Neon", e);
    return vacia;
  }
};

// ---------------------------------------------------------------------------------------------
// Vista de muestra de /v2/mi-cuenta, solo para revisar el diseño. No usa datos de personas.
// ---------------------------------------------------------------------------------------------

const porSlug = (slug: string) => RECURSOS.find((r) => r.slug === slug);
const primero = (f: (r: Recurso) => boolean) => RECURSOS.find((r) => !r.secundaria && f(r));

const accesosMuestra = (estado: EstadoMuestra): Acceso[] => {
  if (estado === "nueva") return [];
  const guiaCorreo = primero((r) => r.acceso === "gratis-correo" && r.formato === "Guía");
  const herramientaCorreo = primero((r) => r.acceso === "gratis-correo" && r.formato === "Herramienta");
  const guiaPago = primero((r) => r.acceso === "de-pago" && r.formato === "Guía");
  const lista: Acceso[] = [];
  if (guiaCorreo) lista.push({ recurso: guiaCorreo, via: "correo" });
  if (estado === "sin-acceso") {
    if (herramientaCorreo) lista.push({ recurso: herramientaCorreo, via: "correo" });
    if (guiaPago) lista.push({ recurso: guiaPago, via: "bloqueado" });
  } else if (guiaPago) {
    lista.push({ recurso: guiaPago, via: "compra" });
  }
  return lista;
};

const progresoMuestra = (estado: EstadoMuestra): ProgresoCaminos => {
  if (estado === "nueva") return {};
  if (estado === "terminado") return Object.fromEntries(CAMINOS.map((c) => [c.slug, pasosGratis(c).length]));
  // A la mitad: dos caminos empezados, el resto sin empezar.
  const [a, b] = CAMINOS.filter((c) => pasosGratis(c).length > 1);
  return { [a.slug]: 1, [b.slug]: 2 };
};

const saldoMuestra = (estado: EstadoMuestra): Saldo => {
  const invitados = { nueva: 0, mitad: 1, terminado: 4, "sin-acceso": 1 }[estado];
  const aprendizaje = avanceMuestra(estado).puntos;
  return { invitados, invitacion: invitados * 100, aprendizaje, redes: 0, pruebas: 0, total: invitados * 100 + aprendizaje, congelados: 0 };
};

export const avanceMuestra = (estado: EstadoMuestra): Avance =>
  estado === "nueva"
    ? { racha: 0, puntos: 0, hoyCuenta: false, promptHoy: false, dias: Array(7).fill("pendiente") }
    : { racha: 3, puntos: 25, hoyCuenta: false, promptHoy: false, dias: ["hecho", "hecho", "libre", "hecho", "pendiente", "pendiente", "pendiente"] };

export const sesionDeMuestra = (estado: EstadoMuestra): SesionV2 => ({
  conSesion: true,
  estado,
  progreso: progresoMuestra(estado),
  accesos: accesosMuestra(estado),
  saldo: saldoMuestra(estado),
  avance: { ...avanceMuestra(estado), puntos: saldoMuestra(estado).total },
});

export const leerMuestra = (valor: string | null): EstadoMuestra =>
  (ESTADOS_MUESTRA as string[]).includes(valor ?? "") ? (valor as EstadoMuestra) : "mitad";

export { porSlug as recursoPorSlug };
