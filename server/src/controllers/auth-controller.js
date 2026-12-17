import { env } from '../config/env.js'
import {
  createSessionToken,
  updateOwnProfile as saveProfile,
  verifyCredentials,
} from '../services/auth-service.js'
import { serializeUser } from '../utils/serialize-user.js'
import { ApiError } from '../utils/api-error.js'

const cookieName = 'facultytrack_session'

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    path: '/api',
  }
}

export async function login(req, res) {
  const user = await verifyCredentials(req.validatedBody.email, req.validatedBody.password)
  if (!user) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }

  res.cookie(cookieName, createSessionToken(user), sessionCookieOptions())
  res.status(200).json({ user: serializeUser(user) })
}

export function logout(_req, res) {
  res.clearCookie(cookieName, sessionCookieOptions())
  res.status(200).json({ status: 'ok' })
}

export function getCurrentUser(req, res) {
  res.status(200).json({ user: serializeUser(req.user) })
}

export async function updateCurrentUser(req, res) {
  const user = await saveProfile(req.user._id, req.validatedBody)
  if (req.validatedBody.newPassword) {
    res.cookie(cookieName, createSessionToken(user), sessionCookieOptions())
  }
  res.status(200).json({ user: serializeUser(user) })
}
