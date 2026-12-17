import { z } from 'zod'
import { ACHIEVEMENT_CATEGORY_DETAILS, ACHIEVEMENT_CATEGORY_VALUES } from '../constants/achievement-categories.js'
import { objectIdSchema } from './common-schemas.js'

const text = (max = 500) => z.string().trim().min(1).max(max)
const duration = z.coerce.number().positive().max(10000)

const categoryDetailsSchemas = {
  RESOURCE_PERSON: z.object({
    topic: text(300),
    role: text(120),
    duration,
  }).strict(),
  REVIEWER: z.object({
    journalConferenceName: text(300),
    reviewingRole: text(160),
  }).strict(),
  BOS: z.object({
    departmentBoard: text(200),
    membershipRole: text(160),
    tenure: text(120),
  }).strict(),
  BOE: z.object({
    examinationBoardDetails: text(300),
    role: text(160),
    tenure: text(120),
  }).strict(),
  AWARDS_AND_RECOGNITION: z.object({
    awardCategory: text(160),
  }).strict(),
  PUBLICATIONS: z.object({
    publicationType: text(100),
    journalConference: text(200),
    publisher: text(200),
    doiOrUrl: z.string().trim().min(1).max(500),
    authorRole: text(120),
  }).strict(),
  PATENTS: z.object({
    applicationNumber: text(100),
    inventors: text(500),
    status: text(100),
    grantDate: z.coerce.date().optional(),
  }).strict(),
  FDP_RESOURCE_CONTRIBUTIONS: z.object({
    contributionType: text(160),
    topic: text(300),
    duration,
  }).strict(),
  OTHER_ACHIEVEMENTS: z.object({
    achievementCategory: text(160),
  }).strict(),
}

export const achievementCategories = ACHIEVEMENT_CATEGORY_VALUES.map((value) => ({
  value,
  label: ACHIEVEMENT_CATEGORY_DETAILS[value].label,
}))

const commonFields = {
  facultyId: objectIdSchema.optional(),
  achievementTitle: text(300),
  description: z.string().trim().max(3000).optional().default(''),
  organization: text(200),
  achievementDate: z.coerce.date(),
}

export const createAchievementSchema = z.discriminatedUnion('category', ACHIEVEMENT_CATEGORY_VALUES.map((category) => (
  z.object({
    ...commonFields,
    category: z.literal(category),
    categoryDetails: categoryDetailsSchemas[category],
  }).strict()
)))

export const achievementIdParamsSchema = z.object({
  achievementId: objectIdSchema,
})

export const achievementQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(ACHIEVEMENT_CATEGORY_VALUES).optional(),
  facultyId: objectIdSchema.optional(),
  departmentId: objectIdSchema.optional(),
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
