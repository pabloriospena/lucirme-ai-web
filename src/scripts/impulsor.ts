// Navegador de Los primeros 10: guardar el negocio y sus fotos, copiar el enlace, descargar la imagen y mandar las
// pruebas. Medición: impulsor_*, sin textos, enlaces ni nombres.
import { reducir } from "./temporada/fotos.ts";

const pagina = document.querySelector<HTMLElement>("[data-impulsores]");
if (pagina) {
  const medir = (nombre: string, datos: Record<string, unknown> = {}) => (window as any).posthog?.capture(nombre, datos);
  medir("impulsor_pagina_vista", { estado: pagina.dataset.estado || "sin-ficha" });
  pagina.querySelectorAll<HTMLElement>("[data-medir]").forEach((el) => el.addEventListener("click", () => medir(el.dataset.medir!)));

  const NO = "No pudimos guardarlo. Intenta de nuevo.";
  const enviar = async (cuerpo: Record<string, unknown>) => {
    try {
      const r = await fetch("/api/impulsor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
      return await r.json();
    } catch {
      return { ok: false, error: NO };
    }
  };
  const marcar = (n: string, mal: boolean) => {
    document.getElementById(`imp-${n}`)?.setAttribute("aria-invalid", mal ? "true" : "false");
    const e = document.getElementById(`imp-${n}-error`);
    e?.classList.toggle("hidden", !mal);
    if (n === "autorizo") e?.classList.toggle("flex", mal);
  };
  const campo = (n: string) => document.getElementById(`imp-${n}`) as HTMLInputElement | null;
  const recargar = (ancla: string) => {
    location.hash = ancla;
    location.reload();
  };

  const negocio = pagina.querySelector<HTMLFormElement>("[data-negocio]");
  negocio?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const boton = negocio.querySelector<HTMLButtonElement>("button[type=submit]")!;
    const aviso = negocio.querySelector<HTMLElement>("[data-aviso]")!;
    const nombres = ["nombre", "vende", "paraQuien", "enlace", "instagram"];
    [...nombres, "autorizo"].forEach((n) => marcar(n, false));
    aviso.textContent = "";
    const datos = Object.fromEntries(nombres.map((n) => [n, campo(n)?.value ?? ""]));
    boton.disabled = true;
    const d = await enviar({ accion: "negocio", ...datos, autorizo: campo("autorizo")?.checked === true });
    if (!d.ok) {
      boton.disabled = false;
      if (d.campo) { marcar(d.campo, true); campo(d.campo)?.focus(); }
      else aviso.textContent = d.error || NO;
      return;
    }
    const input = campo("fotos");
    const fotos = [...(input?.files ?? [])].slice(0, Number(input?.dataset.maximo ?? 4));
    for (const [n, archivo] of fotos.entries()) {
      aviso.textContent = `Subiendo la foto ${n + 1} de ${fotos.length}.`;
      try {
        const form = new FormData();
        form.set("n", String(n));
        form.set("foto", await reducir(archivo), "foto.jpg");
        const r = await (await fetch("/api/impulsor-foto", { method: "POST", body: form })).json();
        if (!r.ok) throw new Error(r.error);
      } catch {
        aviso.textContent = "Tu negocio quedó guardado, pero una foto no subió. Vuelve a elegirlas y guarda de nuevo.";
        boton.disabled = false;
        return;
      }
    }
    medir("impulsor_negocio_guardado", { fotos: fotos.length });
    recargar("pasos");
  });

  const publicaciones = pagina.querySelector<HTMLFormElement>("[data-publicaciones]");
  publicaciones?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const boton = publicaciones.querySelector<HTMLButtonElement>("button[type=submit]")!;
    const aviso = publicaciones.querySelector<HTMLElement>("[data-aviso]")!;
    ["post", "historia"].forEach((n) => marcar(n, false));
    aviso.textContent = "";
    boton.disabled = true;
    const d = await enviar({ accion: "publicaciones", post: campo("post")!.value, historia: campo("historia")!.checked });
    if (!d.ok) {
      boton.disabled = false;
      if (d.campo) { marcar(d.campo, true); campo(d.campo)?.focus(); }
      else aviso.textContent = d.error || NO;
      return;
    }
    medir("impulsor_publicaciones_enviadas");
    recargar("");
  });

  pagina.querySelector<HTMLButtonElement>("[data-retirar]")?.addEventListener("click", async () => {
    if (!window.confirm("¿Retirar tu ficha? Se borran tus fotos y tu cupo queda libre.")) return;
    const d = await enviar({ accion: "retirar" });
    if (d.ok) { medir("impulsor_retirado"); recargar(""); }
  });

  pagina.querySelector<HTMLButtonElement>("[data-copiar]")?.addEventListener("click", async () => {
    const aviso = pagina.querySelector<HTMLElement>("[data-aviso-enlace]")!;
    try {
      await navigator.clipboard.writeText(pagina.dataset.enlace!);
      aviso.textContent = "Copiado.";
    } catch {
      aviso.textContent = "Mantén presionado el enlace para copiarlo.";
    }
    medir("impulsor_enlace_copiado");
  });

  // La imagen para la historia, que también es la insignia.
  const imagen = (nombre: string) => {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1920;
    const g = c.getContext("2d")!;
    g.fillStyle = "#04786e";
    g.fillRect(0, 0, c.width, c.height);
    g.textAlign = "center";
    const renglones = (texto: string, y: number, tamano: number, color: string, peso = 800) => {
      g.fillStyle = color;
      g.font = `${peso} ${tamano}px Inter, system-ui, sans-serif`;
      const palabras = texto.split(" ");
      let linea = "";
      for (const p of palabras) {
        const prueba = linea ? `${linea} ${p}` : p;
        if (g.measureText(prueba).width > 900 && linea) {
          g.fillText(linea, 540, y);
          y += tamano * 1.2;
          linea = p;
        } else linea = prueba;
      }
      g.fillText(linea, 540, y, 940);
      return y + tamano * 1.2;
    };
    let y = renglones("Apoyo aprender con IA", 620, 110, "#ffffff");
    y = renglones(nombre, y + 80, 72, "#ffe2cf", 700);
    renglones("Entra a lucirme.com y regístrate gratis", y + 160, 46, "#ffffff", 600);
    renglones("@lucirmeai", 1760, 44, "#d6f2ee", 600);
    return c;
  };
  pagina.querySelector<HTMLButtonElement>("[data-imagen]")?.addEventListener("click", () => {
    imagen(pagina.dataset.nombre || "Mi negocio").toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "apoyo-aprender-con-ia.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, "image/png");
    medir("impulsor_imagen_descargada");
  });
}
