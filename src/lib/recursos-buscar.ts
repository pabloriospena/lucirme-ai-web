// El buscador de /recursos. Corre en el navegador: sin JavaScript la página sigue mostrando todo por grupos.
// Sin tildes ni mayúsculas, por comienzo de palabra, y todas las palabras tienen que estar.

export interface Buscable {
  tipo: "g" | "h";
  titulo: string;
  detalle: string;
  /** Otras palabras con las que alguien lo buscaría y los títulos de sus pasos. */
  claves: string;
  temas: string[];
}

export interface Filtro {
  q?: string;
  tipo?: "" | "g" | "h";
  tema?: string;
}

const VACIAS = new Set("a al como con de del el en hacer la las los mi mis o para por que quiero un una y tu tus".split(" "));

export const limpiar = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const separar = (s: string) => limpiar(s).split(/[^a-z0-9]+/).filter(Boolean);

/** Las palabras que cuentan de lo escrito. El plural se busca como singular. */
export const palabrasDe = (q: string): string[] => {
  const todas = separar(q);
  const utiles = todas.filter((p) => !VACIAS.has(p));
  return (utiles.length ? utiles : todas).map((p) => (p.length > 4 ? p.replace(/(?<=[aeiou])s$|(?<=[^aeiou])es$/, "") : p));
};

const tiene = (palabras: string[], busca: string) => palabras.some((p) => p.startsWith(busca));

/** Posiciones de lo que cumple el filtro, de lo más parecido a lo menos. En empate van primero las herramientas. */
export function buscar(items: Buscable[], { q = "", tipo = "", tema = "" }: Filtro): number[] {
  const busca = palabrasDe(q);
  const salida: [number, number][] = [];
  items.forEach((it, i) => {
    if (tipo && it.tipo !== tipo) return;
    if (tema && !it.temas.includes(tema)) return;
    const titulo = separar(it.titulo), claves = separar(it.claves), detalle = separar(it.detalle);
    let puntos = 0;
    for (const b of busca) {
      if (tiene(titulo, b)) puntos += 5;
      else if (tiene(claves, b)) puntos += 3;
      else if (tiene(detalle, b)) puntos += 1;
      else return;
    }
    salida.push([puntos, i]);
  });
  const esHerramienta = (i: number) => Number(items[i].tipo === "h");
  return salida.sort((a, b) => b[0] - a[0] || esHerramienta(b[1]) - esHerramienta(a[1]) || a[1] - b[1]).map(([, i]) => i);
}
