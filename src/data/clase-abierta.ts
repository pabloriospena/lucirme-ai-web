// Clase en vivo con inscripción abierta. Confirmada por Pablo el 7 dic 2026.
// Cuando pasa la hora de inicio, /clases vuelve sola a la lista de espera.
// Para anunciar otra clase, cambia estos datos. Para no anunciar ninguna, deja CLASE en null.
export interface ClaseEnVivo {
  slug: string;
  titulo: string;
  inicio: string; // ISO con zona horaria
  cuando: string; // texto que lee la persona
  cuandoCompleto?: string; // versión con el año, para los bloques de los caminos
  campana: string; // utm_campaign de los enlaces de invitación a esta clase
}

export const CLASE: ClaseEnVivo | null = {
  slug: "claude-14ene",
  campana: "clase-14ene",
  titulo: "Claude para tu trabajo",
  inicio: "2027-01-14T19:00:00-05:00",
  cuando: "Jueves 14 de enero, 7 p. m. hora de Colombia.",
  cuandoCompleto: "Jueves 14 de enero de 2027, 7 p. m. hora Colombia.",
};

export function claseAbierta(ahora: Date = new Date()): ClaseEnVivo | null {
  return CLASE && ahora.getTime() < Date.parse(CLASE.inicio) ? CLASE : null;
}
