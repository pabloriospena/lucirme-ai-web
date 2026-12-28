// Navegador de Compartir logro: copia el texto y dibuja la misma tarjeta como imagen de 1200 por 1200.
import { fechaLogro } from "../lib/logro.ts";

const logo = new Image();
logo.src = "/logo-lucirme-ai.svg";
const F = (peso: number, px: number) => `${peso} ${px}px "Plus Jakarta Sans", system-ui, sans-serif`;

function lineas(x: CanvasRenderingContext2D, texto: string, y: number, max: number, alto: number) {
  let linea = "";
  for (const palabra of texto.split(" ")) {
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (x.measureText(prueba).width > max && linea) {
      x.fillText(linea, 600, y, max);
      y += alto;
      linea = palabra;
    } else linea = prueba;
  }
  x.fillText(linea, 600, y, max);
  return y + alto;
}

const dibujar = (titulo: string, linea: string, fecha: string) => {
  const c = document.createElement("canvas");
  c.width = c.height = 1200;
  const x = c.getContext("2d")!;
  x.fillStyle = "#0F3D3A";
  x.fillRect(0, 0, 1200, 1200);
  x.fillStyle = "#FFFFFF";
  x.beginPath();
  x.roundRect(70, 70, 1060, 1060, 40);
  x.fill();
  x.textAlign = "center";
  x.fillStyle = "#0F766E";
  x.font = F(800, 44);
  x.fillText("LOGRO HECHO EN", 600, 240);
  if (logo.complete && logo.naturalWidth) x.drawImage(logo, 300, 290, 600, (600 * 464) / 1648);
  x.fillStyle = "#45556C";
  x.font = F(600, 44);
  x.fillText(fechaLogro(fecha), 600, 560);
  x.fillStyle = "#0F172B";
  x.font = F(800, 74);
  const y = lineas(x, titulo, 710, 900, 90);
  x.fillStyle = "#45556C";
  x.font = F(600, 40);
  lineas(x, linea, y + 20, 880, 54);
  // El logo ya trae la dirección, así que no se repite abajo.
  return c;
};

document.querySelectorAll<HTMLElement>("[data-compartir-logro]").forEach((caja) => {
  const aviso = caja.querySelector<HTMLElement>("[data-aviso]")!;
  const { camino, titulo, linea, fecha } = caja.dataset as Record<string, string>;
  const medir = (red: string) => { if (!caja.dataset.muestra) (window as any).posthog?.capture("logro_compartido", { camino, red }); };
  const nombre = `logro-${camino}.png`;
  // El archivo se prepara antes: el celular solo abre el menú de compartir justo al tocar.
  let archivo: File | undefined;
  const preparar = () =>
    Promise.all([document.fonts?.ready, logo.decode().catch(() => {})]).then(() =>
      new Promise<void>((listo) => dibujar(titulo, linea, fecha).toBlob((b) => { if (b) archivo = new File([b], nombre, { type: "image/png" }); listo(); }, "image/png")));

  const abrir = caja.querySelector<HTMLButtonElement>("[data-abrir-hoja]")!;
  const hoja = caja.querySelector<HTMLElement>("#hoja-logro")!;
  abrir.addEventListener("click", () => {
    hoja.hidden = !hoja.hidden;
    abrir.setAttribute("aria-expanded", String(!hoja.hidden));
    preparar().then(() => {
      try {
        if (archivo && navigator.canShare?.({ files: [archivo] })) caja.querySelector<HTMLElement>("[data-compartir-imagen]")!.hidden = false;
      } catch {}
    });
  });

  const copiar = (texto: string, dicho: string) => {
    const falla = () => { aviso.textContent = texto; };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texto).then(() => { aviso.textContent = dicho; }, falla);
    else falla();
  };

  caja.querySelectorAll<HTMLElement>("[data-red]").forEach((b) => b.addEventListener("click", () => {
    const red = b.dataset.red!;
    medir(red);
    if (b.dataset.copia) copiar(b.dataset.copia, red === "linkedin" ? "Texto copiado. Pégalo en LinkedIn." : "Enlace copiado.");
    if (red === "imagen" && archivo) {
      navigator.share({ files: [archivo], text: caja.dataset.texto }).catch((e) => {
        if ((e as Error).name !== "AbortError") aviso.textContent = "No se pudo abrir. Descarga la imagen y súbela.";
      });
    }
    if (red === "descarga") {
      (archivo ? Promise.resolve() : preparar()).then(() => {
        if (!archivo) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(archivo);
        a.download = nombre;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        aviso.textContent = "Imagen descargada.";
      });
    }
  }));
});
