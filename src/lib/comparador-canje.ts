// Comparativo de cotizaciones pagado con puntos (Reglas LuciRMe sección 3; Pablo, 23 dic 2026: 1.250 puntos).
// Con 1.250 puntos el canje pide al menos 4 personas invitadas. La lógica es la de todo pedido pagado con puntos.
import { canjeDePedido } from "./pedido-canje.ts";

export const PUNTOS_COMPARATIVO = 1250;
export const CANJE_COMPARATIVO = canjeDePedido("comparativo-proveedores-", PUNTOS_COMPARATIVO);
export const { leer: leerCanjeComparativo, canjear: canjearComparativo, devolver: devolverComparativo } = CANJE_COMPARATIVO;
