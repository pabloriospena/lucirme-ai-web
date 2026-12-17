// Fechas y clases que comparten las pantallas del portal. Solo usa tokens del Design System.
const formato = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { ...o, timeZone: "America/Bogota" });
export const fecha = (v: string | Date) => formato({ dateStyle: "medium" }).format(new Date(v));
export const hora = (v: string | Date) => formato({ timeStyle: "short" }).format(new Date(v));
// Las fechas sin hora se leen a mediodía para que no se corran un día.
export const dia = (v: string) => fecha(`${v}T12:00:00-05:00`);
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

const pastilla = "inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold";
export const clasePastilla = (estado: string) =>
  `${pastilla} ${
    ["Aprobada", "Recibido", "Hecho"].includes(estado)
      ? "border-v2-accion bg-v2-accion text-v2-accion-texto"
      : ["Por decidir", "Sin entregar", "En curso", "Te toca", "Por revisar"].includes(estado)
        ? "border-v2-marca-borde bg-v2-marca-tinte text-v2-accion"
        : "border-v2-neutro bg-v2-chip text-v2-cuerpo"
  }`;
export const principal = "inline-flex min-h-[52px] items-center justify-center rounded-full bg-v2-accion px-[26px] text-sm font-semibold text-v2-accion-texto hover:bg-v2-accion-hover";
export const secundario = "inline-flex min-h-11 items-center justify-center rounded-full border border-v2-control bg-v2-secundario px-[18px] text-sm font-semibold";
export const enlace = "inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-v2-accion";
export const campo = "min-h-[52px] w-full min-w-0 rounded-[14px] border border-v2-control bg-v2-fondo px-3.5 py-2 text-base";
export const seccion = "flex flex-col gap-3.5 rounded-[20px] border border-v2-borde bg-v2-tarjeta p-5 lg:p-6";
export const titulo = "text-[32px] font-extrabold leading-tight tracking-[-0.9px]";
