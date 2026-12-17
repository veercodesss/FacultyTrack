import { z } from 'zod'
import { MOOC_PLATFORMS, MOOC_SEMESTERS, MOOC_TYPES } from '../constants/mooc.js'
import { objectIdSchema } from './common-schemas.js'

const text = (max = 300) => z.string().trim().min(1).max(max)
const booleanValue = z.preprocess((value) => {
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}, z.boolean())

const commonFields = {
  courseName: text(300),
  platform: z.enum(MOOC_PLATFORMS),
  otherPlatform: z.string().trim().max(120).optional().default(''),
  duration: z.coerce.number().positive().max(10000),
  proctored: booleanValue.default(false),
  completionDate: z.coerce.date(),
}

const facultyMoocFields = {
  ...commonFields,
  type: z.literal('FACULTY'),
}

const studentMoocFields = {
  ...commonFields,
  type: z.literal('STUDENT'),
  studentDetails: z.object({
    studentName: text(160),
    registerNumber: text(80),
    departmentId: objectIdSchema,
    semester: z.enum(MOOC_SEMESTERS),
    academicYear: z.string().trim().max(20).optional().default(''),
  }).strict(),
}

export const createMoocSchema = z.discriminatedUnion('type', [
  z.object({ ...facultyMoocFields, facultyId: objectIdSchema.optional() }).strict(),
  z.object({ ...studentMoocFields, facultyId: objectIdSchema.optional() }).strict(),
]).superRefine((mooc, context) => {
  if (mooc.platform === 'OTHER' && !mooc.otherPlatform?.trim()) {
    context.addIssue({
      code: 'custom',
      path: ['otherPlatform'],
      message: 'Specify the platform name when selecting Other.',
    })
  }
})

export const updateMoocSchema = z.discriminatedUnion('type', [
  z.object(facultyMoocFields).strict(),
  z.object(studentMoocFields).strict(),
]).superRefine((mooc, context) => {
  if (mooc.platform === 'OTHER' && !mooc.otherPlatform?.trim()) {
    context.addIssue({
      code: 'custom',
      path: ['otherPlatform'],
      message: 'Specify the platform name when selecting Other.',
    })
  }
})

export const moocIdParamsSchema = z.object({
  moocId: objectIdSchema,
})

export const moocQuerySchema = z.object({
  type: z.enum(MOOC_TYPES).optional(),
  q: z.string().trim().max(100).optional(),
  studentName: z.string().trim().max(160).optional(),
  usn: z.string().trim().max(80).optional(),
  semester: z.enum(MOOC_SEMESTERS).optional(),
  studentDepartmentId: objectIdSchema.optional(),
  facultyId: objectIdSchema.optional(),
  departmentId: objectIdSchema.optional(),
  platform: z.enum(MOOC_PLATFORMS).optional(),
  courseName: z.string().trim().max(300).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict().refine((query) => (
  !query.dateFrom
  || !query.dateTo
  || query.dateTo >= query.dateFrom
), {
  message: 'End of date range cannot be before its start.',
})
