// Cómo aparecen los productos de temporada en las listas de la web (Recursos y Lucki), igual que las demás
// herramientas que funcionan solas.
import { precio, PRODUCTOS, type ClaveProducto } from "./catalogo.ts";

interface Listado { url: string; titulo: string; detalle: string; resumen: string; claves: string; tema: string; venta: string; acceso: "gratis-parte" | "de-pago" }

const de = (p: ClaveProducto, titulo: string, detalle: string, resumen: string, claves: string, tema: string): Listado & { precio: string } => ({
  url: PRODUCTOS[p].base, titulo, detalle, resumen, claves, tema,
  // Los regalos y la nómina dejan armar y ver sin pagar; el sorteo y el kit se pagan para ver algo.
  acceso: p.startsWith("amigo") || p === "kit-campana" ? "de-pago" : "gratis-parte",
  venta: p === "nomina-2027" ? "El cálculo es gratis. El informe es de pago" : `Se vende desde el ${PRODUCTOS[p].desdeTexto}`,
  precio: p === "nomina-2027" ? `Calcular es gratis. El informe mes a mes vale ${precio(p)}` : `${precio(p)}, se vende desde el ${PRODUCTOS[p].desdeTexto} de 2027`,
});

export const LISTADO_TEMPORADA = [
  de("nomina-2027", "Nómina 2027", "Calcula cuánto te sube la nómina en 2027.", "Escribes cuántas personas tienes y cuánto ganan, y ves cuánto sube tu nómina en 2027 con el nuevo salario mínimo, el auxilio y el recargo dominical.", "nómina salario mínimo 2027 sueldo empleados costo empresa auxilio de transporte recargo dominical", "clientes"),
  de("san-valentin", "Regalo de San Valentín", "Un regalo con sus fotos, su canción y tu mensaje, en un enlace.", "Armas un regalo para tu pareja con fotos, canción y mensaje, y lo mandas como enlace privado.", "regalo pareja novia novio san valentín 14 febrero aniversario", "cuidarte"),
  de("dia-de-la-madre", "Tarjeta para mamá", "Cada hijo suma su mensaje y su foto.", "Armas entre hermanos una tarjeta para mamá con fotos, canción y mensajes, y paga una sola persona.", "día de la madre mamá regalo tarjeta hermanos familia", "cuidarte"),
  de("dia-del-padre", "Tarjeta para papá", "Cada hijo suma su mensaje y su foto.", "Armas entre hermanos una tarjeta para papá con fotos, canción y mensajes, y paga una sola persona.", "día del padre papá regalo tarjeta hermanos familia", "cuidarte"),
  de("amigo-secreto", "Amigo secreto de Amor y Amistad", "Sortea y manda a cada quien su enlace.", "Escribes los nombres, se sortea y cada persona abre su enlace para ver a quién le regala y qué quiere.", "amigo secreto sorteo amor y amistad oficina septiembre", "cuidarte"),
  de("amigo-secreto-navidad", "Amigo secreto de Navidad", "Sortea y manda a cada quien su enlace.", "Escribes los nombres, se sortea y cada persona abre su enlace para ver a quién le regala y qué quiere.", "amigo secreto sorteo navidad diciembre familia", "cuidarte"),
  de("kit-campana", "Kit de campaña", "Lemas, discurso y publicaciones para las elecciones de 2027.", "Cuentas tus propuestas y recibes lemas, discurso, publicaciones y guiones para tu campaña a las elecciones regionales.", "campaña electoral candidato concejo alcaldía elecciones 2027 discurso lema", "clientes"),
];
