// Límite de uso por IP. Usa Upstash Redis si está configurado y, si no, la memoria de la instancia.

const mem: Map<string, { n: number; hasta: number }> = ((globalThis as any).__limite ??= new Map());

const urlRedis = () => (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/$/, "");
const tokenRedis = () => (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();

export async function contar(clave: string, segundos: number): Promise<number> {
  if (urlRedis() && tokenRedis()) {
    try {
      const r = await fetch(`${urlRedis()}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRedis()}`, "Content-Type": "application/json" },
        body: JSON.stringify([["INCR", clave], ["EXPIRE", clave, segundos, "NX"]]),
      });
      const d = await r.json();
      return Number(d?.[0]?.result ?? 1);
    } catch {
      /* si Redis falla, cae a memoria */
    }
  }
  const ahora = Date.now();
  const v = mem.get(clave);
  if (!v || v.hasta < ahora) { mem.set(clave, { n: 1, hasta: ahora + segundos * 1000 }); return 1; }
  v.n += 1;
  return v.n;
}
