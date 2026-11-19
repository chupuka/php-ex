import { z } from "zod";

/** FR-7: ник — латиница/цифры/дефис/подчёркивание, 3–24 символа. */
export const nickSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[A-Za-z0-9_-]+$/, "Только латиница, цифры, дефис и подчёркивание");

export const emailSchema = z.string().email().max(254).transform((value) => value.toLowerCase());
export const passwordSchema = z.string().min(8).max(128);

export const registerSchema = z.object({
  nick: nickSchema,
  email: emailSchema,
  password: passwordSchema,
});
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});
export const requestResetSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});

export type PublicUser = {
  id: number;
  nick: string;
  rating: number;
  streak: number;
  emailVerified: boolean;
  isGuest: boolean;
};

/** email.passwordHash и служебные поля никогда не попадают в публичные ответы. */
export function toPublicUser(user: {
  id: number;
  nick: string;
  rating: number;
  streak: number;
  emailVerified: Date | null;
  isGuest: boolean;
}): PublicUser {
  return {
    id: user.id,
    nick: user.nick,
    rating: user.rating,
    streak: user.streak,
    emailVerified: user.emailVerified !== null,
    isGuest: user.isGuest,
  };
}
