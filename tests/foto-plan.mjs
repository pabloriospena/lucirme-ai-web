// Foto de lo que arman hoy la ruta de personas y el plan de Teams con las mismas respuestas (Plan con IA, cortes 1 y 2).
// La genera scripts/foto-plan.mjs con el código de antes del corte. La prueba compara contra ella: si una refactorización
// cambia un resultado, la prueba falla. Los ids al azar de las iniciativas se quitan antes de comparar.
import { createHash } from "node:crypto";
import { armarRuta, RITMOS, SEGMENTOS, TEMAS_RUTA, IAS } from "../src/data/ruta-personas.ts";
import { armarConGemini, limpiarPlan, planBase } from "../src/lib/plan-ia.ts";

const sinId = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === "id" ? undefined : v)));

export const respuestasDePrueba = () => {
  const lista = [{ temas: [] }];
  const temas = TEMAS_RUTA.map((t) => t.clave);
  const pares = [[], ...temas.map((t) => [t]), ...temas.flatMap((a) => temas.filter((b) => b !== a).map((b) => [a, b]))];
  for (const t of pares) for (const s of [undefined, ...SEGMENTOS.map((x) => x.clave)]) {
    for (const ia of [undefined, "claude", "chatgpt"]) for (const r of [undefined, ...RITMOS.map((x) => x.clave)]) {
      lista.push({ temas: t, segmento: s, ia, ritmo: r });
    }
  }
  void IAS;
  return lista;
};

export const huella = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);

export const fotoRuta = (r) => {
  const ruta = armarRuta(r);
  return {
    caminos: ruta.caminos.map((c) => c.slug),
    semanas: ruta.semanas.map((s) => ({ n: s.n, pasos: s.pasos.map((p) => `${p.camino.slug}/${p.paso.slug}/${p.numero}/${p.url}`), pagos: s.pagos.map((p) => `${p.camino.slug}/${p.paso.slug}/${p.url}`) })),
    porque: ruta.porque,
    generica: ruta.generica,
  };
};

const plantillas = [{ slug: "base-y-contexto-claude", titulo: "Tu equipo deja de explicarle lo mismo a la IA", intro: "Proyecto guiado de ejemplo." }];
export const contextosDePrueba = () => [
  { empresa: { nombre: "Ejemplo", personas: 12, pais: "Colombia" }, onboarding: {}, plantillas },
  { empresa: { nombre: "Ejemplo", personas: 12, pais: "Colombia" }, onboarding: { sector: "comercial", ia: "gemini", planIa: "gratis", herramientas: ["whatsapp-business", "crm"], tareas: { ventas: "Cotizaciones a mano, 5 horas", finanzas: "Conciliar, 3 horas" }, meta: "Responder en el día", queHace: "Vende repuestos." }, plantillas },
  { empresa: { nombre: "Otra", personas: 30, pais: "México" }, onboarding: { sector: "agencia", ia: "ninguna", tareas: { ventas: "a", marketing: "b", operaciones: "c", finanzas: "d", servicio: "e", talento: "f" } }, plantillas: [] },
];

const respuestaIa = (iniciativas) => ({
  contexto: "Contexto de prueba: sin \"comillas\" — con guion.",
  iniciativas,
  proyectos: [{ slug: "base-y-contexto-claude", fase: "exploracion", por: "Encaja." }, { slug: "inventado", fase: "piloto", por: "No existe." }],
  conectores: ["google-workspace", "crm", "inventado", "slack", "zapier", "make", "n8n"].map((clave) => ({ clave, por: `Por ${clave}.` })),
  primeraVictoria: "Una tarea.",
});
const ini = (n) => Array.from({ length: n }, (_, i) => ({ area: "ventas", titulo: `Iniciativa ${i + 1}`, tarea: "t", tiempoHoy: "1 hora", como: "Así.", fase: "piloto" }));

export const fotoTeams = async () => {
  const salida = [];
  for (const c of contextosDePrueba()) {
    salida.push({ base: sinId(planBase(c)) });
    for (const n of [4, 5]) salida.push({ limpio: sinId(limpiarPlan(respuestaIa(ini(n)), c)) });
    const pedidos = [];
    const fetchFalso = async (_url, init) => {
      pedidos.push(JSON.parse(init.body));
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(respuestaIa(ini(3))) }] } }] }) };
    };
    const armado = await armarConGemini(c, { apiKey: "x", modelo: "m", fetch: fetchFalso });
    salida.push({ armado: sinId(armado), pedido: pedidos[0] });
  }
  return salida;
};
