// Llamada a la IA de los laboratorios. Mismo motor del Prompteador: Groq y, si falla, Gemini. Pide JSON.
import { MODELO_GROQ, OPCIONES_GROQ } from "./ia.ts";

const env = (n: string) => (process.env[n] || "").trim();
export const hayIA = () => Boolean(env("GROQ_API_KEY") || env("GEMINI_API_KEY"));

const comoJson = (texto: string | undefined) => {
  if (!texto) return null;
  const limpio = texto.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(limpio);
  } catch {
    return null;
  }
};

export const pedirIA = async (sistema: string, mensaje: string): Promise<any> => {
  if (env("GROQ_API_KEY")) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env("GROQ_API_KEY")}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(50_000),
        body: JSON.stringify({
          model: MODELO_GROQ,
          ...OPCIONES_GROQ,
          temperature: 0.3,
          max_completion_tokens: 6000,
          response_format: { type: "json_object" },
          messages: [{ role: "system", content: sistema }, { role: "user", content: mensaje }],
        }),
      });
      if (r.ok) {
        const j = comoJson((await r.json()).choices?.[0]?.message?.content);
        if (j) return j;
      } else console.warn("Groq en laboratorios", r.status);
    } catch (e) {
      console.warn("Groq en laboratorios", e);
    }
  }
  if (env("GEMINI_API_KEY")) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env("GEMINI_API_KEY") },
        signal: AbortSignal.timeout(50_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sistema }] },
          contents: [{ role: "user", parts: [{ text: mensaje }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
        }),
      });
      if (r.ok) return comoJson((await r.json()).candidates?.[0]?.content?.parts?.[0]?.text);
      console.warn("Gemini en laboratorios", r.status);
    } catch (e) {
      console.warn("Gemini en laboratorios", e);
    }
  }
  return null;
};
