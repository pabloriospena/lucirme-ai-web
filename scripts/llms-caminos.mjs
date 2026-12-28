// Sección de llms.txt con los caminos nuevos publicados. Sale de los datos para que no se quede atrás.
// La escribe npm run sitemap, entre "## Más caminos, por tema" y "## Biblioteca".
import { CAMINOS_NUEVOS, CAMINOS_NUEVOS_PUBLICADOS } from "../src/data/caminos-nuevos.ts";
import { SITE } from "./sitemap-paginas.mjs";

const INICIO = "## Más caminos, por tema";
const FIN = "## Biblioteca";

export const seccionCaminos = () => {
  const grupos = new Map();
  for (const c of CAMINOS_NUEVOS) {
    if (!CAMINOS_NUEVOS_PUBLICADOS.includes(c.slug)) continue;
    const lineas = grupos.get(c.grupo) ?? [];
    lineas.push(`- [${c.titulo}](${SITE}/camino/${c.slug}). ${c.trayecto.replace(/\.$/, "")}.`);
    grupos.set(c.grupo, lineas);
  }
  const bloques = [...grupos].map(([grupo, lineas]) => `### ${grupo}\n\n${lineas.join("\n")}`);
  return `${INICIO}\n\nEn estos caminos el paso 1 se lee sin cuenta y los demás pasos gratuitos se abren con una cuenta gratuita.\n\n${bloques.join("\n\n")}\n\n`;
};

export const conCaminos = (texto) => {
  const desde = texto.indexOf(INICIO);
  const hasta = texto.indexOf(FIN);
  if (hasta < 0 || desde > hasta) throw new Error(`llms.txt necesita el título "${FIN}" después de los caminos`);
  return texto.slice(0, desde < 0 ? hasta : desde) + seccionCaminos() + texto.slice(hasta);
};
