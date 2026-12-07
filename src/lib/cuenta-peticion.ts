// Quién hace la petición en las rutas de Mi cuenta. Solo cuenta con sesión de Clerk.
export const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const personaDe = async (locals: any) => {
  const auth = typeof locals.auth === "function" ? locals.auth() : locals.auth;
  const clerkUserId: string | undefined = auth?.userId;
  if (!clerkUserId) return undefined;
  const u = await locals.currentUser?.();
  const email: string | undefined = u?.primaryEmailAddress?.emailAddress ?? u?.emailAddresses?.[0]?.emailAddress;
  if (!email) return undefined;
  const verificados: string[] = (u?.emailAddresses ?? []).filter((e: any) => e.verification?.status === "verified").map((e: any) => e.emailAddress);
  return { clerkUserId, email, verificados, nombre: [u?.firstName, u?.lastName].filter(Boolean).join(" ") };
};
