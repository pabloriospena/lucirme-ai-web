// Comparopóliza (lucirme.com/comparopoliza) cobra Asesor Pro con la misma cuenta de Wompi de LuciRMe.
// Wompi tiene una sola URL de avisos, que apunta a esta web: los cobros de Comparopóliza llevan referencia cp_
// y se reenvían tal cual a su proyecto, que vuelve a comprobar la firma de Wompi con el mismo secreto de eventos
// (Pablo, 14 dic 2026).

const DESTINO_POR_DEFECTO = "https://comparopoliza-pabloriospena-5465s-projects.vercel.app/comparopoliza/api/webhooks/wompi";

export const esDeComparopoliza = (texto: string) => {
  try {
    return String(JSON.parse(texto)?.data?.transaction?.reference ?? "").startsWith("cp_");
  } catch {
    return false;
  }
};

/** Reenvía el aviso sin cambiarlo. Si Comparopóliza no lo recibe, responde con error para que Wompi lo reintente. */
export const reenviarAComparopoliza = async (texto: string, checksum: string | null): Promise<Response> => {
  const destino = (process.env.COMPAROPOLIZA_AVISOS_WOMPI || DESTINO_POR_DEFECTO).trim();
  const json = (cuerpo: unknown, status: number) =>
    new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (checksum) headers["x-event-checksum"] = checksum;
    const r = await fetch(destino, { method: "POST", headers, body: texto, signal: AbortSignal.timeout(15_000) });
    return json({ ok: r.ok, reenviado: "comparopoliza", estado: r.status }, r.ok ? 200 : 502);
  } catch {
    return json({ error: "comparopoliza-no-responde" }, 502);
  }
};
