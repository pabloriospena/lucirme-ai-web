// Dirección que se le da a Hotmart. Es la misma entrada que /api/pagos/hotmart.
import type { APIRoute } from "astro";
import { recibirAviso } from "../../lib/pagos/recibir.ts";

export const POST: APIRoute = ({ request }) => recibirAviso("hotmart", request);
