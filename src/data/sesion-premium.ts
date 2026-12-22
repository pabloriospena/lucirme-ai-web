// Horario de la sesión Premium (Reglas LuciRMe sección 3: miércoles 7 p. m. de Bogotá por Google Meet, la primera
// el 13 de enero de 2027, Pablo, 20 dic 2026). La frase de la primera sesión se quita sola cuando ya pasó.
export const HORARIO_PREMIUM = "Las sesiones Premium son los miércoles a las 7 p. m. hora de Colombia, por Google Meet.";
export const primeraSesionPremium = (ahora: Date = new Date()) =>
  ahora.getTime() < Date.parse("2027-01-13T20:00:00-05:00") ? "La primera es el miércoles 13 de enero de 2027." : "";
