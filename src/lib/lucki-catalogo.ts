// Lo que Lucki puede recomendar (Notion, Web v2 · Lucki conoce lo nuevo, 25 dic 2026). Se arma con los mismos datos que
// pinta la web, así que cambia solo en cada publicación: caminos, laboratorios, productos, guías, clases y precios.
// Del contenido de pago solo van el nombre y el enlace, nunca su texto.
// Textos en voz de la web: español neutro, tuteando, sin dos puntos, comillas, paréntesis ni guiones largos.
import { esGratis, esPago, urlCamino, type Camino } from "../data/caminos.ts";
import { CAMINOS_VISIBLES } from "../data/caminos-con-ejemplos.ts";
import { CAMINOS_NUEVOS, nuevosVisibles } from "../data/caminos-nuevos.ts";
import { comoCamino } from "../data/caminos-nuevos-vista.ts";
import { CAMINOS_CON_LAB, labCaminoVisible, urlDelLab } from "../data/labs-camino.ts";
import { LABORATORIOS, labVisible } from "../data/laboratorios.ts";
import { RECURSOS, GUIAS_SUELTAS } from "../data/recursos.ts";
import { textoPrecio } from "../data/precios.ts";
import { LISTADO_TEMPORADA } from "./temporada/listado.ts";
import { entregable } from "../data/en-venta.ts";
import { claseAbierta } from "../data/clase-abierta.ts";
import { HORARIO_PREMIUM, primeraSesionPremium } from "../data/sesion-premium.ts";
import { PRECIO_PREMIUM } from "./premium.ts";
import { textoPlus } from "./premium-plus.ts";
import { formato, PRECIO_PLAN } from "./pagos-teams.ts";
import { GRATIS_ARRIENDO, PRECIOS_SERVICIO } from "./autoservicio/cobro.ts";
import { POR_MES_PLAN } from "./autoservicio/resultados.ts";
import { PUNTOS_COMPARATIVO } from "./comparador-canje.ts";
import { PUNTOS_PROPUESTA } from "./propuesta-canje.ts";
import { PUNTOS_ARRIENDO } from "./arriendo-canje.ts";
import { avanceDe, type Pasos, type Tarjeta } from "./lucki.ts";

export type Acceso = "gratis" | "gratis-y-premium" | "gratis-parte" | "premium" | "de-pago";

export interface Entrada {
  /** camino:, lab:, herramienta:, producto:, guia: o pagina: seguido del slug. */
  id: string;
  titulo: string;
  url: string;
  resumen: string;
  /** Palabras con las que la gente lo pide y que su texto no trae. Solo para buscar. */
  claves?: string;
  acceso: Acceso;
  precio?: string;
  /** Solo en los caminos, para la barra de la tarjeta. */
  pasos?: Pasos;
  /** La parte gratis que va antes de algo de Premium. */
  antes?: { titulo: string; url: string; pasos?: Pasos };
}

const CLAVES: Record<string, string> = {
  "ingresos-y-egresos": "plata dinero entra sale caja gastos cuentas negocio banco finanzas",
  "tus-cifras": "números ventas excel hoja cuentas",
  "consulta-a-propuesta": "cotizar cliente propuesta vender",
  marketing: "publicaciones redes clientes vender",
};

const pesos = (centavos: number) => `${(centavos / 100).toLocaleString("es-CO")} COP`;
const puntos = (n: number) => `${n.toLocaleString("es-CO", { useGrouping: "always" })} puntos`;

// Los pasos que ya se pueden abrir, en el orden del camino.
const abiertos = (c: Camino) => c.pasos.filter((p) => !p.proximamente && p.acceso !== "cierre-por-definir");
const contarPasos = (c: Camino): Pasos => {
  const todos = abiertos(c);
  return { total: todos.length, gratis: todos.filter(esGratis).length, premium: todos.filter(esPago).every((p) => p.soloPremium) };
};
const todosLosCaminos = () => [...CAMINOS_VISIBLES, ...nuevosVisibles().map(comoCamino)];

// Lo que hace falta antes de empezar. Los caminos nuevos lo traen escrito.
const NECESITAS: Record<string, string> = { presentaciones: "Un tema que tengas que presentar y un chat de IA." };
export const necesitasDe = (slug: string) => CAMINOS_NUEVOS.find((n) => n.slug === slug)?.necesitas ?? NECESITAS[slug];

export interface PasoAbierto {
  camino: string;
  numero: number;
  necesitas?: string;
  /** El paso donde está, para volver a él. */
  actual: Tarjeta;
  /** El que viene después, si hay. */
  sigue?: Tarjeta;
}

