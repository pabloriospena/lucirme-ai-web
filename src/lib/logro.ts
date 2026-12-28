// Compartir logro (28 dic 2026): textos y enlaces de la tarjeta de un camino cerrado. Sin foto ni nombre de la persona.
export const FECHA_LOGRO = /^\d{4}-\d{2}-\d{2}$/;

/** Una fecha AAAA-MM-DD real, o nada. */
export const fechaValida = (f: string | null | undefined) => {
  if (!f || !FECHA_LOGRO.test(f)) return undefined;
  const d = new Date(`${f}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(f) ? f : undefined;
};

export const fechaLogro = (f: string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${f}T00:00:00Z`));

export const pasosAplicados = (n: number) => (n === 1 ? "1 paso aplicado en mi trabajo" : `${n} pasos aplicados en mi trabajo`);

export const enlaceLogro = (origen: string, camino: string, fecha: string, codigo: string | undefined, medio: string) => {
  const u = new URL(`/logro/${camino}`, origen);
  u.searchParams.set("f", fecha);
  if (codigo) u.searchParams.set("ref", codigo);
  u.searchParams.set("utm_source", medio);
  u.searchParams.set("utm_medium", "logro");
  return u.href;
};

export const textoLogro = (titulo: string, pasos: number) =>
  `Cerré el camino ${titulo} en LuciRMe AI, con Pablo Ríos. ${pasosAplicados(pasos)}.`;
