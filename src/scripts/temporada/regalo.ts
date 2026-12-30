// Pinta el regalo como lo ve quien lo recibe. Lo usan la vista antes de pagar y la página del enlace.
// Todo lo que escribió la persona entra como texto, nunca como HTML.
import { leerCancion } from "../../lib/temporada/cancion.ts";

export interface Regalo {
  para: string; de: string; mensaje: string; cancion: string; desde: string; fotos: string[];
  /** Mensajes del resto de la familia. */
  aportes?: { nombre: string; mensaje: string; foto?: string }[];
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, clase = "", texto = "") => {
  const n = document.createElement(tag);
  if (clase) n.className = clase;
  if (texto) n.textContent = texto;
  return n;
};

const juntos = (desde: string) => {
  if (!desde) return "";
  const dias = Math.floor((Date.now() - new Date(`${desde}T00:00:00-05:00`).getTime()) / 86_400_000);
  return dias > 0 ? `${dias.toLocaleString("es-CO")} días juntos` : "";
};

export const pintarRegalo = (donde: HTMLElement, r: Regalo) => {
  const hoja = el("div", "hoja");
  const sobre = el("div", "sobre");
  const abrir = el("button", "btn main", "Abrir mi regalo");
  abrir.type = "button";
  sobre.append(el("h1", "", `${r.para}, tienes un regalo`), el("p", "", `De ${r.de}`), abrir);
  hoja.append(sobre);
  donde.replaceChildren(hoja);

  abrir.addEventListener("click", () => {
    const dias = juntos(r.desde);
    hoja.replaceChildren(el("h2", "", `Para ${r.para}`), ...(dias ? [el("p", "juntos", dias)] : []));
    const cancion = leerCancion(r.cancion);
    if (cancion) {
      const marco = el("iframe");
      marco.src = cancion.reproductor;
      marco.height = String(cancion.alto);
      marco.title = `Canción en ${cancion.servicio}`;
      // El servicio de música solo recibe el dominio, nunca la dirección del regalo.
      marco.referrerPolicy = "strict-origin";
      marco.allow = "autoplay; encrypted-media; fullscreen";
      hoja.append(marco);
    }
    if (r.fotos.length) {
      const fotos = el("div", "fotos");
      r.fotos.forEach((src, i) => {
        const img = el("img");
        img.src = src;
        img.alt = `Foto ${i + 1}`;
        img.loading = i ? "lazy" : "eager";
        fotos.append(img);
      });
      hoja.append(fotos);
    }
    hoja.append(el("div", "carta", r.mensaje), el("p", "firma", `Con amor, ${r.de}`));
    for (const a of r.aportes ?? []) {
      const carta = el("div", "carta aporte");
      if (a.foto) {
        const img = el("img");
        img.src = a.foto;
        img.alt = `Foto de ${a.nombre}`;
        img.loading = "lazy";
        carta.append(img);
      }
      carta.append(el("p", "", a.mensaje), el("b", "", a.nombre));
      hoja.append(carta);
    }
    hoja.append(el("p", "pie", "Hecho con LuciRMe AI"));
    window.scrollTo(0, 0);
  });
};
