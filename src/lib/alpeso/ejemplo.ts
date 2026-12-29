// Datos inventados para ver el tablero sin poner nada propio. Las fechas se arman alrededor de hoy.
import { candidatoDe, estadoVacio, moverDias, moverMes, operar, type Estado, type Medio, type Nuevo } from "./movimientos.ts";

type Fila = [dia: number, monto: number, detalle: string, medio?: Medio, categoria?: string, entra?: boolean];

const DEL_MES: Fila[] = [
  [1, 4_800_000, "Empresa Ejemplo SAS", "Cuenta", "Sueldo y pagos", true],
  [2, 1_350_000, "Arriendo apartamento", "Cuenta", "Vivienda"],
  [3, 214_300, "Supermercado La Esquina", "Tarjeta débito", "Mercado"],
  [5, 44_900, "Netflix", "Tarjeta de crédito"],
  [6, 98_500, "Restaurante El Patio", "Tarjeta de crédito"],
  [8, 160_000, "Estación de servicio EDS Norte", "Tarjeta débito"],
  [10, 182_700, "EPM servicios", "Cuenta", "Servicios"],
  [11, 76_400, "Droguería Central", "Tarjeta débito"],
  [13, 265_900, "Supermercado La Esquina", "Tarjeta débito", "Mercado"],
  [15, 89_900, "Claro internet", "Cuenta"],
  [17, 420_000, "Cuota libre inversión", "Cuenta", "Pago de deuda"],
  [19, 37_000, "Panadería Doña Rosa", "Efectivo"],
  [21, 320_000, "Almacén de ropa", "Tarjeta de crédito", "Compras"],
  [23, 188_200, "Supermercado La Esquina", "Tarjeta débito", "Mercado"],
  [25, 120_000, "Restaurante El Patio", "Tarjeta de crédito"],
];

export const ejemplo = (hoy: string): Estado => {
  const nuevos: Nuevo[] = [];
  for (let atras = 5; atras >= 0; atras--) {
    const mes = moverMes(hoy.slice(0, 7), -atras);
    for (const [dia, monto, detalle, medio = "Cuenta", categoria, entra] of DEL_MES) {
      const fecha = `${mes}-${String(dia).padStart(2, "0")}`;
      if (fecha > hoy) continue;
      // Lo que no es fijo cambia un poco de un mes a otro.
      const varia = /Supermercado|Restaurante|EDS|ropa|EPM/.test(detalle) ? 1 + ((dia + atras * 3) % 7 - 3) / 20 : 1;
      // Dos subidas este mes, para que se vea el cambio de precio.
      const antes = atras ? ({ Netflix: 38_900, "Claro internet": 84_900 } as Record<string, number>)[detalle] : undefined;
      nuevos.push({ fecha, hora: "12:00", monto: antes ?? Math.round((monto * varia) / 100) * 100, detalle, medio, categoria, sentido: entra ? "entra" : "sale", origen: "banco" });
    }
  }
  // Unos de esta semana, para que la semana no salga vacía a comienzos de mes.
  nuevos.push({ fecha: moverDias(hoy, -1), hora: "19:30", monto: 62_000, detalle: "Pizzería del barrio", medio: "Tarjeta débito", sentido: "sale", origen: "banco" });
  let { estado } = operar(estadoVacio(), { accion: "agregar", nuevos }, hoy);
  const mes = hoy.slice(0, 7);
  // Una de cada tipo, para que se vea el análisis: fijas, una que cambia, una por cuotas y una que llega cada año.
  const obligaciones: [string, number, number, string, { cambia?: boolean; cuotas?: number; cada?: number; toca?: string }?][] = [
    ["Arriendo apartamento", 1_350_000, 2, "Vivienda"],
    ["EPM servicios", 182_700, 10, "Servicios", { cambia: true }],
    ["Claro internet", 89_900, 15, "Servicios"],
    ["Cuota libre inversión", 420_000, 17, "Pago de deuda", { cuotas: 8 }],
    ["Administración", 310_000, 28, "Vivienda"],
    ["SOAT", 640_000, 12, "Transporte", { cada: 12, toca: moverMes(mes, 3) }],
  ];
  for (const [nombre, monto, dia, categoria, extra] of obligaciones) {
    estado = operar(estado, { accion: "obligacion", nombre, monto, dia, categoria, mes: moverMes(mes, -5), ...extra }, hoy).estado;
  }
  // Lo que ya entró del banco queda marcado como pagado.
  for (const o of estado.obligaciones) {
    for (let atras = 5; atras >= 0; atras--) {
      const m = moverMes(mes, -atras);
      const pago = candidatoDe(estado, estado.obligaciones.find((x) => x.id === o.id)!, m);
      if (pago) estado = operar(estado, { accion: "pagada", id: o.id, mes: m, mov: pago.id }, hoy).estado;
    }
  }
  return { ...estado, topes: { Mercado: 700_000, Restaurantes: 250_000, Compras: 300_000 } };
};
