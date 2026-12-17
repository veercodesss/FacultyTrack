import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import User from '../models/user.js'
import { ApiError } from '../utils/api-error.js'

export async function authenticate(req, _res, next) {
  const cookieToken = req.cookies?.facultytrack_session
  const authorization = req.get('authorization')
  const bearerToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  const token = cookieToken ?? bearerToken

  if (!token) {
    next(new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in to continue.'))
    return
  }

  let payload
  try {
    payload = jwt.verify(token, env.jwtSecret)
  } catch {
    next(new ApiError(401, 'INVALID_SESSION', 'Your session is invalid or has expired.'))
    return
  }

  if (!payload || typeof payload === 'string' || typeof payload.sub !== 'string') {
    next(new ApiError(401, 'INVALID_SESSION', 'Your session is invalid or has expired.'))
    return
  }

  const user = await User.findById(payload.sub)
    .select('+tokenVersion')
    .populate('department', 'name code')
  if (
    !user
    || !user.isActive
    || user.accountStatus === 'INACTIVE'
    || payload.sv !== (user.tokenVersion ?? 0)
  ) {
    next(new ApiError(401, 'INVALID_SESSION', 'Your session is invalid or has expired.'))
    return
  }

  req.user = user
  next()
}
