// El resumen del contrato en PDF, para guardarlo en Drive o enviarlo. Lleva lo mismo que se ve al abrir el contrato.
import { jsPDF } from "jspdf";
import {
  cartaReajuste, fechaLarga, hoyBogota, pesos, puntosARevisar, resumenFechas, salidas, type Contrato, type Fechas,
} from "./contrato.ts";

const MARGEN = 56;

export const resumenPdf = (c: Contrato, f: Fechas, hoy = hoyBogota()): Buffer => {
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const ancho = doc.internal.pageSize.getWidth() - MARGEN * 2;
  const alto = doc.internal.pageSize.getHeight() - MARGEN;
  let y = MARGEN;
  const escribir = (t: string, { tamano = 11, negrita = false, antes = 6 } = {}) => {
    doc.setFont("helvetica", negrita ? "bold" : "normal").setFontSize(tamano);
    y += antes;
    for (const linea of doc.splitTextToSize(t, ancho) as string[]) {
      if (y + tamano > alto) { doc.addPage(); y = MARGEN; }
      doc.text(linea, MARGEN, y + tamano);
      y += tamano * 1.4;
    }
  };
  const titulo = (t: string) => escribir(t, { tamano: 13, negrita: true, antes: 16 });
  const canon = c.canonHoy ?? c.canon;

  escribir("Resumen de tu contrato de arriendo", { tamano: 18, negrita: true, antes: 0 });
  escribir(`Calculado el ${fechaLarga(hoy)}.`, { tamano: 10 });
  titulo("Datos");
  if (c.arrendadores.length) escribir(`Arrienda: ${c.arrendadores.join(" y ")}`);
  if (c.arrendatarios.length) escribir(`Recibe en arriendo: ${c.arrendatarios.join(" y ")}`);
  if (canon !== null) escribir(`${c.canonHoy ? "Canon de hoy" : "Canon del contrato"}: ${pesos(canon)}`);
  escribir(`Empezó el ${fechaLarga(c.inicio!)} y dura ${c.meses} meses.`);
  titulo("Fechas");
  escribir(resumenFechas(c, f));
  const puntos = [...puntosARevisar(c), ...c.clausulas];
  if (puntos.length) titulo("Para revisar en tu contrato");
  for (const p of puntos) {
    escribir(p.titulo, { negrita: true, antes: 10 });
    escribir(p.texto, { antes: 2 });
    if (p.cita) escribir(`"${p.cita.texto}"${p.cita.pagina ? ` (página ${p.cita.pagina})` : ""}`, { tamano: 10, antes: 2 });
  }
  titulo("Si el contrato no va a seguir");
  for (const s of salidas(c, f)) {
    escribir(s.titulo, { negrita: true, antes: 10 });
    escribir(s.texto, { antes: 2 });
  }
  titulo("Carta de reajuste");
  for (const p of cartaReajuste(c, f, hoy)) escribir(p, { antes: 10 });
  escribir("Calculado con lo que se leyó de tu contrato y con la Ley 820 de 2003 para vivienda urbana. Compara los datos con el contrato. No reemplaza la asesoría de un abogado.", { tamano: 9, antes: 20 });
  return Buffer.from(doc.output("arraybuffer"));
};
