// Lugares a los que puede ir una persona después de Entrar. Textos del tablero 5.2 del lienzo.
export interface Destino {
  tipo: "Persona" | "Equipo" | "Cliente";
  titulo: string;
  texto: string;
  boton: string;
  href: string;
}

// Sin equipos ni portal, una persona solo tiene su cuenta. Por la puerta de empresas la cuenta no cuenta.
export const destinos = (equipos: string[], clientes: string[], soloEmpresas: boolean): Destino[] => {
  const lista: Destino[] = [];
  if (!soloEmpresas) {
    lista.push({ tipo: "Persona", titulo: "Mi cuenta", texto: "Tus caminos, tu avance y tus invitaciones.", boton: "Ir a mi cuenta", href: "/v2/mi-cuenta" });
  }
  if (equipos.length) {
    lista.push({ tipo: "Equipo", titulo: equipos.length === 1 ? equipos[0] : "Tus equipos", texto: "El proyecto guiado y, si lideras, el avance del equipo.", boton: "Ir a mi equipo", href: "/equipo" });
  }
  if (clientes.length) {
    lista.push({ tipo: "Cliente", titulo: clientes.length === 1 ? clientes[0] : "Portal de clientes", texto: "Fases, entregables y decisiones de tu proyecto.", boton: "Ir al portal", href: "/portal" });
  }
  return lista;
};
