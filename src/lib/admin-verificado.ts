// Administrador con el correo comprobado en Clerk. Se usa para la compra de prueba de lo que todavía no está en venta.
import { hayBaseDeDatos, sql } from "./db.ts";
import { esAdmin } from "./portal.ts";
import type { personaDe } from "./cuenta-peticion.ts";

type PersonaConCorreo = NonNullable<Awaited<ReturnType<typeof personaDe>>>;

export const esAdminVerificado = async (persona: PersonaConCorreo | undefined) => {
  if (!persona || !hayBaseDeDatos() || !persona.verificados.includes(persona.email)) return false;
  try {
    return await esAdmin(sql(), persona);
  } catch (e) {
    console.warn("No se pudo comprobar el administrador", e);
    return false;
  }
};
