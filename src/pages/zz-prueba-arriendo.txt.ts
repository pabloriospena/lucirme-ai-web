// TEMPORAL: prueba la lectura con la IA real al construir la vista previa, con contratos inventados. Se quita enseguida.
import { jsPDF } from "jspdf";
import { calcular, puntosARevisar } from "../lib/arriendo/contrato.ts";
import { leerContrato } from "../lib/arriendo/lector.ts";

export const prerender = true;

const pdf = (lineas: string[]) => {
  const d = new jsPDF();
  d.setFontSize(10);
  d.text(d.splitTextToSize(lineas.join("\n"), 180), 10, 15);
  return new Uint8Array(d.output("arraybuffer"));
};

const casos: Record<string, string[]> = {
  vivienda: [
    "CONTRATO DE ARRENDAMIENTO DE VIVIENDA URBANA",
    "En Medellín, el 10 de marzo de 2024, entre MARTA EJEMPLO GÓMEZ, identificada con cédula de ciudadanía No. 43.000.111, arrendadora, y CARLOS PRUEBA RUIZ, con C.C. 71.000.222, arrendatario.",
    "PRIMERA. Inmueble: apartamento 402 de la Calle Inventada 10 # 20-30, Medellín.",
    "SEGUNDA. Canon: un millón ochocientos mil pesos ($1.800.000) mensuales, pagaderos dentro de los cinco primeros días de cada mes. La administración va incluida.",
    "TERCERA. Término: doce (12) meses contados a partir del 15 de marzo de 2024.",
    "CUARTA. Reajuste: cada doce meses el canon se incrementará en el IPC del año anterior más dos puntos.",
    "QUINTA. Garantía: el arrendatario entrega un depósito de $1.800.000 para responder por daños.",
    "SEXTA. Quien no desee prorrogar deberá avisar por escrito con dos meses de anticipación.",
    "SÉPTIMA. Multa: el incumplimiento causa una pena de dos cánones.",
    "OCTAVA. No se permite subarrendar ni tener mascotas sin permiso escrito. Las reparaciones locativas son del arrendatario.",
    "Notificaciones: arrendadora marta@ejemplo.co, celular 300 000 0000.",
  ],
  comercial: ["CONTRATO DE ARRENDAMIENTO DE LOCAL COMERCIAL", "Entre Ana Ejemplo y Tienda Ejemplo SAS. Local 3 del centro comercial Ejemplo. Canon $3.000.000. Término un año desde el 1 de enero de 2026. Destinación: comercio de ropa."],
  otro: ["Cotización de cajas de cartón. 1.000 unidades a $2.100. Entrega en 15 días."],
};

export async function GET() {
  const salida: string[] = [];
  for (const [nombre, lineas] of Object.entries(casos)) {
    try {
      const c = await leerContrato([{ nombre: `${nombre}.pdf`, bytes: pdf(lineas) }]);
      salida.push(`PRUEBA ${nombre} ${JSON.stringify(c)}`);
      salida.push(`PRUEBA ${nombre} fechas ${JSON.stringify(calcular(c, "2026-12-24"))}`);
      salida.push(`PRUEBA ${nombre} puntos ${JSON.stringify(puntosARevisar(c).map((p) => p.titulo))}`);
    } catch (e) {
      salida.push(`PRUEBA ${nombre} error ${(e as Error).message}`);
    }
  }
  salida.forEach((l) => console.log(l));
  return new Response("ok");
}
