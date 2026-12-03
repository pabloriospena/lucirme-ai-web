// Páginas que el chatbot puede leer. Vite empaqueta su texto en la función del servidor al desplegar.
// IMPORTANTE: scripts/verificar-chat.mjs lee estos patrones y falla el build si alguno deja entrar algo de clientes o empresas.
import { crearIndice } from "./chat-buscar.js";
import { construirTrozos } from "./chat-indice.ts";

const PAGINAS = import.meta.glob(
  [
    "../pages/recursos/*.astro",
    "../pages/ruta-*/**/*.astro",
    "!../pages/recursos/_*.astro",
    "!../pages/ruta-*/kit.astro",
    "!../pages/ruta-*/**/_*.astro",
  ],
  { query: "?raw", import: "default", eager: true }
) as Record<string, string>;


let cache: ReturnType<typeof crearIndice> | null = null;
export function indiceChat() {
  return (cache ??= crearIndice(construirTrozos(PAGINAS)));
}
