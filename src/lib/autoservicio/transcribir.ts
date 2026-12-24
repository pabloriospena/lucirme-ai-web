// Pasa una nota de voz a texto con Whisper en Groq. El audio se lee en memoria y no se guarda.
export const MAX_AUDIO = 4 * 1024 * 1024;
const TIPOS = /\.(mp3|m4a|mp4|ogg|opus|oga|wav|webm|flac|aac|mpeg|mpga)$/i;

export const audioValido = (f: File) => f.size > 0 && f.size <= MAX_AUDIO && (TIPOS.test(f.name) || f.type.startsWith("audio/"));

export const transcribir = async (f: File, pedir: typeof fetch = fetch): Promise<string | null> => {
  const llave = (process.env.GROQ_API_KEY || "").trim();
  if (!llave) return null;
  const form = new FormData();
  // Las notas de WhatsApp llegan como .opus, que es audio Ogg.
  form.append("file", f, f.name.replace(/\.opus$/i, ".ogg") || "nota.ogg");
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", "es");
  try {
    const r = await pedir("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${llave}` },
      body: form,
      signal: AbortSignal.timeout(50_000),
    });
    if (!r.ok) { console.warn("Groq transcripción", r.status); return null; }
    return String(((await r.json()) as any)?.text ?? "").trim() || null;
  } catch (e) {
    console.warn("Groq transcripción", e);
    return null;
  }
};
