// Tipos de los pasos escritos en datos para los caminos nuevos (Presentaciones, Carrera profesional y los que siguen).
export interface Prompt {
  id: string;
  texto: string;
  /** Pregunta de cada hueco, por su clave, cuando el nombre solo no la explica. */
  etiquetas?: Record<string, string>;
}

export interface Tabla {
  cabeceras: string[];
  filas: string[][];
}

export interface Seccion {
  titulo?: string;
  parrafos?: string[];
  lista?: string[];
  prompt?: Prompt;
  tabla?: Tabla;
}

export interface PasoGuiadoDatos {
  numero: number;
  slug: string;
  titulo: string;
  lograr: string;
  porque?: string;
  secciones: Seccion[];
  ejemplo?: string;
  comprobacion?: string;
  /** Nombre del laboratorio de este paso. Se construye en la tarea de laboratorios, hasta entonces se avisa que abre pronto. */
  laboratorio?: string;
  /** Paso que solo abre Premium. */
  soloPremium?: boolean;
  /** Paso gratis cuyo texto vive en la base (contenido_pago). */
  textoEnBase?: boolean;
  /** Lo que ve quien no tiene Premium, en vez del texto del paso, que vive en la base. */
  adelanto?: string[];
}
