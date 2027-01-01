// Qué cuenta PostHog como inscripción (1 ene 2027, pedido de growth): solo lo que el servidor aceptó. Lo que aparta el
// freno a robots recibe la misma respuesta que una persona, así que el navegador no sabe distinguirlo y no lo cuenta él.
// Los nombres de los eventos y sus propiedades son los que antes enviaba el navegador. Sin imports: se prueba con node --test.
export type EventoInscripcion = "avisarme_clase" | "evento_inscripcion";

/** Dónde está el formulario del inicio. Cualquier otro valor que llegue del navegador se ignora. */
const LUGARES = ["inicio-chat", "inicio-debajo-del-chat"];

export interface Aceptada {
  evento?: string;
  temas: string[];
  conPropuesta: boolean;
  conCuenta: boolean;
  lugar?: unknown;
  origen: { pagina?: string; utm_source?: string; utm_medium?: string; utm_campaign?: string };
}

export const eventosDeInscripcion = (d: Aceptada): [EventoInscripcion, Record<string, unknown>][] => {
  const { pagina, utm_source, utm_medium, utm_campaign } = d.origen;
  const comun = {
    ...(typeof d.lugar === "string" && LUGARES.includes(d.lugar) && { lugar: d.lugar }),
    ...(pagina && { $pathname: pagina }),
    ...(utm_source && { utm_source }),
    ...(utm_medium && { utm_medium }),
    ...(utm_campaign && { utm_campaign }),
  };
  const lista: [EventoInscripcion, Record<string, unknown>][] = [];
  // El botón de un toque (con cuenta) nunca ha enviado avisarme_clase.
  if (!d.conCuenta) {
    lista.push(["avisarme_clase", { temas: d.temas.length ? d.temas.join(" | ") : "sin_tema", clase: d.evento ?? "ninguna", ...comun }]);
  }
  if (d.evento) {
    lista.push(["evento_inscripcion", { producto: "personas", evento: d.evento, con_tema: d.temas.length > 0 || d.conPropuesta, ...comun }]);
  }
  return lista;
};
