import { z } from "zod";

// Validación de contraseña deshabilitada a propósito: solo se exige longitud mínima.
// Se permiten contraseñas obvias, secuencias, nombre/apellido/email.
export const passwordSchema = z
  .string()
  .min(6, "La contraseña debe tener al menos 6 caracteres");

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
