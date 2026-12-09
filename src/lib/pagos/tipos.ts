// Contrato de un proveedor de pago. Para sumar otro (Polar, Wompi) se escribe un archivo que cumpla esto
// y se agrega en proveedores.ts y productos.ts. Los accesos y las compras no cambian.
export interface EventoPago {
  tipo: "aprobada" | "revertida";
  email: string;
  transaccion: string;
  productoId: string;
  /** Solo Wompi: la referencia del cobro y lo que se pagó, en centavos. */
  referencia?: string;
  montoCentavos?: number;
}

export interface ProveedorPago {
  id: string;
  nombre: string;
  /** false si falta la clave en Vercel. */
  configurado(): boolean;
  /** Comprueba que el aviso venga del proveedor. Recibe el cuerpo sin procesar, para los que firman el contenido. */
  autentico(headers: Headers, cuerpo: string): boolean;
  /** null cuando el aviso no cambia ningún acceso. */
  leer(cuerpo: unknown): EventoPago | null;
}
