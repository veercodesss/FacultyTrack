import { getDatabaseStatus } from '../config/database.js'
import { ApiError } from '../utils/api-error.js'

export function requireDatabase(_req, _res, next) {
  if (getDatabaseStatus() !== 'connected') {
    next(new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is not connected.'))
    return
  }

  next()
}
