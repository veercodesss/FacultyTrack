import { Router } from 'express'
import { getReport } from '../controllers/report-controller.js'
import { USER_ROLES } from '../constants/roles.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorize-roles.js'
import { requireDatabase } from '../middleware/require-database.js'
import { validateQuery } from '../validators/request-validation.js'
import { reportQuerySchema } from '../validators/report-schemas.js'

const reportRoutes = Router()

reportRoutes.use(
  requireDatabase,
  authenticate,
  authorizeRoles(USER_ROLES.FACULTY, USER_ROLES.HOD, USER_ROLES.ADMIN),
)
reportRoutes.get('/', validateQuery(reportQuerySchema), getReport)

export default reportRoutes
