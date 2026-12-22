import { z } from "zod";

// Validación de contraseña deshabilitada: solo se exige longitud mínima (passwordSchema).
// Se permiten contraseñas obvias, secuencias, nombre/apellido/email.
export const validatePasswordNotObvious = (
  _password: string,
  _context?: { email?: string; nombre?: string; apellido?: string }
): string | null => null;

// Validación de contraseña: mínimo 4 caracteres, sin restricciones adicionales
export const passwordSchema = z
  .string()
  .min(4, "La contraseña debe tener al menos 4 caracteres");

export const emailSchema = z
  .string()
  .trim()
  .email("Ingresa un correo electrónico válido")
  .max(255, "El correo es demasiado largo");

export const nombreSchema = z
  .string()
  .trim()
  .min(1, "El nombre es requerido")
  .max(100, "El nombre es demasiado largo");

export const apellidoSchema = z
  .string()
  .trim()
  .min(1, "El apellido es requerido")
  .max(100, "El apellido es demasiado largo");

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  nombre: nombreSchema,
  apellido: apellidoSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "La contraseña es requerida"),
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
});

export type SignUpFormData = z.infer<typeof signUpSchema>;
export type SignInFormData = z.infer<typeof signInSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
