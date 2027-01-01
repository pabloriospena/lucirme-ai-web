// Paso 1 del camino de evidencia: el prompt y la entrevista inventada. Los usan la página del paso y la entrada.
export const PROMPT_CITA = `Lee esta fuente: [reunión de Fathom o Granola, página de Notion, archivo de Drive u OneDrive, o la transcripción pegada aquí]. Es una entrevista con un usuario sobre [el tema o la feature].

Devuelve una tabla con los problemas que la persona entrevistada mencionó. Una fila por problema, con estas columnas:
- Problema: título corto.
- Etiqueta: Hallazgo o Hipótesis.
- Cita: la frase tal cual, entre comillas, sin cambiar palabras.
- Ubicación: minuto o posición en la transcripción donde está la frase.
- Quién la dijo: nombre o rol.

Reglas:
1. Hallazgo solo si hay cita textual de la persona que vive el problema. Si falta la cita, la ubicación o quién la dijo, es Hipótesis, y en Cita escribes: sin cita.
2. No cuenta lo que dijo el entrevistador, ni lo que la persona cuenta de otros ("mi jefe dice que..."). Eso es Hipótesis.
3. No resumas ni mejores la frase. Si no puedes copiarla textual, dilo.
4. No agregues problemas que la persona no mencionó.

Al final, dime qué no puedes saber con esta sola entrevista.`;

export const ENTREVISTA_EJEMPLO = [
  { quien: "Entrevistador", texto: "¿Cómo armas hoy el reporte para tu jefa?" },
  { quien: "Camila", texto: "Exporto a Excel, limpio las columnas a mano y lo pego en una presentación. Me toma como dos horas cada lunes." },
  { quien: "Entrevistador", texto: "¿Y qué es lo que más te frustra de eso?" },
  { quien: "Camila", texto: "Que cada semana alguna cifra no cuadra y no sé cuál de las dos fuentes está bien." },
  { quien: "Camila", texto: "Mi jefa dice que el reporte es demasiado largo, pero a mí nunca me lo ha dicho en la cara." },
  { quien: "Entrevistador", texto: "Si pudieras cambiar una cosa, ¿qué sería?" },
  { quien: "Camila", texto: "No sé, quizá algo que lo hiciera solo." },
];
