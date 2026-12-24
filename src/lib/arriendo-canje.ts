// Contrato de Arriendo al Día pagado con puntos: 625 (100 puntos = 3.200 COP). Publicado el 24 dic 2026 con el precio.
import { canjeDePedido } from "./pedido-canje.ts";

export const PUNTOS_ARRIENDO = 625;
export const CANJE_ARRIENDO = canjeDePedido("arriendo-contrato-", PUNTOS_ARRIENDO);