/** El camino y el paso que corresponden a una dirección, con sus tarjetas. */
export function pasoDeCamino(direccion: string): PasoAbierto | undefined {
  const ruta = direccion.split(/[?#]/)[0].replace(/\/$/, "");
  for (const c of todosLosCaminos()) {
    const todos = abiertos(c);
    const i = todos.findIndex((p) => p.url === ruta);
    if (i < 0) continue;
    const base = c.base ?? 1;
    const cuenta = contarPasos(c);
    const tarjetaPaso = (n: number, etiqueta: string, boton: string): Tarjeta => ({
      sobre: c.titulo,
      titulo: todos[n].titulo,
      leyenda: cuenta.premium && cuenta.total > cuenta.gratis ? "Las barras amarillas son de Premium." : undefined,
      url: todos[n].url,
      boton,
      etiqueta,
      avance: avanceDe(cuenta, n, `Vas en el paso ${n + base} de ${cuenta.total - 1 + base}`),
    });
    const p = todos[i + 1];
    return {
      camino: c.titulo,
      numero: i + base,
      necesitas: necesitasDe(c.slug),
      actual: tarjetaPaso(i, "Sigue donde ibas", "Seguir"),
      sigue: p ? tarjetaPaso(i + 1, esGratis(p) ? "Gratis" : p.soloPremium ? "Premium" : "De pago", `Ir al paso ${i + 1 + base}`) : undefined,
    };
  }
  return undefined;
}

const deCamino = (c: Camino): Entrada => {
  const gratis = c.pasos.filter((p) => esGratis(p) && !p.proximamente);
  const pago = c.pasos.some(esPago);
  const paraQuien = CAMINOS_NUEVOS.find((n) => n.slug === c.slug)?.paraQuien ?? "";
  return {
    id: `camino:${c.slug}`,
    titulo: `Camino ${c.titulo}`,
    url: gratis[0]?.url || urlCamino(c),
    resumen: `${c.trayecto}. ${c.enfoque} ${paraQuien} Pasos. ${c.pasos.map((p) => p.titulo).join(". ")}.`,
    claves: CLAVES[c.slug],
    acceso: pago ? "gratis-y-premium" : "gratis",
    pasos: contarPasos(c),
  };
};

const RECURSOS_DE_PASO = new Set(["ruta-claude", "ruta-evidencia", "ruta-product"]);

export function catalogoLucki(ahora: Date = new Date()): Entrada[] {
  const caminos = todosLosCaminos();
  const entradas: Entrada[] = caminos.map(deCamino);
  const porSlug = new Map(caminos.map((c) => [c.slug, c]));

  // Un laboratorio de Premium al final de cada camino.
  for (const slug of CAMINOS_CON_LAB) {
    const c = porSlug.get(slug);
    if (!c || !labCaminoVisible(slug)) continue;
    const base = deCamino(c);
    entradas.push({
      id: `lab:${slug}`,
      titulo: `Laboratorio práctico del camino ${c.titulo}`,
      url: urlDelLab(slug),
      resumen: `Laboratorio de Premium al final del camino ${c.titulo}. Practicas en cinco pasos con material inventado. ${c.trayecto}.`,
      acceso: "premium",
      antes: { titulo: base.titulo, url: base.url, pasos: base.pasos },
    });
  }

  // Los laboratorios que funcionan en la web.
  const web = porSlug.get("web");
  for (const l of LABORATORIOS.filter((x) => labVisible(x.slug))) {
    entradas.push({
      id: `herramienta:${l.slug}`,
      titulo: `Laboratorio ${l.nombre}`,
      url: `/laboratorios/${l.slug}`,
      resumen: `${l.promesa} Del camino ${l.caminoTitulo}.`,
      acceso: l.soloPremium ? "premium" : l.avanzada ? "gratis-parte" : "gratis",
      ...(l.soloPremium && web ? { antes: { titulo: `Camino ${web.titulo}`, url: deCamino(web).url, pasos: contarPasos(web) } } : {}),
    });
  }

  entradas.push(
    {
      id: "producto:comparador",
      titulo: "Comparador de cotizaciones de proveedores",
      url: "/comparador-proveedores",
      resumen: "Subes de 2 a 4 cotizaciones de tus proveedores y recibes una tabla con el total de cada una, las condiciones lado a lado y lo que conviene revisar.",
      claves: "comparar cotización proveedor compras comprar precios flete IVA",
      acceso: "gratis-parte",
      precio: `${pesos(PRECIOS_SERVICIO.comparativo.uno!)} por comparativo o ${puntos(PUNTOS_COMPARATIVO)}`,
    },
    {
      id: "producto:propuesta-express",
      titulo: "Propuesta Express",
      url: "/propuesta-express",
      resumen: "Pegas las notas de una llamada o subes un audio y recibes una propuesta comercial con alcance, lo que no incluye, cronograma y el mensaje para enviarla.",
      claves: "propuesta comercial cotizar cliente freelance consultor",
      acceso: "gratis-parte",
      precio: `${pesos(PRECIOS_SERVICIO.propuesta.uno!)} por propuesta o ${puntos(PUNTOS_PROPUESTA)}. El plan del mes, hasta ${POR_MES_PLAN} propuestas, vale ${pesos(PRECIOS_SERVICIO.propuesta.mes!)}`,
    },
    {
      id: "producto:arriendo",
      titulo: "Arriendo al Día",
      url: "/arriendo-al-dia",
      resumen: "Subes el contrato de arriendo de vivienda que ya firmaste y recibes la fecha límite para avisar, el reajuste del canon, las cláusulas por revisar y la carta.",
      claves: "arriendo arrendar contrato canon inquilino arrendamiento",
      acceso: "gratis-parte",
      precio: `Los primeros ${GRATIS_ARRIENDO} contratos de cada cuenta son gratis. Después, ${pesos(PRECIOS_SERVICIO.arriendo.uno!)} por contrato o ${puntos(PUNTOS_ARRIENDO)}`,
    },
    ...LISTADO_TEMPORADA.map((p): Entrada => ({
      id: `producto:${p.url.slice(1)}`,
      titulo: p.titulo,
      url: p.url,
      resumen: p.resumen,
      claves: p.claves,
      acceso: p.acceso,
      precio: p.precio,
    })),
    {
      id: "producto:comparopoliza",
      titulo: "Comparopóliza",
      url: "/comparopoliza",
      resumen: "Para corredores de seguros. Comparas las cotizaciones de las aseguradoras y sale el comparativo para tu cliente.",
      claves: "seguros póliza corredor asesor aseguradora",
      acceso: "gratis-parte",
    },
    {
      id: "producto:ideas",
      titulo: "¿Tienes un proyecto en mente?",
      url: "/proyectos/nuevo",
      resumen: "Cuentas tu idea sin costo y, si se aprueba, se construye un prototipo desde 500.000 COP, la mitad al empezar y la otra mitad al entregar.",
      claves: "idea prototipo app construir desarrollo proyecto propio",
      acceso: "gratis",
    },
    {
      id: "producto:descubre",
      titulo: "LuciRMe Descubre",
      url: "/descubre",
      resumen: "Pruebas un proyecto, cuentas cómo te fue y ganas puntos que se redimen por guías y Premium.",
      claves: "puntos ganar probar invitar redimir canjear",
      acceso: "gratis",
    }
  );

  // Guías y herramientas sueltas o dentro de un camino.
  const guias = RECURSOS.filter((r) => !r.secundaria && !RECURSOS_DE_PASO.has(r.slug) && (r.formato === "Guía" || r.formato === "Herramienta" || r.formato === "Clase"));
  for (const r of guias) {
    const pago = r.acceso === "de-pago" || r.acceso === "o-con-invitaciones";
    entradas.push({
      id: `guia:${r.slug}`,
      titulo: r.titulo,
      url: r.url,
      resumen: `${r.descripcion} Tema ${r.tema}.`,
      acceso: pago ? "de-pago" : "gratis",
      precio: pago && entregable(r.slug) ? textoPrecio(r.precio) : undefined,
    });
  }
  for (const g of GUIAS_SUELTAS) {
    if (entradas.some((e) => e.url === g.url)) continue;
    entradas.push({ id: `guia:${g.url.split("/").pop()}`, titulo: g.titulo, url: g.url, resumen: g.titulo, acceso: "gratis" });
  }

  const estreno = primeraSesionPremium(ahora);
  const clase = claseAbierta(ahora);
  entradas.push(
    {
      id: "pagina:premium",
      titulo: "Premium",
      url: "/premium",
      resumen: `Abre todo el contenido de pago de los caminos, los laboratorios de Premium, una sesión en vivo con Pablo cada semana y las grabaciones. Premium Plus suma Al Peso, Arriendo al Día y Metas por ${textoPlus("COP")}. ${HORARIO_PREMIUM}${estreno ? ` ${estreno}` : ""}`,
      claves: "premium premium plus suscripción precio cuánto cuesta vale pagar sesiones al peso arriendo metas",
      acceso: "premium",
      precio: `${formato(PRECIO_PREMIUM.USD, "USD")} al mes o ${formato(PRECIO_PREMIUM.COP, "COP")} al mes`,
    },
    {
      id: "pagina:clases",
      titulo: "Sesiones gratis en vivo",
      url: "/clases",
      resumen: clase ? `La próxima es ${clase.titulo}. ${clase.cuando}` : "Clases cortas con Pablo. Todavía no hay fecha para la próxima, deja tu correo y te avisamos.",
      claves: "clase clases en vivo taller cuándo fecha sesión",
      acceso: "gratis",
    },
    {
      id: "pagina:equipo",
      titulo: "LuciRMe Teams para equipos",
      url: "/empresas",
      resumen: `Para que todo un equipo use la IA, con un plan por área y las horas medidas. El plan Autónomo vale ${formato(PRECIO_PLAN.autonomo.COP, "COP")} o ${formato(PRECIO_PLAN.autonomo.USD, "USD")} al mes y el Asíncrono ${formato(PRECIO_PLAN.asincrono.COP, "COP")} o ${formato(PRECIO_PLAN.asincrono.USD, "USD")} al mes, hasta 10 personas. El acompañamiento en vivo se conversa.`,
      claves: "equipo empresa pyme empleados compañía capacitar acompañamiento",
      acceso: "de-pago",
    }
  );
  return entradas;
}
