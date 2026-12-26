// Caminos del formulario de empresas, uno por cada respuesta de Qué les quita tiempo (product, 25 dic 2026; pedido de
// Pablo del 25 dic). Mismas reglas que caminos-nuevos.ts. Dos pasos gratis y dos de Premium, cuyo texto y cuyo
// laboratorio viven en contenido_pago porque este repo es público. Ejemplos inventados.
import { camino, premium, type CaminoNuevo } from "./caminos-nuevos-base.ts";

export const CAMINOS_EMPRESA: CaminoNuevo[] = [
  camino(
    {
      slug: "cotizaciones-en-minutos",
      grupo: "Ventas de tu empresa",
      titulo: "Cotiza en minutos desde tu lista de precios",
      trayecto: "De armar cada cotización desde cero a una plantilla que suma sola",
      enfoque: "Ordena tus precios, escribe tus reglas, saca la primera cotización con la IA y compruébala. Después queda en una hoja que calcula y avisa cuándo hacer seguimiento.",
      paraQuien: "Para quien cotiza productos o servicios varias veces a la semana.",
      necesitas: "Tu lista de precios, una hoja de cálculo y un chat de IA.",
      ejemplo: "Jorge tiene una ferretería y arma cada cotización mirando tres cuadernos. Es un caso inventado.",
    },
    [
      {
        titulo: "Ordena tu lista de precios",
        lograr: "Una sola tabla de precios y tus reglas en media página.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuántos minutos te toma hoy una cotización.", "Abre una hoja y crea las columnas código, producto, unidad, precio, impuesto y fecha del precio.", "Pasa primero los veinte productos que más cotizas.", "Pega el prompt y responde una pregunta a la vez."] },
          { titulo: "El prompt", prompt: { id: "cotizaciones-en-minutos-p1", texto: "Quiero escribir las reglas para cotizar en mi negocio. Entrevístame con una pregunta a la vez sobre descuentos, transporte, impuestos, forma de pago, tiempo de entrega y cuántos días vale una cotización. Si algo no lo sé, márcalo como pendiente. Al final escríbelo en una lista corta." } },
        ],
        comprobacion: "¿Otra persona podría cotizar con tu tabla sin preguntarte nada? Si no, falta una regla.",
      },
      {
        titulo: "Arma la primera cotización y compruébala",
        lograr: "Una cotización real revisada línea por línea.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Elige un pedido que ya cotizaste.", "Pega el prompt con las filas de precio y tus reglas. No pegues datos personales del cliente.", "Suma con la calculadora cada línea y el total."] },
          { titulo: "El prompt", prompt: { id: "cotizaciones-en-minutos-p2", texto: "Arma una cotización para este PEDIDO usando solo los precios de esta TABLA y estas REGLAS. Muestra cantidad, precio, subtotal, descuento, impuesto y total. Si un producto no está en la tabla, no le pongas precio y dímelo." } },
        ],
        comprobacion: "El total coincide con tu calculadora y no aparece ningún precio que no esté en tu tabla.",
      },
      premium("Una plantilla que suma sola", "Una hoja donde escribes código y cantidad y el resto aparece.", ["Buscar el precio por el código.", "Calcular descuento e impuesto con tus reglas.", "Probar la plantilla con tres pedidos antes de usarla."]),
      premium("Envía y haz seguimiento", "Saber qué cotizaciones están vivas y cuál toca hoy.", ["Número y vigencia en cada cotización.", "Un registro de enviadas con su siguiente fecha.", "Cuánto tiempo ahorraste de verdad."]),
    ],
  ),
  camino(
    {
      slug: "seguimiento-whatsapp",
      grupo: "Ventas de tu empresa",
      titulo: "Seguimiento por WhatsApp sin olvidar a nadie",
      trayecto: "De buscar en los chats a una lista de a quién escribir hoy",
      enfoque: "Pon estados en WhatsApp Business, deja respuestas rápidas con tu tono y usa la IA para ordenar el día. Tú envías cada mensaje.",
      paraQuien: "Para equipos que venden o atienden por WhatsApp.",
      necesitas: "WhatsApp Business, una hoja de cálculo y un chat de IA.",
      ejemplo: "Marcela vende muebles y cada tarde revisa todos los chats para saber a quién le debe respuesta. Es un caso inventado.",
    },
    [
      {
        titulo: "Pon estados a tus conversaciones",
        lograr: "Cada cliente abierto con un estado y un siguiente paso.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto tiempo gastas hoy buscando a quién responder.", "Crea en WhatsApp Business cinco etiquetas. Pregunta sin responder, cotizado, esperando fecha, ganado y no escribir.", "Etiqueta los chats de los últimos siete días."] },
        ],
        comprobacion: "Ningún chat abierto queda sin etiqueta.",
      },
      {
        titulo: "Deja respuestas rápidas que suenen a ti",
        lograr: "Cinco respuestas guardadas para lo que más repites.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Copia tres mensajes tuyos que hayan funcionado y borra nombres y teléfonos.", "Pega el prompt.", "Guarda cada respuesta como respuesta rápida y corrígela con tus palabras."] },
          { titulo: "El prompt", prompt: { id: "seguimiento-whatsapp-p2", texto: "Estos son tres mensajes míos a clientes. Escribe con el mismo tono cinco respuestas cortas para saludar, pedir un dato, enviar una cotización, hacer seguimiento y despedir. Deja en mayúsculas lo que cambia en cada caso. No prometas precios ni fechas." } },
        ],
        comprobacion: "Si las lees en voz alta, suenan como hablas tú.",
      },
      premium("La lista de hoy", "Cada mañana los mensajes que toca enviar, en orden.", ["Una hoja corta con estado y próxima fecha.", "El orden para no dejar preguntas sin responder.", "Un mensaje por persona que tú revisas."]),
      premium("Cierra la semana y pon límites", "Saber qué se quedó sin respuesta y qué no vas a enviar nunca.", ["Cinco minutos de cierre cada viernes.", "Permiso y bajas respetados.", "El tiempo que recuperaste."]),
    ],
  ),
  camino(
    {
      slug: "informe-de-ventas",
      grupo: "Ventas de tu empresa",
      titulo: "Tu informe de ventas del lunes",
      trayecto: "De armar el informe de memoria a cinco cifras comprobadas y una decisión",
      enfoque: "Fija las preguntas, saca siempre las mismas columnas, comprueba las sumas y deja el mismo formato para cada lunes.",
      paraQuien: "Para quien lidera ventas o rinde cuentas cada semana.",
      necesitas: "La lista de ventas de dos semanas, una hoja de cálculo y un chat de IA.",
      ejemplo: "Laura junta las ventas desde tres chats cada lunes y nunca le da el mismo total dos veces. Es un caso inventado.",
    },
    [
      {
        titulo: "Decide qué pregunta responde el informe",
        lograr: "Cinco preguntas y las columnas que las contestan.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto te toma hoy el informe.", "Escribe qué decisión se toma con él.", "Pega el prompt y quédate con máximo cinco preguntas."] },
          { titulo: "El prompt", prompt: { id: "informe-de-ventas-p1", texto: "Soy responsable de ventas. El informe semanal sirve para decidir DECISIÓN. Propón máximo cinco preguntas que deba responder y las columnas que necesito para cada una. Quita las cifras que no cambian ninguna decisión." } },
        ],
        comprobacion: "Cada cifra del informe lleva a hacer algo distinto si sube o si baja.",
      },
      {
        titulo: "Suma tú antes de pedir el texto",
        lograr: "Los totales comprobados en una tabla dinámica.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Junta las ventas de la semana con número de pedido, fecha, vendedor, valor y estado.", "Busca pedidos repetidos por su número.", "Crea una tabla dinámica por estado y suma solo lo ganado."] },
        ],
        comprobacion: "El total ganado coincide entre la tabla dinámica y la suma de la columna filtrada.",
      },
      premium("Las oportunidades que se están enfriando", "La lista de negocios sin movimiento y quién los retoma.", ["Días sin contacto por negocio.", "Las que pesan más primero.", "Un siguiente paso con nombre."]),
      premium("El mismo informe cada lunes", "Una plantilla de una página y un prompt fijo.", ["Comparación con la semana anterior.", "Hechos separados de explicaciones.", "El tiempo antes y después."]),
    ],
  ),
  camino(
    {
      slug: "textos-con-tu-voz",
      grupo: "Marketing de tu empresa",
      titulo: "La voz de tu marca para que cualquiera escriba",
      trayecto: "De que solo una persona sepa escribir a una ficha que todo el equipo usa",
      enfoque: "Junta cómo habla tu negocio en una ficha, convierte una idea en tres piezas y revisa antes de publicar qué se puede prometer.",
      paraQuien: "Para equipos donde los textos salen tarde porque dependen de una persona.",
      necesitas: "Cinco textos que ya publicaste y un chat de IA.",
      ejemplo: "En la panadería de Rosa los textos los escribe quien esté libre y cada uno suena distinto. Es un caso inventado.",
    },
    [
      {
        titulo: "Escribe la ficha de voz",
        lograr: "Una página que dice cómo suena tu negocio y qué datos son ciertos.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuántas horas a la semana te toman hoy los textos.", "Copia cinco textos tuyos que sí te gusten.", "Pega el prompt y corrige lo que no suene a ustedes."] },
          { titulo: "El prompt", prompt: { id: "textos-con-tu-voz-p1", texto: "Estos son cinco textos de mi negocio. Describe cómo hablamos en una página con el tono, el largo de las frases, las palabras que usamos, las que no usamos y los datos que repetimos. No inventes valores ni promesas. Lo que no sepas, pregúntamelo." } },
        ],
        comprobacion: "Alguien nuevo puede leer la ficha y saber qué no decir.",
      },
      {
        titulo: "Una idea, tres piezas",
        lograr: "Una publicación, un estado de WhatsApp y un correo corto sobre el mismo tema.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Escoge un dato real de la semana.", "Pega la ficha y el prompt.", "Publica solo la que revisaste."] },
          { titulo: "El prompt", prompt: { id: "textos-con-tu-voz-p2", texto: "Con esta FICHA convierte este DATO en una publicación de redes, un estado de WhatsApp y un correo de cinco líneas. Cada una con una sola invitación. Usa solo los datos que te di." } },
        ],
        comprobacion: "Las tres dicen lo mismo y ninguna agrega un precio o una promesa.",
      },
      premium("La semana en una sola sentada", "Los textos de la semana con su día y su responsable.", ["Una lista de temas que sale de preguntas reales.", "Un lote de textos con la misma voz.", "Quién publica cada uno."]),
      premium("Revisa antes de publicar", "Una lista de revisión que cualquiera puede aplicar en dos minutos.", ["Precios, fechas y disponibilidad comprobados.", "Qué necesita el sí de alguien.", "El tiempo que se ahorra el equipo."]),
    ],
  ),
  camino(
    {
      slug: "mensajes-de-campana",
      grupo: "Marketing de tu empresa",
      titulo: "Responde los mensajes de tus campañas",
      trayecto: "De contestar en desorden a saber quién está listo para comprar",
      enfoque: "Define las preguntas que ordenan cada mensaje, deja respuestas listas y decide cuándo el mensaje pasa a una persona de ventas.",
      paraQuien: "Para quien paga publicidad y recibe mensajes todo el día.",
      necesitas: "Tu canal de mensajes, una hoja de cálculo y un chat de IA.",
      ejemplo: "Una clínica dental recibe cuarenta mensajes al día y contesta primero el último que llegó. Es un caso inventado.",
    },
    [
      {
        titulo: "Las preguntas que ordenan",
        lograr: "Tres preguntas y la regla de quién atiende cada caso.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto tarda hoy la primera respuesta.", "Lee veinte mensajes viejos sin copiar nombres.", "Pega el prompt con lo que notaste."] },
          { titulo: "El prompt", prompt: { id: "mensajes-de-campana-p1", texto: "Mi negocio vende PRODUCTO. Estos son mensajes que llegan de la publicidad, sin datos personales. Agrúpalos, propón tres preguntas cortas para saber qué necesita cada persona y di cuáles casos debe atender una persona de inmediato." } },
        ],
        comprobacion: "Hay una lista clara de lo que nunca contesta un texto automático.",
      },
      {
        titulo: "Primeras respuestas listas",
        lograr: "Una respuesta por cada grupo de mensajes.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Junta precios, horarios y condiciones en una hoja.", "Pide una respuesta por grupo.", "Guárdalas como respuestas rápidas."] },
          { titulo: "El prompt", prompt: { id: "mensajes-de-campana-p2", texto: "Con estos DATOS escribe una primera respuesta para cada grupo. Que conteste la duda, haga una sola pregunta y diga qué pasa después. Si el dato no está, la respuesta dice que una persona lo confirma." } },
        ],
        comprobacion: "Ninguna respuesta tiene un precio que no esté en tu hoja.",
      },
      premium("La bandeja ordenada del día", "Cada mensaje clasificado en urgente, listo para ventas, con dudas o fuera de tema.", ["Cuatro grupos con un responsable cada uno.", "Una revisión a horas fijas.", "Las bajas atendidas primero."]),
      premium("Entrega a ventas y mide", "Ventas recibe cada interesado con lo que ya contó.", ["Una ficha de traspaso de cuatro líneas.", "El tiempo de primera respuesta.", "Qué anuncio trae conversaciones útiles."]),
    ],
  ),
  camino(
    {
      slug: "informe-de-campanas",
      grupo: "Marketing de tu empresa",
      titulo: "El informe mensual de tus campañas",
      trayecto: "De mirar capturas sueltas a saber qué campaña repetir",
      enfoque: "Elige las cifras que deciden, júntalas en una tabla, calcula cuánto cuesta cada conversación y cada venta, y escribe una página con una decisión.",
      paraQuien: "Para quien invierte en publicidad y debe explicar qué pasó.",
      necesitas: "Las cifras de tus campañas, las ventas que llegaron de ellas, una hoja y un chat de IA.",
      ejemplo: "Andrés muestra a fin de mes las vistas de cada anuncio y nadie sabe cuál vendió. Es un caso inventado.",
    },
    [
      {
        titulo: "Elige las cifras que deciden",
        lograr: "Tres cifras y qué harías con cada una.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto te toma hoy el informe.", "Escoge gasto, conversaciones y ventas por campaña.", "Empieza a anotar en cada venta de qué anuncio llegó."] },
        ],
        comprobacion: "Para cada cifra puedes decir qué cambia si sale alta o baja.",
      },
      {
        titulo: "Una tabla y dos divisiones",
        lograr: "Saber cuánto te cuesta una conversación y una venta en cada campaña.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Escribe una fila por campaña con gasto, conversaciones y ventas.", "Divide el gasto por las conversaciones y por las ventas.", "Pide a la IA que revise las cuentas."] },
          { titulo: "El prompt", prompt: { id: "informe-de-campanas-p2", texto: "Con esta tabla calcula costo por conversación y costo por venta de cada campaña. Muestra la división. Si una campaña no tiene ventas, escríbelo así y no calcules." } },
        ],
        comprobacion: "Haz una de las divisiones a mano.",
      },
      premium("El informe de una página", "Un informe que un gerente entiende en un minuto.", ["Comparación con el mes anterior.", "Lo que se sabe y lo que falta.", "Una decisión con su razón."]),
      premium("Decide sin declarar ganadores antes de tiempo", "Qué repetir, qué parar y qué seguir probando.", ["Cuándo hay muy pocos datos para decidir.", "Un cambio por vez.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "informe-de-operacion",
      grupo: "Operaciones de tu empresa",
      titulo: "El informe de operación en una página",
      trayecto: "De perseguir reportes a una página con lo que está en riesgo",
      enfoque: "Pide a cada persona el mismo formato corto, junta todo con la IA sin rellenar huecos y deja cada pendiente con dueño.",
      paraQuien: "Para quien coordina una operación con varias personas o turnos.",
      necesitas: "Los reportes de una semana y un chat de IA.",
      ejemplo: "Camilo recibe audios, fotos y mensajes de tres áreas y arma el informe el viernes por la noche. Es un caso inventado.",
    },
    [
      {
        titulo: "Un formato de tres líneas",
        lograr: "Cada persona reporta igual.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto te toma hoy el informe.", "Pide tres líneas a cada persona. Qué se hizo con su cifra, qué se atrasó y qué necesita.", "Fija el día y la hora de entrega."] },
        ],
        comprobacion: "El formato se llena en menos de cinco minutos desde el celular.",
      },
      {
        titulo: "Junta todo sin inventar",
        lograr: "Una página con hechos y preguntas.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Pega los reportes sin datos de clientes.", "Usa el prompt.", "Manda cada pregunta a quien corresponde."] },
          { titulo: "El prompt", prompt: { id: "informe-de-operacion-p2", texto: "Junta estos reportes en una página con logros, atrasos y necesidades. Usa solo lo que está escrito. Cuando un reporte no traiga cifra o causa, no la completes y escribe la pregunta que debo hacer." } },
        ],
        comprobacion: "Cada cifra de la página se puede señalar en un reporte.",
      },
      premium("Verde, amarillo y rojo con reglas", "Se ve en diez segundos dónde mirar.", ["Una meta por área.", "Cuándo algo es amarillo y cuándo rojo.", "Cada color sale de una regla escrita."]),
      premium("Lo que se prometió se revisa", "Nada se pierde de un viernes al siguiente.", ["Una lista de compromisos con dueño y fecha.", "El arrastre de la semana anterior.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "inventario-al-dia",
      grupo: "Operaciones de tu empresa",
      titulo: "Inventario sin digitar dos veces",
      trayecto: "De corregir saldos a mano a anotar cada movimiento una sola vez",
      enfoque: "Separa productos de movimientos, deja que la hoja calcule el saldo, avisa antes de quedarte sin nada y cuadra con un conteo corto.",
      paraQuien: "Para negocios con bodega o estantería que hoy se actualiza a mano.",
      necesitas: "Una hoja de cálculo y un chat de IA para las fórmulas.",
      ejemplo: "En la tienda de pinturas de Elena cada venta se anota en un cuaderno y en la noche se pasa a la hoja. Es un caso inventado.",
    },
    [
      {
        titulo: "Separa productos y movimientos",
        lograr: "Dos pestañas donde cada entrada o salida es una fila.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto tiempo al día toma hoy.", "Crea Productos con código, nombre, saldo inicial y mínimo.", "Crea Movimientos con fecha, código, entrada o salida y cantidad.", "Haz un conteo de los diez productos que más se mueven."] },
        ],
        comprobacion: "Nadie cambia un saldo. Solo se agregan movimientos.",
      },
      {
        titulo: "El saldo lo calcula la hoja",
        lograr: "Cada producto muestra cuánto queda.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Pide la fórmula con el prompt.", "Pégala en la pestaña Productos.", "Comprueba tres productos contra la estantería."] },
          { titulo: "El prompt", prompt: { id: "inventario-al-dia-p2", texto: "Tengo una pestaña Productos con código y saldo inicial, y otra Movimientos con código, tipo y cantidad. Dame la fórmula del saldo actual de cada producto en NOMBRE DE TU HOJA DE CÁLCULO y explica cómo probarla." } },
        ],
        comprobacion: "Con un movimiento de prueba el saldo cambia y al borrarlo vuelve.",
      },
      premium("Avisa antes de quedarte sin nada", "La lista de lo que hay que pedir.", ["Un mínimo por producto con su razón.", "Una vista de lo que está por debajo.", "El pedido listo para revisar."]),
      premium("El conteo que cuadra todo", "Las diferencias quedan explicadas y registradas.", ["Diez productos por semana.", "El ajuste como movimiento con su motivo.", "Cuánto tiempo toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "procedimientos",
      grupo: "Operaciones de tu empresa",
      titulo: "Procedimientos que la gente sí usa",
      trayecto: "De lo que alguien sabe de memoria a una página que otra persona puede seguir",
      enfoque: "Cuenta el proceso hablando, deja que la IA pregunte lo que falta, pruébalo con alguien nuevo y ponle dueño y fecha de revisión.",
      paraQuien: "Para equipos donde las cosas se traban cuando falta una persona.",
      necesitas: "Un proceso de la semana, un celular para dictar y un chat de IA.",
      ejemplo: "Solo Nelson sabe cerrar la caja y el día que no va se llaman por teléfono. Es un caso inventado.",
    },
    [
      {
        titulo: "Cuéntalo y deja que te pregunten",
        lograr: "El proceso completo con lo que faltaba marcado.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto te toma hoy escribir un procedimiento.", "Dicta cómo se hace, tal como se lo dirías a alguien.", "Pega el texto con el prompt y responde una pregunta a la vez."] },
          { titulo: "El prompt", prompt: { id: "procedimientos-p1", texto: "Este es un proceso contado de memoria. Hazme una pregunta a la vez hasta saber cuándo empieza, qué se necesita, cada paso, quién decide, qué hacer si algo falla y cuándo termina. No completes nada por tu cuenta." } },
        ],
        comprobacion: "Los puntos que no sabes quedan como pendiente con el nombre de quien puede responder.",
      },
      {
        titulo: "Una sola página",
        lograr: "El procedimiento con dueño.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Pide el formato con el prompt.", "Deja un verbo al inicio de cada paso.", "Escribe quién es el dueño y cuándo se revisa."] },
          { titulo: "El prompt", prompt: { id: "procedimientos-p2", texto: "Convierte esto en una página con objetivo, cuándo se usa, lo que se necesita, pasos numerados de una sola acción, qué hacer si algo falla, dueño y fecha de revisión." } },
        ],
        comprobacion: "Ningún paso tiene dos acciones.",
      },
      premium("Pruébalo con alguien que no lo sabe", "El procedimiento funciona sin que nadie explique.", ["Una prueba en silencio.", "Dónde se detuvo la persona.", "Los cambios que salen de ahí."]),
      premium("Que no se quede viejo", "El equipo encuentra la versión vigente.", ["Un solo lugar y una sola versión.", "Qué dispara una revisión.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "conciliar-pagos",
      grupo: "Finanzas de tu empresa",
      titulo: "Concilia pagos y extractos",
      trayecto: "De marcar línea por línea a tres listas claras",
      enfoque: "Deja facturas y movimientos con las mismas columnas, cruza lo exacto, revisa aparte lo dudoso y cierra cuando la diferencia se explica.",
      paraQuien: "Para quien revisa cada semana qué pagos entraron.",
      necesitas: "Las facturas, el extracto del banco sin números de cuenta, una hoja y un chat de IA.",
      ejemplo: "Sandra compara el extracto impreso con una pila de facturas y siempre le sobra un pago. Es un caso inventado.",
    },
    [
      {
        titulo: "Dos tablas que hablen igual",
        lograr: "Facturas y movimientos listos para cruzar.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto te toma hoy conciliar.", "Exporta las facturas con número, cliente, valor y fecha.", "Exporta el extracto y borra los números de cuenta antes de usarlo.", "Deja las fechas y los valores en el mismo formato."] },
        ],
        comprobacion: "La suma de cada tabla coincide con la del sistema y la del banco.",
      },
      {
        titulo: "Cruza lo que coincide exacto",
        lograr: "Saber qué está pagado, qué falta y qué sobra.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Pega las dos tablas de una semana con datos cambiados por códigos.", "Usa el prompt.", "Revisa cinco cruces a mano."] },
          { titulo: "El prompt", prompt: { id: "conciliar-pagos-p2", texto: "Cruza estas facturas con estos movimientos. Entrega tres listas. Coinciden por valor y referencia, posibles que debo confirmar y sin pareja. No juntes dos cosas solo porque el valor se parece." } },
        ],
        comprobacion: "Cada movimiento aparece en una sola lista.",
      },
      premium("Los casos que no son uno a uno", "Reglas para abonos, pagos juntos y comisiones.", ["Un pago que cubre varias facturas.", "Un abono y su saldo.", "Lo que descuenta el banco o la pasarela."]),
      premium("Cierra la semana con un total que cuadra", "Un resumen que otra persona puede revisar.", ["Facturado, recibido y pendiente.", "La lista de dudas con dueño.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "cartera-al-dia",
      grupo: "Finanzas de tu empresa",
      titulo: "Cartera al día con reglas claras",
      trayecto: "De cobrar cuando falta dinero a una rutina con fechas",
      enfoque: "Ordena la cartera por días de atraso, decide qué se hace en cada tramo, prepara los correos y anota lo que te prometen.",
      paraQuien: "Para negocios que venden a crédito.",
      necesitas: "La lista de facturas por cobrar, una hoja y un chat de IA.",
      ejemplo: "Óscar se acuerda de cobrar el día que tiene que pagar la nómina. Es un caso inventado.",
    },
    [
      {
        titulo: "Ordena la cartera por atraso",
        lograr: "Ver cuánto te deben y desde cuándo.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto tiempo a la semana te toma cobrar.", "Crea una tabla con factura, cliente, valor, vencimiento y estado.", "Calcula en la hoja los días de atraso y saca las ya pagadas."] },
        ],
        comprobacion: "Cruza la lista con el banco antes de cobrar a alguien.",
      },
      {
        titulo: "Decide qué pasa en cada tramo",
        lograr: "Una regla por tramo de atraso.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Define qué haces antes de vencer, hasta 15 días, hasta 30 y después.", "Escribe quién llama y quién escribe.", "Pide el texto base de cada tramo."] },
          { titulo: "El prompt", prompt: { id: "cartera-al-dia-p2", texto: "Escribe un mensaje de cobro para cada tramo de atraso. Cortos, respetuosos, con número de factura, valor, fecha y lo que pido. No amenaces ni menciones consecuencias que yo no te haya dado." } },
        ],
        comprobacion: "El primer mensaje se lo enviarías a tu mejor cliente sin dudarlo.",
      },
      premium("Los correos de la semana, revisados", "Los correos listos para que los envíes.", ["Una lista de a quién toca esta semana.", "Cada correo con sus datos correctos.", "Lo que va por llamada y no por correo."]),
      premium("Anota las promesas", "Saber qué dijo cada cliente y cuándo revisarlo.", ["Fecha prometida por factura.", "Qué hacer si no se cumple.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "resumen-de-gastos",
      grupo: "Finanzas de tu empresa",
      titulo: "El resumen de gastos desde las facturas",
      trayecto: "De una carpeta de recibos a saber en qué se fue el dinero del mes",
      enfoque: "Define tus categorías, pasa facturas a una tabla, comprueba que no haya repetidas y compara con el mes anterior.",
      paraQuien: "Para quien junta los gastos de una empresa pequeña.",
      necesitas: "Las facturas del mes, una hoja y un chat de IA.",
      ejemplo: "Paola recibe recibos por foto de cinco personas y el resumen le toma una mañana. Es un caso inventado.",
    },
    [
      {
        titulo: "Pocas categorías y bien definidas",
        lograr: "Cada gasto con un solo lugar.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto te toma hoy el resumen.", "Escribe máximo ocho categorías con un ejemplo de cada una.", "Pide un nombre de archivo igual para todos los soportes."] },
        ],
        comprobacion: "Dos personas pondrían el mismo recibo en la misma categoría.",
      },
      {
        titulo: "De la factura a la tabla",
        lograr: "Una fila por soporte y el total comprobado.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Tapa números de cuenta y datos personales.", "Sube unas pocas facturas y usa el prompt.", "Compara cada valor con su soporte."] },
          { titulo: "El prompt", prompt: { id: "resumen-de-gastos-p2", texto: "Pasa estas facturas a una tabla con fecha, proveedor, número, concepto, valor y categoría. Si algo no se lee, escribe ilegible y no lo completes. Avisa si hay dos con el mismo número." } },
        ],
        comprobacion: "La suma de la tabla es igual a la suma de los soportes.",
      },
      premium("Qué cambió frente al mes pasado", "Las diferencias por categoría.", ["La cuenta de cada variación.", "Las que merecen una pregunta.", "Sin causas inventadas."]),
      premium("Un cierre que se repite solo", "Fechas, plantilla y soporte en orden.", ["Hasta qué día se reciben recibos.", "La página que recibe gerencia.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "respuestas-del-equipo",
      grupo: "Servicio al cliente de tu empresa",
      titulo: "Un banco de respuestas para todo el equipo",
      trayecto: "De contestar de memoria a una sola respuesta vigente para cada pregunta",
      enfoque: "Junta lo que más preguntan, responde con su fuente y su fecha, carga las respuestas donde atiendes y actualízalas cada viernes. Si después quieres un bot, este banco es su base.",
      paraQuien: "Para equipos donde cada persona contesta algo distinto.",
      necesitas: "Tus mensajes frecuentes, un documento compartido y un chat de IA.",
      ejemplo: "En un gimnasio la recepción de la mañana y la de la tarde dan dos precios distintos. Es un caso inventado.",
    },
    [
      {
        titulo: "Junta las preguntas de verdad",
        lograr: "Las veinte preguntas que más llegan.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuántas horas al día se van en preguntas repetidas.", "Copia mensajes de una semana sin nombres ni teléfonos.", "Pega el prompt."] },
          { titulo: "El prompt", prompt: { id: "respuestas-del-equipo-p1", texto: "Agrupa estos mensajes por lo que la persona quiere saber. Ordena los grupos por cuántas veces aparecen y escribe cada pregunta con las palabras de los clientes." } },
        ],
        comprobacion: "Lee diez mensajes al azar y mira si caben en algún grupo.",
      },
      {
        titulo: "Responde con fuente y fecha",
        lograr: "Cada respuesta dice de dónde salió y quién la cuida.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Junta lista de precios, horarios y condiciones vigentes.", "Pide las respuestas con el prompt.", "Agrega a cada una la fuente, la fecha y el responsable."] },
          { titulo: "El prompt", prompt: { id: "respuestas-del-equipo-p2", texto: "Con estos DOCUMENTOS responde cada pregunta en máximo tres líneas. Di de qué documento salió. Si la respuesta no está, escribe sin respuesta. Si dos documentos se contradicen, muéstrame los dos." } },
        ],
        comprobacion: "No queda ninguna contradicción sin decidir.",
      },
      premium("Ponlas donde contestas", "El equipo responde con un toque.", ["Respuestas rápidas en WhatsApp Business o en tu correo.", "Cuándo una pregunta pasa a una persona.", "Una sola versión para todos."]),
      premium("Mantén el banco vivo", "Una rutina de quince minutos.", ["Lo que llegó y no estaba.", "Respuestas vencidas fuera.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "quejas-y-casos",
      grupo: "Servicio al cliente de tu empresa",
      titulo: "Quejas y casos que no se pierden",
      trayecto: "De acordarse de quién reclamó a un registro con plazo y cierre",
      enfoque: "Define la ficha mínima, convierte el mensaje en caso, pon prioridad y plazo, y mira cada mes qué se repite.",
      paraQuien: "Para quien recibe reclamos por chat, correo o teléfono.",
      necesitas: "Una hoja de cálculo y un chat de IA.",
      ejemplo: "Un cliente reclama un lunes, lo recibe una persona que sale de vacaciones y nadie vuelve a saber. Es un caso inventado.",
    },
    [
      {
        titulo: "La ficha mínima",
        lograr: "Un solo registro para todos.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto tiempo al día toma registrar.", "Crea las columnas número, fecha, canal, pedido, qué pasó, responsable, estado y fecha límite.", "No pidas datos que no vas a usar para resolver."] },
        ],
        comprobacion: "La ficha se llena en un minuto.",
      },
      {
        titulo: "Del mensaje al caso",
        lograr: "Cada reclamo queda escrito igual.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Pega el mensaje sin nombre, teléfono ni dirección.", "Usa el prompt.", "Confirma con el cliente lo que falte."] },
          { titulo: "El prompt", prompt: { id: "quejas-y-casos-p2", texto: "Convierte este mensaje en una ficha de caso con qué pasó, número de pedido, qué pide la persona y qué dato falta. Usa sus palabras para lo que pasó y no agregues culpas ni causas." } },
        ],
        comprobacion: "La ficha dice lo mismo que el mensaje, sin suavizarlo.",
      },
      premium("Prioridad y plazo", "Saber qué se atiende primero y antes de cuándo.", ["Qué es alta, media y baja.", "Un plazo por cada una.", "La respuesta de recibido sin prometer de más."]),
      premium("Lo que se repite", "El problema que más casos genera y qué probar.", ["Casos por tipo.", "Los vencidos primero.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "mensajes-despues-de-la-venta",
      grupo: "Servicio al cliente de tu empresa",
      titulo: "Mensajes después de la venta",
      trayecto: "De acordarse tarde a un calendario de mensajes útiles",
      enfoque: "Marca los momentos que importan después de comprar, escribe un mensaje para cada uno, deja que la hoja calcule la fecha y respeta a quien no quiere recibirlos.",
      paraQuien: "Para negocios con clientes que vuelven.",
      necesitas: "Una hoja de cálculo, tu canal de mensajes y un chat de IA.",
      ejemplo: "Un taller de bicicletas quiere recordar la revisión y solo se acuerda cuando el cliente aparece con la cadena rota. Es un caso inventado.",
    },
    [
      {
        titulo: "Los momentos que importan",
        lograr: "Máximo tres momentos con su razón.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuántas horas a la semana toman hoy estos mensajes.", "Pega el prompt.", "Quita los momentos que solo te sirven a ti."] },
          { titulo: "El prompt", prompt: { id: "mensajes-despues-de-la-venta-p1", texto: "Vendo PRODUCTO O SERVICIO. Propón los momentos después de la compra en los que un mensaje le sirve al cliente. Para cada uno di cuántos días después y qué gana la persona al recibirlo." } },
        ],
        comprobacion: "Tú agradecerías recibir cada uno.",
      },
      {
        titulo: "Un mensaje por momento",
        lograr: "Los textos listos.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Pide un mensaje corto para cada momento.", "Agrega cómo dejar de recibirlos.", "Léelos en voz alta y corrige."] },
          { titulo: "El prompt", prompt: { id: "mensajes-despues-de-la-venta-p2", texto: "Escribe un mensaje para cada momento, de máximo cuarenta palabras, con un solo pedido y una forma sencilla de decir que no quiere más mensajes. Sin urgencias inventadas." } },
        ],
        comprobacion: "Ningún mensaje asusta ni presiona.",
      },
      premium("La hoja que calcula las fechas", "Cada día ves qué toca enviar.", ["La fecha sale sola desde la entrega.", "Una vista de hoy.", "Lo enviado queda marcado."]),
      premium("Escucha las respuestas", "Saber qué mensaje sirve y cuál sobra.", ["Respuestas y bajas por mensaje.", "Un cambio a la vez.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "hojas-de-vida",
      grupo: "Talento humano de tu empresa",
      titulo: "Lee hojas de vida con los mismos criterios",
      trayecto: "De leer por impresión a comparar pruebas contra lo que el cargo pide",
      enfoque: "Escribe los criterios antes de abrir la primera hoja, quita lo que no decide, pide a la IA que cite la evidencia y decide tú. La IA no puntúa ni descarta a nadie.",
      paraQuien: "Para quien contrata y recibe muchas hojas de vida.",
      necesitas: "La descripción del cargo, la autorización de cada persona para usar sus datos y un chat de IA.",
      ejemplo: "Julia lee ochenta hojas de vida y al final del día ya no sabe qué le pidió a las primeras. Es un caso inventado.",
    },
    [
      {
        titulo: "Criterios antes de abrir la primera",
        lograr: "La lista de lo obligatorio, lo deseable y cómo se prueba.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuántas horas toma hoy una vacante.", "Pega la descripción del cargo con el prompt.", "Deja máximo tres criterios obligatorios."] },
          { titulo: "El prompt", prompt: { id: "hojas-de-vida-p1", texto: "Este es un cargo. Propón criterios obligatorios y deseables que se puedan comprobar en una hoja de vida o en una entrevista. Quita edad, género, foto, estado civil, lugar de nacimiento y adjetivos que no se pueden probar." } },
        ],
        comprobacion: "Cada criterio dice qué evidencia lo demuestra.",
      },
      {
        titulo: "Quita lo que no decide",
        lograr: "Las hojas listas para comparar con menos datos.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Confirma que cada persona autorizó el uso de sus datos para este proceso.", "Reemplaza el nombre por un código.", "Borra foto, documento, dirección, teléfono, edad y estado civil."] },
        ],
        comprobacion: "Con la hoja limpia no puedes adivinar quién es.",
      },
      premium("Una tabla de evidencias", "Ver qué cumple cada persona y dónde lo dice.", ["La frase de la hoja que respalda cada criterio.", "Lo que falta queda como pregunta.", "Sin puntajes ni descartes automáticos."]),
      premium("Entrevistas parejas", "Las mismas preguntas para todas las personas y la decisión anotada.", ["Preguntas que salen de los criterios.", "Notas con hechos que se pueden señalar.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "dudas-de-nomina",
      grupo: "Talento humano de tu empresa",
      titulo: "Un asistente para dudas de permisos y nómina",
      trayecto: "De repetir el reglamento a un asistente que lo cita y sabe cuándo callar",
      enfoque: "Reúne las reglas vigentes sin datos de nadie, decide qué contesta y qué pasa a una persona, móntalo y ponlo a prueba antes de compartirlo.",
      paraQuien: "Para quien responde las mismas dudas del equipo cada quincena.",
      necesitas: "El reglamento y las fechas de pago, y un proyecto de Claude o un Gem de Gemini.",
      ejemplo: "A Diana le preguntan diez veces al mes cuántos días antes se piden las vacaciones. Es un caso inventado.",
    },
    [
      {
        titulo: "Junta las reglas sin datos de nadie",
        lograr: "Un documento vigente y limpio.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuánto tiempo a la semana se va en estas dudas.", "Reúne reglamento, calendario de pagos y cómo pedir permisos.", "Saca salarios, documentos de identidad, incapacidades y cualquier caso de una persona."] },
        ],
        comprobacion: "El documento se podría pegar en la cartelera sin exponer a nadie.",
      },
      {
        titulo: "Qué contesta y qué no",
        lograr: "La frontera escrita.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Lista las preguntas que se repiten.", "Marca las que se responden con el documento.", "Deja para una persona lo que sea de un caso particular, un descuento, un reclamo o algo de salud."] },
        ],
        comprobacion: "Para cada pregunta que pasa a una persona está escrito a quién.",
      },
      premium("Móntalo y haz que cite", "El asistente responde con la sección del documento.", ["Instrucciones listas para copiar.", "Cita obligatoria en cada respuesta.", "A quién escribir cuando no está."]),
      premium("Ponlo a prueba y mantenlo", "Está probado antes de compartirlo.", ["Diez preguntas de prueba.", "Qué revisar cuando cambia una regla.", "El tiempo que toma ahora."]),
    ],
  ),
  camino(
    {
      slug: "induccion",
      grupo: "Talento humano de tu empresa",
      titulo: "La inducción de cada persona nueva",
      trayecto: "De explicar todo otra vez a un plan que la persona nueva sigue sola",
      enfoque: "Separa lo del primer día de lo que puede esperar, arma la guía por cargo, comprueba que aprendió y mejora el plan con cada ingreso.",
      paraQuien: "Para equipos donde cada ingreso vuelve a empezar de cero.",
      necesitas: "Lo que ya explicas, una hoja y un chat de IA.",
      ejemplo: "En una tienda la persona nueva pasa la primera semana mirando a quien tenga tiempo. Es un caso inventado.",
    },
    [
      {
        titulo: "Día uno, semana uno y mes uno",
        lograr: "Saber qué enseñar primero.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Anota cuántas horas te toma preparar un ingreso.", "Lista todo lo que explicas hoy.", "Marca qué necesita para atender su primera tarea."] },
          { titulo: "El prompt", prompt: { id: "induccion-p1", texto: "Esto es lo que le enseñamos a alguien nuevo en el cargo CARGO. Repártelo en primer día, primera semana y primer mes según lo que necesita para hacer su primera tarea sin riesgo. Pregúntame lo que no esté claro." } },
        ],
        comprobacion: "El primer día cabe sin correr.",
      },
      {
        titulo: "La guía del primer día",
        lograr: "Una página que la persona puede seguir.",
        secciones: [
          { titulo: "Paso a paso", lista: ["Pide la guía con horas y responsables.", "Agrega dónde está cada documento.", "Deja los accesos con quién los entrega, sin escribir claves."] },
          { titulo: "El prompt", prompt: { id: "induccion-p2", texto: "Arma la guía del primer día con horas, qué hace la persona, quién la acompaña y cómo sabe que terminó cada bloque. No incluyas contraseñas ni datos personales." } },
        ],
        comprobacion: "Cada bloque tiene un responsable con nombre.",
      },
      premium("Que se note que aprendió", "Una comprobación por cada tema clave.", ["Situaciones del trabajo en lugar de preguntas de memoria.", "Qué se hace si todavía no sale.", "Un material corto por tema."]),
      premium("A los treinta días", "El plan queda mejor para quien sigue.", ["Tres preguntas a la persona y tres a quien la acompañó.", "Lo que sobró y lo que faltó.", "El tiempo que toma ahora."]),
    ],
  ),
];
