// Textos y cálculos que comparten las pantallas de equipos. No lee la base.
import { ROLES, type Estado, type Rol } from "./equipos.ts";

export const AYUDA = "https://wa.me/573053046180";
export const PLANTILLA = "base-y-contexto-claude";
// Con cuántos días de anticipación se avisa que el acceso termina.
export const DIAS_AVISO = 7;

export const ESTADOS: Record<Estado, string> = {
  pendiente: "Pendiente", "en-curso": "En curso", "en-revision": "En revisión", devuelta: "Devuelta", lista: "Lista",
};

type TareaVista = {
  clave: string; titulo: string; rol: Rol; modo: "una" | "cada-uno"; quienes?: "todos" | "integrantes"; revision: boolean;
  estado: Estado; hechas: number; aCargo: { id: string; nombre: string }[]; asignada?: string;
  respuestas: { miembroId: string; estado: Estado }[];
};

export const quienHace = (t: TareaVista) => {
  // Asignada a una persona (T1): el nombre ya sale al lado; aquí solo si la revisa el administrador.
  if (t.asignada) return t.revision ? "Revisa el administrador." : "";
  if (t.modo === "cada-uno") {
    return t.quienes === "integrantes"
      ? `Cada integrante. Van ${t.hechas} de ${t.aCargo.length}.`
      : `${ROLES[t.rol]}. Cada persona confirma.`;
  }
  return t.revision ? `${ROLES[t.rol]}. Revisa el administrador.` : ROLES[t.rol];
};

// Lo que lleva una persona. Solo lo usa el avance del líder, que ve todas las respuestas.
export const avanceDePersona = (tareas: TareaVista[], miembroId: string) => {
  const suyas = tareas.filter((t) => t.aCargo.some((m) => m.id === miembroId));
  const estado = (t: TareaVista) =>
    t.modo === "una" ? t.estado : (t.respuestas.find((r) => r.miembroId === miembroId)?.estado ?? "pendiente");
  const hechas = suyas.filter((t) => estado(t) === "lista").length;
  const enRevision = suyas.filter((t) => estado(t) === "en-revision").length;
  const falta = suyas.find((t) => ["pendiente", "en-curso", "devuelta"].includes(estado(t)));
  return { total: suyas.length, hechas, enRevision, falta: falta?.titulo };
};

export const resumenTarea = (t: TareaVista) => {
  if (t.modo === "cada-uno") return `${ESTADOS[t.estado]}. ${t.hechas} de ${t.aCargo.length} ${t.aCargo.length === 1 ? "persona" : "personas"}.`;
  const quien = t.aCargo.map((m) => m.nombre).join(", ");
  return `${ESTADOS[t.estado]}.${quien ? ` ${quien}.` : " Nadie tiene ese rol todavía."}`;
};

export const diasPara = (hasta: string, hoy = new Date()) => {
  const bogota = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(hoy);
  return Math.round((Date.parse(hasta) - Date.parse(bogota)) / 86_400_000);
};
