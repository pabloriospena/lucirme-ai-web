// Señales de que una inscripción la mandó un robot. No bloquea a nadie: la marca y la deja aparte (lib/sospechosos.ts),
// sin firewall, sin CAPTCHA y sin tocar robots.txt, para no frenar a las IAs que ayudan a una persona. Sin dependencias.
import { esCorreoRevuelto } from "./spam-filter.ts";

/** Nombre del campo trampa. No lo llena el navegador ni se ve: solo un robot que rellena todo. */
export const CAMPO_TRAMPA = "confirma";
/** Menos que esto desde que abrió la página no alcanza para que una persona llene y envíe el formulario. */
export const MS_MINIMO = 3000;

export type Motivo = "trampa" | "rapido" | "nombre" | "propuesta" | "correo";

export const MOTIVOS: Record<Motivo, string> = {
  trampa: "llenó un campo oculto",
  rapido: "envió demasiado rápido",
  nombre: "nombre de letras al azar",
  propuesta: "texto de letras al azar",
  correo: "correo con puntos al azar",
};

/** Una sola palabra larga con mayúsculas regadas al azar, como "qXvTRmaPLwKdZe". Los nombres reales no se ven así. */
export const esTextoAlAzar = (texto: string): boolean => {
  const t = texto.trim();
  if (!/^[A-Za-z]{12,}$/.test(t)) return false;
  const saltos = (t.match(/(?<=[a-z])[A-Z]/g) ?? []).length;
  const rachas = (t.match(/[A-Z]{2,}/g) ?? []).length;
  const vocales = (t.match(/[aeiou]/gi) ?? []).length / t.length;
  return (saltos >= 2 && vocales < 0.25) || (saltos >= 3 && rachas >= 2) || (saltos >= 4 && vocales < 0.35);
};

export interface Envio {
  email: string;
  nombre?: unknown;
  propuesta?: unknown;
  /** Lo que llegó en el campo trampa. */
  trampa?: unknown;
  /** Milisegundos entre abrir la página y enviar, según el navegador. Si no llega, no cuenta. */
  ms?: unknown;
}

export const motivosDeRobot = ({ email, nombre, propuesta, trampa, ms }: Envio): Motivo[] => {
  const motivos: Motivo[] = [];
  if (typeof trampa === "string" && trampa.trim()) motivos.push("trampa");
  if (typeof ms === "number" && ms >= 0 && ms < MS_MINIMO) motivos.push("rapido");
  if (typeof nombre === "string" && esTextoAlAzar(nombre)) motivos.push("nombre");
  if (typeof propuesta === "string" && esTextoAlAzar(propuesta)) motivos.push("propuesta");
  if (esCorreoRevuelto(email.trim().toLowerCase())) motivos.push("correo");
  return motivos;
};
