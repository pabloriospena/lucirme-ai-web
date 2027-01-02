// Navegador de Los primeros 10: pasar de un paso a otro, guardar el negocio y sus fotos, elegir redes, bajar las
// imágenes, copiar el texto y el enlace, y mandar las pruebas. Medición: impulsor_*, sin textos, enlaces ni nombres.
import { reducir } from "./temporada/fotos.ts";

const pagina = document.querySelector<HTMLElement>("[data-impulsores]");
if (pagina) {
  // negocio_codigo es el negocio que está haciendo los pasos. impulsor_codigo (del sitio) es el negocio por cuyo enlace llegó la visita.
  let negocioCodigo = pagina.dataset.codigo ?? "";
  const medir = (nombre: string, datos: Record<string, unknown> = {}) =>
    (window as any).posthog?.capture(nombre, { ...(negocioCodigo && { negocio_codigo: negocioCodigo }), ...datos });
  medir("impulsor_pagina_vista", { estado: pagina.dataset.estado || "sin-ficha" });
  pagina.querySelectorAll<HTMLElement>("[data-medir]").forEach((el) => el.addEventListener("click", () => medir(el.dataset.medir!)));

  // Cada paso es una pantalla. La dirección dice cuál, así Atrás del celular funciona.
  const pantallas = [...pagina.querySelectorAll<HTMLElement>("[data-pantalla]")];
  const mostrar = (subir: boolean) => {
    const pedida = location.hash.slice(1);
    const nombre = pantallas.some((p) => p.dataset.pantalla === pedida) ? pedida : pagina.dataset.paso!;
    pantallas.forEach((p) => (p.hidden = p.dataset.pantalla !== nombre));
    medir("impulsor_paso_visto", { paso: nombre });
    if (subir) window.scrollTo({ top: 0 });
  };
  window.addEventListener("hashchange", () => mostrar(true));
  if (pantallas.length > 0) mostrar(false);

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
  const seguir = (paso: string) => {
    history.replaceState(null, "", `#${paso}`);
    location.reload();
  };
  const subirFoto = async (n: string, archivo: File) => {
    const form = new FormData();
    form.set("n", n);
    form.set("foto", await reducir(archivo), "foto.jpg");
    const r = await (await fetch("/api/impulsor-foto", { method: "POST", body: form })).json();
    if (!r.ok) throw new Error(r.error);
  };
  const partes = (form: HTMLFormElement) => {
    const boton = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
    const aviso = form.querySelector<HTMLElement>("[data-aviso]")!;
    aviso.textContent = "";
    return { boton, aviso };
  };
  const fallo = (d: any, boton: HTMLButtonElement, aviso: HTMLElement) => {
    boton.disabled = false;
    if (d.campo) {
      marcar(d.campo, true);
      campo(d.campo)?.focus();
      if (d.campo === "redes") pagina.querySelector<HTMLInputElement>("input[name=red]")?.focus();
    } else aviso.textContent = d.error || NO;
  };

  const negocio = pagina.querySelector<HTMLFormElement>("[data-negocio]");
  negocio?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const { boton, aviso } = partes(negocio);
    const nombres = ["nombre", "vende", "enlace", "instagram"];
    [...nombres, "autorizo"].forEach((n) => marcar(n, false));
    const datos = Object.fromEntries(nombres.map((n) => [n, campo(n)?.value ?? ""]));
    boton.disabled = true;
    const d = await enviar({ accion: "negocio", ...datos, autorizo: campo("autorizo")?.checked === true });
    if (!d.ok) return fallo(d, boton, aviso);
    const input = campo("fotos");
    const fotos = [...(input?.files ?? [])].slice(0, Number(input?.dataset.maximo ?? 4));
    for (const [n, archivo] of fotos.entries()) {
      aviso.textContent = `Subiendo la foto ${n + 1} de ${fotos.length}.`;
      try {
        await subirFoto(String(n), archivo);
      } catch {
        aviso.textContent = "Tu negocio quedó guardado, pero una foto no subió. Vuelve a elegirlas y guarda de nuevo.";
        boton.disabled = false;
        return;
      }
    }
    negocioCodigo = d.codigo || negocioCodigo;
    medir("impulsor_negocio_guardado", { fotos: fotos.length, lista_de_espera: Boolean(d.espera) });
    seguir(d.espera ? "negocio" : "redes");
  });

  pagina.querySelectorAll<HTMLAnchorElement>("[data-seguir]").forEach((a) => a.addEventListener("click", () => medir("impulsor_seguir_tocado", { red: a.dataset.seguir })));

  const redes = pagina.querySelector<HTMLFormElement>("[data-redes]:not([data-prueba])");
  redes?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const { boton, aviso } = partes(redes);
    ["sigue", "redes"].forEach((n) => marcar(n, false));
    const elegidas = [...redes.querySelectorAll<HTMLInputElement>("input[name=red]:checked")].map((i) => i.value);
    boton.disabled = true;
    const d = await enviar({ accion: "redes", redes: elegidas, sigue: campo("sigue")?.checked === true });
    if (!d.ok) return fallo(d, boton, aviso);
    medir("impulsor_redes_elegidas", { redes: elegidas, cuantas: elegidas.length });
    seguir("publica");
  });

  const prueba = pagina.querySelector<HTMLFormElement>("[data-prueba]");
  prueba?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const { boton, aviso } = partes(prueba);
    const elegidas = prueba.dataset.redes!.split(",");
    ["captura", ...elegidas.map((r) => `post-${r}`)].forEach((n) => marcar(n, false));
    const captura = campo("captura");
    const archivo = captura?.files?.[0];
    if (captura && !archivo && prueba.dataset.conCaptura !== "1") {
      marcar("captura", true);
      captura.focus();
      return;
    }
    boton.disabled = true;
    if (archivo) {
      aviso.textContent = "Subiendo tu captura.";
      try {
        await subirFoto("captura", archivo);
        prueba.dataset.conCaptura = "1";
        aviso.textContent = "";
      } catch {
        aviso.textContent = "La captura no subió. Prueba con otra en JPG o PNG.";
        boton.disabled = false;
        return;
      }
    }
    const d = await enviar({ accion: "publicaciones", posts: Object.fromEntries(elegidas.map((r) => [r, campo(`post-${r}`)?.value ?? ""])) });
    if (!d.ok) {
      fallo(d, boton, aviso);
      if (d.error) aviso.textContent = d.error;
      return;
    }
    medir("impulsor_publicaciones_enviadas", { redes: elegidas });
    seguir("listo");
  });

  pagina.querySelector<HTMLButtonElement>("[data-retirar]")?.addEventListener("click", async () => {
    if (!window.confirm("¿Retirar tu ficha? Se borran tus fotos y tu cupo queda libre.")) return;
    const d = await enviar({ accion: "retirar" });
    if (d.ok) { medir("impulsor_retirado"); history.replaceState(null, "", location.pathname); location.reload(); }
  });

  pagina.querySelectorAll<HTMLButtonElement>("[data-copiar]").forEach((boton) =>
    boton.addEventListener("click", async () => {
      const que = boton.dataset.copiar!;
      const aviso = boton.parentElement!.querySelector<HTMLElement>("[data-aviso-copia]")!;
      try {
        await navigator.clipboard.writeText(que === "texto" ? pagina.dataset.texto! : pagina.dataset.enlace!);
        aviso.textContent = "Copiado.";
      } catch {
        aviso.textContent = "Mantén presionado el texto para copiarlo.";
      }
      medir(que === "texto" ? "impulsor_texto_copiado" : "impulsor_enlace_copiado");
    }),
  );

  // Compartir de la ficha propia. En la vitrina de /comunidad lo hace esa página.
  pagina.querySelectorAll<HTMLButtonElement>("[data-compartir]").forEach((b) =>
    b.addEventListener("click", async () => {
      const url = new URL(b.dataset.compartir!, location.origin).href;
      const aviso = b.closest("li")?.querySelector<HTMLElement>("[data-aviso-proyecto]");
      try {
        if (navigator.share) await navigator.share({ text: b.dataset.mensaje, url });
        else {
          await navigator.clipboard.writeText(`${b.dataset.mensaje} ${url}`);
          if (aviso) aviso.textContent = "Copiado.";
        }
        medir("impulsor_ficha_compartida");
      } catch {}
    }),
  );

  // En el celular se abre la hoja de compartir, que deja guardar la imagen en las fotos. Si no, se descarga.
  pagina.querySelectorAll<HTMLButtonElement>("[data-bajar]").forEach((boton) => {
    let archivo: File | undefined;
    const traer = async () => {
      archivo ??= new File([await (await fetch(boton.dataset.bajar!)).blob()], boton.dataset.nombre!, { type: "image/png" });
      return archivo;
    };
    boton.addEventListener("click", async () => {
      medir(boton.dataset.evento!);
      const aviso = pagina.querySelector<HTMLElement>("[data-pantalla]:not([hidden]) [data-aviso-imagen]");
      if (aviso) aviso.textContent = "";
      try {
        const f = await traer();
        if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) {
          await navigator.share({ files: [f] });
          return;
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f);
        a.download = f.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } catch (e) {
        if ((e as Error)?.name !== "AbortError" && aviso) aviso.textContent = "Mantén presionada la imagen para guardarla.";
      }
    });
  });
}
