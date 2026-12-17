import { ApiError } from '../utils/api-error.js'

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      next(new ApiError(400, 'VALIDATION_ERROR', result.error.issues[0]?.message ?? 'Invalid request body.'))
      return
    }

    req.validatedBody = result.data
    next()
  }
}

export function validateParams(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params)
    if (!result.success) {
      next(new ApiError(400, 'VALIDATION_ERROR', 'Invalid request parameters.'))
      return
    }

    req.validatedParams = result.data
    next()
  }
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query)
    if (!result.success) {
      next(new ApiError(400, 'VALIDATION_ERROR', 'Invalid query parameters.'))
      return
    }

    req.validatedQuery = result.data
    next()
  }
}
