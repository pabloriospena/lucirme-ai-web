// Brief de una empresa que un aliado comercial envía desde /aliados para pedir cotización del
// Acompañamiento completo en vivo. El correo y la autorización son del aliado, no del contacto de la empresa.

export interface BriefAliado {
  errores: string | null;
  nombre: string;
  correo: string;
  whatsapp: string;
  empresa: string;
  /** Lo que queda completo en la base. */
  detalle: Record<string, string>;
  /** Resumen en una línea para el campo de MailerLite, que admite hasta 1024 caracteres. */
  resumen: string;
}

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Orden de los campos, con el rótulo que se lee en MailerLite y el largo máximo.
const CAMPOS = [
  ["problema", "Problema", 800],
  ["dedica", "Se dedica a", 160],
  ["personas", "Personas", 20],
  ["contacto", "Contacto y cargo", 160],
  ["decide", "Decide", 160],
  ["herramientas", "Herramientas", 300],
  ["cuando", "Para cuándo", 120],
  ["siguiente", "Siguiente paso", 300],
] as const;

export const leerBriefAliado = (data: Record<string, unknown>): BriefAliado => {
  const nombre = texto(data.name, 120);
  const correo = texto(data.email, 160).toLowerCase();
  const whatsapp = texto(data.whatsapp, 40);
  const empresa = texto(data.empresa, 160);
  const campos = Object.fromEntries(CAMPOS.map(([clave, , max]) => [clave, texto(data[clave], max)]));

  const errores = !nombre ? "Escribe tu nombre."
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ? "Escribe un correo electrónico válido."
    : !empresa ? "Escribe el nombre de la empresa."
    : !campos.dedica ? "Escribe a qué se dedica la empresa."
    : !campos.personas ? "Escribe cuántas personas tiene la empresa."
    : !campos.contacto ? "Escribe el contacto en la empresa y su cargo."
    : !campos.problema ? "Escribe el problema principal de la empresa."
    : data.autorizo !== true ? "Marca la casilla para que podamos escribirte."
    : null;

  const detalle = { empresa, ...Object.fromEntries(Object.entries(campos).filter(([, v]) => v)) };
  const resumen = ["Acompañamiento completo en vivo, por cotizar",
    ...CAMPOS.filter(([clave]) => campos[clave]).map(([clave, rotulo]) => `${rotulo} ${campos[clave]}`)]
    .join(" | ").slice(0, 1024);

  return { errores, nombre, correo, whatsapp, empresa, detalle, resumen };
};
