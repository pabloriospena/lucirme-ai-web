// Empresa inventada para la demo de la vista previa y para /empresas/ejemplo (definición del 15 dic 2026, P2).
// El plan tiene la forma que devuelve la IA, pero es ilustrativo: no lo armó Gemini y la empresa no existe.
import type { Onboarding, Plan } from "../lib/empresas.ts";

const datos: Onboarding = {
  sector: "comercial", queHace: "Vendemos materiales de construcción a obras y ferreterías", web: "https://ejemplo.com/",
  ia: "gemini", planIa: "equipo", herramientas: ["google-workspace", "whatsapp-business"],
  tareas: { ventas: "Cotizaciones a mano, 5 horas a la semana", operaciones: "Informe semanal de operación, 3 horas" },
  meta: "Que una cotización salga en menos de 15 minutos",
};
const plantillas: Record<string, string> = { "base-y-contexto-claude": "Tu equipo deja de explicarle lo mismo a la IA" };
// Plan de ejemplo con la forma que devuelve la IA. Es ilustrativo, no lo armó Gemini.
const planIa: Plan = {
  contexto: "Ferretería de ejemplo vende materiales de construcción a obras y ferreterías en Colombia, con 12 personas.\n\nTrabaja con Gemini dentro de Google Workspace y atiende pedidos por WhatsApp Business.\n\nCompleten este documento con sus clientes, su tono y lo que no se debe decir.",
  iniciativas: [
    { id: "a", area: "ventas", titulo: "Cotizaciones en 15 minutos con una plantilla en Gemini", tarea: "Cotizaciones a mano", tiempoHoy: "5 horas a la semana", como: "Armen en Gemini una plantilla con la lista de precios y las condiciones. Cada asesor pega el pedido del cliente y revisa la cotización antes de enviarla.", fase: "exploracion" },
    { id: "b", area: "ventas", titulo: "Seguimiento de cotizaciones por WhatsApp", tarea: "Cotizaciones a mano", tiempoHoy: "5 horas a la semana", como: "Con Gemini preparen tres mensajes de seguimiento en el tono de la empresa y úsenlos con las cotizaciones de la semana.", fase: "piloto" },
    { id: "c", area: "operaciones", titulo: "Informe semanal armado desde la hoja de pedidos", tarea: "Informe semanal de operación", tiempoHoy: "3 horas", como: "Pásenle a Gemini la hoja de pedidos de la semana y pídanle el informe con el mismo formato de siempre. Comparen con el hecho a mano.", fase: "adopcion" },
  ],
  fases: ["exploracion", "piloto", "adopcion", "optimizacion"],
  proyectos: [{ slug: "base-y-contexto-claude", fase: "exploracion", por: "Antes de cotizar, la IA tiene que conocer la empresa." }],
  conectores: [{ clave: "google-workspace", por: "Ya trabajan ahí y Gemini lee sus hojas." }, { clave: "whatsapp-business", por: "Es por donde llegan los pedidos." }],
  primeraVictoria: "Cada asesor arma una cotización real con la plantilla y cuenta cuánto tardó antes y cuánto ahora.",
};

export const EJEMPLO = { nombre: "Ferretería de ejemplo", datos, plantillas, planIa };
