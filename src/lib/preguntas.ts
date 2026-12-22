// Lee y revisa las preguntas armadas en un formulario: las del panel y las de quien pide patrocinar.
import { MAX_OPCIONES, TIPOS_PREGUNTA, type Pregunta, type TipoPregunta } from "../data/pruebas.ts";

type Campos = { get(nombre: string): unknown };
export const esHttps = (v: string) => /^https:\/\/[^\s]+\.[^\s]+$/.test(v);

/** Los campos son q0_texto, q0_tipo, q0_opciones (una por línea) y q0_imagen. Las filas sin nada se saltan. */
export const leerPreguntas = (f: Campos, maximo: number): { preguntas: Pregunta[]; error: string } => {
  const preguntas: Pregunta[] = [];
  const corto = (n: string, max: number) => String(f.get(n) ?? "").trim().slice(0, max);
  for (let i = 0; i < 8; i++) {
    const texto = corto(`q${i}_texto`, 200);
    const lineas = corto(`q${i}_opciones`, 800).split("\n").map((o) => o.trim().slice(0, 80)).filter(Boolean);
    const imagen = corto(`q${i}_imagen`, 500);
    if (!texto) {
      if (lineas.length || imagen) return { preguntas, error: `A la pregunta ${i + 1} le falta el texto.` };
      continue;
    }
    const tipo = corto(`q${i}_tipo`, 20) || "larga";
    if (!Object.hasOwn(TIPOS_PREGUNTA, tipo)) return { preguntas, error: "Datos no válidos." };
    const conOpciones = tipo === "unica" || tipo === "multiple";
    const opciones = [...new Set(lineas)];
    if (conOpciones && (opciones.length < 2 || opciones.length > MAX_OPCIONES)) {
      return { preguntas, error: `La pregunta ${i + 1} necesita de 2 a ${MAX_OPCIONES} opciones, una por línea.` };
    }
    if (imagen && !esHttps(imagen)) return { preguntas, error: `El enlace de la imagen de la pregunta ${i + 1} debe empezar por https.` };
    preguntas.push({ tipo: tipo as TipoPregunta, texto, ...(conOpciones && { opciones }), ...(imagen && { imagen }) });
  }
  return { preguntas, error: preguntas.length > maximo ? `Puedes hacer hasta ${maximo} preguntas.` : "" };
};

/** Acepta el usuario o el enlace y devuelve siempre un enlace https, o vacío si no se entiende. */
export const enlaceDeRed = (red: "instagram" | "tiktok" | "web", valor: string) => {
  const v = valor.trim().slice(0, 300);
  if (!v) return "";
  if (red === "web") {
    const digitos = v.replace(/[\s+()-]/g, "");
    if (/^\d{10,15}$/.test(digitos)) return `https://wa.me/${digitos.length === 10 ? `57${digitos}` : digitos}`;
    const url = /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`;
    return esHttps(url) ? url : "";
  }
  const host = red === "instagram" ? "instagram.com" : "tiktok.com";
  const m = new RegExp(`^(?:https?://)?(?:www\\.)?${host.replace(".", "\\.")}/@?([A-Za-z0-9._]{1,30})/?(?:\\?.*)?$|^@?([A-Za-z0-9._]{1,30})$`, "i").exec(v);
  const usuario = m?.[1] ?? m?.[2];
  if (!usuario) return "";
  return red === "instagram" ? `https://www.instagram.com/${usuario}/` : `https://www.tiktok.com/@${usuario}`;
};
