// Propuesta Express pagada con puntos. Precio propuesto por Claude el 23 dic 2026, sin aprobar por Pablo: no está en Reglas.
// Con 1.000 puntos el canje pide al menos 3 personas invitadas.
import { canjeDePedido } from "./pedido-canje.ts";

export const PRECIO_PROPUESTA = "$ 32.000 COP";
export const PUNTOS_PROPUESTA = 1000;
export const CANJE_PROPUESTA = canjeDePedido("propuesta-express-", PUNTOS_PROPUESTA);
