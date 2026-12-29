// Datos inventados para ver el tablero sin poner nada propio. Las fechas se arman alrededor de hoy.
import { estadoVacio, moverDias, moverMes, operar, type Estado, type Medio, type Nuevo } from "./movimientos.ts";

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
      const varia = /Supermercado|Restaurante|EDS|ropa/.test(detalle) ? 1 + ((dia + atras * 3) % 7 - 3) / 20 : 1;
      nuevos.push({ fecha, hora: "12:00", monto: Math.round((monto * varia) / 100) * 100, detalle, medio, categoria, sentido: entra ? "entra" : "sale", origen: "banco" });
    }
  }
  // Unos de esta semana, para que la semana no salga vacía a comienzos de mes.
  nuevos.push({ fecha: moverDias(hoy, -1), hora: "19:30", monto: 62_000, detalle: "Pizzería del barrio", medio: "Tarjeta débito", sentido: "sale", origen: "banco" });
  const { estado } = operar(estadoVacio(), { accion: "agregar", nuevos });
  return { ...estado, topes: { Mercado: 700_000, Restaurantes: 250_000, Compras: 300_000 } };
};
