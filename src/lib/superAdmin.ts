// La cuenta super_admin no aparece en ninguna lista de usuarios, ni siquiera
// para ella misma. A los demás además se la oculta la base de datos (RLS).
const SUPER_ADMIN_EMAILS = new Set(["miguelmevo@gmail.com"]);

export const esSuperAdminEmail = (email: string | null | undefined) =>
  SUPER_ADMIN_EMAILS.has((email ?? "").toLowerCase());
