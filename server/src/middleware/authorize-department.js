import { USER_ROLES } from '../constants/roles.js'
import { ApiError } from '../utils/api-error.js'

function getId(value) {
  if (value && typeof value === 'object' && '_id' in value) {
    return value._id.toString()
  }
  return value?.toString()
}

export function authorizeDepartment({
  getDepartmentId = (req) => req.resource?.department,
} = {}) {
  return (req, _res, next) => {
    if (req.user?.role === USER_ROLES.ADMIN) {
      next()
      return
    }

    const accountDepartmentId = getId(req.user?.department)
    const resourceDepartmentId = getId(getDepartmentId(req))
    if (!accountDepartmentId || !resourceDepartmentId) {
      next(new ApiError(404, 'RESOURCE_NOT_FOUND', 'The requested resource was not found.'))
      return
    }

    if (accountDepartmentId !== resourceDepartmentId) {
      next(new ApiError(404, 'RESOURCE_NOT_FOUND', 'The requested resource was not found.'))
      return
    }

    next()
  }
}
