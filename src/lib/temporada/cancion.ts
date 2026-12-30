// La canción es un enlace a un servicio de música. No se sube ni se aloja audio. El reproductor se arma solo con un
// identificador comprobado, nunca con la dirección que escribió la persona.

export interface Cancion { servicio: "Spotify" | "YouTube" | "Apple Music" | "Deezer"; reproductor: string; alto: number }

export const leerCancion = (texto: unknown): Cancion | null => {
  let u: URL;
  try { u = new URL(String(texto ?? "").trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const partes = u.pathname.split("/").filter(Boolean);

  if (host === "open.spotify.com") {
    const i = partes.findIndex((x) => x === "track" || x === "album" || x === "playlist");
    const id = i >= 0 ? partes[i + 1] : "";
    return /^[A-Za-z0-9]{10,40}$/.test(id ?? "")
      ? { servicio: "Spotify", reproductor: `https://open.spotify.com/embed/${partes[i]}/${id}`, alto: 152 }
      : null;
  }
  if (host === "youtube.com" || host === "music.youtube.com" || host === "m.youtube.com" || host === "youtu.be") {
    const id = host === "youtu.be" ? partes[0] : partes[0] === "shorts" ? partes[1] : u.searchParams.get("v");
    return /^[A-Za-z0-9_-]{11}$/.test(id ?? "")
      ? { servicio: "YouTube", reproductor: `https://www.youtube-nocookie.com/embed/${id}`, alto: 215 }
      : null;
  }
  if (host === "music.apple.com") {
    if (!/^\/[a-z]{2}\/(album|song|playlist)\/[^/]+(\/[A-Za-z0-9.]+)?$/.test(u.pathname)) return null;
    const i = u.searchParams.get("i");
    return { servicio: "Apple Music", reproductor: `https://embed.music.apple.com${u.pathname}${i && /^\d+$/.test(i) ? `?i=${i}` : ""}`, alto: 175 };
  }
  if (host === "deezer.com") {
    const i = partes.findIndex((x) => x === "track" || x === "album" || x === "playlist");
    const id = i >= 0 ? partes[i + 1] : "";
    return /^\d{1,20}$/.test(id ?? "")
      ? { servicio: "Deezer", reproductor: `https://widget.deezer.com/widget/auto/${partes[i]}/${id}`, alto: 152 }
      : null;
  }
  return null;
};
