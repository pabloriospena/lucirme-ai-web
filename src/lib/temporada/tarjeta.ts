// Lo que lleva un regalo o una tarjeta. Sin dependencias del servidor: lo usan el servidor y el navegador.
import { leerCancion } from "./cancion.ts";

export interface Tarjeta { para: string; de: string; mensaje: string; cancion: string; desde: string }

export const corto = (x: unknown, max: number) => String(x ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max);

/** Devuelve la tarjeta limpia o el mensaje de lo que falta. */
export const validarTarjeta = (d: any): Tarjeta | string => {
  const t = {
    para: corto(d?.para, 40), de: corto(d?.de, 40), mensaje: corto(d?.mensaje, 1200), cancion: corto(d?.cancion, 300),
    desde: /^(19|20)\d\d-\d\d-\d\d$/.test(String(d?.desde ?? "")) && !Number.isNaN(Date.parse(d.desde)) ? String(d.desde) : "",
  };
  if (!t.para) return "Escribe el nombre de quien lo recibe.";
  if (!t.de) return "Escribe tu nombre.";
  if (!t.mensaje) return "Escribe un mensaje.";
  if (t.cancion && !leerCancion(t.cancion)) return "Pega un enlace de Spotify, YouTube, Apple Music o Deezer, o deja la canción en blanco.";
  return t;
};

export const esCorreo = (x: string) => x.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x);
