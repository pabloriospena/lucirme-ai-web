// Enlace corto de un negocio de Los primeros 10 (lucirme.com/n/codigo), para escribirlo en un post. Lleva al inicio con
// el código y la campaña, así la visita se le suma y la cuenta que se cree cuenta como su invitación.
export const prerender = false;

import type { APIRoute } from "astro";
import { enlaceVitrina } from "../../lib/impulsores.ts";
import { codigoValido } from "../../lib/invitaciones.ts";

export const GET: APIRoute = ({ params, redirect }) =>
  redirect(codigoValido(params.codigo) ? enlaceVitrina("", params.codigo.toLowerCase()) : "/", 302);
