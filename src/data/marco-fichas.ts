// Las fichas del marco único. Todas traen lo mismo y en el mismo orden: qué te llevas, precio en plata, precio en
// puntos y un botón. Un producto nuevo entra aquí como una ficha más dentro de una de las cuatro metas.
// Ningún precio se escribe aquí: cada uno se lee de donde se cobra o se canjea (Reglas LuciRMe sección 3).
import { esGratis, urlCamino } from "./caminos.ts";
import { CAMINOS_VISIBLES } from "./caminos-con-ejemplos.ts";
import { nuevosVisibles } from "./caminos-nuevos.ts";
import { comoCamino } from "./caminos-nuevos-vista.ts";
import { CAMINOS_PAGO, caminoPagoDe } from "./caminos-pago.ts";
import { soloPremium } from "./en-venta.ts";
import { PRECIOS } from "./precios.ts";
import { visita } from "../lib/visita.ts";
import { SLUG_PASOS_5_A_7_CLAUDE, PASOS_5_A_7_ABIERTOS } from "./oferta-caminos.ts";
import { primeraSesionPremium } from "./sesion-premium.ts";
import { PRECIO_PREMIUM } from "../lib/premium.ts";
import { PUNTOS_MES_PLUS, PUNTOS_MES_PREMIUM } from "../lib/premium-puntos.ts";
import { PUNTOS_MES_ALPESO } from "../lib/alpeso/canje.ts";
import { precioPlus, PRECIO_PLUS } from "../lib/premium-plus.ts";
import { formato, PRECIO_PLAN } from "../lib/pagos-teams.ts";
import { GRATIS_ARRIENDO, PRECIOS_SERVICIO } from "../lib/autoservicio/cobro.ts";
import { PUNTOS_ARRIENDO } from "../lib/arriendo-canje.ts";
import { PUNTOS_COMPARATIVO } from "../lib/comparador-canje.ts";
import { PUNTOS_PROPUESTA } from "../lib/propuesta-canje.ts";
import { CON_PUNTOS, precio as precioMetas, precioUsd as precioMetasUsd } from "../lib/metas/catalogo.ts";
import { PRECIO_DESDE, RUTA_NUEVA_IDEA } from "../lib/ideas.ts";
import { PATROCINIO } from "./pruebas.ts";
import { minimoInvitacion, puntosDe, CANJE_ENCENDIDOS, PUNTOS_POR_INVITADO } from "../lib/puntos.ts";
import { pesosDeCobro } from "../lib/pagos/cobro.ts";
import { cobrosDe } from "../lib/pagos/formas.ts";
import type { Meta } from "../lib/marco.ts";

export interface FichaDatos {
  clave: string;
  meta: Meta;
  titulo: string;
  linea: string;
  /** Precio en plata. Sin él la ficha es gratis. */
  plata?: string;
  nota?: string;
  /** Puntos y personas que hay que invitar para canjear. Sin ellos se paga solo con plata. */
  puntos?: number;
  invitados?: number;
  boton: string;
  href: string;
  /** false la deja fuera de Todo lo que hay, por ser la versión de un camino concreto. */
  enLista?: boolean;
  /** Segundo camino de la ficha, sin color. */
  enlace?: { texto: string; href: string };
}

// En Colombia se ve en pesos y fuera en dólares (Pablo, 1 ene 2027). Lo que no se puede cobrar en dólares se ve en pesos
// también fuera, con esta nota, para no ofrecerlo como comprable en dólares.
type Moneda = "COP" | "USD";
const EN_PESOS = "Se paga en pesos colombianos.";
const miles = (n: number) => n.toLocaleString("es-CO", { useGrouping: "always" });
const cop = (centavos: number) => `${miles(centavos / 100)} COP`;
const pesos = (n: number) => `${miles(n)} COP`;
export const textoPuntos = (n: number) => `${miles(n)} Luquitas`;
const conPuntos = (puntos: number) => ({ puntos, invitados: minimoInvitacion(puntos) / PUNTOS_POR_INVITADO });

/** Los caminos con camino completo a la venta, con el producto que se cobra. */
const completos = () => {
  const lista = CAMINOS_PAGO.map((c) => c.camino)
    .filter((slug) => caminoPagoDe(slug))
    .map((slug) => ({ camino: slug, producto: caminoPagoDe(slug)!.producto }));
  if (PASOS_5_A_7_ABIERTOS) lista.push({ camino: "claude", producto: SLUG_PASOS_5_A_7_CLAUDE });
  return lista.filter((x) => !soloPremium(x.producto) && PRECIOS[x.producto]);
};

