// El comparativo como libro de Excel. Todo entra como texto, así una cotización no puede meter fórmulas.
import * as XLSX from "xlsx";
import type { Comparativo } from "./comparativo.ts";

export const libroDe = (c: Comparativo) => {
  const libro = XLSX.utils.book_new();
  const tabla = XLSX.utils.aoa_to_sheet([
    ["Qué se compara", ...c.proveedores],
    ...c.filas.map((f) => [f.concepto, ...f.valores.map((v, i) => (f.fuentes[i] ? `${v} (${f.fuentes[i]})` : v))]),
    [],
    [c.resumen],
  ]);
  tabla["!cols"] = [{ wch: 26 }, ...c.proveedores.map(() => ({ wch: 34 }))];
  XLSX.utils.book_append_sheet(libro, tabla, "Comparativo");
  if (c.alertas.length || c.avisos.length) {
    const revisar = XLSX.utils.aoa_to_sheet([
      ["Para revisar", "Detalle", "Dónde", "Lo que dice"],
      ...c.alertas.map((a) => [a.titulo, a.texto, a.fuente, a.cita ?? ""]),
      ...c.avisos.map((t) => [t]),
    ]);
    revisar["!cols"] = [{ wch: 36 }, { wch: 60 }, { wch: 30 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(libro, revisar, "Para revisar");
  }
  return libro;
};
