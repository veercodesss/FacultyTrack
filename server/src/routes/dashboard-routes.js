import { Router } from 'express'
import { getDashboard } from '../controllers/dashboard-controller.js'
import { USER_ROLES } from '../constants/roles.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorize-roles.js'
import { requireDatabase } from '../middleware/require-database.js'

const dashboardRoutes = Router()

dashboardRoutes.use(
  requireDatabase,
  authenticate,
  authorizeRoles(USER_ROLES.FACULTY, USER_ROLES.HOD, USER_ROLES.ADMIN),
)
dashboardRoutes.get('/', getDashboard)

export default dashboardRoutes
