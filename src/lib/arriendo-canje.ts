// Contrato de Arriendo al Día pagado con puntos. 625 puntos PROPUESTOS (100 puntos = 3.200 COP), sin aprobar.
import { canjeDePedido } from "./pedido-canje.ts";

export const PUNTOS_ARRIENDO = 625;
export const CANJE_ARRIENDO = canjeDePedido("arriendo-contrato-", PUNTOS_ARRIENDO);
