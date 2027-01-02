// Laboratorios en el navegador: enviar, mostrar el resultado editable, copiar y descargar.
// Todo lo que viene de la IA se escribe con textContent o value, nunca como HTML.

type Seccion = { titulo: string; lineas: string[] };

const BOTON = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-[0.8px] border-v2-control bg-v2-fondo px-5 text-sm font-bold text-v2-accion";
const CAMPO = "w-full rounded-xl border-[0.8px] border-v2-control bg-v2-fondo px-4 py-3 text-sm leading-6 text-v2-texto";
const CAJA = "flex flex-col gap-2 rounded-2xl border-[0.8px] border-v2-borde bg-v2-superficie p-5";
const TITULO = "text-base font-bold text-v2-texto";

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, clase = "", texto?: string) => {
  const n = document.createElement(tag);
  if (clase) n.className = clase;
  if (texto !== undefined) n.textContent = texto;
  return n;
};
const boton = (texto: string, al: (b: HTMLButtonElement) => void) => {
  const b = el("button", BOTON, texto);
  b.type = "button";
  b.addEventListener("click", () => al(b));
  return b;
};
const area = (ruta: string, valor: string, etiqueta: string) => {
  const t = el("textarea", CAMPO);
  t.value = valor;
  t.dataset.ruta = ruta;
  t.setAttribute("aria-label", etiqueta);
  t.rows = Math.min(14, Math.max(1, valor.split("\n").reduce((n, l) => n + Math.ceil((l.length || 1) / 70), 0)));
  return t;
};
const copiar = (texto: () => string) =>
  boton("Copiar", (b) => {
    navigator.clipboard?.writeText(texto()).then(() => {
      b.textContent = "Copiado";
      setTimeout(() => (b.textContent = "Copiar"), 2000);
    }).catch(() => (b.textContent = "Selecciona el texto y cópialo"));
  });

