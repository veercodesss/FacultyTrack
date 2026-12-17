import { z } from 'zod'

export const emailSchema = z.string()
  .trim()
  .email()
  .max(254)
  .transform((email) => email.toLowerCase())

export const passwordSchema = z.string()
  .min(12)
  .max(72)
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
    message: 'Password must be at most 72 bytes.',
  })

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'A valid ID is required.')
