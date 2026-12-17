import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import User from '../models/user.js'
import { BCRYPT_SALT_ROUNDS } from '../constants/security.js'
import { ApiError } from '../utils/api-error.js'

export async function verifyCredentials(email, password) {
  const user = await User.findOne({ email })
    .select('+passwordHash +tokenVersion')
    .populate('department', 'name code')

  if (
    !user
    || !user.isActive
    || user.accountStatus === 'INACTIVE'
    || !(await user.verifyPassword(password))
  ) {
    return null
  }

  return user
}

export function createSessionToken(user) {
  return jwt.sign({ sv: user.tokenVersion ?? 0 }, env.jwtSecret, {
    subject: user._id.toString(),
    expiresIn: env.jwtExpiresIn,
  })
}

export async function updateOwnProfile(userId, changes) {
  const user = await User.findById(userId).select('+passwordHash +tokenVersion')
  if (!user || !user.isActive) {
    throw new ApiError(401, 'INVALID_SESSION', 'Your session is invalid or has expired.')
  }

  if (changes.currentPassword && !(await user.verifyPassword(changes.currentPassword))) {
    throw new ApiError(400, 'CURRENT_PASSWORD_INVALID', 'The current password is incorrect.')
  }

  if (changes.firstName !== undefined) user.firstName = changes.firstName
  if (changes.lastName !== undefined) user.lastName = changes.lastName
  if (changes.email !== undefined) user.email = changes.email
  if (changes.newPassword !== undefined) {
    user.passwordHash = await bcrypt.hash(changes.newPassword, BCRYPT_SALT_ROUNDS)
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
  }

  await user.save()
  return user
}
