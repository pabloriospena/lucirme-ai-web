// Destapa el papelito y guarda lo que la persona quiere. Sin medición.
const papel = document.querySelector<HTMLElement>("[data-papel]");
if (papel) {
  const clave = papel.dataset.clave!;
  const mandar = (ruta: string, datos: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ clave, ...datos })) f.set(k, v);
    return fetch(ruta, { method: "POST", body: f });
  };
  papel.querySelector("[data-ver-papel]")!.addEventListener("click", (ev) => {
    (ev.currentTarget as HTMLElement).hidden = true;
    papel.querySelector<HTMLElement>("[data-resultado]")!.hidden = false;
    mandar("/api/temporada/abrir", {}).catch(() => {});
  });
  const form = papel.querySelector<HTMLFormElement>("[data-deseos]")!;
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const aviso = form.querySelector<HTMLElement>("[data-error]")!;
    const boton = form.querySelector<HTMLButtonElement>("button")!;
    boton.disabled = true;
    const r = await mandar("/api/temporada/deseos", { deseos: (form.elements.namedItem("deseos") as HTMLTextAreaElement).value }).catch(() => undefined);
    aviso.textContent = r?.ok ? "" : "No pudimos guardarlo. Intenta de nuevo.";
    boton.textContent = r?.ok ? "Guardado" : "Guardar lo que quiero";
    boton.disabled = false;
  });
  form.addEventListener("input", () => { form.querySelector<HTMLButtonElement>("button")!.textContent = "Guardar lo que quiero"; });
}