const bajar = (nombre: string, contenido: Blob) => {
  const a = el("a");
  a.href = URL.createObjectURL(contenido);
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// Una celda que empieza por = + - @ se abre como fórmula en Sheets y Excel: se le antepone un apóstrofo.
const celda = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
};
const csv = (filas: unknown[][]) => new Blob(["\ufeff" + filas.map((f) => f.map(celda).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });

const video = [["guion", "Guion"], ["pantalla", "Texto en pantalla"], ["promptImagen", "Prompt de imagen"], ["promptVideo", "Prompt de video"], ["comando", "Comando de Atajos visuales"]];
const vacante = [["porque", "Por qué"], ["mejor", "Lo que mejor cumples"], ["prueba", "Lo que lo prueba en tu CV"], ["faltan", "Lo que falta"], ["mensaje", "Mensaje para quien contrata"], ["preguntas", "Preguntas para ensayar"]];
const comoLineas = (v: unknown) => (Array.isArray(v) ? v.map(String) : String(v ?? "").split("\n"));

/** El resultado como secciones de texto, para Markdown, Word y PDF. */
const secciones = (tipo: string, r: any): Seccion[] => {
  if (tipo === "bloques") return r.bloques.map((b: any) => ({ titulo: b.titulo, lineas: comoLineas(b.texto) }));
  if (tipo === "diapositivas") {
    return [
      ...r.diapositivas.map((d: any, i: number) => ({ titulo: `${i + 1}. ${d.titulo}`, lineas: [...d.ideas.map((x: string) => `- ${x}`), `Dato. ${d.dato}`, ...(d.nota ? [`Lo que dices. ${d.nota}`] : [])] })),
      { titulo: "Preguntas difíciles", lineas: r.preguntas.flatMap((q: string, i: number) => (r.respuestas?.[i] ? [q, `Respuesta. ${r.respuestas[i]}`] : [q])) },
      ...(r.resumen ? [{ titulo: "Resumen para enviar", lineas: comoLineas(r.resumen) }] : []),
    ];
  }
  if (tipo === "video") {
    return r.bloques.map((b: any, i: number) => ({ titulo: `Bloque ${i + 1}, ${b.tiempo}`, lineas: video.filter(([k]) => b[k]).flatMap(([k, n]) => [`${n}. ${b[k]}`]) }));
  }
  if (tipo === "plan") {
    return [
      { titulo: "Lo que más se repite", lineas: r.requisitos.map((x: string) => `- ${x}`) },
      ...r.semanas.map((s: any, i: number) => ({ titulo: `Semana ${i + 1}. ${s.meta}`, lineas: [`Practica. ${s.practicar}`, `Recurso. ${s.recurso}`, `Comprueba. ${s.comprobar}`] })),
    ];
  }
  return [];
};

const markdown = (titulo: string, s: Seccion[]) => `# ${titulo}\n\n${s.map((x) => `## ${x.titulo}\n\n${x.lineas.join("\n")}`).join("\n\n")}\n`;

const word = async (nombre: string, titulo: string, s: Seccion[]) => {
  const { Document, Packer, Paragraph, HeadingLevel } = await import("docx");
  const doc = new Document({
    sections: [{ children: [new Paragraph({ text: titulo, heading: HeadingLevel.TITLE }), ...s.flatMap((x) => [new Paragraph({ text: x.titulo, heading: HeadingLevel.HEADING_1 }), ...x.lineas.map((l) => new Paragraph(l))])] }],
  });
  bajar(nombre, await Packer.toBlob(doc));
};

const pdf = async (nombre: string, titulo: string, s: Seccion[]) => {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 20;
  const escribir = (texto: string, tam: number, negrita = false) => {
    doc.setFontSize(tam);
    doc.setFont("helvetica", negrita ? "bold" : "normal");
    for (const linea of doc.splitTextToSize(texto, 174) as string[]) {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(linea, 18, y);
      y += tam * 0.5;
    }
    y += 2;
  };
  escribir(titulo, 16, true);
  for (const x of s) { y += 2; escribir(x.titulo, 12, true); x.lineas.forEach((l) => escribir(l, 10)); }
  bajar(nombre, doc.output("blob"));
};

const powerpoint = async (nombre: string, r: any) => {
  const { default: Pptx } = await import("pptxgenjs");
  const p = new Pptx();
  p.layout = "LAYOUT_16x9";
  r.diapositivas.forEach((d: any) => {
    const s = p.addSlide();
    s.addText(d.titulo, { x: 0.5, y: 0.4, w: 9, h: 1.2, fontSize: 28, bold: true, valign: "top" });
    if (d.ideas.length) s.addText(d.ideas.map((t: string) => ({ text: t, options: { bullet: true, breakLine: true } })), { x: 0.5, y: 1.8, w: 9, h: 2.6, fontSize: 18, valign: "top" });
    s.addNotes([d.nota, `Dato. ${d.dato}`].filter(Boolean).join("\n\n"));
  });
  await p.writeFile({ fileName: nombre });
};

const iniciar = (raiz: HTMLElement) => {
  const datos = JSON.parse(raiz.querySelector("[data-lab-datos]")!.textContent || "{}");
  const $ = <T extends HTMLElement>(s: string) => raiz.querySelector(s) as T;
  const form = $<HTMLFormElement>("[data-lab-form]");
  const salida = $("[data-lab-salida]");
  const estado = $("[data-lab-estado]");
  // Resultados de esta visita y los guardados. Sirven para la hoja de vacantes y para comparar entrevistas.
  const items: any[] = (datos.guardados || []).map((g: any) => g.resultado);
  let actual: { resultado: any; id?: string; titulo: string } | undefined;
  let iniciado = false;
  let ocupado = false;

  const medir = (evento: string, extra: object = {}) => (window as any).posthog?.capture(evento, { camino: datos.camino, laboratorio: datos.slug, ...extra });
  const decir = (texto: string, error = false) => {
    estado.textContent = texto;
    estado.classList.toggle("text-v2-error", error);
  };

  form?.addEventListener("input", () => { if (!iniciado) { iniciado = true; medir("laboratorio_iniciado"); } });
  raiz.querySelectorAll("[data-lab-desbloqueo]").forEach((a) => a.addEventListener("click", () => medir("laboratorio_desbloqueo_click")));
  const otra = $("[data-lab-otra-fuente]");
  otra?.addEventListener("click", () => {
    raiz.querySelector<HTMLElement>("[data-lab-fuente][hidden]")?.removeAttribute("hidden");
    if (!raiz.querySelector("[data-lab-fuente][hidden]")) otra.setAttribute("hidden", "");
  });

  const leer = () => {
    const e: Record<string, unknown> = {};
    for (const x of datos.entradas) {
      if (x.tipo === "varias") e[x.clave] = [...form.querySelectorAll<HTMLInputElement>(`input[name="${x.clave}"]:checked`)].map((i) => i.value);
      else if (x.tipo === "fuentes") {
        e[x.clave] = [...form.querySelectorAll("[data-lab-fuente]")].map((f) => ({ nombre: f.querySelector("input")!.value, texto: f.querySelector("textarea")!.value })).filter((f) => f.texto.trim());
      } else e[x.clave] = (form.elements.namedItem(x.clave) as HTMLInputElement).value.trim();
    }
    return e;
  };
  const falta = (e: Record<string, unknown>) => datos.entradas.find((x: any) => !x.opcional && (e[x.clave] as any).length === 0);

  const ERRORES: Record<string, string> = {
    limite: "Ya usaste los 3 intentos de hoy. Mañana vuelves a tener 3.",
    "sin-sesion": "Entra con tu cuenta para usar el laboratorio.",
    ia: "No pudimos generar el resultado. Tu texto sigue aquí, intenta de nuevo.",
    bloqueado: "Esta parte no está abierta en tu cuenta.",
  };
  const enviar = async (cuerpo: any, mensaje: string) => {
    if (ocupado) return null;
    ocupado = true;
    raiz.setAttribute("aria-busy", "true");
    decir(mensaje);
    try {
      const r = await fetch("/api/laboratorios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lab: datos.slug, ...cuerpo }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        decir(d.error === "falta" ? `Falta completar. ${d.campo}` : d.error === "faltan" ? `Necesitas al menos ${d.minimo} guardados.` : ERRORES[d.error] || d.error || ERRORES.ia, true);
        return null;
      }
      decir([d.puntos ? `Sumaste ${d.puntos} Luquitas.` : "", d.id ? "Guardado en Mi cuenta." : "", typeof d.quedan === "number" ? `Te quedan ${d.quedan} intentos hoy.` : ""].filter(Boolean).join(" "));
      return d;
    } catch {
      decir(ERRORES.ia, true);
      return null;
    } finally {
      ocupado = false;
      raiz.removeAttribute("aria-busy");
    }
  };

  /** Lee lo editado en pantalla de vuelta al resultado. */
  const editado = () => {
    const r = structuredClone(actual!.resultado);
    salida.querySelectorAll<HTMLTextAreaElement>("textarea[data-ruta]").forEach((t) => {
      const partes = t.dataset.ruta!.split(".");
      const ultima = partes.pop()!;
      const obj = partes.reduce((o: any, k) => o[k], r);
      obj[ultima] = Array.isArray(obj[ultima]) ? t.value.split("\n").map((x) => x.trim()).filter(Boolean) : t.value;
    });
    return r;
  };

  const descargar = async (formato: string, r: any) => {
    const nombre = `${datos.slug}.${formato}`;
    const s = secciones(datos.tipo, r);
    if (formato === "md") bajar(nombre, new Blob([markdown(datos.nombre, s)], { type: "text/markdown;charset=utf-8" }));
    else if (formato === "docx") await word(nombre, datos.nombre, s);
    else if (formato === "pdf") await pdf(nombre, datos.nombre, s);
    else if (formato === "pptx") await powerpoint(nombre, r);
    else if (datos.tipo === "hallazgos") {
      bajar("hallazgos.csv", csv([["Hallazgo", "Cita", "Entrevista", "Tema", "Cita comprobada"], ...r.hallazgos.map((h: any) => [h.hallazgo, h.cita, h.entrevista, h.tema, h.enTexto ? "Sí" : "No"])]));
    } else {
      const filas = items.map((v) => (v === actual!.resultado ? r : v));
      bajar("mi-busqueda.csv", csv([["Empresa", "Cargo", "Encaje", "Lo que falta", "Mensaje", "Estado"], ...filas.map((v) => [v.empresa, v.cargo, v.encaje, (v.faltan || []).join(". "), v.mensaje, "Por aplicar"])]));
    }
    medir("laboratorio_descargado", { formato });
  };

  const ETIQUETAS: Record<string, string> = { md: "Descargar .md", docx: "Descargar Word", pptx: "Descargar .pptx", csv: "Descargar .csv", pdf: "Descargar PDF" };

  const mostrar = () => {
    const r = actual!.resultado;
    salida.replaceChildren();
    const h = el("h3", "text-[22px] font-bold text-v2-texto", "Tu resultado");
    h.tabIndex = -1;
    salida.append(h);

    if (datos.tipo === "bloques") {
      r.bloques.forEach((b: any, i: number) => {
        const caja = el("div", CAJA);
        const t = area(`bloques.${i}.texto`, b.texto, b.titulo);
        caja.append(el("h4", TITULO, b.titulo), t, copiar(() => t.value));
        salida.append(caja);
      });
    } else if (datos.tipo === "diapositivas") {
      if (r.mensajes.length) {
        const caja = el("fieldset", CAJA);
        caja.append(el("legend", TITULO, "Mensaje central. La estructura usa el primero"));
        r.mensajes.forEach((m: string, i: number) => {
          const l = el("label", "flex items-start gap-3 text-sm leading-6 text-v2-texto");
          const c = el("input", "mt-1.5");
          c.type = "radio"; c.name = `${datos.slug}-mensaje`; c.value = m; c.checked = i === 0;
          l.append(c, el("span", "", m));
          caja.append(l);
        });
        caja.append(boton("Armar con el mensaje elegido", async () => {
          const elegido = caja.querySelector<HTMLInputElement>("input:checked")!.value;
          const d = await enviar({ accion: "generar", entradas: leer(), mensajeElegido: elegido, id: actual!.id }, "Armando las diapositivas. Toma unos segundos.");
          if (d) recibir(d, actual!.titulo);
        }));
        // Sin las notas a la vista no se puede volver a generar, por ejemplo al abrir uno guardado.
        if (!falta(leer())) salida.append(caja);
      }
      r.diapositivas.forEach((d: any, i: number) => {
        const caja = el("div", CAJA);
        caja.append(el("h4", TITULO, `Diapositiva ${i + 1}`), area(`diapositivas.${i}.titulo`, d.titulo, `Título ${i + 1}`), area(`diapositivas.${i}.ideas`, d.ideas.join("\n"), `Ideas ${i + 1}`), el("p", "text-xs font-bold text-v2-suave", "Dato que la respalda"), area(`diapositivas.${i}.dato`, d.dato, `Dato ${i + 1}`));
        if (d.nota !== undefined) caja.append(el("p", "text-xs font-bold text-v2-suave", "Lo que dices"), area(`diapositivas.${i}.nota`, d.nota, `Notas ${i + 1}`));
        salida.append(caja);
      });
      const q = el("div", CAJA);
      q.append(el("h4", TITULO, "Las preguntas más difíciles"), area("preguntas", r.preguntas.join("\n"), "Preguntas"));
      salida.append(q);
      if (r.respuestas?.length) {
        const c = el("div", CAJA);
        c.append(el("h4", TITULO, "Respuestas cortas, en el mismo orden"), area("respuestas", r.respuestas.join("\n"), "Respuestas"));
        salida.append(c);
      }
      if (r.resumen !== undefined) {
        const c = el("div", CAJA);
        const t = area("resumen", r.resumen, "Resumen para enviar");
        c.append(el("h4", TITULO, "Resumen para enviar"), t, copiar(() => t.value));
        salida.append(c);
      }
    } else if (datos.tipo === "video") {
      let palabras = 0;
      r.bloques.forEach((b: any, i: number) => {
        palabras += b.guion.split(/\s+/).filter(Boolean).length;
        const caja = el("div", CAJA);
        caja.append(el("h4", TITULO, `Bloque ${i + 1}, ${b.tiempo}`));
        video.filter(([k]) => b[k]).forEach(([k, n]) => {
          const t = area(`bloques.${i}.${k}`, b[k], `${n} ${i + 1}`);
          caja.append(el("p", "text-xs font-bold text-v2-suave", n), t);
        });
        caja.append(copiar(() => [...caja.querySelectorAll("textarea")].map((t) => t.value).join("\n\n")));
        salida.append(caja);
      });
      salida.append(el("p", "text-sm text-v2-cuerpo", `Leído en voz alta dura cerca de ${Math.round(palabras / 2.5)} segundos.`));
    } else if (datos.tipo === "hallazgos") {
      r.hallazgos.forEach((x: any, i: number) => {
        const caja = el("div", `${CAJA} ${x.enTexto ? "" : "!border-2 !border-v2-error"}`);
        caja.append(el("p", "text-xs font-bold text-v2-suave", `${x.entrevista}. ${x.tema}`), area(`hallazgos.${i}.hallazgo`, x.hallazgo, `Hallazgo ${i + 1}`), el("blockquote", "border-l-2 border-v2-accion pl-3 text-sm leading-6 text-v2-texto", x.cita));
        if (!x.enTexto) caja.append(el("p", "text-sm font-bold text-v2-error", "Esta cita no está igual en tu transcripción."));
        salida.append(caja);
      });
    } else if (datos.tipo === "vacante") {
      salida.append(el("p", "text-2xl font-extrabold text-v2-texto", `Encaje ${r.encaje} de 5`), el("p", "text-sm text-v2-cuerpo", `${r.cargo}, ${r.empresa}`));
      vacante.forEach(([k, n]) => {
        const v = Array.isArray(r[k]) ? r[k].join("\n") : r[k];
        const caja = el("div", CAJA);
        const t = area(k, v, n);
        caja.append(el("h4", TITULO, n), t);
        if (k === "mensaje") caja.append(copiar(() => t.value));
        salida.append(caja);
      });
    }

    if (r.aviso) salida.append(el("p", "text-sm font-semibold text-v2-cuerpo", r.aviso));
    const acciones = el("div", "flex flex-wrap gap-3");
    datos.descargas.forEach((f: string) => acciones.append(boton(ETIQUETAS[f], () => descargar(f, editado()).catch(() => decir("No se pudo descargar. Copia el texto a mano.", true)))));
    if (actual!.id) {
      acciones.append(boton("Guardar cambios", async () => {
        const nuevo = editado();
        const d = await enviar({ accion: "guardar", id: actual!.id, resultado: nuevo }, "Guardando.");
        if (d) { items.splice(items.indexOf(actual!.resultado), 1, nuevo); actual!.resultado = nuevo; decir("Cambios guardados."); }
      }));
    }
    salida.append(acciones, el("p", "text-sm text-v2-suave", "Lo generó una IA y puede equivocarse. Revisa el resultado antes de usarlo."));
    h.focus();
  };

  const recibir = (d: any, titulo: string) => {
    if (actual && d.id && actual.id === d.id) items.splice(items.indexOf(actual.resultado), 1);
    actual = { resultado: d.resultado, id: d.id, titulo };
    items.unshift(d.resultado);
    mostrar();
  };

  form?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const entradas = leer();
    const f = falta(entradas);
    if (f) { decir(`Falta completar. ${f.etiqueta}`, true); return; }
    const d = await enviar({ accion: "generar", entradas }, "Generando. Toma unos segundos.");
    if (d) recibir(d, datos.nombre);
  });

  raiz.querySelectorAll<HTMLButtonElement>("[data-lab-abrir]").forEach((b) =>
    b.addEventListener("click", () => {
      const g = datos.guardados.find((x: any) => x.id === b.dataset.labAbrir);
      if (!g) return;
      actual = { resultado: items.find((i) => i === g.resultado) ?? g.resultado, id: g.id, titulo: g.titulo };
      mostrar();
    }),
  );

  $("[data-lab-tablero]")?.addEventListener("click", async () => {
    const zona = $("[data-lab-tablero-salida]");
    const d = await enviar({ accion: "tablero", items }, "Comparando lo que tienes guardado.");
    if (!d) return;
    const r = d.resultado;
    zona.replaceChildren();
    if (datos.tipo === "hallazgos") {
      zona.append(el("h3", "text-[22px] font-bold text-v2-texto", "Lo que se repite"));
      if (!r.grupos.length) zona.append(el("p", "text-sm text-v2-cuerpo", "Todavía nada aparece en dos entrevistas distintas."));
      r.grupos.forEach((g: any) => {
        const caja = el("div", CAJA);
        caja.append(el("h4", TITULO, g.hallazgo), ...g.citas.map((c: any) => el("p", "text-sm leading-6 text-v2-texto", `${c.codigo}. ${c.cita}`)));
        zona.append(caja);
      });
      [r.decidir, r.porSaber, r.aviso].filter(Boolean).forEach((x: string) => zona.append(el("p", "text-sm font-semibold leading-6 text-v2-texto", x)));
    } else {
      const s = secciones("plan", r);
      zona.append(el("h3", "text-[22px] font-bold text-v2-texto", "Tu plan de 8 semanas"));
      s.forEach((x) => {
        const caja = el("div", CAJA);
        caja.append(el("h4", TITULO, x.titulo), ...x.lineas.map((l) => el("p", "text-sm leading-6 text-v2-cuerpo", l)));
        zona.append(caja);
      });
      zona.append(boton("Descargar Word", () => word("plan-8-semanas.docx", "Tu plan de 8 semanas", s).then(() => medir("laboratorio_descargado", { formato: "docx" }))));
    }
  });

  // Desde Mi cuenta se llega con el resultado ya elegido.
  const pedido = new URLSearchParams(location.search).get("r");
  if (pedido) raiz.querySelector<HTMLButtonElement>(`[data-lab-abrir="${CSS.escape(pedido)}"]`)?.click();
};

document.querySelectorAll<HTMLElement>("[data-lab]").forEach(iniciar);
