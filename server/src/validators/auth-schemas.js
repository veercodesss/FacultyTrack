import { z } from 'zod'
import { emailSchema, passwordSchema } from './common-schemas.js'

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
}).strict()

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  email: emailSchema.optional(),
  currentPassword: z.string().min(1).max(72).optional(),
  newPassword: passwordSchema.optional(),
}).strict().refine((profile) => Object.keys(profile).length > 0, {
  message: 'Provide at least one profile field to update.',
}).refine((profile) => Boolean(profile.currentPassword) === Boolean(profile.newPassword), {
  message: 'Provide both the current and new password to change your password.',
})
