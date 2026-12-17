import { Router } from 'express'
import {
  achievementSummary,
  createAchievement,
  getAchievement,
  getAchievementDocument,
  listAchievements,
  loadAchievementResource,
  removeAchievement,
  updateAchievement,
} from '../controllers/achievement-controller.js'
import { USER_ROLES } from '../constants/roles.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeDepartment } from '../middleware/authorize-department.js'
import { authorizeResourceOwner } from '../middleware/authorize-resource-owner.js'
import { authorizeRoles } from '../middleware/authorize-roles.js'
import { requireDatabase } from '../middleware/require-database.js'
import { parseAchievementDetails } from '../middleware/parse-achievement-details.js'
import upload from '../middleware/upload.js'
import { validatePdf } from '../middleware/validate-pdf.js'
import { validateBody, validateParams, validateQuery } from '../validators/request-validation.js'
import {
  achievementIdParamsSchema,
  achievementQuerySchema,
  createAchievementSchema,
} from '../validators/achievement-schemas.js'

const achievementRoutes = Router()
const allRoles = [USER_ROLES.FACULTY, USER_ROLES.HOD, USER_ROLES.ADMIN]
const resourceAccess = [
  validateParams(achievementIdParamsSchema),
  loadAchievementResource,
  authorizeRoles(...allRoles),
  authorizeDepartment(),
  authorizeResourceOwner({ allowRoles: [USER_ROLES.HOD, USER_ROLES.ADMIN] }),
]

achievementRoutes.use(requireDatabase, authenticate)
achievementRoutes.get(
  '/summary',
  authorizeRoles(...allRoles),
  validateQuery(achievementQuerySchema),
  achievementSummary,
)
achievementRoutes.get('/', authorizeRoles(...allRoles), validateQuery(achievementQuerySchema), listAchievements)
achievementRoutes.post(
  '/',
  authorizeRoles(USER_ROLES.FACULTY, USER_ROLES.ADMIN),
  upload.single('supportingDocument'),
  validatePdf,
  parseAchievementDetails,
  validateBody(createAchievementSchema),
  createAchievement,
)
achievementRoutes.get('/:achievementId/document', ...resourceAccess, getAchievementDocument)
achievementRoutes.get('/:achievementId', ...resourceAccess, getAchievement)
achievementRoutes.patch(
  '/:achievementId',
  ...resourceAccess,
  upload.single('supportingDocument'),
  validatePdf,
  parseAchievementDetails,
  validateBody(createAchievementSchema),
  updateAchievement,
)
achievementRoutes.delete('/:achievementId', ...resourceAccess, removeAchievement)

export default achievementRoutes
