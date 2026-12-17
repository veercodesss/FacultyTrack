import { z } from 'zod'
import { ACHIEVEMENT_CATEGORY_VALUES } from '../constants/achievement-categories.js'
import { MOOC_PLATFORMS, MOOC_SEMESTERS } from '../constants/mooc.js'
import { FDP_PROGRAMME_TYPES } from './fdp-schemas.js'
import { objectIdSchema } from './common-schemas.js'

export const reportQuerySchema = z.object({
  type: z.enum(['FDP', 'ACHIEVEMENT', 'FACULTY_MOOC', 'STUDENT_MOOC', 'COMBINED']),
  q: z.string().trim().max(100).optional(),
  facultyId: objectIdSchema.optional(),
  departmentId: objectIdSchema.optional(),
  programmeType: z.enum(FDP_PROGRAMME_TYPES).optional(),
  category: z.enum(ACHIEVEMENT_CATEGORY_VALUES).optional(),
  platform: z.enum(MOOC_PLATFORMS).optional(),
  courseName: z.string().trim().max(300).optional(),
  studentName: z.string().trim().max(160).optional(),
  usn: z.string().trim().max(80).optional(),
  semester: z.enum(MOOC_SEMESTERS).optional(),
  studentDepartmentId: objectIdSchema.optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict().refine((query) => (
  !query.dateFrom
  || !query.dateTo
  || query.dateTo >= query.dateFrom
), {
  message: 'End of date range cannot be before its start.',
})
