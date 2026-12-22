// Textos de Clerk en español, tuteando y con el nombre bien escrito (revisión de coherencia, 10 dic 2026).
// Parte de esES y cambia el nombre de la app que viene del panel de Clerk y las frases en usted de entrar y crear cuenta.
const NOMBRE = "LuciRMe AI";

// Frase en usted de esES -> frase en tú. Se reemplaza la frase completa donde aparezca.
const TUTEO = {
  "Regístrese": "Crea tu cuenta",
  "Únase a la lista de espera": "Únete a la lista de espera",
  "¿Tiene una cuenta?": "¿Ya tienes cuenta?",
  "Rellene los campos que faltan": "Completa los campos que faltan",
  "Revise su correo electrónico": "Revisa tu correo",
  "Verifique su correo electrónico": "Verifica tu correo",
  "Verifique su teléfono": "Verifica tu teléfono",
  "Introduzca su contraseña": "Escribe tu contraseña",
  "Introduzca el código de verificación enviado a su correo electrónico": "Escribe el código que te enviamos a tu correo",
  "Ingrese el código de verificación enviado a su dirección de correo electrónico": "Escribe el código que te enviamos a tu correo",
  "Introduzca el código de verificación enviado a su número de teléfono": "Escribe el código que te enviamos a tu teléfono",
  "Utilice el enlace de verificación enviado a su correo electrónico": "Usa el enlace que te enviamos a tu correo",
  "Utilice el enlace de verificación enviado a su dirección de correo electrónico": "Usa el enlace que te enviamos a tu correo",
  "Regrese a la pestaña original para continuar.": "Vuelve a la pestaña original para continuar.",
  "Regrese a la pestaña original para continuar": "Vuelve a la pestaña original para continuar",
  "Regrese a la pestaña recién abierta para continuar": "Vuelve a la pestaña que se abrió para continuar",
  "Puede cerrar esta pestaña": "Puedes cerrar esta pestaña",
  "Inició sesión con éxito": "Entraste",
  "Inició sesión en otra pestaña": "Entraste en otra pestaña",
  "El cliente no coincide con el solicitado. Por favor, intente de nuevo.": "Algo no coincidió. Inténtalo de nuevo.",
  "Use su clave de acceso para continuar con la autenticación.": "Usa tu clave de acceso para continuar.",
};

Object.assign(TUTEO, {
  "Ingrese su dirección de correo electrónico": "Escribe tu correo",
  "Ingrese su correo electrónico o nombre de usuario": "Escribe tu correo o usuario",
  "Ingrese su contraseña": "Escribe tu contraseña",
  "Ingrese su nombre": "Escribe tu nombre",
  "Ingrese su apellido": "Escribe tu apellido",
  "Ingrese su nombre de usuario": "Escribe tu usuario",
  "Ingrese su número telefónico": "Escribe tu teléfono",
  "Ingrese su código de respaldo": "Escribe tu código de respaldo",
  "Confirme la contraseña": "Confirma la contraseña",
  "Elija una cuenta": "Elige una cuenta",
  "Seleccione la cuenta con la que desea continuar.": "Elige la cuenta con la que quieres continuar.",
  "Por razones de seguridad, se requiere restablecer su contraseña.": "Por seguridad, tienes que restablecer tu contraseña.",
});

const cambiar = (v) => {
  if (typeof v === "string") return (TUTEO[v] ?? v).replaceAll("{{applicationName}}", NOMBRE);
  if (Array.isArray(v)) return v.map(cambiar);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cambiar(x)]));
  return v;
};

export const tuteoClerk = (base) => cambiar(base);
