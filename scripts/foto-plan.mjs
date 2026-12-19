// Guarda en tests/fixtures/plan-hoy.json lo que arman hoy la ruta de personas y el plan de Teams.
// Se corrió una vez con el código de main 183c490, antes del catálogo y los parámetros. No se vuelve a correr salvo que
// Pablo cambie una regla a propósito, porque la prueba existe para notar cambios que nadie pidió.
import { writeFileSync } from "node:fs";
import { fotoRuta, fotoTeams, huella, respuestasDePrueba } from "../tests/foto-plan.mjs";

// Una huella por combinación de respuestas, para no guardar 3 MB. Las tres primeras van completas para leerlas.
const rutas = respuestasDePrueba().map((r, i) => (i < 3 ? { r, ruta: fotoRuta(r) } : { r, h: huella(fotoRuta(r)) }));
const teams = await fotoTeams();
writeFileSync(new URL("../tests/fixtures/plan-hoy.json", import.meta.url), JSON.stringify({ rutas, teams }));
console.log(rutas.length, "rutas,", teams.length, "planes");
