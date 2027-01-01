// La entrada de una persona nueva (1 ene 2027, vista previa). Por qué puerta llegó y qué resultado le toca.
// Sin datos pesados, para usarla en el middleware, en la página, en el navegador y en las pruebas.
import { ANCLAS_ANTERIORES } from "./marco.ts";

export const PUERTAS = ["ruta", "invitacion", "impulsor", "inicio"] as const;
export type Puerta = (typeof PUERTAS)[number];

export const RESULTADOS = ["hoja", "evidencia", "idea", "decidir"] as const;
export type Resultado = (typeof RESULTADOS)[number];

/** Por puerta, el resultado que se ofrece cuando el enlace no dice otro. */
export const RESULTADO_DE_PUERTA: Record<Puerta, Resultado> = { ruta: "hoja", invitacion: "decidir", impulsor: "idea", inicio: "hoja" };

export const RUTA_ENTRADA = "/entrada";
export const COOKIE_PUERTA = "lucirme_puerta";

export const esPuerta = (v: unknown): v is Puerta => PUERTAS.includes(v as Puerta);
export const esResultado = (v: unknown): v is Resultado => RESULTADOS.includes(v as Resultado);
const CODIGO = /^[A-Za-z0-9]{6,12}$/;
const deCampana = (c: string | null) => (c?.startsWith("ruta_") ? c.slice(5) : "");

export const leerEntrada = (q: URLSearchParams): { puerta: Puerta; resultado: Resultado; codigo: string } => {
  const campana = q.get("utm_campaign");
  const codigo = CODIGO.test(q.get("ref") ?? "") ? q.get("ref")!.toLowerCase() : "";
  const pedida = q.get("puerta");
  const puerta: Puerta = esPuerta(pedida) ? pedida
    : campana?.startsWith("ruta_") ? "ruta"
    : codigo && campana === "vitrina" ? "impulsor"
    : codigo ? "invitacion"
    : "inicio";
  const r = q.get("r") ?? deCampana(campana);
  return { puerta, resultado: esResultado(r) ? r : RESULTADO_DE_PUERTA[puerta], codigo };
};

/** Quien llega al inicio con un enlace de invitación, de un negocio o de una publicación entra por su puerta. */
export const llegaPorPuerta = (q: URLSearchParams): boolean => !q.has("vista") && !q.has("puerta") && leerEntrada(q).puerta !== "inicio";

/** Anclas del inicio que abren la puerta por metas. Sin una de estas, quien no tiene cuenta ve el Home B. */
export const esAnclaDePuerta = (hash: string): boolean => {
  const a = hash.replace(/^#/, "");
  return /^(puerta|plan|todo|puntos)$/.test(a) || /^(ficha|meta)-/.test(a) || Object.hasOwn(ANCLAS_ANTERIORES, a);
};

/** Después de crear la cuenta se vuelve a la bienvenida de la misma puerta. */
export const vueltaBienvenida = (puerta: Puerta, resultado: Resultado) => `${RUTA_ENTRADA}?bienvenida=1&puerta=${puerta}&r=${resultado}`;
export const urlGuardarMapa = (puerta: Puerta, resultado: Resultado) => `/v2/entrar?crear=1&redirect_url=${encodeURIComponent(vueltaBienvenida(puerta, resultado))}`;
