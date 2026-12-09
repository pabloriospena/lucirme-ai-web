// Cuándo se puede mostrar un botón de pago (Web v2, 9 dic 2026).
// Hotmart sigue cobrando lo que ya vende, con sus enlaces vigentes. Wompi y Polar están apagados hasta que existan
// las cuentas. Un botón de pago que no funciona no se muestra: se muestra el canje con puntos o Próximamente.
export const enlaceDeHotmartValido = (href?: string) => /^https:\/\/pay\.hotmart\.com\/[A-Za-z0-9]+/.test(href ?? "");
