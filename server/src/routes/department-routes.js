import { Router } from 'express'
import {
  createDepartment,
  listDepartments,
  listDepartmentOptions,
  updateDepartment,
} from '../controllers/department-controller.js'
import { USER_ROLES } from '../constants/roles.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorize-roles.js'
import { requireDatabase } from '../middleware/require-database.js'
import { validateBody, validateParams } from '../validators/request-validation.js'
import {
  createDepartmentSchema,
  departmentIdParamsSchema,
  updateDepartmentSchema,
} from '../validators/user-schemas.js'

const departmentRoutes = Router()

departmentRoutes.use(requireDatabase, authenticate)
departmentRoutes.get('/options', listDepartmentOptions)
departmentRoutes.use(authorizeRoles(USER_ROLES.ADMIN))
departmentRoutes.get('/', listDepartments)
departmentRoutes.post('/', validateBody(createDepartmentSchema), createDepartment)
departmentRoutes.patch(
  '/:departmentId',
  validateParams(departmentIdParamsSchema),
  validateBody(updateDepartmentSchema),
  updateDepartment,
)

export default departmentRoutes
