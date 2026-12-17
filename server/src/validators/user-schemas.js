import { z } from 'zod'
import { MANAGED_USER_ROLES, USER_ROLE_VALUES } from '../constants/roles.js'
import { emailSchema, objectIdSchema, passwordSchema } from './common-schemas.js'

export const createUserSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(MANAGED_USER_ROLES),
  departmentId: objectIdSchema,
}).strict()

export const updateUserSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  email: emailSchema.optional(),
  password: passwordSchema.optional(),
  departmentId: objectIdSchema.optional(),
  isActive: z.boolean().optional(),
}).strict().refine((changes) => Object.keys(changes).length > 0, {
  message: 'Provide at least one account field to update.',
})

export const userIdParamsSchema = z.object({
  userId: objectIdSchema,
})

export const departmentIdParamsSchema = z.object({
  departmentId: objectIdSchema,
})

export const userListQuerySchema = z.object({
  role: z.enum(USER_ROLE_VALUES).optional(),
  departmentId: objectIdSchema.optional(),
}).strict()

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20).regex(/^[A-Za-z0-9-]+$/),
}).strict()

export const updateDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((changes) => Object.keys(changes).length > 0, {
  message: 'Provide at least one department field to update.',
})