/** El precio de un producto suelto en la moneda de quien mira. En pesos, el mismo con el que se firma el cobro. */
const precioSuelto = (producto: string, moneda: Moneda) => {
  const { valor, cop: enReglas } = PRECIOS[producto];
  const cobros = cobrosDe(producto);
  const firmado = cobros.some((c) => c.id === "wompi") ? pesosDeCobro(producto) : 0;
  const enPesos = firmado || enReglas;
  const soloPesos = firmado > 0 && !cobros.some((c) => c.id === "polar");
  if (enPesos && (moneda === "COP" || soloPesos)) return { plata: pesos(enPesos), ...(moneda === "USD" && { nota: EN_PESOS }) };
  return { plata: `${valor} USD` };
};

export function fichasMarco(moneda: Moneda = visita.getStore()?.moneda ?? "COP") {
  const fuera = moneda === "USD" ? { nota: EN_PESOS } : {};
  const porMoneda = (p: Record<Moneda, number>) => formato(p[moneda], moneda);
  // Los caminos con su primer paso gratis. Los que no tienen paso gratis no se ofrecen como arranque.
  const caminos = [...CAMINOS_VISIBLES, ...nuevosVisibles().map(comoCamino)].map((c) => ({
    slug: c.slug,
    titulo: c.titulo,
    href: c.pasos.find((p) => esGratis(p) && !p.proximamente)?.url || urlCamino(c),
    pagina: urlCamino(c),
  }));
  const paginaDe = (slug: string) => (slug === "claude" ? "/ruta-claude" : caminos.find((c) => c.slug === slug)?.pagina || "/recursos#banda-paso-a-paso");
  const lista = completos();
  const menor = Math.min(...lista.map((x) => PRECIOS[x.producto].valor));
  const primera = primeraSesionPremium();
  const suelto = lista.find((x) => PRECIOS[x.producto].valor === menor);

  const fichas: FichaDatos[] = [
    { clave: "camino", meta: "aprender", titulo: "Camino paso a paso", linea: "El primer paso, con su prompt y un ejemplo para probarlo con lo tuyo.", boton: "Empezar el paso 1", href: "/recursos#banda-paso-a-paso" },
    ...(suelto ? [{
      clave: "completo", meta: "aprender" as const, titulo: "Camino completo", linea: "Todos los pasos del camino. Lo pagas una sola vez.",
      ...precioSuelto(suelto.producto, moneda), plata: `Desde ${precioSuelto(suelto.producto, moneda).plata}`,
      ...(CANJE_ENCENDIDOS.includes(suelto.producto) ? conPuntos(puntosDe(menor)) : {}),
      boton: "Ver los caminos", href: "/recursos#banda-paso-a-paso",
    }] : []),
    ...lista.map((x): FichaDatos => ({
      clave: `completo-${x.camino}`, meta: "aprender", titulo: "Camino completo", linea: "Todos los pasos del camino. Lo pagas una sola vez.",
      ...precioSuelto(x.producto, moneda),
      ...(CANJE_ENCENDIDOS.includes(x.producto) ? conPuntos(puntosDe(PRECIOS[x.producto].valor)) : {}),
      boton: "Abrir el camino completo", href: paginaDe(x.camino), enLista: false,
    })),
    {
      clave: "premium", meta: "aprender", titulo: "Premium",
      linea: `Todos los caminos y laboratorios, y una sesión en vivo con Pablo cada semana.${primera ? ` ${primera}` : ""}`,
      plata: `${porMoneda(PRECIO_PREMIUM)} al mes`,
      ...conPuntos(PUNTOS_MES_PREMIUM), boton: "Quiero Premium", href: "/premium?desde=marco#plan-premium",
    },
    { clave: "herramienta", meta: "crear", titulo: "Tu primera herramienta sin programar", linea: "Camino para armar la primera versión de tu idea.", boton: "Empezar el paso 1", href: caminos.find((c) => c.slug === "primera-herramienta")?.href || "/recursos#banda-paso-a-paso" },
    { clave: "idea", meta: "crear", titulo: "Cuenta tu idea", linea: "La revisamos y te decimos si la podemos construir contigo. No se publica.", boton: "Enviar mi idea", href: RUTA_NUEVA_IDEA },
    { clave: "prototipo", meta: "crear", titulo: "Prototipo de tu idea", linea: "Si aprobamos la idea, la construimos. Pagas la mitad al empezar y la mitad al entregar.", plata: `Desde ${PRECIO_DESDE}`, ...fuera, boton: "Contar mi idea", href: RUTA_NUEVA_IDEA },
    { clave: "probar", meta: "crear", titulo: "Gente probando lo tuyo", linea: "Otras personas lo prueban y te cuentan cómo les fue.", plata: `Desde ${pesos(PATROCINIO.minimoCop)}`, ...fuera, boton: "Quiero que lo prueben", href: "/descubre/patrocinar" },
    { clave: "alpeso", meta: "ordenar", titulo: "Al Peso", linea: "Anota gastos e ingresos y mira cuánto te queda libre.", boton: "Abrir Al Peso", href: "/al-peso/tablero" },
    { clave: "alertas", meta: "ordenar", titulo: "Al Peso con las alertas del banco", linea: "Trae las alertas de Bancolombia para no digitar.", plata: `${cop(PRECIOS_SERVICIO.alpeso.mes!)} al mes`, ...fuera, ...conPuntos(PUNTOS_MES_ALPESO), boton: "Traer mis alertas", href: "/al-peso" },
    { clave: "arriendo", meta: "ordenar", titulo: "Arriendo al Día", linea: `Las fechas de tus contratos de vivienda. Los primeros ${GRATIS_ARRIENDO} son gratis.`, boton: "Subir mi contrato", href: "/arriendo-al-dia" },
    { clave: "contrato", meta: "ordenar", titulo: `Arriendo desde el contrato ${GRATIS_ARRIENDO + 1}`, linea: "El mismo resumen para cada contrato nuevo.", plata: `${cop(PRECIOS_SERVICIO.arriendo.uno!)} por contrato`, ...fuera, ...conPuntos(PUNTOS_ARRIENDO), boton: "Abrir otro contrato", href: "/arriendo-al-dia" },
    { clave: "metas", meta: "ordenar", titulo: "Metas 2027", linea: "Arma tus metas sin cuenta y mira cómo quedan.", boton: "Armar mis metas", href: "/metas" },
    { clave: "plan-metas", meta: "ordenar", titulo: "Guardar tu plan de metas", linea: "Guarda las metas y marca el avance hasta el 31 de diciembre de 2027.", plata: `${moneda === "COP" ? precioMetas("personal") : precioMetasUsd("personal")} un solo pago`, ...conPuntos(CON_PUNTOS.completo), boton: "Guardar mi plan", href: "/metas" },
    { clave: "plus", meta: "ordenar", titulo: "Premium Plus", linea: "Premium más Al Peso, Arriendo al Día, Metas y las herramientas que vengan.", plata: `${precioPlus(PRECIO_PLUS.COP)} al mes`, ...(moneda === "USD" && { nota: "El pago en dólares abre pronto." }), ...conPuntos(PUNTOS_MES_PLUS), boton: "Quiero Premium Plus", href: "/premium?desde=marco#plus" },
    { clave: "diagnostico", meta: "empresa", titulo: "Diagnóstico de IA de tu equipo", linea: "Lo creas con una cuenta gratis. Cada persona responde sin cuenta en unos 3 minutos y ves la primera acción.", boton: "Crear gratis para mi equipo", href: "/diagnostico-ia/crear", enlace: { texto: "Ver un informe de ejemplo", href: "/diagnostico-ia/ejemplo" } },
    { clave: "autonomo", meta: "empresa", titulo: "Equipo Autónomo", linea: "Plan por área para hasta 10 personas, a su ritmo.", plata: `${porMoneda(PRECIO_PLAN.autonomo)} al mes`, boton: "Armar el plan del equipo", href: "/empresas#planes" },
    { clave: "asincrono", meta: "empresa", titulo: "Equipo con revisiones", linea: "Lo mismo, con revisiones de Pablo. Mínimo 3 meses.", plata: `${porMoneda(PRECIO_PLAN.asincrono)} al mes`, boton: "Quiero las revisiones", href: "/empresas#planes" },
    { clave: "comparador", meta: "empresa", titulo: "Comparar cotizaciones", linea: "Sube de 2 a 4 cotizaciones y mira una parte gratis.", plata: cop(PRECIOS_SERVICIO.comparativo.uno!), ...fuera, ...conPuntos(PUNTOS_COMPARATIVO), boton: "Subir cotizaciones", href: "/comparador-proveedores" },
    { clave: "propuesta", meta: "empresa", titulo: "Propuesta Express", linea: "De tus notas o un audio a una propuesta. Ves una parte gratis.", plata: cop(PRECIOS_SERVICIO.propuesta.uno!), ...fuera, ...conPuntos(PUNTOS_PROPUESTA), boton: "Armar la propuesta", href: "/propuesta-express" },
  ];

  // Lo que la búsqueda de la meta mira de cada camino.
  return { fichas, caminos: caminos.map(({ slug, titulo, href }) => ({ slug, titulo, href })), completos: lista.map((x) => x.camino) };
}
