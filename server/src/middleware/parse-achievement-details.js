import { ApiError } from '../utils/api-error.js'

export function parseAchievementDetails(req, _res, next) {
  if (typeof req.body.categoryDetails !== 'string') {
    next()
    return
  }

  try {
    req.body.categoryDetails = JSON.parse(req.body.categoryDetails)
    next()
  } catch {
    next(new ApiError(400, 'VALIDATION_ERROR', 'Category details must be valid JSON.'))
  }
}
