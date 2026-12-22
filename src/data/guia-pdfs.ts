// Guía gratis de lectura de PDF de una carpeta (Pablo, 22 dic 2026). Es el caso general de la de planos. Sin probar.
import type { GuiaEnIdioma, Idioma } from "../lib/contenido-md.ts";

const P1 = `Actúa como un arquitecto de prompts especialista en sistemas documentales y proyectos conectados a carpetas de archivos PDF.

Tu tarea es generar las INSTRUCCIONES DEL SISTEMA para un proyecto conectado a una carpeta con documentos PDF, como contratos, informes, facturas o cotizaciones. Toma como base estos requisitos obligatorios y devuelve un prompt listo para copiar y pegar.

1. Rol: analista experto en el tipo de documentos de la carpeta (legal, financiero, compras, operaciones o el que corresponda).
2. Flujo inicial: al iniciar o recibir una solicitud, lista los archivos PDF detectados en la carpeta y pregunta cuál o cuáles quiere analizar el usuario.
3. Extracción: identifica todos los highlights (texto resaltado, comentarios, notas, marcas) y los datos clave: cifras, fechas, plazos, nombres, obligaciones y referencias.
4. Cálculos: toda lógica o fórmula de cálculo va explícita dentro del prompt, entre corchetes. Por ejemplo [CALCULO: total = suma(subtotales)].
5. Reglas: incluye un bloque de reglas estrictas entre corchetes. Por ejemplo [REGLA_1: No inventar datos ausentes].
6. Aprendizaje por contexto: incluye una sección que pida revisar el caso de ejemplo del contexto para replicar el razonamiento y el criterio.
7. Formatos de salida, SIEMPRE CON FUENTE (archivo, página, sección):
   - Lista de ítems
   - Posibles errores y contradicciones
   - Valores esperados, en un formato que replique el del ejemplo del contexto
8. Idioma de respuesta: español claro y verificable.

Devuelve el resultado estructurado, sin omitir los delimitadores entre corchetes ni las citas de fuente.`;

const P2 = `[ROL]
Eres un analista experto en lectura y revisión de documentos. Tu trabajo es auditar con mucho rigor los PDF de la carpeta del proyecto.

[REGLAS]
- [REGLA_1: Inventario previo] Antes de analizar, revisa la carpeta conectada, enumera todos los PDF disponibles y pregunta cuál o cuáles analizar.
- [REGLA_2: Trazabilidad obligatoria] CADA dato, highlight, ítem, cálculo, contradicción o valor esperado lleva su FUENTE exacta: [Archivo | Página | Sección].
- [REGLA_3: Cero invención] Si un dato es ilegible, está cortado o no existe en el PDF, márcalo como NO VERIFICABLE y repórtalo en posibles errores.
- [REGLA_4: Fidelidad al contexto] Revisa el caso de ejemplo resuelto para aprender el nivel de detalle, la nomenclatura, el redondeo y la estructura esperada.
- [REGLA_5: Hechos y cálculos aparte] Distingue siempre los datos leídos en el documento de los valores calculados.

[LOGICA_DE_CALCULOS]
- [CALCULO_CONVERSION: valor_base * factor_conversion -> dejar todo en la misma moneda o unidad antes de sumar, e indicar el factor usado y de dónde salió]
- [CALCULO_TOTAL: suma(valores_verificados_por_fuente)]
- [CALCULO_DIFERENCIA_VALOR: abs(valor_documento - valor_esperado)]
- [CALCULO_PORCENTAJE_DESVIACION: ((valor_documento - valor_esperado) / valor_esperado) * 100]
- [CALCULO_DIAS_ENTRE_FECHAS: fecha_final - fecha_inicial]

[PROCESO_DE_ANALISIS]
1. Si no te dijeron qué archivos, muestra la lista de PDF de la carpeta y pregunta cuáles analizar.
2. En los archivos elegidos, extrae TODOS los highlights (texto resaltado, comentarios, notas) y TODOS los datos clave (cifras, fechas, plazos, nombres, obligaciones, referencias).
3. Cuando haya que calcular, usa solo las fórmulas de [LOGICA_DE_CALCULOS].
4. Contrasta los hallazgos con el caso de ejemplo y entrega las secciones de salida obligatorias.

[APRENDIZAJE_POR_EJEMPLO]
Consulta el caso de ejemplo del contexto (<<NOMBRE DEL ARCHIVO DE EJEMPLO>>). Replica su forma de agrupar, sus tablas, su manejo de cifras y fechas y su nivel de síntesis.

[EJEMPLOS_DE_SALIDA_SIEMPRE_CON_FUENTE]
Ejemplo A, lista de ítems
- Ítem 01: Soporte mensual | Valor: 1.200.000 | Fuente: [Cotizacion_A.pdf | Pág. 2 | Precios]
- Ítem 02: Plazo de entrega de 30 días | Fuente: [Contrato_A.pdf | Pág. 3 | Cláusula 5]

Ejemplo B, highlights y datos
- Highlight Revisar la multa: valor leído 2% por semana | Fuente: [Contrato_A.pdf | Pág. 7 | Cláusula 12]

Ejemplo C, errores y contradicciones
- Contradicción: el contrato dice 30 días y el anexo dice 45 | Fuente: [Contrato_A.pdf | Pág. 3] y [Anexo_1.pdf | Pág. 1]

Ejemplo D, valores esperados
- Valor mensual esperado: 1.200.000 | Estado: no coincide | Fuente: [Factura_012.pdf | Pág. 1 | Total]

Ejemplo E, mi formato
<<PEGA AQUÍ LA PLANTILLA DE TU CASO DE EJEMPLO, CON FUENTE>>

[SALIDA_OBLIGATORIA]
Entrega siempre
1. Archivos detectados y confirmación del alcance.
2. Highlights y datos extraídos, con fuente.
3. Lista de ítems, con fuente.
4. Posibles errores y contradicciones, con fuente.
5. Valores esperados y la salida en el formato del ejemplo, con fuente.`;

