// Aviso de compra de cualquier proveedor. Ver src/lib/pagos/.
import type { APIRoute } from "astro";
import { recibirAviso } from "../../../lib/pagos/recibir.ts";

export const POST: APIRoute = ({ params, request }) => recibirAviso(params.proveedor ?? "", request);
