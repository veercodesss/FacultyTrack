import { Router } from 'express'
import {
  createFdp,
  getFdp,
  getFdpCertificate,
  listFdps,
  loadFdpResource,
  removeFdp,
  updateFdp,
} from '../controllers/fdp-controller.js'
import { USER_ROLES } from '../constants/roles.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeDepartment } from '../middleware/authorize-department.js'
import { authorizeResourceOwner } from '../middleware/authorize-resource-owner.js'
import { authorizeRoles } from '../middleware/authorize-roles.js'
import { requireDatabase } from '../middleware/require-database.js'
import upload from '../middleware/upload.js'
import { validatePdf } from '../middleware/validate-pdf.js'
import { validateBody, validateParams, validateQuery } from '../validators/request-validation.js'
import {
  createFdpSchema,
  fdpIdParamsSchema,
  fdpQuerySchema,
  updateFdpSchema,
} from '../validators/fdp-schemas.js'

const fdpRoutes = Router()
const allRoles = [USER_ROLES.FACULTY, USER_ROLES.HOD, USER_ROLES.ADMIN]
const resourceAccess = [
  validateParams(fdpIdParamsSchema),
  loadFdpResource,
  authorizeRoles(...allRoles),
  authorizeDepartment(),
  authorizeResourceOwner({ allowRoles: [USER_ROLES.HOD, USER_ROLES.ADMIN] }),
]

fdpRoutes.use(requireDatabase, authenticate)
fdpRoutes.get('/', authorizeRoles(...allRoles), validateQuery(fdpQuerySchema), listFdps)
fdpRoutes.post(
  '/',
  authorizeRoles(USER_ROLES.FACULTY, USER_ROLES.ADMIN),
  upload.single('certificate'),
  validatePdf,
  validateBody(createFdpSchema),
  createFdp,
)
fdpRoutes.get('/:fdpId/certificate', ...resourceAccess, getFdpCertificate)
fdpRoutes.get('/:fdpId', ...resourceAccess, getFdp)
fdpRoutes.patch(
  '/:fdpId',
  ...resourceAccess,
  upload.single('certificate'),
  validatePdf,
  validateBody(updateFdpSchema),
  updateFdp,
)
fdpRoutes.delete('/:fdpId', ...resourceAccess, removeFdp)

export default fdpRoutes