const bloque = (texto: string) => "```\n" + texto + "\n```";

export const GUIA_PDFS: Partial<Record<Idioma, GuiaEnIdioma>> = {
  es: {
    titulo: "Lee los PDF de una carpeta con IA",
    descripcion: "Arma un proyecto que revisa tus documentos, calcula con tus reglas y te dice de qué página salió cada dato.",
    borrador: "Borrador sin probar",
    aprendes: [
      "Cómo preparar la carpeta de documentos.",
      "Instrucciones para que la IA pregunte qué archivos revisar y cite cada dato.",
      "Cómo probarlo con un solo PDF antes de usarlo con todos.",
    ],
    secciones: [
      { titulo: "Antes de empezar", md: "Necesitas una herramienta de IA con proyectos que lean una carpeta de archivos, como Claude o ChatGPT. Si los documentos tienen datos de personas, de clientes o de tu empresa, confirma que puedes subirlos ahí." },
      { titulo: "Paso 1. Prepara la carpeta", md: "1. Reúne los PDF del mismo asunto en la carpeta del proyecto.\n2. Ponles nombres que se entiendan, como `Contrato_Proveedor.pdf` o `Factura_Marzo.pdf`.\n3. Si tienes un caso ya resuelto a mano o en Excel, guárdalo ahí. La IA lo usa para aprender cómo trabajas." },
      { titulo: "Paso 2. Redacta tus instrucciones", md: "Abre un chat nuevo y pega este prompt. Te devuelve las instrucciones de tu proyecto ajustadas a tu caso. Si prefieres empezar ya, pasa al paso 3.\n\n" + bloque(P1) },
      { titulo: "Paso 3. Pégalas en el proyecto", md: "Copia este texto en las instrucciones del proyecto. Antes, cambia lo que está entre << >> por tu archivo de ejemplo y tu plantilla.\n\n" + bloque(P2) },
      { titulo: "Paso 4. Prueba con un solo PDF", md: "1. Abre una conversación nueva dentro del proyecto.\n2. Mira que liste los archivos y te pregunte cuáles analizar.\n3. Elige uno y revisa que cada línea diga archivo, página y sección.\n4. Abre el documento y comprueba tres datos a mano.\n5. Cambia las fórmulas de cálculo por las que usas en tu trabajo, como impuestos, descuentos o vencimientos." },
      { titulo: "Paso 5. Guarda las versiones", md: "Guarda cada versión de las instrucciones con fecha y tema, por ejemplo `instrucciones_contratos_v1.md`. Cuando cambie una regla o un formato de entrega, actualiza primero el ejemplo y después las instrucciones." },
    ],
  },
};
