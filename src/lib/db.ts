// Conexión a Neon (Postgres). La cadena vive solo en la variable DATABASE_URL de Vercel.
// Producción usa la rama main de Neon y las vistas previas usan la rama preview.
import { neon } from "@neondatabase/serverless";

export const hayBaseDeDatos = () => Boolean(process.env.DATABASE_URL);

export const sql = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL");
  return neon(url);
};
