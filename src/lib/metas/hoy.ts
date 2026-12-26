/** El día de hoy en Colombia, como AAAA-MM-DD. */
export const hoyColombia = (ahora = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ahora);
