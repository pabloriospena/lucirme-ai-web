// Quién tiene hoy las herramientas de Premium Plus. Módulo sin dependencias para que cada herramienta pueda preguntar.
// Cada herramienta nueva para personas pregunta aquí, porque Premium Plus incluye las futuras (Pablo, 31 dic 2026).
type Db = (partes: TemplateStringsArray, ...valores: unknown[]) => Promise<any[]>;

/** Fila en derechos (origen suscripcion) que marca Premium Plus y hasta cuándo. No es un contenido con página. */
export const SLUG_PLUS = "premium-plus";

export const tienePlus = async (db: Db, usuarioId: string): Promise<boolean> => {
  try {
    const [f] = await db`
      select 1 from derechos where usuario_id = ${usuarioId} and contenido_slug = ${SLUG_PLUS}
        and origen = 'suscripcion' and hasta > now() limit 1`;
    return Boolean(f);
  } catch (e) {
    console.warn("[premium-plus] No se pudo leer el acceso", (e as Error).message);
    return false;
  }
};
