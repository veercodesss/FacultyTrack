import { ApiError } from '../utils/api-error.js'

export function parseMoocDetails(req, _res, next) {
  if (typeof req.body.studentDetails !== 'string') {
    next()
    return
  }

  try {
    req.body.studentDetails = JSON.parse(req.body.studentDetails)
    next()
  } catch {
    next(new ApiError(400, 'VALIDATION_ERROR', 'Student details must be valid JSON.'))
  }
}
