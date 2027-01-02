// Lucki dice cómo va la persona (pedido de Pablo, 2 dic 2026; racha diaria, 7 dic 2026).
// La respuesta se arma aquí, sin modelo, para no enviar el avance a un tercero y no inventar cifras.
// Solo pasos aplicados, racha diaria, puntos y paso que sigue. Sin nombre ni correo, sin comparar con nadie.
// La activación está solo en vista previa hasta que exista el texto de Habeas Data.
import { pasosGratis } from "../data/caminos.ts";
import { caminosConAvance } from "../data/caminos-45.ts";
import { aplicadosEn, caminoEmpezado, siguientePaso, todosTerminados, type SesionV2 } from "./cuenta-v2.ts";

export const avanceEnLuckiActivo = () => process.env.VERCEL_ENV === "preview" || Boolean(import.meta.env?.DEV);

const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// "como voy a hacer..." o "donde voy a..." son preguntas de contenido, no de avance.
export const preguntaPorSuAvance = (pregunta: string) =>
  /\b(como (voy|vengo)(?! a\b)|mi (avance|progreso|racha)|mis (puntos|luquitas)|cuant(os puntos|as luquitas) (tengo|llevo)|cuanto me falta|que paso me (toca|sigue)|en que paso (voy|quede)|donde quede)\b/.test(normal(pregunta));

const veces = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export const respuestaDeAvance = (s: SesionV2): string | undefined => {
  if (!s.conSesion) return undefined;
  // Sin logros leídos no se sabe cómo va: mejor decirlo que mostrar ceros.
  if (!s.avance) return "Ahora no puedo leer tu avance. Míralo en [Mi cuenta](/v2/mi-cuenta).";
  const frases: string[] = [];
  const empezados = caminosConAvance().filter((c) => caminoEmpezado(c, s.progreso));
  if (!empezados.length) {
    frases.push("Todavía no has marcado pasos como aplicados. [Elige un camino](/#caminos) y empieza por el primero.");
  } else {
    for (const c of empezados) frases.push(`En ${c.titulo} aplicaste ${aplicadosEn(c, s.progreso)} de ${veces(pasosGratis(c).length, "paso gratis", "pasos gratis")}.`);
  }
  const { racha, puntos, hoyCuenta } = s.avance;
  if (racha > 0) frases.push(`Llevas una racha de ${veces(racha, "día", "días")} y ${veces(puntos, "Luquita", "Luquitas")}.${hoyCuenta ? " Hoy ya cuenta." : " Si aplicas algo hoy, sigue creciendo."}`);
  else if (puntos > 0) frases.push(`Tienes ${veces(puntos, "Luquita", "Luquitas")}. Hoy es buen día para empezar otra racha.`);
  const sigue = siguientePaso(s.progreso, s.estados);
  if (sigue) frases.push(`Te sigue [${sigue.paso.titulo}](${sigue.paso.url}).`);
  else if (todosTerminados(s.progreso)) frases.push("¡Terminaste tus caminos! Mira los [recursos](/recursos).");
  return frases.join("\n\n");
};
