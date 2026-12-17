import { env } from '../config/env.js'
import { ApiError } from '../utils/api-error.js'

const stateChangingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function enforceTrustedOrigin(req, _res, next) {
  const origin = req.get('origin')
  const hasSessionCookie = Boolean(req.cookies?.facultytrack_session)

  if (
    stateChangingMethods.has(req.method)
    && (
      (origin && !env.clientOrigins.includes(origin))
      || (hasSessionCookie && !origin)
    )
  ) {
    next(new ApiError(403, 'UNTRUSTED_ORIGIN', 'A trusted origin is required for this request.'))
    return
  }

  next()
}
