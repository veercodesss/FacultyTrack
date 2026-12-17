import { z } from 'zod'
import { objectIdSchema } from './common-schemas.js'

export const FDP_PROGRAMME_TYPES = Object.freeze([
  'WORKSHOP',
  'SEMINAR',
  'CONFERENCE',
  'TRAINING_PROGRAMME',
  'FACULTY_DEVELOPMENT_PROGRAMME',
  'OTHER',
])

const fdpFields = {
  title: z.string().trim().min(2).max(300),
  organizer: z.string().trim().min(2).max(200),
  programmeType: z.enum(FDP_PROGRAMME_TYPES),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  duration: z.coerce.number().int().min(1).max(365),
}

export const createFdpSchema = z.object({
  ...fdpFields,
  facultyId: objectIdSchema.optional(),
}).strict().refine((fdp) => fdp.endDate >= fdp.startDate, {
  message: 'End date cannot be before the start date.',
  path: ['endDate'],
})

export const updateFdpSchema = z.object(fdpFields).strict()
  .refine((fdp) => fdp.endDate >= fdp.startDate, {
    message: 'End date cannot be before the start date.',
    path: ['endDate'],
  })

export const fdpIdParamsSchema = z.object({
  fdpId: objectIdSchema,
})

export const fdpQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  facultyId: objectIdSchema.optional(),
  departmentId: objectIdSchema.optional(),
  programmeType: z.enum(FDP_PROGRAMME_TYPES).optional(),
  startDateFrom: z.coerce.date().optional(),
  startDateTo: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict().refine((query) => (
  !query.startDateFrom
  || !query.startDateTo
  || query.startDateTo >= query.startDateFrom
), {
  message: 'End of date range cannot be before its start.',
})
