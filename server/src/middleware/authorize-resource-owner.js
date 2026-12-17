import { USER_ROLES } from '../constants/roles.js'
import { ApiError } from '../utils/api-error.js'

function getId(value) {
  if (value && typeof value === 'object' && '_id' in value) {
    return value._id.toString()
  }
  return value?.toString()
}

export function authorizeResourceOwner({
  getOwnerId = (req) => req.resource?.faculty ?? req.resource?.owner,
  allowRoles = [USER_ROLES.ADMIN],
} = {}) {
  return (req, _res, next) => {
    if (allowRoles.includes(req.user?.role)) {
      next()
      return
    }

    const ownerId = getId(getOwnerId(req))
    const currentUserId = getId(req.user?._id)
    if (!ownerId || !currentUserId || ownerId !== currentUserId) {
      next(new ApiError(404, 'RESOURCE_NOT_FOUND', 'The requested resource was not found.'))
      return
    }

    next()
  }
}
