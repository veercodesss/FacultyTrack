import { Router } from 'express'
import {
  createUser,
  deactivateUser,
  listUsers,
  updateUser,
} from '../controllers/user-controller.js'
import { USER_ROLES } from '../constants/roles.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorize-roles.js'
import { requireDatabase } from '../middleware/require-database.js'
import { validateBody, validateParams, validateQuery } from '../validators/request-validation.js'
import {
  createUserSchema,
  updateUserSchema,
  userIdParamsSchema,
  userListQuerySchema,
} from '../validators/user-schemas.js'

const userRoutes = Router()

userRoutes.use(requireDatabase, authenticate)
userRoutes.get(
  '/',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.HOD),
  validateQuery(userListQuerySchema),
  listUsers,
)
userRoutes.post('/', authorizeRoles(USER_ROLES.ADMIN), validateBody(createUserSchema), createUser)
userRoutes.patch(
  '/:userId',
  authorizeRoles(USER_ROLES.ADMIN),
  validateParams(userIdParamsSchema),
  validateBody(updateUserSchema),
  updateUser,
)
userRoutes.delete(
  '/:userId',
  authorizeRoles(USER_ROLES.ADMIN),
  validateParams(userIdParamsSchema),
  deactivateUser,
)

export default userRoutes
