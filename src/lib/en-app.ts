// Navegadores dentro de otras apps (TikTok, Instagram, Facebook). Google no deja iniciar sesión desde ellos,
// así que ahí la cuenta se ofrece solo con el código al correo.
export const dentroDeApp = (agente: string) => /musical_ly|trill_|BytedanceWebview|Instagram|FBAN|FBAV|FB_IAB/i.test(agente);

// En iPhone y iPad todos los navegadores usan el motor de Safari. El iPad se presenta como Mac, pero es táctil.
export const esIOS = (agente: string, toques = 0) => /iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && toques > 1);
