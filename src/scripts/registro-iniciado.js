// Avisa cuando alguien empieza a registrarse: toca Google o envía su correo. No lee ni envía el correo.
export const escucharRegistro = (caja, avisar) => {
  const avisados = new Set();
  const una = (metodo) => {
    if (avisados.has(metodo)) return;
    avisados.add(metodo);
    avisar(metodo);
  };
  // Clases estables de Clerk. En fase de captura, antes de que Clerk cambie de pantalla.
  caja.addEventListener("click", (e) => {
    if (e.target?.closest?.(".cl-socialButtonsBlockButton__google, .cl-socialButtonsIconButton__google")) una("google");
  }, true);
  caja.addEventListener("submit", (e) => {
    const campo = e.target?.querySelector?.('input[name="emailAddress"], input[type="email"]');
    if (campo?.value) una("correo");
  }, true);
};
