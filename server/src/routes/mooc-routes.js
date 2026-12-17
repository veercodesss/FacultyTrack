import { Router } from 'express'
import {
  createMooc,
  getMooc,
  getMoocCertificate,
  listMoocs,
  loadMoocResource,
  moocSummary,
  removeMooc,
  updateMooc,
} from '../controllers/mooc-controller.js'
import { USER_ROLES } from '../constants/roles.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeDepartment } from '../middleware/authorize-department.js'
import { authorizeResourceOwner } from '../middleware/authorize-resource-owner.js'
import { authorizeRoles } from '../middleware/authorize-roles.js'
import { parseMoocDetails } from '../middleware/parse-mooc-details.js'
import { requireDatabase } from '../middleware/require-database.js'
import upload from '../middleware/upload.js'
import { validatePdf } from '../middleware/validate-pdf.js'
import { validateBody, validateParams, validateQuery } from '../validators/request-validation.js'
import {
  createMoocSchema,
  moocIdParamsSchema,
  moocQuerySchema,
  updateMoocSchema,
} from '../validators/mooc-schemas.js'

const moocRoutes = Router()
const allRoles = [USER_ROLES.FACULTY, USER_ROLES.HOD, USER_ROLES.ADMIN]
const resourceAccess = [
  validateParams(moocIdParamsSchema),
  loadMoocResource,
  authorizeRoles(...allRoles),
  authorizeDepartment(),
  authorizeResourceOwner({ allowRoles: [USER_ROLES.HOD, USER_ROLES.ADMIN] }),
]

moocRoutes.use(requireDatabase, authenticate)
moocRoutes.get('/summary', authorizeRoles(...allRoles), moocSummary)
moocRoutes.get('/', authorizeRoles(...allRoles), validateQuery(moocQuerySchema), listMoocs)
moocRoutes.post(
  '/',
  authorizeRoles(USER_ROLES.FACULTY, USER_ROLES.ADMIN),
  upload.single('certificate'),
  validatePdf,
  parseMoocDetails,
  validateBody(createMoocSchema),
  createMooc,
)
moocRoutes.get('/:moocId/certificate', ...resourceAccess, getMoocCertificate)
moocRoutes.get('/:moocId', ...resourceAccess, getMooc)
moocRoutes.patch(
  '/:moocId',
  ...resourceAccess,
  upload.single('certificate'),
  validatePdf,
  parseMoocDetails,
  validateBody(updateMoocSchema),
  updateMooc,
)
moocRoutes.delete('/:moocId', ...resourceAccess, removeMooc)

export default moocRoutes
