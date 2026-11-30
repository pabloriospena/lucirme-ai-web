// Estado de cuenta de la web nueva (Web LuciRMe v2).
//
// Todavía no hay cuentas, sesión ni base de datos: llegan en la Fase 2 del PRD y el método de entrada
// (enlace al correo o clave) lo decide Pablo. Por eso este archivo solo fija la forma del estado y las
// reglas que la cabecera y /v2/mi-cuenta ya necesitan, y deja un único punto, leerSesion, para conectar
// la sesión real cuando exista. Mientras tanto, leerSesion devuelve siempre sin sesión.
//
// Nombres de caminos y de pasos salen de src/data/caminos.ts, precios de precios.ts y accesos de recursos.ts.
// Nada de eso se escribe a mano aquí.
import { CAMINOS, type Camino, type PasoCamino } from "../data/caminos.ts";
import { RECURSOS, type Recurso } from "../data/recursos.ts";

export type EstadoMuestra = "nueva" | "mitad" | "terminado" | "sin-acceso";
export const ESTADOS_MUESTRA: EstadoMuestra[] = ["nueva", "mitad", "terminado", "sin-acceso"];

// Pasos aplicados por camino. La barra de progreso cuenta solo lo aplicado (decisión de Pablo, 26 nov 2026).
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
      accesos: Acceso[];
      // Personas que crearon cuenta con la invitación de esta persona.
      invitadasConCuenta: number;
    };

export const SIN_SESION: SesionV2 = { conSesion: false };

// ---------------------------------------------------------------------------------------------
// Reglas de lectura del progreso
// ---------------------------------------------------------------------------------------------

const aplicadosDe = (c: Camino, p: ProgresoCaminos) => Math.min(p[c.slug] ?? 0, c.pasos.length);
export const caminoTerminado = (c: Camino, p: ProgresoCaminos) => aplicadosDe(c, p) >= c.pasos.length;
export const caminoEmpezado = (c: Camino, p: ProgresoCaminos) => aplicadosDe(c, p) > 0;
export const aplicadosEn = aplicadosDe;

export const hayProgreso = (p: ProgresoCaminos) => CAMINOS.some((c) => caminoEmpezado(c, p));
export const todosTerminados = (p: ProgresoCaminos) => CAMINOS.length > 0 && CAMINOS.every((c) => caminoTerminado(c, p));

// Camino y paso que sigue. Es el primer camino empezado y sin terminar, y dentro de él el primer paso sin aplicar.
export const siguientePaso = (p: ProgresoCaminos): { camino: Camino; paso: PasoCamino; numero: number } | undefined => {
  const camino = CAMINOS.find((c) => caminoEmpezado(c, p) && !caminoTerminado(c, p));
  if (!camino) return undefined;
  const numero = aplicadosDe(camino, p) + 1;
  return { camino, paso: camino.pasos[numero - 1], numero };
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
  if (!s.conSesion) return { texto: "Empieza gratis", href: "/empezar", clave: "empieza-gratis" };
  if (todosTerminados(s.progreso)) return { texto: "Ver recursos nuevos", href: "/recursos", clave: "ver-recursos-nuevos" };
  const sigue = siguientePaso(s.progreso);
  if (!hayProgreso(s.progreso) || !sigue) {
    return { texto: "Empezar mi camino", href: "/recursos#banda-paso-a-paso", clave: "empezar-camino" };
  }
  return { texto: "Continuar mi camino", href: sigue.paso.url, clave: "continuar-camino" };
};

// Destino del icono de cuenta. /v2/entrar no se construye hasta que Pablo defina el método de entrada.
export const RUTA_ENTRAR = "/v2/entrar";
export const RUTA_MI_CUENTA = "/v2/mi-cuenta";

export const iconoCuenta = (s: SesionV2) =>
  s.conSesion
    ? { nombre: "Mi cuenta", href: RUTA_MI_CUENTA, clave: "mi-cuenta" }
    : { nombre: "Entrar", href: RUTA_ENTRAR, clave: "entrar" };

// ---------------------------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------------------------

// Punto único para conectar la sesión real. Hoy no existe ninguna fuente, así que siempre es sin sesión.
export const leerSesion = (_astro?: unknown): SesionV2 => SIN_SESION;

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
  if (estado === "terminado") return Object.fromEntries(CAMINOS.map((c) => [c.slug, c.pasos.length]));
  // A la mitad: dos caminos empezados, el resto sin empezar.
  const [a, b] = CAMINOS.filter((c) => c.pasos.length > 2);
  return { [a.slug]: 1, [b.slug]: 2 };
};

const invitadasMuestra: Record<EstadoMuestra, number> = { nueva: 0, mitad: 1, terminado: 4, "sin-acceso": 1 };

export const sesionDeMuestra = (estado: EstadoMuestra): SesionV2 => ({
  conSesion: true,
  estado,
  progreso: progresoMuestra(estado),
  accesos: accesosMuestra(estado),
  invitadasConCuenta: invitadasMuestra[estado],
});

export const leerMuestra = (valor: string | null): EstadoMuestra =>
  (ESTADOS_MUESTRA as string[]).includes(valor ?? "") ? (valor as EstadoMuestra) : "mitad";

// Invitaciones que desbloquean un recurso de pago, leídas de recursos.ts. Hoy ningún recurso las define,
// porque el N de cada uno sigue abierto en el PRD. Si no hay, la página no muestra segmentos ni inventa uno.
export const invitacionesRequeridas = (): number | undefined => {
  const n = RECURSOS.map((r) => r.invitaciones).filter((x): x is number => typeof x === "number");
  return n.length ? Math.max(...n) : undefined;
};

export { porSlug as recursoPorSlug };
